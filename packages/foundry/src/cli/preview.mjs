import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { acceptWebSocket } from "./ws.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".pck": "application/octet-stream",
  ".data": "application/octet-stream",
  ".bin": "application/octet-stream",
  ".unityweb": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8",
  ".glsl": "text/plain; charset=utf-8",
  ".wgsl": "text/plain; charset=utf-8",
};

const GLINT_CSP =
  "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomCode = () =>
  Array.from(randomBytes(6))
    .map(b => CODE_CHARS[b % CODE_CHARS.length])
    .join("");

function createLocalRoomRelay() {
  const rooms = new Map();
  let simulatedLatencyMs = 0;

  const deliver = fn => {
    if (simulatedLatencyMs > 0) setTimeout(fn, simulatedLatencyMs);
    else fn();
  };

  const publicList = room => ({
    players: [...room.members.values()]
      .filter(m => m.role === "player")
      .map(({ id, displayName, isHost, role, seat, status, state }) => ({
        id,
        displayName,
        avatarUrl: null,
        isHost,
        role,
        seat,
        status,
        state,
      })),
    spectators: [...room.members.values()]
      .filter(m => m.role === "spectator")
      .map(({ id, displayName, isHost, role, seat, status, state }) => ({
        id,
        displayName,
        avatarUrl: null,
        isHost,
        role,
        seat,
        status,
        state,
      })),
  });

  const broadcastText = (room, msg, skipId = null) => {
    const raw = JSON.stringify(msg);
    for (const m of room.members.values()) {
      if (m.id === skipId || m.ws.readyState !== 1) continue;
      deliver(() => m.ws.sendText(raw));
    }
  };

  const electHost = room => {
    const candidates = [...room.members.values()]
      .filter(m => m.role === "player" && m.ws.readyState === 1)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const next = candidates[0] || null;
    room.hostId = next ? next.id : "";
    for (const m of room.members.values()) m.isHost = m.id === room.hostId;
    if (room.hostId) broadcastText(room, { type: "host_change", hostId: room.hostId });
  };

  return {
    setLatency(ms) {
      simulatedLatencyMs = Math.max(0, Math.min(500, Number(ms) || 0));
    },
    dropHost(code) {
      const room = code ? rooms.get(code.toUpperCase()) : [...rooms.values()][0];
      if (!room) return false;
      const host = room.members.get(room.hostId);
      if (!host) return false;
      host.ws.close(4001);
      return true;
    },
    createRoom(opts = {}) {
      const code = randomCode();
      const room = {
        id: `local_${code}`,
        code,
        mode: String(opts.mode || "default"),
        maxPlayers: Math.max(2, Math.min(16, Number(opts.maxPlayers || 8))),
        visibility: opts.visibility === "invite" ? "invite" : "public",
        allowSpectators: opts.allowSpectators !== false,
        locked: false,
        hostId: "",
        state: {},
        members: new Map(),
      };
      rooms.set(code, room);
      return room;
    },
    quickJoin(opts = {}) {
      const mode = String(opts.mode || "default");
      for (const room of rooms.values()) {
        const count = [...room.members.values()].filter(m => m.role === "player").length;
        if (room.visibility === "public" && !room.locked && room.mode === mode && count < room.maxPlayers) {
          return room;
        }
      }
      if (opts.createIfNone === false) throw new Error("No open room available.");
      return this.createRoom(opts);
    },
    listRooms(modeFilter = "") {
      const openRooms = [];
      let waitingPlayers = 0;
      for (const room of rooms.values()) {
        if (room.visibility !== "public" || room.locked) continue;
        if (modeFilter && room.mode !== modeFilter) continue;
        const playerCount = [...room.members.values()].filter(m => m.role === "player").length;
        const spectatorCount = [...room.members.values()].filter(m => m.role === "spectator").length;
        if (playerCount <= 0 || playerCount >= room.maxPlayers) continue;
        waitingPlayers += playerCount;
        openRooms.push({
          code: room.code,
          mode: room.mode,
          bucket: room.mode,
          playerCount,
          maxPlayers: room.maxPlayers,
          spectatorCount,
          createdAt: room.createdAt || Date.now(),
        });
      }
      return { rooms: openRooms, waitingPlayers };
    },
    getRoom(code) {
      const room = rooms.get(String(code || "").toUpperCase());
      if (!room) throw new Error("Room not found.");
      return room;
    },
    attach(ws, params) {
      const code = String(params.get("room") || "").toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.sendText(JSON.stringify({ type: "error", code: "NOT_FOUND", message: "Room not found." }));
        ws.close(1008);
        return;
      }
      const playerId = String(params.get("player") || `fp_local_${randomBytes(3).toString("hex")}`);
      const displayName = String(params.get("name") || "Local Player");
      const asSpectator = params.get("spectator") === "1";
      const activePlayers = [...room.members.values()].filter(m => m.role === "player");
      if (!asSpectator && activePlayers.length >= room.maxPlayers) {
        ws.sendText(JSON.stringify({ type: "error", code: "ROOM_FULL", message: "Room is full." }));
        ws.close(1008);
        return;
      }
      const role = asSpectator ? "spectator" : "player";
      const usedSeats = new Set(activePlayers.map(p => p.seat));
      let seat = null;
      if (role === "player") {
        seat = 0;
        while (usedSeats.has(seat)) seat++;
      }
      const member = {
        id: playerId,
        displayName,
        role,
        seat,
        isHost: false,
        status: "active",
        state: {},
        joinedAt: Date.now(),
        ws,
      };
      room.members.set(playerId, member);
      if (role === "player" && !room.hostId) {
        room.hostId = playerId;
        member.isHost = true;
      }

      const lists = publicList(room);
      ws.sendText(
        JSON.stringify({
          type: "welcome",
          roomId: room.id,
          code: room.code,
          mode: room.mode,
          maxPlayers: room.maxPlayers,
          locked: room.locked,
          selfId: playerId,
          hostId: room.hostId,
          roomState: room.state,
          serverTime: Date.now(),
          ...lists,
        }),
      );
      broadcastText(
        room,
        {
          type: "player_join",
          player: {
            id: member.id,
            displayName: member.displayName,
            avatarUrl: null,
            isHost: member.isHost,
            role: member.role,
            seat: member.seat,
            status: member.status,
            state: member.state,
          },
        },
        playerId,
      );

      ws.on("message", (data, isBinary) => {
        if (isBinary) {
          const buf = Buffer.from(data);
          if (buf.length < 4 || buf[0] !== 1) return;
          const targetLen = buf[2];
          const typeLenAt = 3 + targetLen;
          if (typeLenAt >= buf.length) return;
          const target = buf.subarray(3, typeLenAt).toString("utf8");
          const typeLen = buf[typeLenAt];
          const payloadAt = typeLenAt + 1 + typeLen;
          if (payloadAt > buf.length) return;
          const msgType = buf.subarray(typeLenAt + 1, payloadAt);
          const payload = buf.subarray(payloadAt);

          const fromBytes = Buffer.from(playerId, "utf8");
          const out = Buffer.alloc(3 + fromBytes.length + 1 + msgType.length + payload.length);
          out[0] = 1;
          out[1] = buf[1];
          out[2] = fromBytes.length;
          fromBytes.copy(out, 3);
          out[3 + fromBytes.length] = msgType.length;
          msgType.copy(out, 4 + fromBytes.length);
          payload.copy(out, 4 + fromBytes.length + msgType.length);

          for (const m of room.members.values()) {
            if (m.ws.readyState !== 1) continue;
            const send =
              target === "all" ||
              (target === "others" && m.id !== playerId) ||
              (target === "host" && m.id === room.hostId) ||
              m.id === target;
            if (send) deliver(() => m.ws.sendBinary(out));
          }
          return;
        }
        let msg;
        try {
          msg = JSON.parse(String(data));
        } catch {
          return;
        }
        if (msg.type === "set_room_state" && playerId === room.hostId && msg.patch && typeof msg.patch === "object") {
          room.state = { ...room.state, ...msg.patch };
          broadcastText(room, { type: "room_state", state: room.state, patch: msg.patch });
        } else if (msg.type === "set_player_state" && msg.patch && typeof msg.patch === "object") {
          member.state = { ...member.state, ...msg.patch };
          broadcastText(room, { type: "player_state", playerId, state: member.state });
        } else if (msg.type === "set_locked" && playerId === room.hostId) {
          room.locked = !!msg.locked;
        } else if (msg.type === "status") {
          member.status = msg.status === "away" ? "away" : "active";
          broadcastText(room, { type: "player_status", playerId, status: member.status });
        } else if (msg.type === "msg") {
          const to = String(msg.to || "all");
          for (const m of room.members.values()) {
            if (m.ws.readyState !== 1) continue;
            const send =
              to === "all" ||
              (to === "others" && m.id !== playerId) ||
              (to === "host" && m.id === room.hostId) ||
              m.id === to;
            if (send) {
              deliver(() =>
                m.ws.sendText(JSON.stringify({ type: "msg", from: playerId, msgType: String(msg.msgType || ""), payload: msg.payload ?? null })),
              );
            }
          }
        } else if (msg.type === "leave") {
          ws.close(1000);
        }
      });

      ws.on("close", () => {
        if (!room.members.has(playerId)) return;
        const wasHost = room.hostId === playerId;
        room.members.delete(playerId);
        broadcastText(room, { type: "player_leave", playerId, reason: "disconnected" });
        if (room.members.size === 0) {
          rooms.delete(code);
        } else if (wasHost) {
          electHost(room);
        }
      });
    },
  };
}

