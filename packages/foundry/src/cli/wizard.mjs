import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { initProject, TEMPLATES } from "./init.mjs";
import { formatMcpOutput, writeMcpConfig } from "./mcp.mjs";
import { detectPlaytestProject } from "./playtest/detect.mjs";
import {
  createDefaultIntentMarkdown,
  createDefaultManifest,
  MANIFEST_FILENAME,
  savePlaytestProject,
} from "./playtest/schema.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PKG = JSON.parse(readFileSync(join(PKG_ROOT, "package.json"), "utf8"));
const PACKAGE_NAME = PKG.name || "@foundry-ykims/foundry";
const PACKAGE_VERSION = PKG.version || "1.3.3";

export const WIZARD_MODULES = Object.freeze([
  Object.freeze({
    id: "glint",
    name: "Glint SDK & CLI",
    description: "Browser game runtime (< 7 KB), Local Emulator, validator & Glint Studio publisher",
    defaultSelected: true,
    disabled: false,
  }),
  Object.freeze({
    id: "mcp",
    name: "Foundry MCP Server",
    description: "Configure AI coding agent access (api.joinfoundry.xyz/mcp)",
    defaultSelected: false,
    disabled: false,
  }),
  Object.freeze({
    id: "playtest",
    name: "Foundry Playtester (Player 0)",
    description: "Interactive CLI playtester, engine adapters & 24h Foundry reports",
    defaultSelected: false,
    disabled: false,
  }),
  Object.freeze({
    id: "courses",
    name: "Courses & Learning",
    description: "Coming soon",
    badge: "coming soon",
    defaultSelected: false,
    disabled: true,
  }),
  Object.freeze({
    id: "marketplace",
    name: "Marketplace & License API",
    description: "Coming soon",
    badge: "coming soon",
    defaultSelected: false,
    disabled: true,
  }),
]);

export const WIZARD_SCOPES = Object.freeze([
  Object.freeze({
    id: "local",
    label: "This project (local)",
    description: "Install into current folder (npm install or standalone ./glint.js + optional .mcp.json)",
    requiresModule: null,
  }),
  Object.freeze({
    id: "global",
    label: "Globally (system-wide)",
    description: "Run npm install --global @foundry-ykims/foundry@latest so foundry & glint work everywhere",
    requiresModule: null,
  }),
  Object.freeze({
    id: "scaffold",
    label: "New Glint game folder",
    description: "Pick an engine starter or adapter and scaffold a ready-to-run game project",
    requiresModule: "glint",
  }),
]);

export const WIZARD_ENGINES = Object.freeze([
  Object.freeze({ id: "vanilla-ts", label: "vanilla-ts", description: "Zero-build HTML5 Canvas + standalone glint.js" }),
  Object.freeze({ id: "phaser", label: "phaser", description: "Phaser 3 + Vite + TypeScript starter" }),
  Object.freeze({ id: "threejs", label: "threejs", description: "Three.js 3D WebGL + Vite + TypeScript starter" }),
  Object.freeze({ id: "kaplay", label: "kaplay", description: "KAPLAY 2D + Vite + TypeScript starter" }),
  Object.freeze({ id: "multiplayer-ts", label: "multiplayer-ts", description: "Online multiplayer room relay + binary frames starter" }),
  Object.freeze({ id: "godot", label: "godot", description: "Godot 4.3+ Web export adapter (Glint.gd + shell)" }),
  Object.freeze({ id: "unity", label: "unity", description: "Unity WebGL adapter (Glint.cs + Glint.jslib + template)" }),
]);

const MODULE_BY_ID = new Map(WIZARD_MODULES.map(mod => [mod.id, mod]));
const SCOPE_IDS = new Set(WIZARD_SCOPES.map(scope => scope.id));
const ENGINE_IDS = new Set(Object.keys(TEMPLATES));

function createStyler(stream = process.stdout) {
  const noColor =
    (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "") ||
    process.env.TERM === "dumb" ||
    !stream?.isTTY;
  const wrap = (open, close = "\x1b[0m") => text => (noColor ? String(text) : `${open}${text}${close}`);
  return {
    colorEnabled: !noColor,
    bold: wrap("\x1b[1m"),
    dim: wrap("\x1b[2m"),
    accent: wrap("\x1b[93m"),
    cyan: wrap("\x1b[36m"),
    yellow: wrap("\x1b[33m"),
    red: wrap("\x1b[31m"),
    magenta: wrap("\x1b[35m"),
  };
}

