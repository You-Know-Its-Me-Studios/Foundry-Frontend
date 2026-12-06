import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, posix, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import { inspectImageFile } from "./images.mjs";
import { formatValidationReport, isJunkPath, validateBuild } from "./validate.mjs";

export const GLINT_GENRES = [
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
export const GLINT_CONTROLS = ["keyboard", "gamepad", "touch"];
export const GLINT_ORIENTATIONS = ["landscape", "portrait", "any"];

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
  return apiJson(`${normalizeApiBase(apiBase)}/api/glint/studio/games`, { token });
}

export async function getStudioGame({ gameId, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!gameId) throw new Error("Missing game id or slug.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/glint/studio/games/${encodeURIComponent(gameId)}`, { token });
}

export async function createStudioGame({ title, slug, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!title || title.trim().length < 2) throw new Error("Title must be at least 2 characters.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/glint/studio/games`, {
    method: "POST",
    token,
    body: { title: title.trim(), ...(slug ? { slug: slug.trim().toLowerCase() } : {}) },
  });
}

export async function updateStudioGame({ gameId, patch, token, apiBase = "https://api.joinfoundry.xyz" }) {
  if (!gameId) throw new Error("Missing game id or slug.");
  return apiJson(`${normalizeApiBase(apiBase)}/api/glint/studio/games/${encodeURIComponent(gameId)}`, {
    method: "PATCH",
    token,
    body: patch,
  });
}

