import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, posix, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import { inspectImageFile } from "./images.mjs";
import { formatValidationReport, isJunkPath, validateBuild } from "./validate.mjs";

export const PLAY_GENRES = [
  "action",
  "adventure",
  "arcade",
  "platformer",
  "puzzle",
  "strategy",
  "simulation",
  "rpg",
  "racing",
  "sports",
  "shooter",
  "horror",
  "card",
  "rhythm",
  "idle",
  "casual",
  "educational",
  "sandbox",
];
export const PLAY_CONTROLS = ["keyboard", "gamepad", "touch"];
export const PLAY_ORIENTATIONS = ["landscape", "portrait", "any"];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(rootDir, prefix = "") {
  const list = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = join(rootDir, entry.name);
    const rel = prefix ? posix.join(prefix, entry.name) : entry.name;
    if (isJunkPath(rel)) continue;
    if (entry.isDirectory()) list.push(...collectFiles(full, rel));
    else if (entry.isFile()) list.push({ rel, full });
  }
  return list;
}

export function packCleanZip(dirPath) {
  const files = collectFiles(dirPath);
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const item of files) {
    const raw = readFileSync(item.full);
    const name = Buffer.from(item.rel, "utf8");
    const crc = crc32(raw);
    const deflated = raw.length > 256 ? deflateRawSync(raw, { level: 6 }) : raw;
    const useDeflate = deflated.length < raw.length;
    const data = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6);
    header.writeUInt16LE(method, 8);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(name.length, 26);
    chunks.push(header, name, data);

    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50, 0);
    row.writeUInt16LE((3 << 8) | 20, 4);
    row.writeUInt16LE(20, 6);
    row.writeUInt16LE(0x0800, 8);
    row.writeUInt16LE(method, 10);
    row.writeUInt32LE(crc, 16);
    row.writeUInt32LE(data.length, 20);
    row.writeUInt32LE(raw.length, 24);
    row.writeUInt16LE(name.length, 28);
    row.writeUInt32LE((0x81a4 << 16) >>> 0, 38);
    row.writeUInt32LE(offset, 42);
    central.push(row, name);

    offset += header.length + name.length + data.length;
  }

  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cd, end]);
}

function summarizeErrorText(text, status) {
  const raw = String(text || "").trim();
  if (!raw) return `HTTP ${status}`;
  if (/^<!doctype\s+html|^<html/i.test(raw)) {
    const stripped = raw
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return stripped.slice(0, 220) || `Upstream gateway error (HTTP ${status})`;
  }
  return raw.slice(0, 400);
}

async function apiJson(url, { method = "GET", token, body, headers = {}, retryable = method === "GET" } = {}) {
  if (!token) {
    throw new Error(
      "Missing Foundry personal token. Pass --token <fdy_...> or set FOUNDRY_API_TOKEN. Create a token with Marketplace write access at https://joinfoundry.xyz/workspace/agents",
    );
  }
  const reqHeaders = {
    Authorization: `Bearer ${token}`,
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };
  const maxAttempts = retryable ? 3 : 1;
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(url, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (res.ok) return parsed;

    const msg = parsed?.error?.message || summarizeErrorText(text, res.status);
    let pathLabel = "";
    try {
      pathLabel = ` [${method} ${new URL(url).pathname}]`;
    } catch {
      pathLabel = "";
    }
    const err = new Error(`Foundry API error (${res.status})${pathLabel}: ${msg}`);
    err.status = res.status;
    err.body = parsed;
    lastError = err;
    if (attempt < maxAttempts && [502, 503, 504].includes(res.status)) {
      await delay(attempt * 1500);
      continue;
    }
    throw err;
  }
  throw lastError;
}

const normalizeApiBase = (apiBase = "https://api.joinfoundry.xyz") => apiBase.replace(/\/+$/, "");
const delay = ms => new Promise(r => setTimeout(r, ms));

export async function listStudioGames({ token, apiBase = "https://api.joinfoundry.xyz" }) {
  return apiJson(`${normalizeApiBase(apiBase)}/api/play/studio/games`, { token });
}

export async function getStudioGame({ gameId, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!gameId) throw new Error("Missing game id or slug.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/play/studio/games/${encodeURIComponent(gameId)}`, { token });
}

export async function createStudioGame({ title, slug, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!title || title.trim().length < 2) throw new Error("Title must be at least 2 characters.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/play/studio/games`, {
    method: "POST",
    token,
    body: { title: title.trim(), ...(slug ? { slug: slug.trim().toLowerCase() } : {}) },
  });
}

export async function updateStudioGame({ gameId, patch, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!gameId) throw new Error("Missing game id or slug.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/play/studio/games/${encodeURIComponent(gameId)}`, {
    method: "PATCH",
    token,
    body: patch,
  });
}