function getDefaultModuleIds() {
  return WIZARD_MODULES.filter(m => m.defaultSelected && !m.disabled).map(m => m.id);
}

function normalizeSelectedList(selected) {
  const raw = selected instanceof Set ? [...selected] : Array.isArray(selected) ? selected : getDefaultModuleIds();
  const allowed = new Set();
  for (const id of raw) {
    const mod = MODULE_BY_ID.get(id);
    if (mod && !mod.disabled) allowed.add(mod.id);
  }
  return WIZARD_MODULES.filter(m => allowed.has(m.id)).map(m => m.id);
}

export function getAvailableScopes(selectedModules) {
  const active = new Set(normalizeSelectedList(selectedModules));
  return WIZARD_SCOPES.filter(scope => !scope.requiresModule || active.has(scope.requiresModule));
}

export function toggleModule(selected, moduleId) {
  const asArray = Array.isArray(selected);
  const current = new Set(normalizeSelectedList(selected));
  const mod = MODULE_BY_ID.get(moduleId);

  if (mod && !mod.disabled) {
    if (current.has(moduleId)) {
      current.delete(moduleId);
    } else {
      current.add(moduleId);
    }
  }

  const ordered = WIZARD_MODULES.filter(m => current.has(m.id)).map(m => m.id);
  return asArray ? ordered : new Set(ordered);
}

