import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, posix, resolve } from "node:path";
import { brotliCompressSync, constants as zlibConstants, inflateRawSync } from "node:zlib";

export const LIMITS = {
  fastBootBytes: 2_000_000,
  warnBootBytes: 1_600_000,
  maxBootBytes: 30_000_000,
  maxTotalBytes: 500_000_000,
  maxSingleFileBytes: 30_000_000,
  maxFileCount: 10_000,
};

export const ALLOWED_EXTENSIONS = new Set([
  "html", "htm", "js", "mjs", "css", "json", "wasm", "png", "jpg", "jpeg", "webp", "gif", "svg",
  "ico", "mp3", "ogg", "wav", "mp4", "webm", "woff", "woff2", "ttf", "otf", "txt", "data", "bin",
  "pck", "unityweb", "map", "xml", "csv", "glb", "gltf", "avif", "ktx2", "ktx", "m4a", "flac",
  "glsl", "vert", "frag", "wgsl", "atlas", "fnt", "plist", "tmx", "tsx", "tmj", "yaml", "yml",
  "ini", "cfg", "obj", "mtl", "hdr", "drc", "basis", "md",
]);

const TEXT_SCAN_EXTS = new Set(["html", "htm", "js", "mjs", "css"]);
const PRECOMPRESSED_MEDIA = new Set(["png", "jpg", "jpeg", "webp", "avif", "gif", "mp3", "ogg", "m4a", "mp4", "webm", "woff2", "br", "gz"]);

export function isJunkPath(rel) {
  const parts = rel.split("/");
  const base = parts[parts.length - 1] || "";
  return parts[0] === "__MACOSX" || base === ".DS_Store" || base === "Thumbs.db" || base.startsWith("._");
}

function readZipEntries(zipPath) {
  const buf = readFileSync(zipPath);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Invalid ZIP archive (missing End of Central Directory).");

  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const files = [];
  let at = cdOffset;
  const end = cdOffset + cdSize;
  while (at + 46 <= end && buf.readUInt32LE(at) === 0x02014b50) {
    const method = buf.readUInt16LE(at + 10);
    const compSize = buf.readUInt32LE(at + 20);
    const rawSize = buf.readUInt32LE(at + 24);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const localOffset = buf.readUInt32LE(at + 42);
    const name = buf.subarray(at + 46, at + 46 + nameLen).toString("utf8");
    at += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;

    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    files.push({
      path: name,
      size: rawSize,
      compressedSize: compSize,
      readBuffer: () => (method === 8 ? inflateRawSync(slice) : slice),
    });
  }
  return { files, archiveBytes: buf.length };
}

function walkDir(rootDir, prefix = "") {
  const out = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = join(rootDir, entry.name);
    const rel = prefix ? posix.join(prefix, entry.name) : entry.name;
    if (entry.isDirectory()) {
      out.push(...walkDir(full, rel));
    } else if (entry.isFile()) {
      const st = statSync(full);
      out.push({
        path: rel,
        size: st.size,
        compressedSize: null,
        readBuffer: () => readFileSync(full),
      });
    }
  }
  return out;
}

function getEffectiveExt(filePath) {
  const parts = (filePath.split("/").pop() || "").toLowerCase().split(".");
  if (parts.length < 2) return "";
  const last = parts[parts.length - 1];
  if ((last === "br" || last === "gz") && parts.length >= 3) return parts[parts.length - 2];
  return last;
}

function estimateTransferSize(file) {
  if (file.compressedSize !== null) return file.compressedSize;
  const ext = getEffectiveExt(file.path);
  const rawExt = extname(file.path).slice(1).toLowerCase();
  if (PRECOMPRESSED_MEDIA.has(rawExt) || file.size < 1024) return file.size;
  if (file.size <= 2 * 1024 * 1024) {
    try {
      const br = brotliCompressSync(file.readBuffer(), {
        params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 },
      });
      return Math.min(file.size, br.length);
    } catch {
      return file.size;
    }
  }
  // Heuristic for very large uncompressed WASM/PCK files during fast local checks
  return Math.round(file.size * (ext === "wasm" ? 0.35 : 0.65));
}