function renderEmulatorHtml({ gamesOrigin, gamePath, initialPlayers, advanced }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Foundry · Glint Local Emulator &amp; Room Lab</title>
  <style>
    :root { --bg: #141818; --raised: #1c1c24; --surface-2: #242830; --accent: #fcc800; --accent-text: #fcc800; --text: #ece8e0; --muted: #b2b6bc; --line: rgba(236, 232, 224, 0.14); --red: #f87171; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); display: grid; grid-template-rows: auto 1fr; height: 100vh; }
    header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 16px; background: var(--raised); border-bottom: 1px solid var(--line); }
    header h1 { margin: 0; font-size: 1rem; color: var(--accent); letter-spacing: 0.02em; }
    button, select { background: var(--surface-2); color: var(--text); border: 1px solid var(--line); border-radius: 0; padding: 6px 10px; font: inherit; font-size: 0.85rem; cursor: pointer; }
    button:hover { border-color: var(--accent); }
    button.accent { background: var(--accent); color: #141418; border-color: var(--accent); font-weight: 700; }
    button.danger { border-color: var(--red); color: var(--red); }
    label { font-size: 0.82rem; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
    main { display: grid; grid-template-columns: 1fr 300px; min-height: 0; }
    #panes { display: grid; gap: 8px; padding: 8px; background: #0e1111; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); min-height: 0; }
    .pane { position: relative; display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 0; overflow: hidden; background: #000; min-height: 280px; }
    .pane-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 10px; background: var(--raised); font-size: 0.78rem; color: var(--muted); border-bottom: 1px solid var(--line); }
    .pane iframe { flex: 1; width: 100%; border: 0; background: #000; }
    aside { display: flex; flex-direction: column; gap: 12px; padding: 12px; background: var(--raised); border-left: 1px solid var(--line); overflow-y: auto; font-size: 0.82rem; }
    aside h2 { margin: 0 0 4px; font-size: 0.82rem; color: var(--accent); text-transform: uppercase; letter-spacing: 0.06em; }
    .box { background: var(--bg); padding: 8px 10px; border-radius: 0; border: 1px solid var(--line); }
    .log { max-height: 220px; overflow-y: auto; font-family: "IBM Plex Mono", ui-monospace, monospace; font-size: 0.74rem; line-height: 1.45; white-space: pre-wrap; }
    .toast { position: fixed; left: 16px; bottom: 16px; z-index: 20; padding: 10px 14px; border-radius: 0; background: var(--raised); border: 1px solid var(--line); border-left: 3px solid var(--accent); }
  </style>
</head>
<body>
  <header>
    <h1>Foundry · Glint Emulator</h1>
    <button id="btn-mute">Mute: OFF</button>
    <button id="btn-pause">Pause</button>
    <button id="btn-spawn" class="accent">+ Spawn Player</button>
    <button id="btn-drop-host" class="danger">Drop Room Host</button>
    <label>Mode
      <select id="sel-mode">
        <option value="free">Free (5h/mo)</option>
        <option value="demo">Demo (15m)</option>
        <option value="owned">Owned</option>
        <option value="pass">Player Pass</option>
      </select>
    </label>
    <label>Latency
      <select id="sel-latency">
        <option value="0">0 ms</option>
        <option value="60">60 ms</option>
        <option value="150">150 ms</option>
      </select>
    </label>
    <label><input type="checkbox" id="chk-signed" checked /> Signed-in</label>
    <button id="btn-clear-saves">Clear Saves</button>
  </header>
  <main>
    <section id="panes"></section>
    <aside>
      <div class="box">
        <h2>Sandbox Status</h2>
        <div id="status-box">CSP: Zero External Network<br/>COOP/COEP: ${advanced ? "ON (Advanced)" : "OFF (Standard)"}<br/>SDK: waiting for handshake...</div>
      </div>
      <div class="box">
        <h2>Saves &amp; Achievements</h2>
        <div id="state-box">No saves yet.</div>
      </div>
      <div class="box">
        <h2>SDK Event Log</h2>
        <div id="log" class="log"></div>
      </div>
    </aside>
  </main>
  <div id="toast" class="toast" style="display:none"></div>
  <script>
    const GAMES_ORIGIN = ${JSON.stringify(gamesOrigin)};
    const GAME_URL = ${JSON.stringify(gamesOrigin + gamePath)};
    const ADVANCED = ${JSON.stringify(advanced)};
    const panesEl = document.getElementById("panes");
    const logEl = document.getElementById("log");
    const statusBox = document.getElementById("status-box");
    const stateBox = document.getElementById("state-box");
    const toastEl = document.getElementById("toast");

    let globalMuted = false;
    let globalPaused = false;
    let meterMode = "free";
    let signedIn = true;
    let nextPlayerNum = 1;
    let lastRoomCode = "";
    const sessions = [];
    const memorySaves = new Map();
    const memoryAchievements = new Set();
    const memoryBoards = new Map();

    function log(msg) {
      const ts = new Date().toLocaleTimeString();
      logEl.textContent = "[" + ts + "] " + msg + "\\n" + logEl.textContent.slice(0, 6000);
    }
    function showToast(title, body) {
      toastEl.innerHTML = "<strong>" + title + "</strong><br/><span>" + (body || "") + "</span>";
      toastEl.style.display = "block";
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => { toastEl.style.display = "none"; }, 4000);
    }
    function refreshState() {
      const slots = [...memorySaves.entries()].map(([k, v]) => k + " (" + JSON.stringify(v.data).length + " B)");
      stateBox.textContent =
        "Saves: " + (slots.length ? slots.join(", ") : "none") +
        " | Achievements: " + (memoryAchievements.size ? [...memoryAchievements].join(", ") : "none");
    }
    function currentMeter() {
      if (meterMode === "demo") return { kind: "demo", remainingSeconds: 900 };
      if (meterMode === "free") return { kind: "free", remainingSeconds: 18000 };
      return { kind: meterMode, remainingSeconds: null };
    }

    const enc = new TextEncoder();
    const dec = new TextDecoder();

    function spawnPane(inviteCode) {
      const num = nextPlayerNum++;
      const playerId = "fp_local_p" + num;
      const displayName = "Player " + num;
      const wrap = document.createElement("div");
      wrap.className = "pane";
      const bar = document.createElement("div");
      bar.className = "pane-bar";
      const label = document.createElement("span");
      label.textContent = displayName + " (" + playerId + ") · Booting...";
      const removeBtn = document.createElement("button");
      removeBtn.textContent = "Close";
      const iframe = document.createElement("iframe");
      iframe.src = GAME_URL;
      iframe.sandbox = "allow-scripts allow-same-origin allow-pointer-lock";
      iframe.allow = "fullscreen; gamepad; autoplay" + (ADVANCED ? "; cross-origin-isolated" : "");
      bar.append(label, removeBtn);
      wrap.append(bar, iframe);
      panesEl.append(wrap);

      const session = {
        num, playerId, displayName, iframe, label, port: null, ws: null, roomCode: null, inviteCode: inviteCode || lastRoomCode || null,
        post(msg, transfer) {
          if (!this.port) return;
          if (transfer) this.port.postMessage(msg, transfer);
          else this.port.postMessage(msg);
        },
        closeRoom() {
          if (this.ws) { try { this.ws.close(1000); } catch {} this.ws = null; }
          this.roomCode = null;
        },
        connectWs(code, asSpectator) {
          return new Promise((resolve, reject) => {
            this.closeRoom();
            const proto = location.protocol === "https:" ? "wss:" : "ws:";
            const ws = new WebSocket(
              proto + "//" + location.host + "/local-mp/ws?room=" + encodeURIComponent(code) +
              "&player=" + encodeURIComponent(this.playerId) +
              "&name=" + encodeURIComponent(this.displayName) +
              "&spectator=" + (asSpectator ? "1" : "0")
            );
            ws.binaryType = "arraybuffer";
            this.ws = ws;
            this.roomCode = code;
            lastRoomCode = code;
            let settled = false;
            ws.onmessage = ev => {
              if (ev.data instanceof ArrayBuffer) {
                const buf = new Uint8Array(ev.data);
                if (buf.length < 4 || buf[0] !== 1) return;
                const fromLen = buf[2];
                const typeLenAt = 3 + fromLen;
                const from = dec.decode(buf.subarray(3, typeLenAt));
                const typeLen = buf[typeLenAt];
                const payloadAt = typeLenAt + 1 + typeLen;
                const msgType = dec.decode(buf.subarray(typeLenAt + 1, payloadAt));
                const payload = buf.slice(payloadAt);
                this.post({ kind: "event", event: "mp:message", data: { from, type: msgType, payload: payload.buffer, binary: true } }, [payload.buffer]);
                return;
              }
              const m = JSON.parse(String(ev.data));
              if (m.type === "welcome") {
                const snap = { ...m, serverTimeOffsetMs: (m.serverTime || Date.now()) - Date.now() };
                if (!settled) { settled = true; resolve(snap); }
              } else if (m.type === "room_state") this.post({ kind: "event", event: "mp:room_state", data: { state: m.state, patch: m.patch } });
              else if (m.type === "player_state") this.post({ kind: "event", event: "mp:player_state", data: { playerId: m.playerId, state: m.state } });
              else if (m.type === "msg") this.post({ kind: "event", event: "mp:message", data: { from: m.from, type: m.msgType, payload: m.payload, binary: false } });
              else if (m.type === "player_join") this.post({ kind: "event", event: "mp:player_join", data: m.player });
              else if (m.type === "player_leave") this.post({ kind: "event", event: "mp:player_leave", data: { playerId: m.playerId, reason: m.reason } });
              else if (m.type === "player_status") this.post({ kind: "event", event: "mp:player_status", data: { playerId: m.playerId, status: m.status } });
              else if (m.type === "host_change") { log("Room " + code + " host -> " + m.hostId); this.post({ kind: "event", event: "mp:host_change", data: { hostId: m.hostId } }); }
              else if (m.type === "error") this.post({ kind: "event", event: "mp:error", data: { code: m.code, message: m.message } });
            };
            ws.onerror = () => { if (!settled) { settled = true; reject(new Error("Local WS failed")); } };
            ws.onclose = () => {
              if (!settled) { settled = true; reject(new Error("Local WS closed")); }
              else this.post({ kind: "event", event: "mp:closed", data: {} });
            };
          });
        },
      };

      removeBtn.onclick = () => {
        session.closeRoom();
        session.port?.close();
        wrap.remove();
        const idx = sessions.indexOf(session);
        if (idx >= 0) sessions.splice(idx, 1);
      };
      sessions.push(session);
    }

    async function handlePortMsg(session, msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.kind === "notify") {
        const a = msg.action, p = msg.payload || {};
        if (a === "lifecycle:progress") session.label.textContent = session.displayName + " · Loading " + Math.round((p.progress || 0) * 100) + "%";
        else if (a === "lifecycle:ready") { session.label.textContent = session.displayName + " · Ready"; log(session.displayName + " called lifecycle.ready()"); }
        else if (a === "lifecycle:gameplayStart") log(session.displayName + " gameplayStart()");
        else if (a === "lifecycle:gameplayStop") log(session.displayName + " gameplayStop()");
        else if (a === "demo:triggerEnd") { log(session.displayName + " triggerDemoEnd()"); showToast("Demo Ended", "Game called sdk.demo.triggerDemoEnd()"); }
        else if (a === "mp:setRoomState" && session.ws?.readyState === 1) session.ws.send(JSON.stringify({ type: "set_room_state", patch: p.patch }));
        else if (a === "mp:setPlayerState" && session.ws?.readyState === 1) session.ws.send(JSON.stringify({ type: "set_player_state", patch: p.patch }));
        else if (a === "mp:setLocked" && session.ws?.readyState === 1) session.ws.send(JSON.stringify({ type: "set_locked", locked: !!p.locked }));
        else if (a === "mp:send" && session.ws?.readyState === 1) {
          if (p.binary && p.buffer instanceof ArrayBuffer) {
            const tb = enc.encode(String(p.to || "all"));
            const mb = enc.encode(String(p.type || ""));
            const raw = new Uint8Array(p.buffer);
            const f = new Uint8Array(3 + tb.length + 1 + mb.length + raw.length);
            f[0] = 1; f[1] = p.reliable === false ? 0 : 1; f[2] = tb.length; f.set(tb, 3);
            f[3 + tb.length] = mb.length; f.set(mb, 4 + tb.length); f.set(raw, 4 + tb.length + mb.length);
            session.ws.send(f);
          } else {
            session.ws.send(JSON.stringify({ type: "msg", to: String(p.to || "all"), msgType: String(p.type || ""), payload: p.payload ?? null }));
          }
        }
        return;
      }
      if (msg.kind === "request") {
        const reply = (ok, data, error) => session.post({ kind: "response", reqId: msg.reqId, ok, ...(ok ? { data } : { error }) });
        const a = msg.action, p = msg.payload || {};
        try {
          if (a === "saves:list") reply(true, [...memorySaves.entries()].map(([slot, v]) => ({ slot, bytes: JSON.stringify(v.data).length, updatedAt: v.updatedAt })));
          else if (a === "saves:load") {
            const rec = memorySaves.get(String(p.slot || "main"));
            reply(true, rec ? { slot: String(p.slot || "main"), data: rec.data, updatedAt: rec.updatedAt, bytes: JSON.stringify(rec.data).length } : null);
          } else if (a === "saves:save") {
            const slot = String(p.slot || "main");
            memorySaves.set(slot, { data: p.data, updatedAt: Date.now() });
            refreshState();
            log(session.displayName + " saved slot '" + slot + "'");
            reply(true, { ok: true, bytesUsed: JSON.stringify(p.data).length });
          } else if (a === "saves:delete") {
            memorySaves.delete(String(p.slot || "main"));
            refreshState();
            reply(true, { deleted: true });
          } else if (a === "achievements:list") reply(true, [...memoryAchievements]);
          else if (a === "achievements:unlock") {
            const k = String(p.key || "");
            const newly = !memoryAchievements.has(k);
            memoryAchievements.add(k);
            refreshState();
            if (newly) showToast("Achievement Unlocked", k);
            log(session.displayName + " unlocked achievement '" + k + "'");
            reply(true, { newlyUnlocked: newly });
          } else if (a === "leaderboards:submit") {
            const bk = String(p.boardKey || "default");
            const arr = memoryBoards.get(bk) || [];
            arr.push({ playerId: session.playerId, displayName: session.displayName, score: Number(p.score), metadata: p.metadata || null, submittedAt: new Date().toISOString() });
            arr.sort((x, y) => y.score - x.score);
            memoryBoards.set(bk, arr);
            log(session.displayName + " submitted score " + p.score + " to " + bk);
            reply(true, { accepted: true, rank: arr.findIndex(e => e.playerId === session.playerId) + 1 });
          } else if (a === "leaderboards:top") {
            const arr = (memoryBoards.get(String(p.boardKey || "default")) || []).slice(0, Number(p.limit || 10));
            reply(true, arr.map((e, i) => ({ rank: i + 1, ...e })));
          } else if (a === "leaderboards:me") {
            const arr = memoryBoards.get(String(p.boardKey || "default")) || [];
            const idx = arr.findIndex(e => e.playerId === session.playerId);
            reply(true, idx >= 0 ? { rank: idx + 1, ...arr[idx] } : null);
          } else if (a === "demo:openPurchase") {
            showToast("Purchase Modal", "Simulated Glint checkout modal");
            reply(true, { purchased: false });
          } else if (a === "mp:listRooms") {
            const m = p.mode || p.bucket || "";
            const res = await fetch("/local-mp/rooms" + (m ? "?mode=" + encodeURIComponent(m) : "")).then(r => r.json());
            reply(true, res);
          } else if (a === "mp:createRoom") {
            const res = await fetch("/local-mp/rooms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }).then(r => r.json());
            const snap = await session.connectWs(res.code, false);
            log(session.displayName + " created room " + res.code);
            reply(true, snap);
          } else if (a === "mp:joinRoom") {
            const snap = await session.connectWs(String(p.code || ""), !!p.asSpectator);
            log(session.displayName + " joined room " + p.code);
            reply(true, snap);
          } else if (a === "mp:quickJoin") {
            const res = await fetch("/local-mp/quick-join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }).then(r => r.json());
            const snap = await session.connectWs(res.code, false);
            log(session.displayName + " quick-joined room " + res.code);
            reply(true, snap);
          } else if (a === "mp:leave") {
            session.closeRoom();
            reply(true, { left: true });
          } else if (a === "mp:openInviteDialog") {
            if (!session.roomCode) throw new Error("No active room");
            const url = location.origin + "/?room=" + encodeURIComponent(session.roomCode);
            showToast("Room Invite: " + session.roomCode, "Click + Spawn Player to auto-join this room!");
            reply(true, { code: session.roomCode, url });
          } else {
            reply(false, null, "Unknown action: " + a);
          }
        } catch (err) {
          reply(false, null, err instanceof Error ? err.message : String(err));
        }
      }
    }

    window.addEventListener("message", event => {
      if (event.origin !== GAMES_ORIGIN) return;
      const session = sessions.find(s => s.iframe.contentWindow === event.source);
      if (!session) return;
      if (event.data?.type === "glint:hello" && event.data?.protocol === 1) {
        const ch = new MessageChannel();
        session.port = ch.port1;
        session.port.onmessage = ev => void handlePortMsg(session, ev.data);
        const bootState = {
          protocol: 1,
          slug: "local-preview",
          isDemo: meterMode === "demo",
          meter: currentMeter(),
          system: {
            device: "desktop",
            inputs: { touch: false, mouse: true, keyboard: true, gamepad: true },
            reducedMotion: false,
            maxDpr: Math.min(2, window.devicePixelRatio || 1),
            locale: navigator.language || "en-US",
            environment: "local_emulator",
            muted: globalMuted,
          },
          player: { isSignedIn: signedIn, id: session.playerId, displayName: session.displayName, avatarUrl: null },
          unlockedAchievements: [...memoryAchievements],
          pendingInviteCode: session.inviteCode,
        };
        session.iframe.contentWindow.postMessage({ type: "glint:init", protocol: 1, bootState }, GAMES_ORIGIN, [ch.port2]);
        statusBox.innerHTML = "CSP: Zero External Network<br/>COOP/COEP: " + (ADVANCED ? "ON (Advanced)" : "OFF (Standard)") + "<br/>SDK: Connected (" + sessions.length + " pane(s))";
        log(session.displayName + " completed SDK handshake");
      }
    });

    document.getElementById("btn-mute").onclick = e => {
      globalMuted = !globalMuted;
      e.target.textContent = "Mute: " + (globalMuted ? "ON" : "OFF");
      sessions.forEach(s => s.post({ kind: "event", event: "system:mute", data: { muted: globalMuted } }));
      log("Host Master Mute -> " + globalMuted);
    };
    document.getElementById("btn-pause").onclick = e => {
      globalPaused = !globalPaused;
      e.target.textContent = globalPaused ? "Resume" : "Pause";
      sessions.forEach(s => s.post({ kind: "event", event: globalPaused ? "lifecycle:pause" : "lifecycle:resume", data: globalPaused ? { reason: "host_overlay" } : {} }));
      log("Host Lifecycle -> " + (globalPaused ? "PAUSE" : "RESUME"));
    };
    document.getElementById("btn-spawn").onclick = () => spawnPane(lastRoomCode || null);
    document.getElementById("btn-drop-host").onclick = async () => {
      const r = await fetch("/local-mp/drop-host", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: lastRoomCode }) }).then(x => x.json());
      log(r.dropped ? "Chaos: dropped current host socket to test migration" : "No active room host to drop");
    };
    document.getElementById("sel-mode").onchange = e => {
      meterMode = e.target.value;
      const m = currentMeter();
      sessions.forEach(s => s.post({ kind: "event", event: "meter:update", data: m }));
      log("Meter mode -> " + meterMode);
    };
    document.getElementById("sel-latency").onchange = e => {
      void fetch("/local-mp/latency", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ms: Number(e.target.value) }) });
      log("Simulated MP latency -> " + e.target.value + " ms");
    };
    document.getElementById("chk-signed").onchange = e => { signedIn = e.target.checked; };
    document.getElementById("btn-clear-saves").onclick = () => { memorySaves.clear(); refreshState(); log("Cleared local saves"); };

    const urlRoom = new URLSearchParams(location.search).get("room");
    for (let i = 0; i < ${initialPlayers}; i++) spawnPane(urlRoom);
  </script>