export function buildExecutionPlan({
  modules = getDefaultModuleIds(),
  scope = "local",
  cwd = process.cwd(),
  hasPackageJson,
  engine = "vanilla-ts",
  targetDir = "my-glint-game",
  platform = process.platform,
  writeGlobalMcp = false,
} = {}) {
  const selectedModules = normalizeSelectedList(modules);
  if (selectedModules.length === 0) {
    throw new Error("Select at least one enabled module before building an execution plan.");
  }
  if (!SCOPE_IDS.has(scope)) {
    throw new Error(`Unknown install scope "${scope}". Expected one of: ${[...SCOPE_IDS].join(", ")}.`);
  }

  const hasGlint = selectedModules.includes("glint");
  const hasMcp = selectedModules.includes("mcp");
  const hasPlaytest = selectedModules.includes("playtest");
  if (scope === "scaffold" && !hasGlint) {
    throw new Error('The "scaffold" scope requires the "glint" module to be selected.');
  }

  const baseDir = resolve(cwd || process.cwd());
  const pkgJsonExists = typeof hasPackageJson === "boolean" ? hasPackageJson : existsSync(join(baseDir, "package.json"));
  const isWin = platform === "win32";
  const npmCommand = isWin ? "npm.cmd" : "npm";
  const npmShell = isWin;

  const actions = [];
  const nextSteps = [];
  let chosenEngine = null;
  let chosenDir = null;

  if (scope === "local") {
    if (hasGlint) {
      if (pkgJsonExists) {
        actions.push({
          type: "npm",
          command: npmCommand,
          args: ["install", `${PACKAGE_NAME}@latest`],
          cwd: baseDir,
          shell: npmShell,
          description: `Install ${PACKAGE_NAME}@latest into ${baseDir}`,
        });
        nextSteps.push(`Import in JS/TS:  import { Glint } from "${PACKAGE_NAME}/glint";`);
        nextSteps.push(`Preview locally:  npx ${PACKAGE_NAME} glint preview . --players 2`);
        nextSteps.push(`Validate build:   npx ${PACKAGE_NAME} glint validate .`);
      } else {
        const dest = join(baseDir, "glint.js");
        actions.push({
          type: "copy-browser-sdk",
          destination: dest,
          description: `Copy standalone Glint browser runtime (< 7 KB) to ${dest} (no package.json detected)`,
        });
        nextSteps.push('Load in index.html:  <script src="./glint.js"></script>');
        nextSteps.push(`Preview locally:     npx ${PACKAGE_NAME} glint preview .`);
        nextSteps.push(`Validate build:      npx ${PACKAGE_NAME} glint validate .`);
        nextSteps.push(`Using a bundler?     npm init -y && npm install ${PACKAGE_NAME}@latest`);
      }
      const manifestPath = resolveLocalGlintManifestPath(baseDir, pkgJsonExists);
      actions.push({
        type: "write-glint-manifest",
        targetDir: baseDir,
        filePath: manifestPath,
        description: `Create starter glint.json at ${manifestPath} (keeps existing file if present)`,
      });
    }

    if (hasMcp) {
      const mcpPath = join(baseDir, ".mcp.json");
      actions.push({
        type: "write-mcp",
        targetDir: baseDir,
        filePath: mcpPath,
        description: `Write or merge Foundry MCP servers into ${mcpPath}`,
      });
      nextSteps.push("Reload your AI coding agent so it picks up foundry-public and foundry from .mcp.json.");
    }

    if (hasPlaytest) {
      if (pkgJsonExists && !hasGlint) {
        actions.push({
          type: "npm",
          command: npmCommand,
          args: ["install", `${PACKAGE_NAME}@latest`],
          cwd: baseDir,
          shell: npmShell,
          description: `Install ${PACKAGE_NAME}@latest into ${baseDir}`,
        });
      }
      const manifestPath = join(baseDir, MANIFEST_FILENAME);
      actions.push({
        type: "init-playtest",
        targetDir: baseDir,
        filePath: manifestPath,
        engine: "custom",
        description: `Initialize Foundry Playtester manifest & PLAYTEST.md in ${baseDir}`,
      });
      nextSteps.push(`Open interactive playtester:  npx ${PACKAGE_NAME} playtest`);
      nextSteps.push(`Drop engine adapter:          npx ${PACKAGE_NAME} playtest adapter <godot|unity|unreal|generic>`);
    }
  } else if (scope === "global") {
    actions.push({
      type: "npm",
      command: npmCommand,
      args: ["install", "--global", `${PACKAGE_NAME}@latest`],
      cwd: baseDir,
      shell: npmShell,
      description: `Install ${PACKAGE_NAME}@latest globally (adds foundry & glint commands)`,
    });
    nextSteps.push("Run from any folder:  foundry --help  |  glint validate .");
    if (hasPlaytest) {
      nextSteps.push("Launch interactive playtester in any game repo:  foundry playtest");
    }
    if (hasMcp) {
      if (writeGlobalMcp) {
        const mcpPath = join(baseDir, ".mcp.json");
        actions.push({
          type: "write-mcp",
          targetDir: baseDir,
          filePath: mcpPath,
          description: `Write or merge Foundry MCP servers into ${mcpPath}`,
        });
      }
      actions.push({
        type: "print-mcp",
        description: "Print global Foundry MCP configuration snippet and one-line setup commands",
      });
      nextSteps.push("Or add MCP globally in Claude Code: claude mcp add --transport http foundry-public https://api.joinfoundry.xyz/mcp/public");
    }
  } else if (scope === "scaffold") {
    chosenEngine = String(engine || "vanilla-ts").trim() || "vanilla-ts";
    if (!ENGINE_IDS.has(chosenEngine)) {
      throw new Error(`Unknown Glint engine "${chosenEngine}". Available: ${[...ENGINE_IDS].join(", ")}.`);
    }
    chosenDir = String(targetDir || "my-glint-game").trim() || "my-glint-game";
    const destination = resolve(baseDir, chosenDir);
    actions.push({
      type: "scaffold",
      template: chosenEngine,
      targetDir: chosenDir,
      destination,
      description: `Scaffold Glint "${chosenEngine}" project into ${destination}`,
    });
    if (hasMcp) {
      const mcpPath = join(destination, ".mcp.json");
      actions.push({
        type: "write-mcp",
        targetDir: destination,
        filePath: mcpPath,
        description: `Write or merge Foundry MCP servers into ${mcpPath}`,
      });
    }
    if (hasPlaytest) {
      actions.push({
        type: "init-playtest",
        targetDir: destination,
        filePath: join(destination, MANIFEST_FILENAME),
        engine: chosenEngine === "godot" || chosenEngine === "unity" ? chosenEngine : "web",
        description: `Initialize Foundry Playtester manifest & PLAYTEST.md in ${destination}`,
      });
      nextSteps.push(`Playtest scaffolded game:  npx ${PACKAGE_NAME} playtest --dir ${chosenDir}`);
    }
    if (["phaser", "threejs", "kaplay"].includes(chosenEngine)) {
      nextSteps.push(`Install & develop:  cd ${chosenDir} && npm install && npm run dev`);
      nextSteps.push(`Build & validate:   npm run build && npx ${PACKAGE_NAME} glint validate dist`);
    } else if (chosenEngine === "godot" || chosenEngine === "unity") {
      nextSteps.push(`Open ${chosenDir} and follow the printed ${chosenEngine} adapter steps.`);
      nextSteps.push(`Validate export:    npx ${PACKAGE_NAME} glint validate <export-dir>`);
    } else {
      nextSteps.push(`Preview locally:    npx ${PACKAGE_NAME} glint preview ${chosenDir}${chosenEngine === "multiplayer-ts" ? " --players 2" : ""}`);
      nextSteps.push(`Validate build:     npx ${PACKAGE_NAME} glint validate ${chosenDir}`);
    }
  }

  return {
    packageName: PACKAGE_NAME,
    version: PACKAGE_VERSION,
    modules: selectedModules,
    scope,
    cwd: baseDir,
    hasPackageJson: pkgJsonExists,
    engine: chosenEngine,
    targetDir: chosenDir,
    actions,
    nextSteps,
  };
}