/**
 * Upload a cover or screenshot image to Play Studio and wait until inspection passes
 * so its mediaId can immediately be attached to a game.
 */
export async function uploadStudioImage({
  filePath,
  kind = "screenshot",
  token,
  apiBase = "https://api.joinfoundry.xyz",
  wait = true,
  pollIntervalMs = 800,
  timeoutMs = 60_000,
  quiet = false,
}) {
  if (!token) {
    throw new Error(
      "Missing Foundry personal token. Pass --token <fdy_...> or set FOUNDRY_API_TOKEN. Create a token at https://joinfoundry.xyz/workspace/agents",
    );
  }
  const info = inspectImageFile(filePath);
  if (kind === "cover" && !info.coverEligible) {
    throw new Error(`Cover image "${filePath}" does not meet Play requirements: ${info.coverNote}`);
  }
  const base = normalizeApiBase(apiBase);
  const bytes = readFileSync(info.path);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: info.mime }), basename(info.path));

  if (!quiet) {
    console.log(`Uploading ${kind} image ${basename(info.path)} (${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} KB)...`);
  }
  const res = await fetch(`${base}/api/play/studio/media`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "X-Upload-Id": randomUUID(),
    },
    body: form,
  });
  const text = await res.text();
  let media = null;
  try {
    media = text ? JSON.parse(text) : null;
  } catch {
    media = null;
  }
  if (!res.ok) {
    throw new Error(`Image upload failed (${res.status}): ${media?.error?.message || text}`);
  }

  let inspectionState = media.inspectionState || "pending";
  if (wait && inspectionState !== "passed") {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline && ["pending", "inspecting"].includes(inspectionState)) {
      await delay(pollIntervalMs);
      const status = await apiJson(`${base}/api/play/studio/media/${encodeURIComponent(media.id)}/status`, { token });
      inspectionState = status.inspectionState || inspectionState;
      if (["failed", "threat_detected", "review_required"].includes(inspectionState)) {
        throw new Error(`Image "${basename(info.path)}" failed inspection: ${status.validationError || inspectionState}`);
      }
    }
    if (inspectionState !== "passed") {
      throw new Error(`Timed out waiting for image "${basename(info.path)}" inspection (last state: ${inspectionState}).`);
    }
  }
  return {
    mediaId: media.id,
    path: filePath,
    width: info.width,
    height: info.height,
    mime: info.mime,
    size: info.size,
    inspectionState,
  };
}

export async function waitForBuildUpload({
  gameId,
  uploadId,
  slot = "build",
  token,
  apiBase = "https://api.joinfoundry.xyz",
  pollIntervalMs = 1500,
  timeoutMs = 180_000,
  quiet = false,
}) {
  const deadline = Date.now() + timeoutMs;
  const pendingKey = slot === "demo" ? "pendingDemo" : "pendingBuild";
  let lastStudio = null;

  while (Date.now() < deadline) {
    lastStudio = await getStudioGame({ gameId, token, apiBase });
    const liveUpload = lastStudio.uploads?.[slot];
    const pendingUpload = lastStudio.uploads?.[pendingKey];

    if (liveUpload?.id === uploadId) {
      return {
        live: true,
        state: "live",
        studio: lastStudio,
        build: lastStudio.game?.[slot] || null,
      };
    }
    if (pendingUpload?.id === uploadId) {
      const failedStates = ["inspection_failed", "failed", "threat_detected", "review_required"];
      if (failedStates.includes(pendingUpload.state) || failedStates.includes(pendingUpload.inspectionState)) {
        throw new Error(
          `Uploaded ${slot} failed Play inspection: ${pendingUpload.validationError || pendingUpload.inspectionState || pendingUpload.state}`,
        );
      }
      if (lastStudio.ratingDue?.includes(slot)) {
        return {
          live: false,
          state: "awaiting_rating_answers",
          studio: lastStudio,
          build: lastStudio.game?.[slot] || null,
          pending: pendingUpload,
        };
      }
    } else if (!pendingUpload && lastStudio.game?.[slot]) {
      return {
        live: true,
        state: "live",
        studio: lastStudio,
        build: lastStudio.game[slot],
      };
    }

    if (!quiet) process.stdout.write(".");
    await delay(pollIntervalMs);
  }
  if (!quiet) process.stdout.write("\n");
  return {
    live: false,
    state: "inspecting",
    studio: lastStudio,
    build: lastStudio?.game?.[slot] || null,
    pending: lastStudio?.uploads?.[pendingKey] || null,
  };
}

