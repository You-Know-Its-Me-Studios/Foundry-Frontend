import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { installPlaytestAdapter, mapEngineToAdapterId, PLAYTEST_ADAPTERS } from "./adapters.mjs";
import { detectPlaytestProject } from "./detect.mjs";
import {
  formatReportTerminalSummary,
  runPlaytestSession,
  uploadEphemeralReport,
  verifyGameBridge,
} from "./runner.mjs";
import {
  createDefaultIntentMarkdown,
  createDefaultManifest,
  diffReports,
  formatDiffSummary,
  INTENT_FILENAME,
  listLocalRuns,
  loadLocalConfig,
  loadLocalRun,
  loadPlaytestProject,
  MANIFEST_FILENAME,
  PLAYTEST_ENGINES,
  PLAYTEST_MODE_BY_ID,
  PLAYTEST_MODES,
  PLAYTEST_TOOLS,
  PLAYTEST_TRANSPORTS,
  readLastRun,
  RUNTIME_MODES,
  saveLocalConfig,
  savePlaytestProject,
  validateManifest,
} from "./schema.mjs";

const PKG = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));
const PACKAGE_NAME = PKG.name || "@foundry-ykims/foundry";
const PACKAGE_VERSION = PKG.version || "1.3.3";

const BOOLEAN_FLAGS = new Set(["json", "help", "upload", "adapter", "opt-in-training", "dry-run", "yes"]);

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h") {
      flags.help = true;
    } else if (arg.startsWith("--no-")) {
      flags[arg.slice(5)] = false;
    } else if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (!BOOLEAN_FLAGS.has(key) && next !== undefined && !next.startsWith("-")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function createStyler(stream = process.stdout) {
  const noColor =
    (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "") ||
    process.env.TERM === "dumb" ||
    !stream?.isTTY;
  const wrap = (open, close = "\x1b[0m") => text => (noColor ? String(text) : `${open}${text}${close}`);
  return {
    bold: wrap("\x1b[1m"),
    dim: wrap("\x1b[2m"),
    accent: wrap("\x1b[93m"),
    green: wrap("\x1b[32m"),
    cyan: wrap("\x1b[36m"),
    yellow: wrap("\x1b[33m"),
    red: wrap("\x1b[31m"),
    magenta: wrap("\x1b[35m"),
  };
}

function stripAnsi(text) {
  return String(text).replace(/\x1b\[[0-9;]*m/g, "");
}

function countVisualRows(lines, columns) {
  const width = Math.max(20, Number(columns) || 80);
  let total = 0;
  for (const line of lines) {
    total += Math.max(1, Math.ceil(stripAnsi(line).length / width));
  }
  return total;
}

function promptSingleSelect({ title, subtitle, items, initialIndex = 0, stdin, stdout, style }) {
  return new Promise((resolvePrompt, rejectPrompt) => {
    let cursor = Math.max(0, Math.min(items.length - 1, initialIndex));
    let renderedRows = 0;
    const hadRawMode = !!stdin.isRaw;

    const cleanup = () => {
      stdin.off("data", onData);
      if (typeof stdin.setRawMode === "function") {
        try {
          stdin.setRawMode(hadRawMode);
        } catch {
          // ignore
        }
      }
      stdin.pause();
      stdout.write("\x1b[?25h");
    };

    const render = () => {
      if (renderedRows > 0) stdout.write(`\x1b[${renderedRows}A\r\x1b[J`);
      const lines = [style.bold(style.accent(title)), style.dim(subtitle), ""];
      items.forEach((item, idx) => {
        const focused = idx === cursor;
        const pointer = focused ? style.cyan(">") : " ";
        const radio = focused ? style.accent("(*)") : "( )";
        const label = focused ? style.bold(item.label) : item.label;
        const desc = item.description ? `  ${style.dim("- " + item.description)}` : "";
        lines.push(`${pointer} ${radio} ${label}${desc}`);
      });
      lines.push("", style.dim("Up/Down move | Enter confirm | Esc/q cancel"));
      renderedRows = countVisualRows(lines, stdout.columns);
      stdout.write(`${lines.join("\n")}\n`);
    };

    const onData = chunk => {
      const key = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      if (key === "\x03" || key === "q" || key === "Q" || key === "\x1b") {
        cleanup();
        resolvePrompt(null);
        return;
      }
      if (key === "\x1b[A" || key === "\x1bOA" || key === "k") {
        cursor = (cursor - 1 + items.length) % items.length;
        render();
        return;
      }
      if (key === "\x1b[B" || key === "\x1bOB" || key === "j") {
        cursor = (cursor + 1) % items.length;
        render();
        return;
      }
      if (key === "\r" || key === "\n" || key === " ") {
        const picked = items[cursor];
        cleanup();
        resolvePrompt(picked.id);
      }
    };

    try {
      stdout.write("\x1b[?25l");
      if (typeof stdin.setRawMode === "function") stdin.setRawMode(true);
      stdin.resume();
      stdin.on("data", onData);
      render();
    } catch (err) {
      cleanup();
      rejectPrompt(err);
    }
  });
}

function splitCommandLine(input) {
  const parts = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) {
        parts.push(cur);
        cur = "";
      }
    } else {
      cur += ch;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

export function formatPlaytestHelp() {
  return `Foundry Playtester (Player 0) (${PACKAGE_NAME} v${PACKAGE_VERSION})

Interactive terminal (recommended):
  npx ${PACKAGE_NAME} playtest [--dir <path>]

Direct commands:
  foundry playtest init [--dir <path>] [--title <name>] [--engine <engine>] [--build <exe>] [--cmd <cmd>] [--adapter]
  foundry playtest adapter <godot|unity|unreal|generic> [--out <dir>]
  foundry playtest verify [--dir <path>] [--json]
  foundry playtest run [smoke|blind|fun|exploit|full] [--dir <path>] [--endpoint <url>] [--model <name>] [--build <exe>] [--upload] [--opt-in-training] [--json]
  foundry playtest runs [--dir <path>] [--json]
  foundry playtest compare [runA] [runB] [--dir <path>] [--json]
  foundry playtest tools [--json]

Playtest modes:
${PLAYTEST_MODES.map(m => `  ${m.id.padEnd(10)} ${m.label} - ${m.description}`).join("\n")}

Environment variables:
  FOUNDRY_PLAYTEST_ENDPOINT   Local or hosted OpenAI-compatible streaming endpoint (e.g. http://127.0.0.1:8000/v1)
  FOUNDRY_PLAYTEST_MODEL      Model name sent to endpoint (default: ergo-playtest)
  FOUNDRY_PLAYTEST_API_KEY    Optional bearer key for custom model endpoints
  FOUNDRY_API_TOKEN           Optional Foundry token (fdy_...) for saved/claimed reports
  FOUNDRY_API_BASE_URL        Override Foundry API base URL (default: https://api.joinfoundry.xyz)
`;
}

function formatTerminalCommandsHelp(style) {
  const rows = [
    ["/init", "Guided setup for foundry.playtest.json, PLAYTEST.md, build path & adapter"],
    ["/build <path|cmd>", "Set your built game (.exe / binary) or launch command"],
    ["/adapter [engine]", "Drop the playtest adapter for godot, unity, unreal, or generic"],
    ["/config [k v]", "Inspect or update manifest fields (title, engine, mode, transport, driver)"],
    ["/intent", "View or edit PLAYTEST.md (core fantasy, loop, known incomplete, questions)"],
    ["/endpoint <url> [m]", "Set streaming model endpoint (local vLLM/llama.cpp/Ollama or Foundry)"],
    ["/verify", "Launch/connect to your game, test handshake + initial state snapshot"],
    ["/run [mode]", "Pick & run a playtest mode (smoke|blind|fun|exploit|full), streams live"],
    ["/runs", "List saved local Player 0 runs in .foundry/playtests/"],
    ["/compare [a] [b]", "Diff the latest run against the previous run (or two report IDs)"],
    ["/upload [runId]", "Upload a local report to Foundry's 24h ephemeral viewer"],
    ["/training [on|off]", "Toggle voluntary anonymized training data opt-in (off by default)"],
    ["/status", "Show current project, build, endpoint, and last run status"],
    ["/exit", "Leave the interactive playtester terminal"],
  ];
  return [
    style.bold("Interactive commands:"),
    ...rows.map(([cmd, desc]) => `  ${style.cyan(cmd.padEnd(20))} ${style.dim(desc)}`),
  ].join("\n");
}

function renderStatusHeader(dir, style) {
  let project;
  try {
    project = loadPlaytestProject(dir);
  } catch (err) {
    return `${style.bold(style.accent("Foundry Playtester"))} ${style.dim(`(${PACKAGE_NAME} v${PACKAGE_VERSION})`)}\n${style.red(`Manifest error: ${err.message}`)}`;
  }
  const cfg = loadLocalConfig(dir);
  const lastRun = readLastRun(dir);
  const detected = detectPlaytestProject(dir);
  const m = project.manifest;
  const target = m?.runtime?.build_path || m?.runtime?.launch_cmd || detected.buildPath || detected.launchCmd || "(not set - use /build)";
  const endpointLabel = cfg.endpoint ? `${cfg.endpoint} (${cfg.model})` : "not set (smoke mode ready; set via /endpoint)";

  const detectedInfo = detected.detected
    ? `${style.bold(detected.title)} [${detected.engine} · ${detected.engineDetail}]${
        detected.buildCandidates.length > 0 ? ` · ${detected.buildCandidates.length} build(s) found` : ""
      }${detected.actions.length > 0 ? ` · ${detected.actions.length} input action(s)` : ""}`
    : `${detected.title} [custom]`;

  const lines = [
    `${style.bold(style.accent("Foundry Playtester"))} ${style.dim(`Player 0 Interactive Terminal · ${PACKAGE_NAME} v${PACKAGE_VERSION}`)}`,
    style.dim("------------------------------------------------------------------------"),
    `  Workspace:  ${resolve(dir)}`,
    ...(m
      ? [`  Game:       ${style.bold(m.game.title)} [${m.game.engine || "custom"} · ${m.runtime.transport}/${m.runtime.mode}]`]
      : [
          `  Detected:   ${detectedInfo}`,
          `  Status:     ${style.yellow("not initialized (run /init or /init -y to accept detected defaults)")}`,
        ]),
    `  Build/Cmd:  ${target}`,
    `  Intent MD:  ${project.intentMd.trim() ? `${m?.intent_file || INTENT_FILENAME} (loaded)` : style.dim("none (run /intent)")}`,
    `  Model URL:  ${endpointLabel}`,
    `  Training:   ${cfg.optInTraining ? style.accent("opt-in ON (voluntary)") : style.dim("OFF (private)")}${lastRun ? `  |  Last run: ${style.cyan(lastRun.report_id)}` : ""}`,
    style.dim("------------------------------------------------------------------------"),
    style.dim("Type /help for commands, /init to set up a game, /verify to test bridge, /run to playtest."),
  ];
  return lines.join("\n");
}

function createStreamEventPrinter(style, stdout, logger) {
  let inStreamLine = false;
  const endLine = () => {
    if (inStreamLine) {
      stdout.write("\n");
      inStreamLine = false;
    }
  };
  return ev => {
    if (ev.type === "status") {
      endLine();
      logger(style.dim(`[playtest] ${ev.message}`));
    } else if (ev.type === "handshake") {
      endLine();
      logger(style.accent(`[connected] ${ev.handshake.game_title} (protocol v${ev.handshake.protocol_version}, mode=${ev.handshake.runtime_mode})`));
    } else if (ev.type === "phase") {
      endLine();
      logger(`\n${style.bold(style.cyan(`== ${ev.message} ==`))}`);
    } else if (ev.type === "baseline_complete") {
      endLine();
      const b = ev.baseline;
      logger(
        style.dim(
          `[baseline] ${b.runs} runs, ${b.totalSteps} steps, avg_score=${b.avgScore}, softlocks=${b.softlocks}, dead_time=${Math.round(b.deadTimePct * 100)}%`,
        ),
      );
    } else if (ev.type === "reasoning") {
      stdout.write(style.dim(ev.delta));
      inStreamLine = true;
    } else if (ev.type === "content") {
      stdout.write(ev.delta);
      inStreamLine = true;
    } else if (ev.type === "tool_call") {
      endLine();
      logger(style.cyan(`  -> ${ev.name}(${JSON.stringify(ev.args)})`));
    } else if (ev.type === "observation") {
      endLine();
      const o = ev.observation;
      const color = o.severity === "positive" ? style.green : o.severity === "blocker" || o.severity === "high" ? style.red : style.accent;
      logger(color(`  [${o.kind}/${o.severity} @ ${o.run_id} t=${o.turn_or_tick}] ${o.summary}`));
    } else if (ev.type === "game_log" && ev.stream === "stderr") {
      endLine();
      logger(style.red(`  [game stderr] ${ev.line}`));
    } else if (ev.type === "complete") {
      endLine();
    }
  };
}

export async function startPlaytestTerminal({
  dir = process.cwd(),
  stdin = process.stdin,
  stdout = process.stdout,
  logger = console.log,
  driverFactory,
  streamFn,
} = {}) {
  const workDir = resolve(dir);
  const style = createStyler(stdout);

  if (!stdin?.isTTY || !stdout?.isTTY) {
    logger(formatPlaytestHelp());
    return { ok: true, nonInteractive: true };
  }

  logger("");
  logger(renderStatusHeader(workDir, style));
  logger("");

  const rl = createInterface({
    input: stdin,
    output: stdout,
    completer: line => {
      const cmds = [
        "/init",
        "/build",
        "/adapter",
        "/config",
        "/intent",
        "/endpoint",
        "/verify",
        "/run",
        "/runs",
        "/compare",
        "/upload",
        "/training",
        "/status",
        "/help",
        "/exit",
      ];
      const hits = cmds.filter(c => c.startsWith(line));
      return [hits.length ? hits : cmds, line];
    },
  });

  const lineQueue = [];
  let lineResolver = null;
  let closed = false;

  rl.on("line", l => {
    if (lineResolver) {
      const resolveNext = lineResolver;
      lineResolver = null;
      resolveNext(l);
    } else {
      lineQueue.push(l);
    }
  });

  rl.on("close", () => {
    closed = true;
    if (lineResolver) {
      const resolveNext = lineResolver;
      lineResolver = null;
      resolveNext(null);
    }
  });

  const readLine = promptText => {
    if (lineQueue.length > 0) {
      return Promise.resolve(lineQueue.shift());
    }
    if (closed) {
      return Promise.resolve(null);
    }
    rl.setPrompt(promptText);
    rl.prompt();
    return new Promise(res => {
      lineResolver = res;
    });
  };

  const ask = async (promptText, fallback = "") => {
    const suffix = fallback ? ` [${fallback}]` : "";
    const raw = await readLine(`${promptText}${suffix}: `);
    if (raw === null) return fallback;
    return raw.trim() || fallback;
  };

  try {
    while (true) {
      const line = await readLine(`${style.accent("foundry playtest")}${style.cyan(">")} `);
      if (line === null) break;
      const trimmed = line.trim();
      if (!trimmed) continue;

      const tokens = splitCommandLine(trimmed);
      const rawCmd = tokens[0].startsWith("/") ? tokens[0].slice(1).toLowerCase() : tokens[0].toLowerCase();
      const args = tokens.slice(1);

      if (rawCmd === "exit" || rawCmd === "quit" || rawCmd === "q") {
        logger(style.dim("Closed Foundry Playtester terminal."));
        break;
      }

      if (rawCmd === "help" || rawCmd === "?") {
        logger("");
        logger(formatTerminalCommandsHelp(style));
        logger("");
        continue;
      }

      if (rawCmd === "status") {
        logger("");
        logger(renderStatusHeader(workDir, style));
        logger("");
        continue;
      }

      if (rawCmd === "init") {
        logger("");
        logger(style.bold(style.accent("Initialize Foundry Playtest Project")));
        const existing = loadPlaytestProject(workDir);
        const cur = existing.manifest;
        const detected = detectPlaytestProject(workDir);
        const autoAccept = args.includes("--yes") || args.includes("-y");

        if (detected.detected) {
          logger(
            style.cyan(
              `Auto-detected: ${detected.title} (${detected.engine} via ${detected.engineDetail})` +
                (detected.buildCandidates.length > 0 ? ` | build: ${detected.buildCandidates[0]}` : "") +
                (detected.actions.length > 0 ? ` | ${detected.actions.length} input actions` : ""),
            ),
          );
        }

        const defaultTitle = cur?.game?.title || detected.title;
        const defaultEngine = cur?.game?.engine || detected.engine;
        const defaultBuild = cur?.runtime?.build_path || cur?.runtime?.launch_cmd || detected.buildPath || detected.launchCmd || "";
        const defaultRuntimeMode = cur?.runtime?.mode || detected.runtimeMode || "step_realtime";
        const defaultTransport = cur?.runtime?.transport || detected.transport || "ws_server";

        const title = autoAccept ? defaultTitle : await ask("Game title", defaultTitle);
        const engine = autoAccept ? defaultEngine : await ask(`Engine (${PLAYTEST_ENGINES.join("|")})`, defaultEngine);
        const buildInput = autoAccept
          ? defaultBuild
          : await ask(
              "Built game path (.exe/binary) or launch command (leave blank if connecting manually)",
              defaultBuild,
            );
        const runtimeMode = autoAccept
          ? defaultRuntimeMode
          : await ask(`Runtime mode (${RUNTIME_MODES.join("|")})`, defaultRuntimeMode);
        const transport = autoAccept
          ? defaultTransport
          : await ask(`Bridge transport (${PLAYTEST_TRANSPORTS.join("|")})`, defaultTransport);

        const looksLikeCommand = buildInput.includes(" ") && !existsSync(resolve(workDir, buildInput));
        const finalEngine = PLAYTEST_ENGINES.includes(engine) ? engine : "custom";
        const manifest = createDefaultManifest({
          dir: workDir,
          title,
          version: cur?.game?.version || detected.version || "0.1.0",
          engine: finalEngine,
          genres: cur?.game?.genres || (detected.genres?.length ? detected.genres : undefined),
          runtimeMode: RUNTIME_MODES.includes(runtimeMode) ? runtimeMode : "step_realtime",
          transport: PLAYTEST_TRANSPORTS.includes(transport) ? transport : "ws_server",
          buildPath: looksLikeCommand ? "" : buildInput,
          launchCmd: looksLikeCommand ? buildInput : "",
          actions: cur?.actions?.length ? cur.actions : detected.actions.length ? detected.actions : undefined,
        });

        const fantasy = autoAccept ? "" : await ask("Core fantasy / intended feel", "");
        const coreLoop = autoAccept ? "" : await ask("Intended core loop", "");
        const intentMd =
          existing.intentMd.trim() && !fantasy && !coreLoop
            ? existing.intentMd
            : createDefaultIntentMarkdown(title, {
                ...(fantasy ? { fantasy } : {}),
                ...(coreLoop ? { coreLoop } : {}),
              });

        const saved = savePlaytestProject(workDir, manifest, intentMd);
        logger(style.accent(`Saved ${saved.manifestPath} and ${saved.intentPath}`));

        const adapterId = mapEngineToAdapterId(manifest.game.engine);
        const preferredSubdir =
          finalEngine === detected.engine && detected.adapterOutSubdir
            ? detected.adapterOutSubdir
            : PLAYTEST_ADAPTERS[adapterId].defaultOutSubdir;
        const dropAdapter = autoAccept
          ? "y"
          : await ask(`Drop ${PLAYTEST_ADAPTERS[adapterId].label} adapter into ${preferredSubdir}? (y/n)`, "y");
        if (dropAdapter.toLowerCase().startsWith("y")) {
          const outDir = join(workDir, preferredSubdir);
          const installed = installPlaytestAdapter(adapterId, outDir);
          logger(style.accent(`Installed ${installed.label} -> ${installed.destination} (${installed.files.join(", ")})`));
          for (const step of installed.instructions) logger(style.dim(`  - ${step}`));
        }
        logger("");
        continue;
      }

      if (rawCmd === "build") {
        const project = loadPlaytestProject(workDir);
        const manifest = project.manifest || createDefaultManifest({ dir: workDir });
        const value = args.join(" ").trim() || (await ask("Built game path (.exe/binary) or launch command", manifest.runtime.build_path || manifest.runtime.launch_cmd || ""));
        if (!value) {
          logger(style.yellow("No build path entered."));
          continue;
        }
        const looksLikeCmd = value.includes(" ") && !existsSync(resolve(workDir, value));
        manifest.runtime.build_path = looksLikeCmd ? "" : value;
        manifest.runtime.launch_cmd = looksLikeCmd ? value : "";
        savePlaytestProject(workDir, manifest);
        logger(style.accent(`Updated ${MANIFEST_FILENAME}: ${looksLikeCmd ? `launch_cmd="${value}"` : `build_path="${value}"`}`));
        continue;
      }

      if (rawCmd === "adapter") {
        const project = loadPlaytestProject(workDir);
        const detected = detectPlaytestProject(workDir);
        const targetEngine = args[0] || project.manifest?.game?.engine || detected.engine || "generic";
        const adapterId = PLAYTEST_ADAPTERS[targetEngine] ? targetEngine : mapEngineToAdapterId(targetEngine);
        const defaultSubdir =
          adapterId === mapEngineToAdapterId(detected.engine) && detected.adapterOutSubdir
            ? detected.adapterOutSubdir
            : PLAYTEST_ADAPTERS[adapterId].defaultOutSubdir;
        const outDir = args[1] ? resolve(workDir, args[1]) : join(workDir, defaultSubdir);
        const installed = installPlaytestAdapter(adapterId, outDir);
        logger(style.accent(`Installed ${installed.label} -> ${installed.destination}`));
        logger(style.dim(`Files: ${installed.files.join(", ")}`));
        for (const step of installed.instructions) logger(style.dim(`  - ${step}`));
        continue;
      }

      if (rawCmd === "config") {
        const project = loadPlaytestProject(workDir);
        if (!project.exists) {
          logger(style.yellow(`No ${MANIFEST_FILENAME} found. Run /init first.`));
          continue;
        }
        if (args.length >= 2) {
          const [key, ...valParts] = args;
          const val = valParts.join(" ").trim();
          const m = project.manifest;
          if (key === "title") m.game.title = val;
          else if (key === "version") m.game.version = val;
          else if (key === "engine") m.game.engine = val;
          else if (key === "mode") m.runtime.mode = val;
          else if (key === "transport") m.runtime.transport = val;
          else if (key === "driver") m.runtime.driver = val;
          else if (key === "endpoint") m.runtime.endpoint = val;
          else if (key === "action" && valParts[0] === "add" && valParts[1]) {
            m.actions.push({ name: valParts[1], description: valParts.slice(2).join(" ") || valParts[1], params: {}, baseline_policy: "explore" });
          } else {
            logger(style.yellow(`Unknown config key "${key}". Try: title, version, engine, mode, transport, driver, endpoint, action add <name> <desc>`));
            continue;
          }
          savePlaytestProject(workDir, m);
          logger(style.accent(`Updated ${MANIFEST_FILENAME}.`));
        } else {
          const check = validateManifest(project.manifest);
          logger(JSON.stringify(project.manifest, null, 2));
          if (!check.ok) logger(style.red(`Validation errors: ${check.errors.join("; ")}`));
          if (check.warnings.length) logger(style.yellow(`Warnings: ${check.warnings.join("; ")}`));
        }
        continue;
      }

      if (rawCmd === "intent") {
        const project = loadPlaytestProject(workDir);
        const title = project.manifest?.game?.title || "My Game";
        if (args[0] === "show" && project.intentMd.trim()) {
          logger(project.intentMd);
          continue;
        }
        const fantasy = await ask("Core Fantasy & Vibe", "");
        const coreLoop = await ask("Intended Core Loop", "");
        const audience = await ask("Target Audience", "");
        const knownIncomplete = await ask("Known Incomplete (do not flag)", "");
        const questions = await ask("Specific Creator Questions", "");
        const md = createDefaultIntentMarkdown(title, {
          ...(fantasy ? { fantasy } : {}),
          ...(coreLoop ? { coreLoop } : {}),
          ...(audience ? { audience } : {}),
          ...(knownIncomplete ? { knownIncomplete } : {}),
          ...(questions ? { questions } : {}),
        });
        const manifest = project.manifest || createDefaultManifest({ dir: workDir, title });
        const saved = savePlaytestProject(workDir, manifest, md);
        logger(style.accent(`Updated ${saved.intentPath}`));
        continue;
      }

      if (rawCmd === "endpoint") {
        const cfg = loadLocalConfig(workDir);
        if (args.length === 0) {
          logger(`Model endpoint: ${cfg.endpoint || "(not set)"} | model: ${cfg.model}`);
          logger(style.dim("Set with: /endpoint http://127.0.0.1:8000/v1 [model-name]"));
          continue;
        }
        const endpoint = args[0] === "clear" ? "" : args[0];
        const model = args[1] || cfg.model;
        const saved = saveLocalConfig(workDir, { endpoint, model });
        logger(style.accent(`Saved endpoint config (${saved.config.endpoint || "cleared"}, model=${saved.config.model})`));
        continue;
      }

      if (rawCmd === "training") {
        const cfg = loadLocalConfig(workDir);
        if (args[0] === "on" || args[0] === "true") {
          saveLocalConfig(workDir, { optInTraining: true });
          logger(style.accent("Voluntary training data opt-in is ON. Anonymized play traces & your report feedback may be shared to improve Foundry's Player 0 fun model."));
        } else if (args[0] === "off" || args[0] === "false") {
          saveLocalConfig(workDir, { optInTraining: false });
          logger(style.dim("Voluntary training data opt-in is OFF. Your playtests remain private."));
        } else {
          logger(`Voluntary training data opt-in: ${cfg.optInTraining ? "ON" : "OFF"}`);
          logger(style.dim("Toggle with `/training on` or `/training off` to help train Foundry's Player 0 fun model."));
        }
        continue;
      }

      if (rawCmd === "verify") {
        const project = loadPlaytestProject(workDir);
        if (!project.exists) {
          logger(style.yellow(`No ${MANIFEST_FILENAME} found. Run /init first.`));
          continue;
        }
        logger(style.dim("Verifying game adapter handshake and initial state..."));
        const res = await verifyGameBridge(project.manifest, { cwd: workDir, driverFactory });
        if (res.ok) {
          logger(style.accent(`Bridge OK in ${res.durationMs}ms: ${res.handshake.game_title} (protocol v${res.handshake.protocol_version}, mode=${res.handshake.runtime_mode})`));
          logger(style.dim(`Initial observation: ${JSON.stringify(res.observation).slice(0, 320)}`));
        } else {
          logger(style.red(`Bridge verification failed: ${res.error || res.validation?.errors?.join("; ")}`));
        }
        continue;
      }

      if (rawCmd === "run") {
        const project = loadPlaytestProject(workDir);
        if (!project.exists) {
          logger(style.yellow(`No ${MANIFEST_FILENAME} found. Run /init first.`));
          continue;
        }
        let chosenMode = args.find(a => !a.startsWith("-")) || "";
        const wantUpload = args.includes("--upload");
        if (!chosenMode) {
          rl.pause();
          chosenMode = await promptSingleSelect({
            title: "Choose Player 0 playtest mode",
            subtitle: "Smoke works immediately without a model; AI modes stream from your configured endpoint.",
            items: PLAYTEST_MODES.map(m => ({ id: m.id, label: `${m.id} (${m.label})`, description: m.description })),
            stdin,
            stdout,
            style,
          });
          rl.resume();
          if (!chosenMode) {
            logger(style.dim("Run cancelled."));
            continue;
          }
        }
        const cfg = loadLocalConfig(workDir);
        try {
          const result = await runPlaytestSession({
            dir: workDir,
            manifest: project.manifest,
            intentMd: project.intentMd,
            mode: chosenMode,
            endpoint: cfg.endpoint,
            model: cfg.model,
            apiKey: process.env.FOUNDRY_PLAYTEST_API_KEY || "",
            apiBaseUrl: cfg.apiBaseUrl,
            upload: wantUpload,
            optInTraining: cfg.optInTraining,
            driverFactory,
            streamFn,
            onEvent: createStreamEventPrinter(style, stdout, logger),
          });
          logger("");
          logger(formatReportTerminalSummary(result.report, { reportPath: result.saved.reportPath, uploadMeta: result.uploadMeta }));
          logger("");
        } catch (err) {
          logger(style.red(`Playtest failed: ${err instanceof Error ? err.message : String(err)}`));
        }
        continue;
      }

      if (rawCmd === "runs") {
        const runs = listLocalRuns(workDir);
        if (runs.length === 0) {
          logger(style.dim("No local playtest runs saved yet. Use /run to start one."));
          continue;
        }
        logger(style.bold(`Saved local runs (${runs.length}):`));
        for (const r of runs.slice(0, 15)) {
          const score = r.fun_score !== null ? ` fun=${r.fun_score}/10` : "";
          logger(`  ${style.cyan(r.report_id)}  [${r.mode}]${score}  findings=${r.findings_count}${r.git_sha ? `  git=${r.git_sha}` : ""}  ${style.dim(r.created_at)}`);
        }
        continue;
      }

      if (rawCmd === "compare") {
        const runs = listLocalRuns(workDir);
        const idA = args[0] || runs[1]?.report_id;
        const idB = args[1] || runs[0]?.report_id;
        if (!idA || !idB) {
          logger(style.yellow("Need at least two saved runs to compare (or pass `/compare <runA> <runB>`)."));
          continue;
        }
        try {
          const repA = loadLocalRun(workDir, idA);
          const repB = loadLocalRun(workDir, idB);
          logger("");
          logger(formatDiffSummary(diffReports(repA, repB)));
          logger("");
        } catch (err) {
          logger(style.red(err instanceof Error ? err.message : String(err)));
        }
        continue;
      }

      if (rawCmd === "upload") {
        const cfg = loadLocalConfig(workDir);
        const targetId = args[0] || readLastRun(workDir)?.report_id;
        if (!targetId) {
          logger(style.yellow("No saved run found to upload. Run /run first."));
          continue;
        }
        try {
          const report = loadLocalRun(workDir, targetId);
          const up = await uploadEphemeralReport(report, {
            apiBaseUrl: cfg.apiBaseUrl,
            parentReportId: report.meta?.parent_report_id || null,
          });
          if (up.ok) {
            logger(style.accent(`Uploaded 24h ephemeral report: ${up.view_url || up.report_id}`));
            if (up.claim_url) logger(style.cyan(`Claim & save permanently: ${up.claim_url}`));
          } else {
            logger(style.red(`Upload failed: ${up.error}`));
          }
        } catch (err) {
          logger(style.red(err instanceof Error ? err.message : String(err)));
        }
        continue;
      }

      logger(style.yellow(`Unknown command "${trimmed}". Type /help to see available commands.`));
    }
  } finally {
    rl.close();
  }

  return { ok: true };
}

export async function playtestMain(argv = [], io = {}) {
  const { positional, flags } = parseFlags(argv);
  const sub = positional[0];
  const dir = resolve(typeof flags.dir === "string" ? flags.dir : process.cwd());
  const logger = io.logger || console.log;

  if (flags.help || sub === "help") {
    logger(formatPlaytestHelp());
    return;
  }

  // Bare `foundry playtest` launches the interactive terminal
  if (!sub) {
    await startPlaytestTerminal({
      dir,
      stdin: io.stdin || process.stdin,
      stdout: io.stdout || process.stdout,
      logger,
      driverFactory: io.driverFactory,
      streamFn: io.streamFn,
    });
    return;
  }

  if (sub === "tools") {
    logger(JSON.stringify(PLAYTEST_TOOLS, null, 2));
    return;
  }

  if (sub === "init") {
    const detected = detectPlaytestProject(dir);
    const engine = typeof flags.engine === "string" ? flags.engine : detected.engine;
    const manifest = createDefaultManifest({
      dir,
      title: typeof flags.title === "string" ? flags.title : detected.title,
      version: detected.version,
      engine,
      genres: detected.genres?.length ? detected.genres : undefined,
      runtimeMode: typeof flags.mode === "string" ? flags.mode : detected.runtimeMode,
      transport: typeof flags.transport === "string" ? flags.transport : detected.transport,
      buildPath: typeof flags.build === "string" ? flags.build : detected.buildPath,
      launchCmd: typeof flags.cmd === "string" ? flags.cmd : detected.launchCmd,
      actions: detected.actions.length ? detected.actions : undefined,
    });
    const intentMd = createDefaultIntentMarkdown(manifest.game.title);
    const saved = savePlaytestProject(dir, manifest, intentMd);
    let adapterResult = null;
    if (flags.adapter) {
      const adapterId = mapEngineToAdapterId(manifest.game.engine);
      const outSubdir =
        engine === detected.engine && detected.adapterOutSubdir
          ? detected.adapterOutSubdir
          : PLAYTEST_ADAPTERS[adapterId].defaultOutSubdir;
      adapterResult = installPlaytestAdapter(adapterId, join(dir, outSubdir));
    }
    if (flags.json) {
      logger(JSON.stringify({ ok: true, detected, ...saved, adapter: adapterResult }, null, 2));
    } else {
      logger(`Initialized Foundry Playtester in ${dir}`);
      if (detected.detected) logger(`  Detected: ${detected.title} [${detected.engine} · ${detected.engineDetail}]`);
      logger(`  Manifest: ${saved.manifestPath}`);
      logger(`  Intent:   ${saved.intentPath}`);
      if (adapterResult) logger(`  Adapter:  ${adapterResult.destination} (${adapterResult.files.join(", ")})`);
      logger(`Next: run "npx ${PACKAGE_NAME} playtest" to open the interactive terminal.`);
    }
    return;
  }

  if (sub === "adapter") {
    const detected = detectPlaytestProject(dir);
    const engineArg = positional[1] || detected.engine || "generic";
    const adapterId = PLAYTEST_ADAPTERS[engineArg] ? engineArg : mapEngineToAdapterId(engineArg);
    const defaultSubdir =
      adapterId === mapEngineToAdapterId(detected.engine) && detected.adapterOutSubdir
        ? detected.adapterOutSubdir
        : PLAYTEST_ADAPTERS[adapterId].defaultOutSubdir;
    const outDir = typeof flags.out === "string" ? resolve(dir, flags.out) : join(dir, defaultSubdir);
    const installed = installPlaytestAdapter(adapterId, outDir);
    if (flags.json) {
      logger(JSON.stringify({ ok: true, ...installed }, null, 2));
    } else {
      logger(`Installed ${installed.label} -> ${installed.destination}`);
      logger(`Files: ${installed.files.join(", ")}`);
      for (const step of installed.instructions) logger(`  - ${step}`);
    }
    return;
  }

  if (sub === "verify") {
    const project = loadPlaytestProject(dir);
    if (!project.exists) {
      throw new Error(`No ${MANIFEST_FILENAME} found in ${dir}. Run "foundry playtest init" first.`);
    }
    const res = await verifyGameBridge(project.manifest, { cwd: dir, driverFactory: io.driverFactory });
    if (flags.json) {
      logger(JSON.stringify(res, null, 2));
    } else if (res.ok) {
      logger(`Bridge OK (${res.durationMs}ms): ${res.handshake.game_title} [protocol v${res.handshake.protocol_version}]`);
    } else {
      logger(`Bridge verification failed: ${res.error || res.validation?.errors?.join("; ")}`);
    }
    if (!res.ok) process.exitCode = 1;
    return;
  }

  if (sub === "run") {
    const mode = positional[1] || "smoke";
    if (!PLAYTEST_MODE_BY_ID.has(mode)) {
      throw new Error(`Unknown playtest mode "${mode}". Expected: ${PLAYTEST_MODES.map(m => m.id).join(", ")}`);
    }
    const project = loadPlaytestProject(dir);
    if (!project.exists) {
      throw new Error(`No ${MANIFEST_FILENAME} found in ${dir}. Run "foundry playtest init" first.`);
    }
    const manifest = structuredClone(project.manifest);
    if (typeof flags.build === "string" && flags.build.trim()) {
      manifest.runtime.build_path = flags.build.trim();
      manifest.runtime.launch_cmd = "";
    }
    const cfg = loadLocalConfig(dir);
    const style = createStyler(io.stdout || process.stdout);
    const result = await runPlaytestSession({
      dir,
      manifest,
      intentMd: project.intentMd,
      mode,
      endpoint: typeof flags.endpoint === "string" ? flags.endpoint : cfg.endpoint,
      model: typeof flags.model === "string" ? flags.model : cfg.model,
      apiKey: process.env.FOUNDRY_PLAYTEST_API_KEY || "",
      apiBaseUrl: typeof flags["api-base"] === "string" ? flags["api-base"] : cfg.apiBaseUrl,
      upload: !!flags.upload,
      optInTraining: flags["opt-in-training"] !== undefined ? !!flags["opt-in-training"] : cfg.optInTraining,
      driverFactory: io.driverFactory,
      streamFn: io.streamFn,
      onEvent: flags.json ? () => {} : createStreamEventPrinter(style, io.stdout || process.stdout, logger),
    });

    if (flags.json) {
      logger(JSON.stringify({ ok: true, report: result.report, saved: result.saved, uploadMeta: result.uploadMeta }, null, 2));
    } else {
      logger("");
      logger(formatReportTerminalSummary(result.report, { reportPath: result.saved.reportPath, uploadMeta: result.uploadMeta }));
    }
    return;
  }

  if (sub === "runs") {
    const runs = listLocalRuns(dir);
    if (flags.json) {
      logger(JSON.stringify({ ok: true, runs }, null, 2));
    } else if (runs.length === 0) {
      logger("No local playtest runs found.");
    } else {
      for (const r of runs) {
        logger(`${r.report_id}  [${r.mode}]  findings=${r.findings_count}${r.fun_score !== null ? `  fun=${r.fun_score}/10` : ""}  ${r.created_at}`);
      }
    }
    return;
  }

  if (sub === "compare") {
    const runs = listLocalRuns(dir);
    const idA = positional[1] || runs[1]?.report_id;
    const idB = positional[2] || runs[0]?.report_id;
    if (!idA || !idB) {
      throw new Error("Provide two report IDs/paths or run at least two playtests first.");
    }
    const diff = diffReports(loadLocalRun(dir, idA), loadLocalRun(dir, idB));
    if (flags.json) {
      logger(JSON.stringify(diff, null, 2));
    } else {
      logger(formatDiffSummary(diff));
    }
    return;
  }

  throw new Error(`Unknown playtest subcommand "${sub}". Run "foundry playtest --help" for usage.`);
}