function resolveLocalGlintManifestPath(baseDir, pkgJsonExists) {
  const publicManifest = join(baseDir, "public", "glint.json");
  const rootManifest = join(baseDir, "glint.json");
  if (existsSync(publicManifest)) return publicManifest;
  if (existsSync(rootManifest)) return rootManifest;
  if (pkgJsonExists && existsSync(join(baseDir, "public"))) return publicManifest;
  return rootManifest;
}

function createStarterGlintManifest(baseDir) {
  let name = "";
  const indexPath = join(baseDir, "index.html");
  if (existsSync(indexPath)) {
    try {
      const html = readFileSync(indexPath, "utf8");
      const match = html.match(/<title[^>]*>([^<]{1,80})<\/title>/i);
      if (match?.[1]?.trim()) name = match[1].trim();
    } catch {
      // fall through
    }
  }
  let engine = "vanilla";
  let version = "1.0.0";
  const pkgPath = join(baseDir, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      if (!name && typeof pkg.name === "string" && pkg.name.trim()) {
        name = pkg.name.replace(/^@[^/]+\//, "").replace(/[-_]+/g, " ").trim();
      }
      if (typeof pkg.version === "string" && /^\d+\.\d+\.\d+/.test(pkg.version)) {
        version = pkg.version;
      }
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.phaser) engine = "phaser";
      else if (deps.three) engine = "threejs";
      else if (deps.kaplay || deps.kaboom) engine = "kaplay";
      else if (deps["pixi.js"]) engine = "pixijs";
      else if (deps["@babylonjs/core"] || deps.babylonjs) engine = "babylon";
    } catch {
      // fall through
    }
  }
  if (!name) {
    const folder = basename(baseDir).replace(/[-_]+/g, " ").trim();
    name = folder || "My Glint Game";
  }
  return {
    $schema: "https://joinfoundry.xyz/schemas/glint-manifest-v1.json",
    schemaVersion: 1,
    name: name.slice(0, 80),
    version,
    entry: "index.html",
    engine,
    display: {
      orientation: "landscape",
      aspectRatio: "16:9",
      backgroundColor: "#141818",
      fullscreen: true,
    },
    inputs: {
      supported: ["keyboard", "mouse", "gamepad", "touch"],
      primary: "keyboard",
      touchPlayable: true,
    },
    capabilities: {
      threads: false,
      pointerLock: false,
      webgl2: false,
      webgpu: false,
    },
    sdk: {
      features: [],
    },
  };
}

function resolveBrowserSdkBundlePath() {
  const candidates = [
    join(PKG_ROOT, "dist/glint.js"),
    join(PKG_ROOT, "../../public/sdk/glint.js"),
  ];
  const found = candidates.find(p => existsSync(p));
  if (!found) {
    throw new Error(`Could not locate Glint browser bundle (dist/glint.js) inside ${PKG_ROOT}.`);
  }
  return found;
}