export async function uploadBuild({
  target = ".",
  gameId,
  token,
  slot = "build",
  notes,
  contentChanged,
  wait = true,
  pollIntervalMs = 1500,
  timeoutMs = 180_000,
  apiBase = "https://api.joinfoundry.xyz",
  quiet = false,
}) {
  if (!gameId) throw new Error("Missing --game <game-id-or-slug>.");
  if (!token) {
    throw new Error(
      "Missing --token <fdy_...> (or set FOUNDRY_API_TOKEN). Create a personal token with Marketplace write access at https://joinfoundry.xyz/workspace/agents",
    );
  }

  const report = validateBuild(target);
  if (!quiet) console.log(formatValidationReport(report));
  if (!report.ok) {
    throw new Error("Build failed Foundry Play validation. Fix blocking errors before uploading.");
  }

  const abs = resolve(target);
  const st = statSync(abs);
  const isZip = st.isFile() && abs.toLowerCase().endsWith(".zip");
  const zipBuffer = isZip ? readFileSync(abs) : packCleanZip(abs);
  const slugBase =
    String(report.manifest?.name || basename(abs) || "game")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "game";
  const fileName = isZip ? basename(abs) : `${slugBase}.zip`;

  const base = normalizeApiBase(apiBase);

  if (!quiet) {
    console.log(`\nUploading ${fileName} (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB) to ${slot}...`);
  }
  const startBody = {
    name: fileName,
    size: zipBuffer.length,
    clientId: randomUUID(),
    ...(notes ? { notes: String(notes).trim() } : {}),
    ...(typeof contentChanged === "boolean" ? { contentChanged } : {}),
  };
  const start = await apiJson(`${base}/api/play/studio/games/${encodeURIComponent(gameId)}/uploads/${slot}`, {
    method: "POST",
    token,
    body: startBody,
    retryable: true,
  });
  const completedParts = [...(start.parts || [])];

  for (let part = 1; part <= start.partCount; part++) {
    if (completedParts.some(p => p.number === part)) continue;
    const { url } = await apiJson(`${base}/api/play/studio/uploads/${encodeURIComponent(start.id)}/part`, {
      method: "POST",
      token,
      body: { part },
      retryable: true,
    });
    const begin = (part - 1) * start.partSize;
    const slice = zipBuffer.subarray(begin, Math.min(zipBuffer.length, begin + start.partSize));
    if (!quiet) {
      console.log(`  Uploading part ${part}/${start.partCount} (${(slice.byteLength / (1024 * 1024)).toFixed(2)} MB)...`);
    }
    const put = await fetch(url, {
      method: "PUT",
      headers: { "Content-Length": String(slice.byteLength) },
      body: slice,
    });
    if (!put.ok) throw new Error(`Part ${part}/${start.partCount} PUT failed (${put.status})`);
    const etag = (put.headers.get("etag") || "").trim();
    if (!etag) throw new Error(`Part ${part}/${start.partCount} did not return an ETag.`);
    completedParts.push({ number: part, etag });
  }

  if (!quiet) console.log("Finalizing upload...");
  const done = await apiJson(`${base}/api/play/studio/uploads/${encodeURIComponent(start.id)}/complete`, {
    method: "POST",
    token,
    body: { parts: completedParts.sort((a, b) => a.number - b.number) },
    retryable: true,
  });

  if (!wait) {
    if (!quiet) {
      console.log(`Upload accepted (id: ${done.id}, state: ${done.state}). Play will inspect and Brotli-11 repackage it automatically.`);
    }
    return {
      uploadId: done.id,
      state: done.state,
      live: false,
      validation: report,
    };
  }

  if (!quiet) process.stdout.write("Inspecting build (Package X-Ray + Brotli-11)");
  const settled = await waitForBuildUpload({
    gameId,
    uploadId: done.id,
    slot,
    token,
    apiBase: base,
    pollIntervalMs,
    timeoutMs,
    quiet,
  });
  if (!quiet) {
    console.log("");
    if (settled.live) {
      const score = settled.build?.performanceScore != null ? ` | Performance Score: ${settled.build.performanceScore}/100` : "";
      const fast = settled.build?.loadsFast ? " | Loads Fast: YES" : "";
      console.log(`Build is ready in Play Studio${score}${fast}`);
    } else if (settled.state === "awaiting_rating_answers") {
      console.log("Build passed upload and is waiting for updated content rating answers in Play Studio.");
    } else {
      console.log("Upload completed; inspection is still running in the background. Check Play Studio shortly.");
    }
  }
  return {
    uploadId: done.id,
    state: settled.state,
    live: settled.live,
    build: settled.build || null,
    pending: settled.pending || null,
    studioUrl: settled.studio?.studioUrl || null,
    playUrl: settled.studio?.playUrl || null,
    publishChecklist: settled.studio?.publishChecklist || null,
    validation: report,
  };
}