</body>
</html>`;
}

async function listenOnAvailablePort(server, preferredPort, host = "127.0.0.1", maxAttempts = 50) {
  if (preferredPort === 0) {
    return new Promise((resolvePort, rejectPort) => {
      const onError = err => {
        server.off("listening", onListening);
        rejectPort(err);
      };
      const onListening = () => {
        server.off("error", onError);
        resolvePort(server.address().port);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(0, host);
    });
  }

  let candidate = preferredPort;
  for (let attempt = 0; attempt < maxAttempts && candidate <= 65535; attempt++, candidate++) {
    try {
      const boundPort = await new Promise((resolvePort, rejectPort) => {
        const onError = err => {
          server.off("listening", onListening);
          rejectPort(err);
        };
        const onListening = () => {
          server.off("error", onError);
          resolvePort(server.address().port);
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(candidate, host);
      });
      return boundPort;
    } catch (err) {
      if (err && (err.code === "EADDRINUSE" || err.code === "EACCES")) continue;
      throw err;
    }
  }
  throw new Error(`Could not find an open local port starting at ${preferredPort} after ${maxAttempts} attempts.`);
}

export async function startPreview({ dir = ".", port = 4173, players = 1, advanced = false } = {}) {
  const gameRoot = resolve(dir);
  let hostPort = 0;
  let gamesPort = 0;
  let manifest = null;
  const manifestPath = join(gameRoot, "glint.json");
  if (existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    } catch {
      // ignore invalid JSON during preview boot
    }
  }
  const entry = manifest?.entry || "index.html";
  const useAdvanced = advanced || !!manifest?.capabilities?.threads;
  const relay = createLocalRoomRelay();

  const gamesServer = createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const prefix = useAdvanced ? "/preview/x/dev/" : "/preview/b/dev/";
    if (!reqUrl.pathname.startsWith(prefix)) {
      res.writeHead(404).end("Not Found");
      return;
    }
    const rel = decodeURIComponent(reqUrl.pathname.slice(prefix.length)) || entry;
    if (rel.includes("..") || rel.includes("\\")) {
      res.writeHead(403).end("Invalid path");
      return;
    }
    let filePath = join(gameRoot, rel);
    if (!existsSync(filePath) && rel === "glint.js") {
      filePath =
        [join(PKG_ROOT, "dist/glint.js"), join(PKG_ROOT, "../../public/sdk/glint.js")].find(p => existsSync(p)) ||
        join(PKG_ROOT, "dist/glint.js");
    }
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404).end("File not found in game build");
      return;
    }

    const hostOrigin = `http://127.0.0.1:${hostPort}`;
    const ext = extname(filePath).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
      "Content-Security-Policy": `${GLINT_CSP}; frame-ancestors ${hostOrigin}`,
    };
    if (useAdvanced) {
      headers["Cross-Origin-Opener-Policy"] = "same-origin";
      headers["Cross-Origin-Embedder-Policy"] = "require-corp";
    }
    let body = readFileSync(filePath);
    if (rel === entry && (ext === ".html" || ext === ".htm")) {
      const activityScript = `<script>(()=>{const p=${JSON.stringify(hostOrigin)};let l=0;const a=()=>{const n=Date.now();if(n-l<5000)return;l=n;try{parent.postMessage({type:"glint:activity"},p)}catch{}};for(const e of["keydown","pointerdown","pointermove","touchstart","wheel"])addEventListener(e,a,{capture:true,passive:true});})();</script>`;
      const html = body.toString("utf8");
      body = Buffer.from(html.includes("<head>") ? html.replace("<head>", "<head>" + activityScript) : activityScript + html, "utf8");
    }
    res.writeHead(200, headers);
    res.end(body);
  });

  const readJsonBody = req =>
    new Promise(resolveBody => {
      const chunks = [];
      req.on("data", c => chunks.push(c));
      req.on("end", () => {
        try {
          resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
        } catch {
          resolveBody({});
        }
      });
    });

  const hostServer = createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    if (req.method === "GET" && reqUrl.pathname === "/local-mp/rooms") {
      const mode = reqUrl.searchParams.get("mode") || reqUrl.searchParams.get("bucket") || "";
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(relay.listRooms(mode)));
      return;
    }
    if (req.method === "POST" && reqUrl.pathname === "/local-mp/rooms") {
      const body = await readJsonBody(req);
      const room = relay.createRoom(body);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ code: room.code, roomId: room.id }));
      return;
    }
    if (req.method === "POST" && reqUrl.pathname === "/local-mp/quick-join") {
      try {
        const body = await readJsonBody(req);
        const room = relay.quickJoin(body);
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ code: room.code, roomId: room.id }));
      } catch (e) {
        res.writeHead(404, { "Content-Type": "application/json" }).end(JSON.stringify({ error: e.message }));
      }
      return;
    }
    if (req.method === "POST" && reqUrl.pathname === "/local-mp/latency") {
      const body = await readJsonBody(req);
      relay.setLatency(body.ms);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "POST" && reqUrl.pathname === "/local-mp/drop-host") {
      const body = await readJsonBody(req);
      const dropped = relay.dropHost(body.code);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ dropped }));
      return;
    }
    const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" };
    if (useAdvanced) {
      headers["Cross-Origin-Opener-Policy"] = "same-origin";
      headers["Cross-Origin-Embedder-Policy"] = "require-corp";
    }
    const gamesOrigin = `http://127.0.0.1:${gamesPort}`;
    const gamePath = `${useAdvanced ? "/preview/x/dev/" : "/preview/b/dev/"}${entry}`;
    res.writeHead(200, headers).end(renderEmulatorHtml({ gamesOrigin, gamePath, initialPlayers: players, advanced: useAdvanced }));
  });

  hostServer.on("upgrade", (req, socket, head) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    if (reqUrl.pathname !== "/local-mp/ws") {
      socket.destroy();
      return;
    }
    const ws = acceptWebSocket(req, socket, head);
    if (ws) relay.attach(ws, reqUrl.searchParams);
  });

  hostPort = await listenOnAvailablePort(hostServer, port, "127.0.0.1");
  try {
    gamesPort = await listenOnAvailablePort(gamesServer, port === 0 ? 0 : hostPort + 1, "127.0.0.1");
  } catch (err) {
    await new Promise(resolveClose => hostServer.close(() => resolveClose()));
    throw err;
  }

  const hostUrl = `http://127.0.0.1:${hostPort}`;
  const gamesUrl = `http://127.0.0.1:${gamesPort}`;
  if (port !== 0 && hostPort !== port) {
    console.log(`Port ${port} is already in use; switched Emulator to port ${hostPort}.`);
  }
  console.log(`Glint Local Emulator running:`);
  console.log(`  Emulator + Room Lab: ${hostUrl}`);
  console.log(`  Isolated Games CDN:  ${gamesUrl} (strict zero-network CSP${useAdvanced ? ", COOP/COEP" : ""})`);
  console.log(`  Serving build dir:   ${gameRoot}`);

  return {
    hostUrl,
    gamesUrl,
    close: () =>
      new Promise(resolveClose => {
        hostServer.close(() => gamesServer.close(() => resolveClose()));
      }),
  };
}
