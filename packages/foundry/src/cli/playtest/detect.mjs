import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".vs",
  ".vscode",
  ".idea",
  ".foundry",
  "Library",
  "Temp",
  "Intermediate",
  "DerivedDataCache",
  "Content",
  "ArtSource",
  "obj",
  "__pycache__",
  ".venv",
  "venv",
]);

const IGNORED_EXE_PATTERNS = [
  /CrashReportClient/i,
  /UnityCrashHandler/i,
  /Unreal.*Crash/i,
  /UEPrereq/i,
  /EpicWebHelper/i,
  /UnrealEditor/i,
  /ShaderCompileWorker/i,
  /UnrealLightmass/i,
  /unins\d+/i,
  /vc_redist/i,
];

function safeReadDir(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeReadText(filePath, maxBytes = 256 * 1024) {
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size > maxBytes) return "";
    return readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

function isIgnoredExe(name) {
  return IGNORED_EXE_PATTERNS.some(re => re.test(name));
}

function scanBuildCandidates(rootDir, searchDirs = [], maxDepth = 4) {
  const found = [];
  const seen = new Set();

  const walk = (dir, depth) => {
    if (depth > maxDepth || found.length >= 8) return;
    for (const entry of safeReadDir(dir)) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.endsWith(".app")) {
          const rel = relative(rootDir, full);
          if (!seen.has(rel)) {
            seen.add(rel);
            found.push(rel);
          }
          continue;
        }
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if ((ext === ".exe" || ext === ".x86_64" || ext === ".AppImage") && !isIgnoredExe(entry.name)) {
          const rel = relative(rootDir, full);
          if (!seen.has(rel)) {
            seen.add(rel);
            found.push(rel);
          }
        }
      }
    }
  };

  for (const sub of searchDirs) {
    const target = sub ? join(rootDir, sub) : rootDir;
    if (existsSync(target)) walk(target, sub ? 0 : maxDepth);
  }

  return found;
}

function uniqueActions(names) {
  const out = [];
  const seen = new Set();
  for (const raw of names) {
    const clean = String(raw || "").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push({
      name: clean,
      description: `Detected game input action "${clean}"`,
      params: {},
      baseline_policy: /attack|fire|shoot|jump|primary|confirm/i.test(clean) ? "spam_safe" : "explore",
    });
    if (out.length >= 12) break;
  }
  return out;
}