const ALLOWED_MANIFEST_TOP_KEYS = new Set([
  "$schema",
  "schemaVersion",
  "name",
  "version",
  "entry",
  "engine",
  "audience",
  "learningDomains",
  "display",
  "inputs",
  "multiplayer",
  "capabilities",
  "sdk",
]);
const ALLOWED_KIDS_AGE_BANDS = new Set(["2-4", "4-6", "6-8"]);
const ALLOWED_ENGINES = new Set([
  "vanilla", "phaser", "threejs", "pixijs", "kaplay", "babylon",
  "unity", "godot", "gamemaker", "defold", "wasm", "other",
]);
const ALLOWED_GAMEPAD_TARGETS = new Set([
  "south", "east", "west", "north", "lb", "rb", "lt", "rt",
  "select", "start", "l3", "r3", "dpad_up", "dpad_down", "dpad_left", "dpad_right",
  "left_stick", "right_stick", "dpad",
]);
const ALLOWED_GAMEPAD_KINDS = new Set(["button", "trigger", "axis2d"]);

function validateManifestObject(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return ["foundry-play.json must be a JSON object."];
  }
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_MANIFEST_TOP_KEYS.has(key)) {
      errors.push(`Unknown manifest property "${key}" (see https://play.joinfoundry.xyz/schemas/play-manifest-v2.json).`);
    }
  }
  if (raw.schemaVersion !== 1 && raw.schemaVersion !== 2) errors.push("schemaVersion must be 1 or 2.");
  if (raw.audience?.branch === "kids") {
    if (raw.schemaVersion !== 2) errors.push("Kids-branch manifests require schemaVersion 2.");
    if (!Array.isArray(raw.audience.ageBands) || raw.audience.ageBands.length === 0 || !raw.audience.ageBands.every(b => ALLOWED_KIDS_AGE_BANDS.has(b))) {
      errors.push("audience.ageBands must include at least one valid band (2-4, 4-6, 6-8).");
    }
    if (Array.isArray(raw.sdk?.features) && raw.sdk.features.includes("leaderboards")) {
      errors.push("Kids-branch manifests cannot include leaderboards in sdk.features.");
    }
    if (raw.capabilities?.localMicDSP && !raw.inputs?.sensorFallbacks?.local_mic_dsp) {
      errors.push("Kids-branch manifests with capabilities.localMicDSP must specify inputs.sensorFallbacks.local_mic_dsp.");
    }
    if (raw.capabilities?.localVision && !raw.inputs?.sensorFallbacks?.local_vision) {
      errors.push("Kids-branch manifests with capabilities.localVision must specify inputs.sensorFallbacks.local_vision.");
    }
  }
  if (typeof raw.name !== "string" || raw.name.trim().length < 2 || raw.name.length > 120) {
    errors.push("name must be 2-120 characters.");
  }
  if (typeof raw.version !== "string" || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(raw.version.trim())) {
    errors.push('version must use semver format like "1.0.0".');
  }
  if (raw.entry !== undefined && raw.entry !== "index.html") {
    errors.push('entry must be "index.html".');
  }
  if (raw.engine !== undefined && !ALLOWED_ENGINES.has(raw.engine)) {
    errors.push(`engine must be one of: ${[...ALLOWED_ENGINES].join(", ")}.`);
  }
  if (raw.display?.orientation !== undefined && !["landscape", "portrait", "any"].includes(raw.display.orientation)) {
    errors.push("display.orientation must be landscape, portrait, or any.");
  }
  if (raw.display?.aspectRatio !== undefined && !["16:9", "4:3", "9:16", "free"].includes(raw.display.aspectRatio)) {
    errors.push("display.aspectRatio must be 16:9, 4:3, 9:16, or free.");
  }
  if (raw.inputs?.mobileOptimized !== undefined && typeof raw.inputs.mobileOptimized !== "boolean") {
    errors.push("inputs.mobileOptimized must be a boolean.");
  }
  if (raw.inputs?.gamepad !== undefined) {
    const gp = raw.inputs.gamepad;
    if (!gp || typeof gp !== "object" || Array.isArray(gp)) {
      errors.push("inputs.gamepad must be an object.");
    } else {
      if (gp.deadzone !== undefined && (typeof gp.deadzone !== "number" || gp.deadzone < 0 || gp.deadzone > 0.5)) {
        errors.push("inputs.gamepad.deadzone must be a number between 0 and 0.5.");
      }
      if (gp.actions !== undefined) {
        if (!Array.isArray(gp.actions) || gp.actions.length > 32) {
          errors.push("inputs.gamepad.actions must be an array of up to 32 actions.");
        } else {
          const seen = new Set();
          for (const act of gp.actions) {
            if (!act || typeof act !== "object" || Array.isArray(act)) {
              errors.push("Each inputs.gamepad.actions entry must be an object.");
              continue;
            }
            if (typeof act.id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(act.id)) {
              errors.push(`Invalid inputs.gamepad action id "${act.id}".`);
            } else if (seen.has(act.id)) {
              errors.push(`Duplicate inputs.gamepad action id "${act.id}".`);
            } else {
              seen.add(act.id);
            }
            if (typeof act.label !== "string" || !act.label.trim() || act.label.length > 48) {
              errors.push(`inputs.gamepad action "${act.id || "?"}" needs a label (1-48 chars).`);
            }
            if (act.kind !== undefined && !ALLOWED_GAMEPAD_KINDS.has(act.kind)) {
              errors.push(`inputs.gamepad action "${act.id || "?"}" kind must be button, trigger, or axis2d.`);
            }
            if (!ALLOWED_GAMEPAD_TARGETS.has(act.default)) {
              errors.push(`inputs.gamepad action "${act.id || "?"}" has invalid default "${act.default}".`);
            }
          }
        }
      }
    }
  }
  if (raw.multiplayer?.online?.enabled) {
    const min = Number(raw.multiplayer.online.minPlayers ?? 2);
    const max = Number(raw.multiplayer.online.maxPlayers ?? 8);
    if (!Number.isInteger(min) || min < 2 || min > 16) errors.push("multiplayer.online.minPlayers must be 2-16.");
    if (!Number.isInteger(max) || max < min || max > 16) errors.push("multiplayer.online.maxPlayers must be between minPlayers and 16.");
  }
  return errors;
}

