import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const COVER_MIN_WIDTH = 640;
export const COVER_MIN_HEIGHT = 400;
export const COVER_TARGET_RATIO = 1.6;
export const COVER_RATIO_TOLERANCE = 0.03;

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  ".next",
  ".nuxt",
  ".vite",
  ".turbo",
  ".cache",
  "coverage",
  "__MACOSX",
]);

function parsePng(buf) {
  if (buf.length < 24) return null;
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  return { mime: "image/png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function parseGif(buf) {
  if (buf.length < 10) return null;
  const sig = buf.subarray(0, 6).toString("ascii");
  if (sig !== "GIF87a" && sig !== "GIF89a") return null;
  return { mime: "image/gif", width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
}

function parseWebp(buf) {
  if (buf.length < 30) return null;
  if (buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WEBP") {
    return null;
  }
  const chunk = buf.subarray(12, 16).toString("ascii");
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { mime: "image/webp", width, height };
  }
  if (chunk === "VP8L" && buf.length >= 25 && buf[20] === 0x2f) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;
    return { mime: "image/webp", width, height };
  }
  if (chunk === "VP8 " && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { mime: "image/webp", width, height };
  }
  return null;
}

function parseJpeg(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    while (offset < buf.length && buf[offset] === 0xff) offset++;
    if (offset >= buf.length) break;
    const marker = buf[offset++];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buf.length) break;
    const len = buf.readUInt16BE(offset);
    if (len < 2 || offset + len > buf.length) break;
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 7 < buf.length) {
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      return { mime: "image/jpeg", width, height };
    }
    offset += len;
  }
  return null;
}

/**
 * Inspect a local PNG, JPEG, WebP, or GIF image file without external dependencies.
 * Checks exact pixel dimensions and whether it meets Foundry Play's 16:10 (>= 640x400) cover rule.
 */
export function inspectImageFile(filePath) {
  const abs = resolve(filePath);
  const st = statSync(abs);
  if (!st.isFile() || st.size <= 0) {
    throw new Error(`Image file is missing or empty: ${filePath}`);
  }
  if (st.size > MAX_IMAGE_BYTES) {
    throw new Error(`Image "${filePath}" is ${(st.size / (1024 * 1024)).toFixed(2)} MB (limit is 10 MB).`);
  }
  const buf = readFileSync(abs);
  const parsed = parsePng(buf) || parseJpeg(buf) || parseWebp(buf) || parseGif(buf);
  if (!parsed || !parsed.width || !parsed.height) {
    throw new Error(`Unsupported or corrupted image format for "${filePath}". Use PNG, JPEG, WebP, or GIF.`);
  }
  const aspectRatio = Number((parsed.width / parsed.height).toFixed(3));
  const coverEligible =
    parsed.width >= COVER_MIN_WIDTH &&
    parsed.height >= COVER_MIN_HEIGHT &&
    Math.abs(parsed.width / parsed.height - COVER_TARGET_RATIO) <= COVER_RATIO_TOLERANCE;
  const coverNote = coverEligible
    ? `Valid 16:10 cover (${parsed.width}x${parsed.height})`
    : `${parsed.width}x${parsed.height} (${aspectRatio}:1) - Foundry Play covers require 16:10, at least 640x400`;
  return {
    path: abs,
    mime: parsed.mime,
    size: st.size,
    width: parsed.width,
    height: parsed.height,
    aspectRatio,
    coverEligible,
    coverNote,
  };
}

function candidateScore(relPath, info) {
  const lower = relPath.toLowerCase();
  let score = 0;
  if (/(^|[\/_-])(cover|capsule|key[-_]?art|store[-_]?cover|play[-_]?cover)([.\/_-]|$)/.test(lower)) score += 100;
  else if (/(^|[\/_-])(banner|thumbnail|thumb|og|social|hero|promo|title|splash|card)([.\/_-]|$)/.test(lower)) score += 60;
  else if (/(^|[\/_-])(screenshot|screen|preview|gameplay)([.\/_-]|$)/.test(lower)) score += 40;
  if (info.coverEligible) score += 50;
  if (info.width >= 640 && info.height >= 360) score += 20;
  if (/(sprite|tile|font|atlas|cursor|particle|noise|normal|roughness|lut)/.test(lower)) score -= 40;
  if (/^(dist|build|out)\//.test(lower)) score -= 15;
  return score;
}

/**
 * Scan a project folder for candidate cover and screenshot images so an agent or user
 * can pick an existing product image or choose to upload manually on Foundry Play.
 */
export function scanProjectImages(projectDir, { maxDepth = 4, limit = 20 } = {}) {
  const root = resolve(projectDir);
  const found = [];

  function walk(dir, depth) {
    if (depth > maxDepth || found.length >= 200) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith("._")) continue;
      if (entry.isDirectory() && entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile() && IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        try {
          const st = statSync(full);
          if (st.size < 2048 || st.size > MAX_IMAGE_BYTES) continue;
          const info = inspectImageFile(full);
          if (info.width < 128 || info.height < 128) continue;
          const rel = relative(root, full).replace(/\\/g, "/");
          found.push({
            path: rel,
            absolutePath: info.path,
            mime: info.mime,
            size: info.size,
            width: info.width,
            height: info.height,
            aspectRatio: info.aspectRatio,
            coverEligible: info.coverEligible,
            coverNote: info.coverNote,
            _score: candidateScore(rel, info),
          });
        } catch {
          // Skip unreadable or non-standard image files during discovery.
        }
      }
    }
  }

  walk(root, 0);
  return found
    .sort((a, b) => b._score - a._score || b.width * b.height - a.width * a.height || a.path.localeCompare(b.path))
    .slice(0, limit)
    .map(({ _score, ...item }) => item);
}