function detectUnreal(root, entries) {
  const uproject = entries.find(e => e.isFile() && e.name.toLowerCase().endsWith(".uproject"));
  if (!uproject) return null;

  const baseTitle = uproject.name.slice(0, -".uproject".length);
  let moduleName = "";
  let engineAssociation = "";
  try {
    const parsed = JSON.parse(readFileSync(join(root, uproject.name), "utf8"));
    engineAssociation = typeof parsed.EngineAssociation === "string" ? parsed.EngineAssociation : "";
    if (Array.isArray(parsed.Modules) && parsed.Modules[0]?.Name) {
      moduleName = String(parsed.Modules[0].Name);
    }
  } catch {
    // keep filename fallback
  }

  let title = baseTitle;
  let version = "0.1.0";
  const defaultGameIni = safeReadText(join(root, "Config", "DefaultGame.ini"));
  if (defaultGameIni) {
    const dispLine = defaultGameIni.match(/^ProjectDisplayedTitle=(.+)$/m)?.[1]?.trim() || "";
    const locMatch = dispLine.match(/NSLOCTEXT\s*\(\s*"[^"]*"\s*,\s*"[^"]*"\s*,\s*"([^"]+)"\s*\)/i);
    const plainTitle =
      !locMatch && dispLine && !/NSLOCTEXT|LOCTEXT/i.test(dispLine) ? dispLine.replace(/^["']|["']$/g, "").trim() : "";
    const projName = defaultGameIni.match(/^ProjectName=(.+)$/m)?.[1]?.trim() || "";
    if (locMatch?.[1]?.trim()) title = locMatch[1].trim();
    else if (plainTitle) title = plainTitle;
    else if (projName) title = projName;
    const verMatch = defaultGameIni.match(/^ProjectVersion=(.+)$/m);
    if (verMatch?.[1]?.trim()) version = verMatch[1].trim();
  }

  const inputIni = safeReadText(join(root, "Config", "DefaultInput.ini"));
  const actionNames = [];
  if (inputIni) {
    for (const m of inputIni.matchAll(/(?:ActionMappings|AxisMappings)=\([^)]*(?:ActionName|AxisName)="([^"]+)"/g)) {
      if (m[1]) actionNames.push(m[1]);
    }
  }

  const builds = scanBuildCandidates(root, ["Saved/StagedBuilds", "Packaged", "Windows", "WindowsNoEditor", "Build", "Builds", ""]);
  const adapterOutSubdir = moduleName ? join("Source", moduleName, "FoundryPlaytest") : join("Source", "FoundryPlaytest");

  return {
    detected: true,
    engine: "unreal",
    title,
    version,
    marker: uproject.name,
    engineDetail: [uproject.name, engineAssociation ? `UE ${engineAssociation}` : "", moduleName ? `module: ${moduleName}` : ""]
      .filter(Boolean)
      .join(", "),
    moduleName,
    adapterOutSubdir,
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: "",
    actions: uniqueActions(actionNames),
  };
}

function detectGodot(root) {
  const godotFile = join(root, "project.godot");
  if (!existsSync(godotFile)) return null;

  const text = safeReadText(godotFile);
  let title = basename(root);
  let version = "0.1.0";
  const nameMatch = text.match(/^config\/name="([^"]+)"/m);
  if (nameMatch?.[1]?.trim()) title = nameMatch[1].trim();
  const verMatch = text.match(/^config\/version="([^"]+)"/m);
  if (verMatch?.[1]?.trim()) version = verMatch[1].trim();

  const actionNames = [];
  const inputSection = text.split(/^\[input\]\s*$/m)[1]?.split(/^\[/m)[0] || "";
  for (const m of inputSection.matchAll(/^([A-Za-z0-9_.-]+)\s*=\s*\{/gm)) {
    if (m[1] && !m[1].startsWith("ui_")) actionNames.push(m[1]);
  }

  const builds = scanBuildCandidates(root, ["export", "exports", "build", "builds", "dist", ""]);
  return {
    detected: true,
    engine: "godot",
    title,
    version,
    marker: "project.godot",
    engineDetail: "project.godot",
    adapterOutSubdir: join("addons", "foundry_playtest"),
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: builds[0] ? "" : "godot --headless --path .",
    actions: uniqueActions(actionNames),
  };
}

function detectUnity(root) {
  const settingsPath = join(root, "ProjectSettings", "ProjectSettings.asset");
  const hasAssets = existsSync(join(root, "Assets"));
  if (!existsSync(settingsPath) && !(hasAssets && existsSync(join(root, "ProjectSettings")))) return null;

  const text = safeReadText(settingsPath, 512 * 1024);
  let title = basename(root);
  let version = "0.1.0";
  const nameMatch = text.match(/^\s*productName:\s*(.+)$/m);
  if (nameMatch?.[1]?.trim()) title = nameMatch[1].trim().replace(/^["']|["']$/g, "");
  const verMatch = text.match(/^\s*bundleVersion:\s*(.+)$/m);
  if (verMatch?.[1]?.trim()) version = verMatch[1].trim().replace(/^["']|["']$/g, "");

  // Light scan for Unity Input System .inputactions files (top 2 levels under Assets)
  const actionNames = [];
  const scanInputs = (dir, depth) => {
    if (depth > 2 || actionNames.length >= 12) return;
    for (const entry of safeReadDir(dir)) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) scanInputs(full, depth + 1);
      else if (entry.isFile() && entry.name.endsWith(".inputactions")) {
        try {
          const parsed = JSON.parse(readFileSync(full, "utf8"));
          for (const map of parsed.maps || []) {
            for (const act of map.actions || []) {
              if (act?.name) actionNames.push(act.name);
            }
          }
        } catch {
          // ignore
        }
      }
    }
  };
  if (hasAssets) scanInputs(join(root, "Assets"), 0);

  const builds = scanBuildCandidates(root, ["Build", "Builds", "Release", "dist", ""]);
  return {
    detected: true,
    engine: "unity",
    title,
    version,
    marker: "ProjectSettings/ProjectSettings.asset",
    engineDetail: "Unity Project",
    adapterOutSubdir: join("Assets", "FoundryPlaytest"),
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: "",
    actions: uniqueActions(actionNames),
  };
}

function detectGameMaker(root, entries) {
  const yyp = entries.find(e => e.isFile() && e.name.toLowerCase().endsWith(".yyp"));
  if (!yyp) return null;
  const title = yyp.name.slice(0, -4);
  const builds = scanBuildCandidates(root, ["build", "builds", "out", "dist", ""]);
  return {
    detected: true,
    engine: "gamemaker",
    title,
    version: "0.1.0",
    marker: yyp.name,
    engineDetail: yyp.name,
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: "",
    actions: [],
  };
}

function detectRust(root) {
  const cargoPath = join(root, "Cargo.toml");
  if (!existsSync(cargoPath)) return null;
  const text = safeReadText(cargoPath);
  const isBevy = /\bbevy\b/i.test(text);
  const nameMatch = text.match(/^\[package\][\s\S]*?^name\s*=\s*"([^"]+)"/m);
  const verMatch = text.match(/^\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
  const title = nameMatch?.[1]?.trim() || basename(root);
  const version = verMatch?.[1]?.trim() || "0.1.0";
  const builds = scanBuildCandidates(root, ["target/release", "target/debug"]);
  return {
    detected: true,
    engine: isBevy ? "bevy" : "custom",
    title,
    version,
    marker: "Cargo.toml",
    engineDetail: isBevy ? "Cargo.toml (Bevy)" : "Cargo.toml (Rust)",
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: builds[0] ? "" : "cargo run --release",
    actions: [],
  };
}

function detectWebOrGlint(root) {
  const glintPath = join(root, "glint.json");
  const pkgPath = join(root, "package.json");
  if (!existsSync(glintPath) && !existsSync(pkgPath)) return null;

  let title = basename(root);
  let version = "0.1.0";
  let genres = [];
  const actionNames = [];
  let marker = "package.json";
  let engineDetail = "JS/TS project";

  if (existsSync(glintPath)) {
    marker = "glint.json";
    engineDetail = "glint.json";
    try {
      const g = JSON.parse(readFileSync(glintPath, "utf8"));
      if (g.name) title = String(g.name);
      if (g.version) version = String(g.version);
      if (Array.isArray(g.genres)) genres = g.genres;
      if (Array.isArray(g.inputs?.gamepad?.actions)) {
        for (const a of g.inputs.gamepad.actions) {
          if (a?.id) actionNames.push(a.id);
        }
      }
    } catch {
      // ignore
    }
  } else if (existsSync(pkgPath)) {
    try {
      const p = JSON.parse(readFileSync(pkgPath, "utf8"));
      if (p.name) title = String(p.name).replace(/^@[^/]+\//, "");
      if (p.version) version = String(p.version);
      const deps = { ...(p.dependencies || {}), ...(p.devDependencies || {}) };
      const fw = ["phaser", "three", "kaplay", "pixi.js", "excalibur", "babylonjs"].find(k => deps[k]);
      if (fw) engineDetail = `package.json (${fw})`;
    } catch {
      // ignore
    }
  }

  return {
    detected: true,
    engine: "web",
    title,
    version,
    genres,
    marker,
    engineDetail,
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: [],
    buildPath: "",
    launchCmd: "",
    actions: uniqueActions(actionNames),
  };
}

function detectPythonOrPygame(root, entries) {
  const pyProject = join(root, "pyproject.toml");
  const reqTxt = join(root, "requirements.txt");
  const mainPy = entries.find(e => e.isFile() && /^(main|game|app)\.py$/i.test(e.name));
  if (!existsSync(pyProject) && !existsSync(reqTxt) && !mainPy) return null;

  const combined = `${safeReadText(pyProject)}\n${safeReadText(reqTxt)}\n${mainPy ? safeReadText(join(root, mainPy.name)) : ""}`;
  const isPygame = /\bpygame\b/i.test(combined);
  if (!isPygame && !mainPy) return null;

  const nameMatch = safeReadText(pyProject).match(/^name\s*=\s*"([^"]+)"/m);
  const title = nameMatch?.[1]?.trim() || basename(root);
  return {
    detected: true,
    engine: isPygame ? "pygame" : "custom",
    title,
    version: "0.1.0",
    marker: mainPy ? mainPy.name : "pyproject.toml",
    engineDetail: isPygame ? "Python (Pygame)" : "Python",
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: [],
    buildPath: "",
    launchCmd: mainPy ? `python ${mainPy.name}` : "",
    actions: [],
  };
}

function detectCppOrSdl(root) {
  const cmake = join(root, "CMakeLists.txt");
  if (!existsSync(cmake)) return null;
  const text = safeReadText(cmake);
  const projMatch = text.match(/project\s*\(\s*([A-Za-z0-9_.-]+)/i);
  const isSdl = /\bSDL[23]?\b/i.test(text);
  const builds = scanBuildCandidates(root, ["build", "out", "bin", "Release", ""]);
  return {
    detected: true,
    engine: isSdl ? "sdl" : "custom",
    title: projMatch?.[1]?.trim() || basename(root),
    version: "0.1.0",
    marker: "CMakeLists.txt",
    engineDetail: isSdl ? "CMakeLists.txt (SDL)" : "CMakeLists.txt (C/C++)",
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: "",
    actions: [],
  };
}

/**
 * Auto-detect game title, engine, version, packaged builds, input actions, and ideal adapter folder
 * directly from the current working directory across all major game engines.
 */
export function detectPlaytestProject(dir = process.cwd()) {
  const root = resolve(dir);
  const entries = safeReadDir(root);

  const detected =
    detectUnreal(root, entries) ||
    detectGodot(root) ||
    detectUnity(root) ||
    detectGameMaker(root, entries) ||
    detectRust(root) ||
    detectWebOrGlint(root) ||
    detectPythonOrPygame(root, entries) ||
    detectCppOrSdl(root);

  if (detected) return detected;

  const builds = scanBuildCandidates(root, ["build", "builds", "dist", "out", ""]);
  return {
    detected: false,
    engine: "custom",
    title: basename(root) || "My Game",
    version: "0.1.0",
    marker: null,
    engineDetail: "folder name",
    adapterOutSubdir: "foundry-playtest",
    runtimeMode: "step_realtime",
    transport: "ws_server",
    buildCandidates: builds,
    buildPath: builds[0] || "",
    launchCmd: "",
    actions: [],
  };
}