export async function executeWizardPlan(plan, { dryRun = false, runner, logger = console.log } = {}) {
  const executed = [];

  if (dryRun) {
    logger(`[dry-run] Planned Foundry setup (${plan.modules.join(", ")} · scope: ${plan.scope}):`);
    for (const [idx, action] of plan.actions.entries()) {
      const detail =
        action.type === "npm"
          ? `${action.command} ${action.args.join(" ")}`
          : action.type === "copy-browser-sdk"
            ? `copy dist/glint.js -> ${action.destination}`
            : action.type === "write-glint-manifest"
              ? `create ${action.filePath} (if missing)`
              : action.type === "write-mcp"
              ? `merge/write ${action.filePath}`
              : action.type === "init-playtest"
                ? `create ${action.filePath} + PLAYTEST.md`
                : action.type === "scaffold"
                  ? `initProject("${action.template}", "${action.destination}")`
                  : action.description;
      logger(`  ${idx + 1}. ${action.description}`);
      logger(`     -> ${detail}`);
    }
    if (plan.nextSteps.length > 0) {
      logger("\nPlanned next steps:");
      for (const step of plan.nextSteps) logger(`  - ${step}`);
    }
    return { ok: true, dryRun: true, executed, plan };
  }

  for (const action of plan.actions) {
    if (action.type === "npm") {
      logger(`\nRunning: ${action.command} ${action.args.join(" ")}`);
      const res = runner
        ? await runner(action)
        : spawnSync(action.command, action.args, {
            cwd: action.cwd,
            stdio: "inherit",
            shell: action.shell,
          });
      const status = typeof res?.status === "number" ? res.status : 0;
      if (res?.error) {
        throw new Error(`Failed to start ${action.command}: ${res.error.message}`);
      }
      if (status !== 0) {
        throw new Error(`Command "${action.command} ${action.args.join(" ")}" exited with code ${status}.`);
      }
      executed.push({ type: action.type, command: action.command, args: action.args, status });
    } else if (action.type === "copy-browser-sdk") {
      const src = resolveBrowserSdkBundlePath();
      const existed = existsSync(action.destination);
      mkdirSync(dirname(action.destination), { recursive: true });
      copyFileSync(src, action.destination);
      logger(`\n${existed ? "Updated" : "Dropped"} standalone Glint browser runtime (< 7 KB) -> ${action.destination}`);
      logger("No package.json was found in this folder, so your plain HTML5 project was left untouched.");
      executed.push({ type: action.type, destination: action.destination, existed });
    } else if (action.type === "write-glint-manifest") {
      if (existsSync(action.filePath)) {
        logger(`\nKept existing ${action.filePath} (already initialized).`);
        executed.push({ type: action.type, filePath: action.filePath, created: false });
      } else {
        const manifest = createStarterGlintManifest(action.targetDir);
        mkdirSync(dirname(action.filePath), { recursive: true });
        writeFileSync(action.filePath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
        logger(`\nCreated Glint manifest -> ${action.filePath} ("${manifest.name}")`);
        executed.push({ type: action.type, filePath: action.filePath, created: true });
      }
    } else if (action.type === "write-mcp") {
      const result = writeMcpConfig(action.targetDir);
      logger(`\n${result.created ? "Created" : "Updated"} ${result.filePath} (merged: ${result.servers.join(", ")}).`);
      executed.push({ type: action.type, filePath: result.filePath, created: result.created });
    } else if (action.type === "print-mcp") {
      logger(`\n${formatMcpOutput({ wrote: false })}`);
      executed.push({ type: action.type });
    } else if (action.type === "init-playtest") {
      if (existsSync(action.filePath)) {
        logger(`\nKept existing ${action.filePath} (already initialized).`);
        executed.push({ type: action.type, filePath: action.filePath, created: false });
      } else {
        const detected = detectPlaytestProject(action.targetDir);
        const manifest = createDefaultManifest({
          dir: action.targetDir,
          title: detected.title,
          version: detected.version,
          engine: action.engine && action.engine !== "custom" ? action.engine : detected.engine,
          genres: detected.genres?.length ? detected.genres : undefined,
          runtimeMode: detected.runtimeMode,
          transport: detected.transport,
          buildPath: detected.buildPath,
          launchCmd: detected.launchCmd,
          actions: detected.actions.length ? detected.actions : undefined,
        });
        const intentMd = createDefaultIntentMarkdown(manifest.game.title);
        const saved = savePlaytestProject(action.targetDir, manifest, intentMd);
        logger(`\nInitialized Foundry Playtester -> ${saved.manifestPath} & ${saved.intentPath}`);
        executed.push({ type: action.type, filePath: saved.manifestPath, intentPath: saved.intentPath, created: true });
      }
    } else if (action.type === "scaffold") {
      logger("");
      await initProject(action.template, action.destination);
      executed.push({ type: action.type, template: action.template, destination: action.destination });
    }
  }

  if (plan.nextSteps.length > 0) {
    logger("\nNext steps:");
    for (const step of plan.nextSteps) {
      logger(`  • ${step}`);
    }
  }

  return { ok: true, dryRun: false, executed, plan };
}

export function formatNonTtyFallback() {
  return `Foundry Modular Setup (${PACKAGE_NAME} v${PACKAGE_VERSION})
Interactive terminal (TTY) not detected — showing non-interactive commands instead.

Run the interactive TUI wizard in a real terminal:
  npx ${PACKAGE_NAME}

Install locally or globally:
  npm install ${PACKAGE_NAME}@latest                 # This project (local)
  npm install --global ${PACKAGE_NAME}@latest        # Globally (foundry + glint CLIs)

Glint browser game tools (zero -p flag needed):
  npx ${PACKAGE_NAME} glint init vanilla-ts my-game
  npx ${PACKAGE_NAME} glint preview my-game --players 2
  npx ${PACKAGE_NAME} glint validate my-game
  npx ${PACKAGE_NAME} glint publish my-game --inspect

Foundry Playtester (Player 0 interactive terminal, any game engine):
  npx ${PACKAGE_NAME} playtest
  npx ${PACKAGE_NAME} playtest init --engine godot --adapter

Foundry MCP server (.mcp.json for AI coding agents):
  npx ${PACKAGE_NAME} mcp --write

Preview planned wizard actions without making changes:
  npx ${PACKAGE_NAME} setup --dry-run
`;
}

function stripAnsi(text) {
  return String(text).replace(/\x1b\[[0-9;]*m/g, "");
}

function countVisualRows(lines, columns) {
  const width = Math.max(20, Number(columns) || 80);
  let total = 0;
  for (const line of lines) {
    const visible = stripAnsi(line).length;
    total += Math.max(1, Math.ceil(visible / width));
  }
  return total;
}

function promptMultiSelect({ title, subtitle, items, initialSelected, stdin, stdout, style }) {
  return new Promise((resolvePrompt, rejectPrompt) => {
    let cursor = 0;
    let selected = new Set(normalizeSelectedList(initialSelected));
    let hint = "";
    let renderedRows = 0;
    const hadRawMode = !!stdin.isRaw;

    const cleanup = () => {
      stdin.off("data", onData);
      process.off("SIGINT", onSigint);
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
      if (renderedRows > 0) {
        stdout.write(`\x1b[${renderedRows}A\r\x1b[J`);
      }
      const lines = [
        style.bold(style.accent(title)),
        style.dim(subtitle),
        "",
      ];
      items.forEach((item, idx) => {
        const focused = idx === cursor;
        const pointer = focused ? style.cyan(">") : " ";
        const checked = !item.disabled && selected.has(item.id);
        const box = item.disabled
          ? style.dim("[ ]")
          : checked
            ? style.accent("[x]")
            : "[ ]";
        const label = item.disabled
          ? style.dim(`${item.name} [${item.badge || "coming soon"}]`)
          : focused
            ? style.bold(item.name)
            : item.name;
        const desc = item.disabled ? "" : `  ${style.dim("— " + item.description)}`;
        lines.push(`${pointer} ${box} ${label}${desc}`);
      });
      lines.push("");
      if (hint) {
        lines.push(style.yellow(`! ${hint}`));
      }
      lines.push(style.dim("↑/↓ move · Space toggle · Enter confirm · q cancel"));
      const text = `${lines.join("\n")}\n`;
      renderedRows = countVisualRows(lines, stdout.columns);
      stdout.write(text);
    };

    const cancel = () => {
      cleanup();
      resolvePrompt(null);
    };

    const onSigint = () => {
      cancel();
    };

    const onData = chunk => {
      const key = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      if (key === "\x03" || key === "q" || key === "Q" || key === "\x1b") {
        cancel();
        return;
      }
      if (key === "\x1b[A" || key === "\x1bOA" || key === "k") {
        cursor = (cursor - 1 + items.length) % items.length;
        hint = "";
        render();
        return;
      }
      if (key === "\x1b[B" || key === "\x1bOB" || key === "j") {
        cursor = (cursor + 1) % items.length;
        hint = "";
        render();
        return;
      }
      if (key === " ") {
        const current = items[cursor];
        if (current.disabled) {
          hint = `${current.name} is coming soon and cannot be selected yet.`;
        } else {
          selected = toggleModule(selected, current.id);
          hint = "";
        }
        render();
        return;
      }
      if (key === "\r" || key === "\n") {
        const chosen = normalizeSelectedList(selected);
        if (chosen.length === 0) {
          hint = "Select at least one enabled module before continuing.";
          render();
          return;
        }
        cleanup();
        resolvePrompt(chosen);
      }
    };

    try {
      stdout.write("\x1b[?25l");
      if (typeof stdin.setRawMode === "function") stdin.setRawMode(true);
      stdin.resume();
      stdin.on("data", onData);
      process.on("SIGINT", onSigint);
      render();
    } catch (err) {
      cleanup();
      rejectPrompt(err);
    }
  });
}

function promptSingleSelect({ title, subtitle, items, initialIndex = 0, stdin, stdout, style }) {
  return new Promise((resolvePrompt, rejectPrompt) => {
    let cursor = Math.max(0, Math.min(items.length - 1, initialIndex));
    let renderedRows = 0;
    const hadRawMode = !!stdin.isRaw;

    const cleanup = () => {
      stdin.off("data", onData);
      process.off("SIGINT", onSigint);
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
      if (renderedRows > 0) {
        stdout.write(`\x1b[${renderedRows}A\r\x1b[J`);
      }
      const lines = [
        style.bold(style.accent(title)),
        style.dim(subtitle),
        "",
      ];
      items.forEach((item, idx) => {
        const focused = idx === cursor;
        const pointer = focused ? style.cyan(">") : " ";
        const radio = focused ? style.accent("(●)") : "( )";
        const label = focused ? style.bold(item.label) : item.label;
        const desc = item.description ? `  ${style.dim("— " + item.description)}` : "";
        lines.push(`${pointer} ${radio} ${label}${desc}`);
      });
      lines.push("");
      lines.push(style.dim("↑/↓ move · Enter confirm · q cancel"));
      const text = `${lines.join("\n")}\n`;
      renderedRows = countVisualRows(lines, stdout.columns);
      stdout.write(text);
    };

    const cancel = () => {
      cleanup();
      resolvePrompt(null);
    };

    const onSigint = () => {
      cancel();
    };

    const onData = chunk => {
      const key = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      if (key === "\x03" || key === "q" || key === "Q" || key === "\x1b") {
        cancel();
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
      process.on("SIGINT", onSigint);
      render();
    } catch (err) {
      cleanup();
      rejectPrompt(err);
    }
  });
}

async function promptText({ label, defaultValue, stdin, stdout }) {
  const rl = createInterface({ input: stdin, output: stdout });
  const ac = new AbortController();
  const onSigint = () => ac.abort();
  rl.on("SIGINT", onSigint);
  try {
    const answer = await rl.question(`${label} [${defaultValue}]: `, { signal: ac.signal });
    return answer.trim() || defaultValue;
  } catch (err) {
    if (err?.name === "AbortError") return null;
    throw err;
  } finally {
    rl.off("SIGINT", onSigint);
    rl.close();
  }
}

export async function runWizard({
  dryRun = false,
  modules,
  scope,
  engine,
  targetDir,
  writeGlobalMcp = false,
  cwd = process.cwd(),
  stdin = process.stdin,
  stdout = process.stdout,
  runner,
  logger = console.log,
} = {}) {
  const interactive = !!(stdin?.isTTY && stdout?.isTTY);

  if (!interactive) {
    if (dryRun) {
      const plan = buildExecutionPlan({
        modules: modules && modules.length > 0 ? modules : getDefaultModuleIds(),
        scope: scope || "local",
        cwd,
        engine: engine || "vanilla-ts",
        targetDir: targetDir || "my-glint-game",
        writeGlobalMcp,
      });
      return executeWizardPlan(plan, { dryRun: true, runner, logger });
    }
    logger(formatNonTtyFallback());
    return { ok: true, nonInteractive: true };
  }

  const style = createStyler(stdout);
  logger("");
  logger(`${style.bold(style.accent("Foundry"))} ${style.dim(`(${PACKAGE_NAME} v${PACKAGE_VERSION})`)}`);
  logger(style.dim("Modular setup for Glint browser games and Foundry developer tools."));
  if (dryRun) {
    logger(style.yellow("[dry-run mode] No npm commands will run and no files will be written."));
  }
  logger("");

  // Step 1: Multi-select modules
  const selectedModules = await promptMultiSelect({
    title: "Step 1 of 3 · Select Foundry modules to set up",
    subtitle: "Toggle one or more modules with Space, then press Enter to continue.",
    items: WIZARD_MODULES,
    initialSelected: modules && modules.length > 0 ? modules : getDefaultModuleIds(),
    stdin,
    stdout,
    style,
  });
  if (!selectedModules) {
    logger("\nSetup cancelled.");
    return { ok: false, cancelled: true };
  }

  logger("");

  // Step 2: Install scope radio selector
  const scopeOptions = getAvailableScopes(selectedModules);
  const initialScopeIndex = Math.max(0, scopeOptions.findIndex(s => s.id === (scope || "local")));
  const selectedScope = await promptSingleSelect({
    title: "Step 2 of 3 · Where would you like to install?",
    subtitle: "Choose local project install, global CLI install, or scaffold a new Glint game.",
    items: scopeOptions,
    initialIndex: initialScopeIndex,
    stdin,
    stdout,
    style,
  });
  if (!selectedScope) {
    logger("\nSetup cancelled.");
    return { ok: false, cancelled: true };
  }

  let selectedEngine = engine || "vanilla-ts";
  let selectedTargetDir = targetDir || "my-glint-game";
  let shouldWriteGlobalMcp = !!writeGlobalMcp;

  if (selectedScope === "scaffold") {
    logger("");
    const initialEngineIdx = Math.max(0, WIZARD_ENGINES.findIndex(e => e.id === selectedEngine));
    const pickedEngine = await promptSingleSelect({
      title: "Step 2b · Choose a Glint starter or engine adapter",
      subtitle: "Pick the runtime/engine template to scaffold.",
      items: WIZARD_ENGINES,
      initialIndex: initialEngineIdx,
      stdin,
      stdout,
      style,
    });
    if (!pickedEngine) {
      logger("\nSetup cancelled.");
      return { ok: false, cancelled: true };
    }
    selectedEngine = pickedEngine;
    logger("");
    const enteredDir = await promptText({
      label: "Game folder name",
      defaultValue: selectedTargetDir,
      stdin,
      stdout,
    });
    if (!enteredDir) {
      logger("\nSetup cancelled.");
      return { ok: false, cancelled: true };
    }
    selectedTargetDir = enteredDir;
  } else if (selectedScope === "global" && selectedModules.includes("mcp") && !writeGlobalMcp) {
    logger("");
    const mcpChoice = await promptSingleSelect({
      title: "Step 2b · Foundry MCP config",
      subtitle: "Global install selected with Foundry MCP Server.",
      items: [
        { id: "snippet", label: "Print global MCP snippet only", description: "Show .mcp.json + claude mcp add commands" },
        { id: "write", label: "Also write ./.mcp.json here", description: "Merge Foundry MCP servers into current folder's .mcp.json" },
      ],
      initialIndex: 0,
      stdin,
      stdout,
      style,
    });
    if (!mcpChoice) {
      logger("\nSetup cancelled.");
      return { ok: false, cancelled: true };
    }
    shouldWriteGlobalMcp = mcpChoice === "write";
  }

  // Step 3: Summary & execution
  const plan = buildExecutionPlan({
    modules: selectedModules,
    scope: selectedScope,
    cwd,
    engine: selectedEngine,
    targetDir: selectedTargetDir,
    writeGlobalMcp: shouldWriteGlobalMcp,
  });

  logger("");
  logger(style.bold(style.accent("Step 3 of 3 · Summary & execution")));
  logger(`  Modules: ${selectedModules.map(id => MODULE_BY_ID.get(id)?.name || id).join(", ")}`);
  logger(`  Scope:   ${WIZARD_SCOPES.find(s => s.id === selectedScope)?.label || selectedScope}`);
  if (selectedScope === "scaffold") {
    logger(`  Engine:  ${selectedEngine}`);
    logger(`  Folder:  ${selectedTargetDir}`);
  }
  logger("");

  return executeWizardPlan(plan, { dryRun, runner, logger });
}
