import { spawn } from "node:child_process";
import { createServer as createHttpServer } from "node:http";
import { createConnection } from "node:net";
import { resolve } from "node:path";
import { acceptWebSocket } from "../ws.mjs";
import { PLAYTEST_PROTOCOL_VERSION } from "./schema.mjs";

const ERROR_PATTERNS = [
  /\bNullReferenceException\b/i,
  /\bUnhandled\s+(?:exception|rejection|error)\b/i,
  /\bTraceback \(most recent call last\)/i,
  /\bAssertion failed\b/i,
  /\bSCRIPT ERROR\b/i,
  /\bFATAL\b/,
  /\bSegmentation fault\b/i,
  /\bthread '.*' panicked at\b/i,
  /\bUncaught\s+\w*Error\b/i,
];

function tokenizeCommand(cmd) {
  const tokens = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === "\\" && quote === '"' && i + 1 < cmd.length && cmd[i + 1] === '"') {
        current += cmd[++i];
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function clampObservation(obs, maxBytes = 16384) {
  if (!obs || typeof obs !== "object") return { observation: {}, truncated: false };
  const raw = JSON.stringify(obs);
  if (Buffer.byteLength(raw, "utf8") <= maxBytes) {
    return { observation: obs, truncated: false };
  }
  const trimmed = {
    phase: obs.phase ?? "playing",
    turn_or_tick: obs.turn_or_tick ?? 0,
    elapsed_s: obs.elapsed_s ?? 0,
    ui_text: Array.isArray(obs.ui_text) ? obs.ui_text.slice(0, 12) : [],
    player: obs.player ?? {},
    available_actions: Array.isArray(obs.available_actions) ? obs.available_actions.slice(0, 24) : [],
    score_or_progress: obs.score_or_progress ?? {},
    _truncated: true,
    _original_bytes: Buffer.byteLength(raw, "utf8"),
  };
  return { observation: trimmed, truncated: true };
}

/**
 * Base driver interface so AdapterGameDriver (v1) and future BlackBoxGameDriver (v2)
 * plug into the same CLI, runner, and Ergo tool loop.
 */
export class GameDriver {
  constructor(manifest, options = {}) {
    this.manifest = manifest;
    this.cwd = resolve(options.cwd || process.cwd());
    this.onLog = typeof options.onLog === "function" ? options.onLog : () => {};
  }

  async start() {
    throw new Error("GameDriver.start() must be implemented by a subclass.");
  }

  async handshake() {
    throw new Error("GameDriver.handshake() must be implemented by a subclass.");
  }

  async reset() {
    throw new Error("GameDriver.reset() must be implemented by a subclass.");
  }

  async observe() {
    throw new Error("GameDriver.observe() must be implemented by a subclass.");
  }

  async act() {
    throw new Error("GameDriver.act() must be implemented by a subclass.");
  }

  getProcessTelemetry() {
    return {
      launched: false,
      crashed: false,
      exitCode: null,
      exitSignal: null,
      hangCount: 0,
      errorLines: [],
      stdoutTail: [],
      stderrTail: [],
    };
  }

  async close() {}
}

/**
 * Explicit placeholder for Option C black-box .exe capture (screen frames + OS input + vision sidecar).
 * Fails cleanly instead of faking gameplay.
 */
export class BlackBoxGameDriver extends GameDriver {
  async start() {
    throw new Error(
      'Black-box zero-code .exe mode ("driver": "blackbox") is planned for v2 once the vision sidecar and OS capture helper are enabled. ' +
        'Use "driver": "adapter" with a drop-in Foundry playtest adapter (`foundry playtest adapter <engine>`) for v1.',
    );
  }
}

/**
 * Engine-agnostic JSON-RPC adapter driver supporting ws_server, ws, http, tcp, and stdio transports,
 * plus automatic child-process launch, crash/exit detection, stderr error capture, and hang timeouts.
 */
export class AdapterGameDriver extends GameDriver {
  constructor(manifest, options = {}) {
    super(manifest, options);
    this.proc = null;
    this.wsServer = null;
    this.wsConn = null;
    this.wsClient = null;
    this.tcpSocket = null;
    this.pending = new Map();
    this.nextId = 1;
    this.lineBuf = "";
    this.listenUrl = null;
    this.listenPort = null;
    this.closing = false;

    this.telemetry = {
      launched: false,
      crashed: false,
      exitCode: null,
      exitSignal: null,
      hangCount: 0,
      truncatedObservations: 0,
      errorLines: [],
      stdoutTail: [],
      stderrTail: [],
    };
  }

  getProcessTelemetry() {
    return {
      ...this.telemetry,
      errorLines: [...this.telemetry.errorLines],
      stdoutTail: [...this.telemetry.stdoutTail],
      stderrTail: [...this.telemetry.stderrTail],
    };
  }

  _recordLogLine(stream, line) {
    const clean = String(line || "").trimEnd();
    if (!clean) return;
    const tail = stream === "stderr" ? this.telemetry.stderrTail : this.telemetry.stdoutTail;
    tail.push(clean);
    if (tail.length > 120) tail.shift();

    if (stream === "stderr" || ERROR_PATTERNS.some(re => re.test(clean))) {
      if (this.telemetry.errorLines.length < 50) {
        this.telemetry.errorLines.push({ stream, line: clean, at: new Date().toISOString() });
      }
    }
    this.onLog({ stream, line: clean });
  }

  _handleRpcPayload(raw) {
    let msg;
    try {
      msg = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      this._recordLogLine("stdout", String(raw));
      return;
    }
    if (!msg || typeof msg !== "object" || msg.id === undefined) return;
    const entry = this.pending.get(msg.id);
    if (!entry) return;
    this.pending.delete(msg.id);
    clearTimeout(entry.timer);
    if (msg.error) {
      const errMsg = typeof msg.error === "string" ? msg.error : msg.error.message || JSON.stringify(msg.error);
      entry.reject(new Error(`Game adapter RPC error: ${errMsg}`));
    } else {
      entry.resolve(msg.result);
    }
  }

  _rejectAllPending(err) {
    for (const [, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(err);
    }
    this.pending.clear();
  }

  _resolveLaunchSpec() {
    const rt = this.manifest.runtime || {};
    if (rt.launch_cmd && String(rt.launch_cmd).trim()) {
      const tokens = tokenizeCommand(String(rt.launch_cmd).trim());
      if (tokens.length === 0) return null;
      return { command: tokens[0], args: [...tokens.slice(1), ...(rt.launch_args || [])] };
    }
    if (rt.build_path && String(rt.build_path).trim()) {
      return { command: resolve(this.cwd, String(rt.build_path).trim()), args: [...(rt.launch_args || [])] };
    }
    return null;
  }

  _spawnGameProcess(extraEnv = {}) {
    const spec = this._resolveLaunchSpec();
    if (!spec) return null;

    const rt = this.manifest.runtime || {};
    const env = {
      ...process.env,
      FOUNDRY_PLAYTEST: "1",
      FOUNDRY_PLAYTEST_TRANSPORT: rt.transport || "ws_server",
      ...(this.listenUrl ? { FOUNDRY_PLAYTEST_URL: this.listenUrl } : rt.endpoint ? { FOUNDRY_PLAYTEST_URL: rt.endpoint } : {}),
      ...(this.listenPort ? { FOUNDRY_PLAYTEST_PORT: String(this.listenPort) } : {}),
      ...extraEnv,
    };

    const child = spawn(spec.command, spec.args, {
      cwd: this.cwd,
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.proc = child;
    this.telemetry.launched = true;

    let stdoutBuf = "";
    let stderrBuf = "";
    const isStdioRpc = rt.transport === "stdio";

    child.stdout?.on("data", chunk => {
      stdoutBuf += chunk.toString("utf8");
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        if (isStdioRpc && line.trimStart().startsWith("{")) {
          this._handleRpcPayload(line);
        } else {
          this._recordLogLine("stdout", line);
        }
      }
    });

    child.stderr?.on("data", chunk => {
      stderrBuf += chunk.toString("utf8");
      const lines = stderrBuf.split(/\r?\n/);
      stderrBuf = lines.pop() ?? "";
      for (const line of lines) {
        this._recordLogLine("stderr", line);
      }
    });

    child.on("error", err => {
      this.telemetry.crashed = true;
      this._recordLogLine("stderr", `Failed to launch game process: ${err.message}`);
      this._rejectAllPending(new Error(`Failed to launch game process: ${err.message}`));
    });

    child.on("exit", (code, signal) => {
      this.telemetry.exitCode = code;
      this.telemetry.exitSignal = signal;
      if (!this.closing && (code !== 0 || signal)) {
        this.telemetry.crashed = true;
        this._recordLogLine("stderr", `Game process exited unexpectedly (code=${code}, signal=${signal || "none"}).`);
        this._rejectAllPending(new Error(`Game process crashed (code=${code}, signal=${signal || "none"}).`));
      }
    });

    return child;
  }

  async start() {
    const rt = this.manifest.runtime || {};
    const transport = rt.transport || "ws_server";
    const readyTimeoutMs = Number(rt.ready_timeout_ms) || 15000;

    if (transport === "ws_server") {
      await this._startWsServer(rt.endpoint, readyTimeoutMs);
      return;
    }

    if (transport === "stdio") {
      const child = this._spawnGameProcess();
      if (!child) {
        throw new Error('Transport "stdio" requires runtime.build_path or runtime.launch_cmd.');
      }
      return;
    }

    // For ws, http, tcp: spawn process first if configured, then connect with retry
    this._spawnGameProcess();
    if (transport === "ws") {
      await this._connectWsClient(rt.endpoint, readyTimeoutMs);
    } else if (transport === "tcp") {
      await this._connectTcpClient(rt.endpoint, readyTimeoutMs);
    } else if (transport === "http") {
      await this._waitForHttpEndpoint(rt.endpoint, readyTimeoutMs);
    } else {
      throw new Error(`Unsupported transport: ${transport}`);
    }
  }

  async _startWsServer(endpoint, readyTimeoutMs) {
    let host = "127.0.0.1";
    let port = 0;
    if (endpoint) {
      try {
        const parsed = new URL(endpoint);
        host = parsed.hostname || "127.0.0.1";
        port = Number(parsed.port) || 0;
      } catch {
        // default to ephemeral localhost port
      }
    }

    let resolveConnected;
    let rejectConnected;
    const connectedPromise = new Promise((res, rej) => {
      resolveConnected = res;
      rejectConnected = rej;
    });

    this.wsServer = createHttpServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, protocol: PLAYTEST_PROTOCOL_VERSION }));
    });

    this.wsServer.on("upgrade", (req, socket, head) => {
      const ws = acceptWebSocket(req, socket, head);
      if (!ws) return;
      this.wsConn = ws;
      ws.on("message", data => {
        this._handleRpcPayload(typeof data === "string" ? data : data.toString("utf8"));
      });
      ws.on("close", () => {
        if (!this.closing) {
          this._rejectAllPending(new Error("Game adapter WebSocket connection closed unexpectedly."));
        }
      });
      resolveConnected(ws);
    });

    await new Promise((res, rej) => {
      this.wsServer.once("error", rej);
      this.wsServer.listen(port, host, () => {
        const addr = this.wsServer.address();
        this.listenPort = typeof addr === "object" && addr ? addr.port : port;
        this.listenUrl = `ws://${host}:${this.listenPort}`;
        res();
      });
    });

    this.onLog({ stream: "harness", line: `Listening for game adapter on ${this.listenUrl}` });
    this._spawnGameProcess();

    const timer = setTimeout(() => {
      rejectConnected(
        new Error(
          `Timed out after ${readyTimeoutMs}ms waiting for the game adapter to connect to ${this.listenUrl}.`,
        ),
      );
    }, readyTimeoutMs);

    try {
      await connectedPromise;
    } finally {
      clearTimeout(timer);
    }
  }

  async _connectWsClient(endpoint, readyTimeoutMs) {
    if (typeof globalThis.WebSocket !== "function") {
      throw new Error("Node.js >= 20 built-in WebSocket is required for ws client transport.");
    }
    const deadline = Date.now() + readyTimeoutMs;
    let lastErr = null;

    while (Date.now() < deadline) {
      if (this.telemetry.crashed) {
        throw new Error(`Game process exited before connecting (code=${this.telemetry.exitCode}).`);
      }
      try {
        await new Promise((res, rej) => {
          const ws = new WebSocket(endpoint);
          const onOpen = () => {
            this.wsClient = ws;
            ws.onmessage = ev => this._handleRpcPayload(String(ev.data));
            ws.onclose = () => {
              if (!this.closing) {
                this._rejectAllPending(new Error("Game WebSocket closed unexpectedly."));
              }
            };
            res();
          };
          ws.onopen = onOpen;
          ws.onerror = err => rej(new Error(err?.message || `WebSocket connection error (${endpoint})`));
        });
        return;
      } catch (err) {
        lastErr = err;
        await new Promise(r => setTimeout(r, 150));
      }
    }
    throw new Error(`Could not connect to game WebSocket at ${endpoint} within ${readyTimeoutMs}ms: ${lastErr?.message || "timeout"}`);
  }

  async _connectTcpClient(endpoint, readyTimeoutMs) {
    const clean = String(endpoint || "").replace(/^tcp:\/\//, "");
    const [host, portStr] = clean.split(":");
    const port = Number(portStr);
    if (!host || !port) {
      throw new Error(`Invalid TCP endpoint "${endpoint}". Expected "host:port" or "tcp://host:port".`);
    }

    const deadline = Date.now() + readyTimeoutMs;
    let lastErr = null;

    while (Date.now() < deadline) {
      if (this.telemetry.crashed) {
        throw new Error(`Game process exited before TCP connection (code=${this.telemetry.exitCode}).`);
      }
      try {
        await new Promise((res, rej) => {
          const sock = createConnection({ host, port });
          sock.once("connect", () => {
            this.tcpSocket = sock;
            sock.on("data", chunk => {
              this.lineBuf += chunk.toString("utf8");
              const lines = this.lineBuf.split(/\r?\n/);
              this.lineBuf = lines.pop() ?? "";
              for (const line of lines) {
                if (line.trim()) this._handleRpcPayload(line);
              }
            });
            sock.on("close", () => {
              if (!this.closing) {
                this._rejectAllPending(new Error("Game TCP connection closed unexpectedly."));
              }
            });
            res();
          });
          sock.once("error", rej);
        });
        return;
      } catch (err) {
        lastErr = err;
        await new Promise(r => setTimeout(r, 150));
      }
    }
    throw new Error(`Could not connect to game TCP bridge at ${endpoint} within ${readyTimeoutMs}ms: ${lastErr?.message || "timeout"}`);
  }

  async _waitForHttpEndpoint(endpoint, readyTimeoutMs) {
    const deadline = Date.now() + readyTimeoutMs;
    let lastErr = null;
    while (Date.now() < deadline) {
      if (this.telemetry.crashed) {
        throw new Error(`Game process exited before HTTP bridge responded (code=${this.telemetry.exitCode}).`);
      }
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: 0, method: "handshake", params: { protocol_version: PLAYTEST_PROTOCOL_VERSION } }),
          signal: AbortSignal.timeout(2000),
        });
        if (res.ok) return;
        lastErr = new Error(`HTTP ${res.status}`);
      } catch (err) {
        lastErr = err;
      }
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error(`Game HTTP bridge at ${endpoint} did not become ready within ${readyTimeoutMs}ms: ${lastErr?.message || "timeout"}`);
  }

  async _rpc(method, params = {}) {
    const rt = this.manifest.runtime || {};
    const transport = rt.transport || "ws_server";
    const timeoutMs = Number(rt.rpc_timeout_ms) || 10000;
    const id = this.nextId++;
    const payload = JSON.stringify({ id, method, params });

    if (transport === "http") {
      try {
        const res = await fetch(rt.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} from ${rt.endpoint}`);
        const json = await res.json();
        if (json.error) {
          throw new Error(typeof json.error === "string" ? json.error : json.error.message || JSON.stringify(json.error));
        }
        return json.result;
      } catch (err) {
        if (err?.name === "TimeoutError" || err?.name === "AbortError") {
          this.telemetry.hangCount++;
          throw new Error(`Game did not respond to "${method}" within ${timeoutMs}ms (possible freeze/hang).`);
        }
        throw err;
      }
    }

    return new Promise((resolveRpc, rejectRpc) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.telemetry.hangCount++;
        rejectRpc(new Error(`Game did not respond to "${method}" within ${timeoutMs}ms (possible freeze/hang).`));
      }, timeoutMs);

      this.pending.set(id, { resolve: resolveRpc, reject: rejectRpc, timer });

      try {
        if (transport === "ws_server") {
          if (!this.wsConn || this.wsConn.readyState !== 1) throw new Error("Game adapter WebSocket is not connected.");
          this.wsConn.sendText(payload);
        } else if (transport === "ws") {
          if (!this.wsClient || this.wsClient.readyState !== 1) throw new Error("Game WebSocket client is not open.");
          this.wsClient.send(payload);
        } else if (transport === "tcp") {
          if (!this.tcpSocket || this.tcpSocket.destroyed) throw new Error("Game TCP socket is not connected.");
          this.tcpSocket.write(`${payload}\n`);
        } else if (transport === "stdio") {
          if (!this.proc?.stdin || this.proc.stdin.destroyed) throw new Error("Game stdio pipe is not open.");
          this.proc.stdin.write(`${payload}\n`);
        }
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        rejectRpc(err);
      }
    });
  }

  _normalizeStateResponse(result) {
    const maxBytes = Number(this.manifest.limits?.max_state_bytes) || 16384;
    const rawObs = result?.observation && typeof result.observation === "object" ? result.observation : result || {};
    const { observation, truncated } = clampObservation(rawObs, maxBytes);
    if (truncated) this.telemetry.truncatedObservations++;
    const events = Array.isArray(result?.events) ? result.events : [];
    return {
      ok: result?.ok !== false,
      error: result?.error || null,
      observation,
      events,
    };
  }

  async handshake() {
    const result = await this._rpc("handshake", { protocol_version: PLAYTEST_PROTOCOL_VERSION });
    return {
      protocol_version: result?.protocol_version || PLAYTEST_PROTOCOL_VERSION,
      game_title: result?.game_title || this.manifest.game?.title || "Unknown Game",
      runtime_mode: result?.runtime_mode || this.manifest.runtime?.mode || "step_realtime",
      supports_seed: !!result?.supports_seed,
      supported_actions: Array.isArray(result?.supported_actions) ? result.supported_actions : null,
    };
  }

  async reset({ seed = null, startAt = "title" } = {}) {
    const params = { start_at: startAt };
    if (seed !== null && seed !== undefined) params.seed = seed;
    const result = await this._rpc("reset", params);
    return this._normalizeStateResponse(result);
  }

  async observe(detail = "summary") {
    const result = await this._rpc("observe", { detail });
    return this._normalizeStateResponse(result);
  }

  async act({ action, params = {}, stepMs = null, stepTicks = null }) {
    const payload = { action, params };
    if (stepMs !== null && stepMs !== undefined) payload.step_ms = stepMs;
    if (stepTicks !== null && stepTicks !== undefined) payload.step_ticks = stepTicks;
    const result = await this._rpc("act", payload);
    return this._normalizeStateResponse(result);
  }

  async close() {
    this.closing = true;
    this._rejectAllPending(new Error("Driver closed."));

    try {
      this.wsConn?.close(1000);
    } catch {
      // ignore
    }
    try {
      this.wsClient?.close();
    } catch {
      // ignore
    }
    try {
      this.tcpSocket?.destroy();
    } catch {
      // ignore
    }
    if (this.wsServer) {
      await new Promise(res => {
        try {
          this.wsServer.close(() => res());
        } catch {
          res();
        }
      });
      this.wsServer = null;
    }
    if (this.proc && this.proc.exitCode === null && !this.proc.killed) {
      try {
        this.proc.kill("SIGTERM");
      } catch {
        // ignore
      }
      await new Promise(res => {
        const t = setTimeout(() => {
          try {
            if (this.proc && this.proc.exitCode === null) this.proc.kill("SIGKILL");
          } catch {
            // ignore
          }
          res();
        }, 1500);
        this.proc.once("exit", () => {
          clearTimeout(t);
          res();
        });
      });
    }
  }
}

export function createGameDriver(manifest, options = {}) {
  const driverType = manifest?.runtime?.driver || "adapter";
  if (driverType === "blackbox") {
    return new BlackBoxGameDriver(manifest, options);
  }
  return new AdapterGameDriver(manifest, options);
}