/**
 * Upload a cover or screenshot image to Glint Studio and wait until inspection passes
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
    throw new Error(`Cover image "${filePath}" does not meet Glint requirements: ${info.coverNote}`);
  }
  const base = normalizeApiBase(apiBase);
  const bytes = readFileSync(info.path);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: info.mime }), basename(info.path));

  if (!quiet) {
    console.log(`Uploading ${kind} image ${basename(info.path)} (${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} KB)...`);
  }
  const res = await fetch(`${base}/api/glint/studio/media`, {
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
      const status = await apiJson(`${base}/api/glint/studio/media/${encodeURIComponent(media.id)}/status`, { token });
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

export function formatProgressBar(percent, { width = 24, label = "", elapsedSec = null, etaSec = null } = {}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const filled = Math.round((clamped / 100) * width);
  const bar = `${"#".repeat(filled)}${"-".repeat(Math.max(0, width - filled))}`;
  const pct = String(clamped).padStart(3, " ");
  const parts = [`[${bar}] ${pct}%`];
  if (label) parts.push(label);
  if (elapsedSec !== null) {
    const timing = etaSec !== null && etaSec > 0 && clamped < 100 ? `${elapsedSec}s (~${etaSec}s left)` : `${elapsedSec}s`;
    parts.push(timing);
  }
  return parts.join(" | ");
}

function stageWindowFor(pendingUpload) {
  const state = pendingUpload?.state || "";
  const stage = pendingUpload?.processing?.stage || "";
  if (stage === "saving") return { min: 92, max: 98, label: "Saving optimized build to storage" };
  if (stage === "repackaging") return { min: 64, max: 92, label: "Brotli-11 repackaging build assets" };
  if (stage === "verifying") return { min: 58, max: 66, label: "Checking build structure & manifest" };
  if (stage === "scan_passed" || state === "inspection_passed") {
    return { min: 55, max: 95, label: "Package X-Ray passed; Brotli-11 repackaging" };
  }
  if (stage === "scanning" || state === "inspecting" || state === "scanning") {
    return { min: 18, max: 54, label: "Running security scan & Package X-Ray" };
  }
  return { min: 5, max: 18, label: "Queued for security scan" };
}

export function estimateBuildProgress(
  pendingUpload,
  { elapsedMs = 0, estimatedTotalMs = 35_000, previousPercent = 0, stageElapsedMs = elapsedMs } = {},
) {
  const window = stageWindowFor(pendingUpload);
  const serverPct =
    typeof pendingUpload?.processing?.percent === "number" && Number.isFinite(pendingUpload.processing.percent)
      ? Math.max(0, Math.min(99, Math.round(pendingUpload.processing.percent)))
      : null;
  const label = pendingUpload?.processing?.detail || window.label;

  // Smoothly advance inside the current stage window so the bar reflects real server stages
  // while still giving continuous progress feedback while a heavy step (scan/Brotli) runs.
  const stageSpan = Math.max(1, window.max - window.min);
  const stageBudgetMs = Math.max(8_000, estimatedTotalMs * (stageSpan / 100));
  const stageFrac = 1 - Math.exp((-1.8 * Math.max(0, stageElapsedMs)) / stageBudgetMs);
  const estimatedInWindow = window.min + Math.round(stageSpan * Math.min(0.95, stageFrac));

  const floor = serverPct !== null ? Math.max(serverPct, window.min) : window.min;
  const candidate = serverPct !== null ? Math.max(serverPct, Math.min(window.max, estimatedInWindow)) : estimatedInWindow;
  const percent = Math.max(previousPercent, Math.min(99, Math.max(floor, candidate)));

  const elapsedSec = Math.max(0, Math.round(elapsedMs / 1000));
  let etaSec = null;
  if (percent >= 8 && percent < 99 && elapsedMs >= 2000) {
    const rateEstimateSec = Math.round(((elapsedMs / percent) * (100 - percent)) / 1000);
    const sizeEstimateSec = Math.max(1, Math.round((estimatedTotalMs * ((100 - percent) / 100)) / 1000));
    etaSec = Math.max(1, Math.min(300, Math.round(rateEstimateSec * 0.65 + sizeEstimateSec * 0.35)));
  }
  return { percent, label, elapsedSec, etaSec, stageKey: pendingUpload?.processing?.stage || pendingUpload?.state || "queued" };
}

function createLineReporter(quiet) {
  const isTty = !!process.stdout.isTTY;
  let lastLen = 0;
  let lastLine = "";
  return {
    update(line) {
      if (quiet) return;
      if (isTty) {
        const pad = lastLen > line.length ? " ".repeat(lastLen - line.length) : "";
        process.stdout.write(`\r${line}${pad}`);
        lastLen = Math.max(lastLen, line.length);
      } else if (line !== lastLine) {
        process.stdout.write(`${line}\n`);
      }
      lastLine = line;
    },
    finish(finalLine) {
      if (quiet) return;
      if (finalLine) this.update(finalLine);
      if (isTty && lastLen > 0) process.stdout.write("\n");
      lastLen = 0;
    },
  };
}

export async function waitForBuildUpload({
  gameId,
  uploadId,
  slot = "build",
  token,
  apiBase = "https://api.joinfoundry.xyz",
  pollIntervalMs = 1500,
  timeoutMs = 300_000,
  zipBytes = 0,
  quiet = false,
}) {
  const startedAt = Date.now();
  const deadline = startedAt + timeoutMs;
  const pendingKey = slot === "demo" ? "pendingDemo" : "pendingBuild";
  const sizeMb = Math.max(1, (zipBytes || 0) / (1024 * 1024));
  const estimatedTotalMs = Math.max(18_000, Math.min(240_000, Math.round(12_000 + sizeMb * 650)));
  const reporter = createLineReporter(quiet);
  let lastStudio = null;
  let lastPercent = 0;
  let lastStageKey = "";
  let stageStartedAt = startedAt;

  while (Date.now() < deadline) {
    lastStudio = await getStudioGame({ gameId, token, apiBase });
    const liveUpload = lastStudio.uploads?.[slot];
    const pendingUpload = lastStudio.uploads?.[pendingKey];
    const nowMs = Date.now();
    const elapsedSec = Math.max(0, Math.round((nowMs - startedAt) / 1000));

    if (liveUpload?.id === uploadId) {
      reporter.finish(formatProgressBar(100, { label: "Build ready in Glint Studio", elapsedSec }));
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
        reporter.finish();
        throw new Error(
          `Uploaded ${slot} failed Glint inspection: ${pendingUpload.validationError || pendingUpload.inspectionState || pendingUpload.state}`,
        );
      }
      if (lastStudio.ratingDue?.includes(slot)) {
        reporter.finish(formatProgressBar(100, { label: "Waiting for content rating answers in Glint Studio", elapsedSec }));
        return {
          live: false,
          state: "awaiting_rating_answers",
          studio: lastStudio,
          build: lastStudio.game?.[slot] || null,
          pending: pendingUpload,
        };
      }
      const stageKey = pendingUpload.processing?.stage || pendingUpload.state || "queued";
      if (stageKey !== lastStageKey) {
        lastStageKey = stageKey;
        stageStartedAt = nowMs;
      }
      const prog = estimateBuildProgress(pendingUpload, {
        elapsedMs: nowMs - startedAt,
        stageElapsedMs: nowMs - stageStartedAt,
        estimatedTotalMs,
        previousPercent: lastPercent,
      });
      lastPercent = prog.percent;
      reporter.update(
        formatProgressBar(prog.percent, {
          label: prog.label,
          elapsedSec: prog.elapsedSec,
          etaSec: prog.etaSec,
        }),
      );
    } else if (!pendingUpload && lastStudio.game?.[slot]) {
      reporter.finish(formatProgressBar(100, { label: "Build ready in Glint Studio", elapsedSec }));
      return {
        live: true,
        state: "live",
        studio: lastStudio,
        build: lastStudio.game[slot],
      };
    } else {
      const prog = estimateBuildProgress(null, {
        elapsedMs: nowMs - startedAt,
        stageElapsedMs: nowMs - stageStartedAt,
        estimatedTotalMs,
        previousPercent: lastPercent,
      });
      lastPercent = prog.percent;
      reporter.update(formatProgressBar(prog.percent, { label: prog.label, elapsedSec: prog.elapsedSec, etaSec: prog.etaSec }));
    }

    await delay(pollIntervalMs);
  }
  reporter.finish();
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
    throw new Error("Build failed Glint validation. Fix blocking errors before uploading.");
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
  const start = await apiJson(`${base}/api/glint/studio/games/${encodeURIComponent(gameId)}/uploads/${slot}`, {
    method: "POST",
    token,
    body: startBody,
    retryable: true,
  });
  const completedParts = [...(start.parts || [])];
  const uploadReporter = createLineReporter(quiet);
  const uploadStartedAt = Date.now();
  const totalMb = (zipBuffer.length / (1024 * 1024)).toFixed(2);
  let uploadedBytes = completedParts.reduce((sum, p) => sum + (p.size || 0), 0);

  for (let part = 1; part <= start.partCount; part++) {
    if (completedParts.some(p => p.number === part)) continue;
    const { url } = await apiJson(`${base}/api/glint/studio/uploads/${encodeURIComponent(start.id)}/part`, {
      method: "POST",
      token,
      body: { part },
      retryable: true,
    });
    const begin = (part - 1) * start.partSize;
    const slice = zipBuffer.subarray(begin, Math.min(zipBuffer.length, begin + start.partSize));
    const prePct = Math.min(99, Math.round((uploadedBytes / Math.max(1, zipBuffer.length)) * 100));
    uploadReporter.update(
      formatProgressBar(prePct, {
        label: `Uploading part ${part}/${start.partCount} (${(uploadedBytes / (1024 * 1024)).toFixed(2)} / ${totalMb} MB)`,
        elapsedSec: Math.round((Date.now() - uploadStartedAt) / 1000),
      }),
    );
    const put = await fetch(url, {
      method: "PUT",
      headers: { "Content-Length": String(slice.byteLength) },
      body: slice,
    });
    if (!put.ok) {
      uploadReporter.finish();
      throw new Error(`Part ${part}/${start.partCount} PUT failed (${put.status})`);
    }
    const etag = (put.headers.get("etag") || "").trim();
    if (!etag) {
      uploadReporter.finish();
      throw new Error(`Part ${part}/${start.partCount} did not return an ETag.`);
    }
    uploadedBytes = Math.min(zipBuffer.length, uploadedBytes + slice.byteLength);
    completedParts.push({ number: part, etag });
    const postPct = Math.min(99, Math.round((uploadedBytes / Math.max(1, zipBuffer.length)) * 100));
    uploadReporter.update(
      formatProgressBar(postPct, {
        label: `Uploaded part ${part}/${start.partCount} (${(uploadedBytes / (1024 * 1024)).toFixed(2)} / ${totalMb} MB)`,
        elapsedSec: Math.round((Date.now() - uploadStartedAt) / 1000),
      }),
    );
  }

  uploadReporter.update(
    formatProgressBar(99, {
      label: "Finalizing upload...",
      elapsedSec: Math.round((Date.now() - uploadStartedAt) / 1000),
    }),
  );
  const done = await apiJson(`${base}/api/glint/studio/uploads/${encodeURIComponent(start.id)}/complete`, {
    method: "POST",
    token,
    body: { parts: completedParts.sort((a, b) => a.number - b.number) },
    retryable: true,
  });
  uploadReporter.finish(
    formatProgressBar(100, {
      label: `Uploaded ${totalMb} MB`,
      elapsedSec: Math.round((Date.now() - uploadStartedAt) / 1000),
    }),
  );

  if (!wait) {
    if (!quiet) {
      console.log(`Upload accepted (id: ${done.id}, state: ${done.state}). Glint will inspect and Brotli-11 repackage it automatically.`);
    }
    return {
      uploadId: done.id,
      state: done.state,
      live: false,
      validation: report,
    };
  }

  const settled = await waitForBuildUpload({
    gameId,
    uploadId: done.id,
    slot,
    token,
    apiBase: base,
    pollIntervalMs,
    timeoutMs,
    zipBytes: zipBuffer.length,
    quiet,
  });
  if (!quiet) {
    const studioUrl = settled.studio?.studioUrl;
    if (settled.live) {
      const score = settled.build?.performanceScore != null ? ` | Performance Score: ${settled.build.performanceScore}/100` : "";
      const fast = settled.build?.loadsFast ? " | Loads Fast: YES" : "";
      console.log(`Build is ready in Glint Studio${score}${fast}`);
      if (studioUrl) console.log(`Open in Glint Studio: ${studioUrl}`);
    } else if (settled.state === "awaiting_rating_answers") {
      console.log("Build passed upload and is waiting for updated content rating answers in Glint Studio.");
      if (studioUrl) console.log(`Open in Glint Studio: ${studioUrl}`);
    } else {
      console.log("Upload completed; inspection is still running in the background. Check Glint Studio shortly.");
      if (studioUrl) console.log(`Open in Glint Studio: ${studioUrl}`);
    }
  }
  return {
    uploadId: done.id,
    state: settled.state,
    live: settled.live,
    build: settled.build || null,
    pending: settled.pending || null,
    studioUrl: settled.studio?.studioUrl || null,
    glintUrl: settled.studio?.glintUrl || null,
    publishChecklist: settled.studio?.publishChecklist || null,
    validation: report,
  };
}
