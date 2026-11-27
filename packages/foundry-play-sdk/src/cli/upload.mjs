import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, posix, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import { formatValidationReport, isJunkPath, validateBuild } from "./validate.mjs";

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

export async function uploadBuild({ target = ".", gameId, token, slot = "build", apiBase = "https://api.joinfoundry.xyz" }) {
  if (!gameId) throw new Error("Missing --game <game-id>.");
  if (!token) throw new Error("Missing --token <fdy_...> (or set FOUNDRY_API_TOKEN).");

  const report = validateBuild(target);
  console.log(formatValidationReport(report));
  if (!report.ok) {
    throw new Error("Build failed Foundry Play validation. Fix blocking errors before uploading.");
  }

  const abs = resolve(target);
  const st = statSync(abs);
  const isZip = st.isFile() && abs.toLowerCase().endsWith(".zip");
  const zipBuffer = isZip ? readFileSync(abs) : packCleanZip(abs);
  const slugBase = String(report.manifest?.name || basename(abs) || "game")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "game";
  const fileName = isZip ? basename(abs) : `${slugBase}.zip`;

  const base = apiBase.replace(/\/+$/, "");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  console.log(`\nUploading ${fileName} (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB) to ${slot}...`);
  const startRes = await fetch(`${base}/api/play/studio/games/${encodeURIComponent(gameId)}/uploads/${slot}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name: fileName, size: zipBuffer.length, clientId: randomUUID() }),
  });
  if (!startRes.ok) {
    throw new Error(`Upload start failed (${startRes.status}): ${await startRes.text()}`);
  }
  const start = await startRes.json();
  const completedParts = [...(start.parts || [])];

  for (let part = 1; part <= start.partCount; part++) {
    if (completedParts.some(p => p.number === part)) continue;
    const partRes = await fetch(`${base}/api/play/studio/uploads/${encodeURIComponent(start.id)}/part`, {
      method: "POST",
      headers,
      body: JSON.stringify({ part }),
    });
    if (!partRes.ok) throw new Error(`Part ${part} presign failed (${partRes.status})`);
    const { url } = await partRes.json();
    const begin = (part - 1) * start.partSize;
    const slice = zipBuffer.subarray(begin, Math.min(zipBuffer.length, begin + start.partSize));
    const put = await fetch(url, { method: "PUT", body: slice });
    if (!put.ok) throw new Error(`Part ${part} PUT failed (${put.status})`);
    const etag = (put.headers.get("etag") || "").replace(/"/g, "");
    completedParts.push({ number: part, etag });
  }

  const completeRes = await fetch(`${base}/api/play/studio/uploads/${encodeURIComponent(start.id)}/complete`, {
    method: "POST",
    headers,
    body: JSON.stringify({ parts: completedParts.sort((a, b) => a.number - b.number) }),
  });
  if (!completeRes.ok) {
    throw new Error(`Upload complete failed (${completeRes.status}): ${await completeRes.text()}`);
  }
  const done = await completeRes.json();
  console.log(`Upload accepted (id: ${done.id}, state: ${done.state}). Play will inspect and Brotli-11 repackage it automatically.`);
  return done;
}