export function validateBuild(targetPath) {
  const abs = resolve(targetPath || ".");
  const st = statSync(abs);
  const isZip = st.isFile() && abs.toLowerCase().endsWith(".zip");
  const loaded = isZip ? readZipEntries(abs) : { files: walkDir(abs), archiveBytes: null };

  const issues = [];
  const add = (severity, code, message, file = null) => issues.push({ severity, code, message, file });

  const fileMap = new Map();
  let junkCount = 0;
  let totalRawBytes = 0;
  let totalTransferBytes = 0;
  let initialBootBytes = 0;
  let sourceMapCount = 0;
  let usesSharedArrayBuffer = false;
  let usesSdk = false;
  let usesHostChange = false;
  let usesLocalStorage = false;
  let uncappedDpr = false;

  for (const file of loaded.files) {
    if (isJunkPath(file.path)) {
      junkCount++;
      continue;
    }
    if (file.path === ".foundry-play-br.json") continue;
    fileMap.set(file.path, file);
    totalRawBytes += file.size;

    const ext = getEffectiveExt(file.path);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      add("error", "FP010", `Unsupported file extension ".${ext || "(none)"}"`, file.path);
    }
    if (file.size > LIMITS.maxSingleFileBytes) {
      add("error", "FP008", `Single file exceeds 30 MB limit (${(file.size / 1e6).toFixed(1)} MB).`, file.path);
    }
    if (ext === "map") sourceMapCount++;
    if ((ext === "wav" || ext === "bmp") && file.size > 256 * 1024) {
      add("warn", "FP101", `Large uncompressed media (${(file.size / 1024).toFixed(0)} KB). Convert to OGG/MP3 or WebP.`, file.path);
    }

    const xfer = estimateTransferSize(file);
    totalTransferBytes += xfer;
    // Initial boot heuristic: entry HTML, root/top-level JS/CSS/WASM/JSON/PCK/data files
    const depth = file.path.split("/").length;
    if (
      file.path === "index.html" ||
      ext === "wasm" ||
      ext === "pck" ||
      ext === "unityweb" ||
      (depth <= 2 && ["js", "mjs", "css", "json", "data"].includes(ext))
    ) {
      initialBootBytes += xfer;
    }
  }

  if (junkCount > 0) {
    add("warn", "FP011", `Found ${junkCount} OS archive junk file(s) (.DS_Store / __MACOSX / Thumbs.db). Strip before uploading.`);
  }
  if (fileMap.size > LIMITS.maxFileCount) {
    add("error", "FP009", `Build contains ${fileMap.size} files (limit: ${LIMITS.maxFileCount}).`);
  }
  if (totalTransferBytes > LIMITS.maxTotalBytes) {
    add("error", "FP007", `Estimated compressed build size ${(totalTransferBytes / 1e6).toFixed(1)} MB exceeds ${LIMITS.maxTotalBytes / 1e6} MB cap.`);
  }
  if (initialBootBytes > LIMITS.maxBootBytes) {
    add("error", "FP006", `Estimated initial boot payload ${(initialBootBytes / 1e6).toFixed(1)} MB exceeds 30 MB hard cap.`);
  } else if (initialBootBytes > LIMITS.warnBootBytes) {
    add("warn", "FP006", `Estimated initial boot payload is ${(initialBootBytes / 1e6).toFixed(1)} MB (target <= ${LIMITS.warnBootBytes / 1e6} MB, <= ${LIMITS.fastBootBytes / 1e6} MB for "Loads Fast").`);
  }

  // FP001: index.html
  let manifest = null;
  const manifestFile = fileMap.get("foundry-play.json");
  if (!manifestFile) {
    add("warn", "FP002", "Missing foundry-play.json at build root (recommended for metadata, engine presets, and multiplayer).");
  } else {
    try {
      manifest = JSON.parse(manifestFile.readBuffer().toString("utf8"));
      for (const err of validateManifestObject(manifest)) {
        add("error", "FP002", err, "foundry-play.json");
      }
    } catch (e) {
      add("error", "FP002", `Invalid JSON in foundry-play.json: ${e instanceof Error ? e.message : String(e)}`, "foundry-play.json");
    }
  }

  const entryPath = manifest?.entry || "index.html";
  if (!fileMap.has(entryPath)) {
    add("error", "FP001", `Missing entry HTML file "${entryPath}" at build root.`);
  }

  // Static content scans across HTML/JS/CSS
  const externalUrlPattern = /(?:src|href)\s*=\s*["']https?:\/\/|fetch\s*\(\s*["'`]https?:\/\/|url\(\s*["']?https?:\/\/|importScripts\s*\(\s*["'`]https?:\/\//i;
  const rootAbsPattern = /(?:src|href)\s*=\s*["']\/(?!\/)[^"']+["']/i;
  const directNetPattern = /\bnew\s+(?:WebSocket|RTCPeerConnection|EventSource)\s*\(/;

  for (const [rel, file] of fileMap.entries()) {
    const ext = getEffectiveExt(rel);
    if (!TEXT_SCAN_EXTS.has(ext) || file.size > 4 * 1024 * 1024) continue;
    let text = "";
    try {
      text = file.readBuffer().toString("utf8");
    } catch {
      continue;
    }
    if (externalUrlPattern.test(text)) {
      add("error", "FP003", "External http(s):// asset or network URL detected. Bundle all scripts, fonts, and assets locally.", rel);
    }
    if (directNetPattern.test(text)) {
      add("error", "FP004", "Direct WebSocket / WebRTC / EventSource detected. Use sdk.multiplayer for online play (sandbox blocks external networks).", rel);
    }
    if (ext === "html" || ext === "htm") {
      if (rootAbsPattern.test(text)) {
        add("error", "FP005", 'Root-absolute asset path (src="/..." or href="/...") breaks under /<slug>/b/<hash>/. Use relative ./ paths.', rel);
      }
    }
    if (/\bnew\s+SharedArrayBuffer\s*\(|\bAtomics\.wait\s*\(/.test(text) && !rel.endsWith("foundry-play.js")) usesSharedArrayBuffer = true;
    if (/FoundryPlay\.init|@foundry-play\/sdk|foundry-play:hello/.test(text)) usesSdk = true;
    if (/onHostChange/.test(text)) usesHostChange = true;
    if (/\blocalStorage\.(?:getItem|setItem)/.test(text) && !rel.endsWith("foundry-play.js")) usesLocalStorage = true;
    if (/devicePixelRatio/.test(text) && !/Math\.min\s*\(|maxDpr/.test(text) && !rel.endsWith("foundry-play.js")) uncappedDpr = true;
  }

  if (usesSharedArrayBuffer && !manifest?.capabilities?.threads) {
    add("error", "FP012", 'SharedArrayBuffer detected, but foundry-play.json does not set "capabilities.threads": true.');
  } else if (!usesSharedArrayBuffer && manifest?.capabilities?.threads) {
    add("warn", "FP012", '"capabilities.threads": true forces full-screen COOP/COEP mode, but no SharedArrayBuffer usage was found.');
  }

  const onlineMp = !!manifest?.multiplayer?.online?.enabled;
  if (!usesSdk) {
    const sev = onlineMp ? "error" : "warn";
    add(sev, "FP013", "No @foundry-play/sdk integration detected (FoundryPlay.init / lifecycle.ready).");
  }
  if (onlineMp && !usesHostChange) {
    add("warn", "FP014", "Online multiplayer is enabled, but no room.onHostChange handler was detected for host migration.");
  }
  if (usesLocalStorage) {
    add("warn", "FP103", "Direct localStorage usage detected. Use sdk.saves for per-game isolated cloud saves across devices.");
  }
  if (uncappedDpr) {
    add("warn", "FP102", "Uncapped window.devicePixelRatio detected. Clamp to Math.min(2, sdk.system.getHints().maxDpr) for mobile GPU stability.");
  }
  if (sourceMapCount > 0) {
    add("warn", "FP104", `Found ${sourceMapCount} .map source map file(s). Strip source maps from production builds to reduce size.`);
  }

  const errors = issues.filter(i => i.severity === "error");
  const warnings = issues.filter(i => i.severity === "warn");

  let score = 100;
  score -= errors.length * 20;
  score -= warnings.length * 5;
  if (initialBootBytes > LIMITS.warnBootBytes) score -= 15;
  else if (initialBootBytes > LIMITS.fastBootBytes) score -= 5;
  if (fileMap.size > 500) score -= 5;
  score = Math.max(0, Math.min(100, score));

  const loadsFast = errors.length === 0 && initialBootBytes <= LIMITS.fastBootBytes;

  return {
    ok: errors.length === 0,
    target: abs,
    fileCount: fileMap.size,
    totalRawBytes,
    estimatedTransferBytes: totalTransferBytes,
    estimatedInitialBootBytes: initialBootBytes,
    loadsFast,
    performanceScore: score,
    manifest,
    errors,
    warnings,
  };
}

export function formatValidationReport(report) {
  const mb = b => `${(b / (1024 * 1024)).toFixed(2)} MB`;
  const lines = [
    `Foundry Play Build Validation: ${report.ok ? "PASS" : "FAIL"}`,
    `Target: ${report.target}`,
    `Files: ${report.fileCount} / ${LIMITS.maxFileCount} | Est. Initial Boot: ${mb(report.estimatedInitialBootBytes)} | Est. Total: ${mb(report.estimatedTransferBytes)}`,
    `Performance Score: ${report.performanceScore}/100 | Loads Fast Badge: ${report.loadsFast ? `YES (<= ${LIMITS.fastBootBytes / 1e6} MB)` : "NO"}`,
  ];
  if (report.errors.length) {
    lines.push("\nErrors (blocking):");
    for (const e of report.errors) lines.push(`  [${e.code}] ${e.message}${e.file ? ` (${e.file})` : ""}`);
  }
  if (report.warnings.length) {
    lines.push("\nWarnings (recommended):");
    for (const w of report.warnings) lines.push(`  [${w.code}] ${w.message}${w.file ? ` (${w.file})` : ""}`);
  }
  return lines.join("\n");
}
