interface DeliveryEnv {
  UPLOADS: R2Bucket;
  DELIVERY_SECRET: string;
  API_URL: string;
  LIVE_ORIGIN: string;
  /** Comma-separated origins whose backend may issue access links. */
  ALLOWED_ORIGINS?: string;
  /** The host Glint games are served from. It serves only games, and no other host serves
   * them. Unset on the dev worker, whose one workers.dev host serves both. */
  GAMES_HOST?: string;
}
interface Grant {
  v: 1;
  id: string;
  fileId: string;
  productId: string;
  buyerId: string | null;
  entitlementId: string | null;
  key: string;
  kind: "download" | "demo";
  name: string;
  exp: number;
  origin: string;
}
/** A Workbench build is played straight out of the ZIP its author uploaded. */
interface BuildGrant {
  v: 1;
  scope: "alloy-build";
  id: string;
  key: string;
  size: number;
  exp: number;
  origin: string;
}
/** A Glint launch, issued by the backend's `glint/launch.ts`: one game build, briefly. */
interface LaunchGrant {
  v: 1;
  scope: "glint-launch" | "play-launch";
  id: string;
  slug: string;
  key: string;
  hash: string;
  entry: string;
  advanced: boolean;
  public?: boolean;
  sensors?: { mic?: boolean; cam?: boolean; motion?: boolean };
  exp: number;
  origin: string;
}
/** The file types a build may contain. The backend refuses any other type when the build is shared. */
const buildTypes: Record<string, string> = {
  html: "text/html",
  htm: "text/html",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css",
  json: "application/json",
  wasm: "application/wasm",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  mp4: "video/mp4",
  webm: "video/webm",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  txt: "text/plain",
  data: "application/octet-stream",
  bin: "application/octet-stream",
  pck: "application/octet-stream",
};
/** Game builds add engine formats. Keep in step with the backend's `GLINT_FILE_TYPES`. */
const gameTypes: Record<string, string> = {
  ...buildTypes,
  unityweb: "application/octet-stream",
  map: "application/json",
  xml: "application/xml",
  csv: "text/csv",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  otf: "font/otf",
  avif: "image/avif",
  ktx2: "image/ktx2",
  ktx: "image/ktx",
  m4a: "audio/mp4",
  flac: "audio/flac",
  glsl: "text/plain",
  vert: "text/plain",
  frag: "text/plain",
  wgsl: "text/plain",
  atlas: "text/plain",
  fnt: "text/plain",
  plist: "application/xml",
  tmx: "application/xml",
  tsx: "application/xml",
  tmj: "application/json",
  yaml: "text/yaml",
  yml: "text/yaml",
  ini: "text/plain",
  cfg: "text/plain",
  obj: "text/plain",
  mtl: "text/plain",
  hdr: "application/octet-stream",
  drc: "application/octet-stream",
  basis: "application/octet-stream",
  md: "text/markdown",
};
function isArchiveJunk(path: string) {
  const parts = path.split("/");
  const name = parts.at(-1) || "";
  return parts[0] === "__MACOSX" || name === ".DS_Store" || name === "Thumbs.db" || name.startsWith("._");
}
/** Unity's pre-compressed files are sent as stored, labeled with their encoding and inner type. */
const gameEncodings: Record<string, string> = { br: "br", gz: "gzip" };
function gameType(path: string) {
  const parts = (path.split("/").pop() || "").toLowerCase().split(".");
  if (parts.length < 2) return undefined;
  const encoding = gameEncodings[parts.at(-1)!];
  if (encoding && parts.length < 3) return undefined;
  const type = gameTypes[encoding ? parts.at(-2)! : parts.at(-1)!];
  return type ? { type, encoding } : undefined;
}
const glintPolicy =
  "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'";
type ZipEntry = { offset: number; dataOffset?: number; compressed: number; size: number; method: number };
/** Index written inside repackaged Glint builds listing entries pre-compressed with Brotli-11. */
const GLINT_BROTLI_INDEX = ".glint-br.json";
const LEGACY_BROTLI_INDEX = ".foundry-play-br.json";
/** Precomputed payload byte offsets inside repackaged Glint builds to eliminate local-header R2 reads. */
const GLINT_OFFSET_INDEX = ".glint-index.json";
const LEGACY_OFFSET_INDEX = ".foundry-play-index.json";
const INTERNAL_INDEX_FILES = new Set([
  GLINT_BROTLI_INDEX,
  LEGACY_BROTLI_INDEX,
  GLINT_OFFSET_INDEX,
  LEGACY_OFFSET_INDEX,
]);
/** Each archive's file list, kept while this instance lives and dropped when the object changes. */
const directories = new Map<string, { etag: string; entries: Map<string, ZipEntry>; brotli: Set<string> }>();
const u16 = (bytes: Uint8Array, at: number) => bytes[at] | (bytes[at + 1] << 8);
const u32 = (bytes: Uint8Array, at: number) =>
  (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
async function bytesOf(bucket: R2Bucket, key: string, range: R2Range) {
  const object = await bucket.get(key, { range });
  if (!object) throw Error("Build Unavailable.");
  return new Uint8Array(await object.arrayBuffer());
}
/** Reads only the end of the ZIP, where its list of files is kept. */
async function buildDirectory(bucket: R2Bucket, key: string) {
  const head = await bucket.head(key);
  if (!head) return null;
  const cached = directories.get(key);
  if (cached?.etag === head.etag) return { entries: cached.entries, brotli: cached.brotli };
  const tail = await bytesOf(bucket, key, { suffix: Math.min(head.size, 65557) });
  let end = tail.length - 22;
  while (end >= 0 && u32(tail, end) !== 0x06054b50) end--;
  if (end < 0) throw Error("This build's ZIP could not be read.");
  const size = u32(tail, end + 12),
    start = u32(tail, end + 16),
    tailStart = head.size - tail.length;
  if (size > 4 * 1024 * 1024 || start + size > head.size)
    throw Error("This build's ZIP could not be read.");
  const list =
    start >= tailStart
      ? tail.subarray(start - tailStart, start - tailStart + size)
      : await bytesOf(bucket, key, { offset: start, length: size });
  const entries = new Map<string, ZipEntry>(),
    decoder = new TextDecoder();
  for (let at = 0; at + 46 <= list.length && u32(list, at) === 0x02014b50; ) {
    const nameLength = u16(list, at + 28),
      name = decoder.decode(list.subarray(at + 46, at + 46 + nameLength));
    // Encrypted files, folders and OS archiver metadata are never served.
    if (!(u16(list, at + 8) & 1) && !name.endsWith("/") && !isArchiveJunk(name))
      entries.set(name.normalize("NFC"), {
        method: u16(list, at + 10),
        compressed: u32(list, at + 20),
        size: u32(list, at + 24),
        offset: u32(list, at + 42),
      });
    at += 46 + nameLength + u16(list, at + 30) + u16(list, at + 32);
  }
  const brotli = new Set<string>();
  const offsetIndex = entries.get(GLINT_OFFSET_INDEX) || entries.get(LEGACY_OFFSET_INDEX);
  if (offsetIndex && [0, 8].includes(offsetIndex.method) && offsetIndex.size > 0 && offsetIndex.size <= 2 * 1024 * 1024) {
    try {
      const body = await entryBody(bucket, key, offsetIndex);
      const parsed = JSON.parse(await new Response(body).text()) as {
        v?: number;
        entries?: Record<string, { dataOffset?: number; br?: boolean }>;
      };
      if (parsed?.v === 1 && parsed.entries && typeof parsed.entries === "object") {
        for (const [name, meta] of Object.entries(parsed.entries)) {
          const normalized = name.normalize("NFC");
          const existing = entries.get(normalized);
          if (existing && typeof meta?.dataOffset === "number" && Number.isSafeInteger(meta.dataOffset) && meta.dataOffset >= 30) {
            existing.dataOffset = meta.dataOffset;
          }
          if (meta?.br === true) brotli.add(normalized);
        }
      }
    } catch {
      // Fall back to .glint-br.json and on-demand local-header reads.
    }
  }
  const brIndex = entries.get(GLINT_BROTLI_INDEX) || entries.get(LEGACY_BROTLI_INDEX);
  if (brotli.size === 0 && brIndex && [0, 8].includes(brIndex.method) && brIndex.size > 0 && brIndex.size <= 512 * 1024) {
    try {
      const body = await entryBody(bucket, key, brIndex);
      const parsed = JSON.parse(await new Response(body).text()) as { v?: number; br?: unknown };
      if (parsed?.v === 1 && Array.isArray(parsed.br)) {
        for (const item of parsed.br) {
          if (typeof item === "string") brotli.add(item.normalize("NFC"));
        }
      }
    } catch {
      // Ignore malformed index and serve entries as stored.
    }
  }
  if (directories.size >= 64) directories.clear();
  directories.set(key, { etag: head.etag, entries, brotli });
  return { entries, brotli };
}
async function glintBuild(
  request: Request,
  env: DeliveryEnv,
  grant: BuildGrant,
  path: string,
  baseHeaders: Record<string, string>,
  allowed: string[],
) {
  if (!grant.key.startsWith("members/")) throw Error("Invalid build scope.");
  const type = buildTypes[(path.split("/").pop() || "").split(".").pop()!.toLowerCase()],
    entry = type
      ? (await buildDirectory(env.UPLOADS, grant.key))?.entries.get(path.normalize("NFC"))
      : undefined;
  if (!entry || ![0, 8].includes(entry.method))
    return new Response("This file is not in the build.", { status: 404, headers: baseHeaders });
  const headers = new Headers(baseHeaders);
  headers.set("Content-Type", type);
  headers.set("Content-Security-Policy", `${glintPolicy}; frame-ancestors ${allowed.join(" ")}`);
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(await entryBody(env.UPLOADS, grant.key, entry), { status: 200, headers });
}
/** Resolve the exact byte offset where an entry's payload begins (0 extra reads when indexed). */
async function entryDataOffset(bucket: R2Bucket, key: string, entry: ZipEntry): Promise<number> {
  if (typeof entry.dataOffset === "number") return entry.dataOffset;
  const local = await bytesOf(bucket, key, { offset: entry.offset, length: 30 });
  if (u32(local, 0) !== 0x04034b50) throw Error("This build's ZIP could not be read.");
  const dataOffset = entry.offset + 30 + u16(local, 26) + u16(local, 28);
  entry.dataOffset = dataOffset;
  return dataOffset;
}
/** One file of a stored ZIP, inflated if needed. A file never grows past the size its archive declares. */
async function entryBody(bucket: R2Bucket, key: string, entry: ZipEntry) {
  if (!entry.compressed) return new Uint8Array();
  const dataOffset = await entryDataOffset(bucket, key, entry);
  const object = await bucket.get(key, {
    range: {
      offset: dataOffset,
      length: entry.compressed,
    },
  });
  if (!object) throw Error("Build Unavailable.");
  let sent = 0;
  const bounded = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      sent += chunk.byteLength;
      if (sent > entry.size) controller.error(new Error("Build file exceeded its declared size."));
      else controller.enqueue(chunk);
    },
  });
  const body =
    entry.method === 8
      ? object.body.pipeThrough(new DecompressionStream("deflate-raw"))
      : object.body;
  return body.pipeThrough(bounded);
}
function parseSingleRange(header: string | null, total: number): { start: number; end: number } | "invalid" | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return "invalid";
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return "invalid";
  if (total <= 0) return "invalid";
  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return "invalid";
    const start = Math.max(0, total - suffix);
    return { start, end: total - 1 };
  }
  const start = Number(rawStart);
  const end = rawEnd ? Math.min(total - 1, Number(rawEnd)) : total - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= total || start > end) {
    return "invalid";
  }
  return { start, end };
}
const ACCESS_COOKIE = "__Secure-glint";
/** The access cookie for one game: its own path, so each game's cookie only travels with it. */
function accessCookie(grant: LaunchGrant & { token: string }) {
  const seconds = Math.max(0, grant.exp - Math.floor(Date.now() / 1000));
  return `${ACCESS_COOKIE}=${grant.token}; Path=/${grant.slug}/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=None; Partitioned`;
}
const script = (value: string) => JSON.stringify(value).replace(/</g, "\\x3c");
/** Added to the game's page: tells Glint the player is active (throttled), and renews
 * access when Glint asks. It talks only to the Glint site that launched the game. */
function bridge(grant: LaunchGrant) {
  return `<script>(()=>{const parentOrigin=${script(grant.origin)},renew=location.origin+"/"+${script(grant.slug)}+"/renew?t=";let last=0;const active=()=>{const now=Date.now();if(now-last<5000)return;last=now;try{parent.postMessage({type:"glint:activity"},parentOrigin)}catch{}};for(const name of["keydown","pointerdown","pointermove","touchstart","wheel"])addEventListener(name,active,{capture:true,passive:true});let pads="";setInterval(()=>{const list=navigator.getGamepads?[...navigator.getGamepads()].filter(Boolean):[];const state=list.map(pad=>pad.timestamp).join();if(list.length&&state!==pads)active();pads=state},1000);addEventListener("message",event=>{const data=event.data;if(event.origin!==parentOrigin||event.source!==parent||!data||data.type!=="glint:renew"||typeof data.url!=="string"||!data.url.startsWith(renew))return;fetch(data.url,{credentials:"same-origin",cache:"no-store"}).then(response=>response.ok,()=>false).then(ok=>parent.postMessage({type:"glint:renewed",ok},parentOrigin))})})();</script>`;
}
function cookieValue(request: Request, name: string) {
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return "";
}
async function launchGrant(token: string, env: DeliveryEnv, allowed: string[], slug: string) {
  const grant = await verify(token, env.DELIVERY_SECRET);
  if (
    !("scope" in grant) ||
    (grant.scope !== "glint-launch" && grant.scope !== "play-launch") ||
    grant.slug !== slug
  )
    throw Error("This link does not open this game.");
  if (!allowed.includes(grant.origin)) throw Error("This game was opened from an unrecognized Foundry site.");
  if (!grant.key.startsWith("marketplace/") || !/^[a-f0-9]{24}$/.test(grant.hash)) throw Error("Invalid game scope.");
  return { ...grant, token };
}
/** Glint games on their own host: /<slug>/launch sets the game's access cookie and opens its
 * build at a stable path, whose files browsers keep, so a second launch downloads nothing again. */
async function glintGame(
  request: Request,
  env: DeliveryEnv,
  url: URL,
  baseHeaders: Record<string, string>,
  allowed: string[],
  context: ExecutionContext,
) {
  const glintBase = { ...baseHeaders, "X-Robots-Tag": "noindex" };
  const expectedSubSlug =
    env.GAMES_HOST && url.hostname.endsWith(`.${env.GAMES_HOST}`)
      ? url.hostname.slice(0, -(env.GAMES_HOST.length + 1))
      : null;
  const access = /^\/([a-z0-9-]{3,48})\/(launch|renew)$/.exec(url.pathname);
  if (access) {
    const [, slug, action] = access;
    if (expectedSubSlug && expectedSubSlug !== slug)
      return new Response("Not Found", { status: 404, headers: glintBase });
    const grant = await launchGrant(url.searchParams.get("t") || "", env, allowed, slug);
    const headers = new Headers(glintBase);
    headers.append("Set-Cookie", accessCookie(grant));
    if (action === "renew") return new Response(null, { status: 204, headers });
    const mode = grant.advanced ? "x" : "b";
    const prefix = grant.public ? `/${slug}/r2/${mode}` : `/${slug}/${mode}`;
    headers.set("Location", `${prefix}/${grant.hash}/${grant.entry.split("/").map(encodeURIComponent).join("/")}`);
    return new Response(null, { status: 302, headers });
  }
  const file = /^\/([a-z0-9-]{3,48})\/(r2?\/)?(b|x)\/([a-f0-9]{24})\/(.*)$/.exec(url.pathname);
  if (!file) return new Response("Not Found", { status: 404, headers: glintBase });
  const [, slug, publicPrefix, mode, hash, rest] = file;
  if (expectedSubSlug && expectedSubSlug !== slug)
    return new Response("Not Found", { status: 404, headers: glintBase });
  const isPublicRoute = !!publicPrefix;
  const rangeHeader = request.headers.get("Range");
  const cacheablePublicAsset = isPublicRoute && !rangeHeader && request.method === "GET";
  const edgeCache = typeof caches !== "undefined" ? (caches as unknown as { default?: Cache }).default : undefined;
  const grant = await launchGrant(cookieValue(request, ACCESS_COOKIE), env, allowed, slug).catch(() => {
    throw Error("Open this game from Glint.");
  });
  if (grant.hash !== hash || (mode === "x") !== grant.advanced || (isPublicRoute && !grant.public))
    throw Error("This game was updated. Open it again from Glint.");
  const path = rest ? safePath(rest) : grant.entry,
    normalized = path.normalize("NFC"),
    kind = INTERNAL_INDEX_FILES.has(normalized) ? undefined : gameType(path),
    dir = kind ? await buildDirectory(env.UPLOADS, grant.key) : null,
    entry = dir?.entries.get(normalized);
  if (!kind || !entry || ![0, 8].includes(entry.method))
    return new Response("This file is not in the game.", { status: 404, headers: glintBase });
  const encoding = kind.encoding || (entry.method === 0 && dir?.brotli.has(normalized) ? "br" : undefined);
  const page = kind.type === "text/html" && !encoding,
    headers = new Headers(glintBase);
  // Cloudflare's Cache API does not preserve encodeBody: "manual" (it strips Content-Encoding on
  // HIT and serves raw Brotli/gzip bytes). Only cache uncompressed public assets in caches.default.
  const cacheUrl = cacheablePublicAsset && !page && !encoding ? new URL(url.toString()) : null;
  if (cacheUrl) cacheUrl.searchParams.set("__ec", "2");
  const cacheKey = cacheUrl ? new Request(cacheUrl.toString(), { method: "GET" }) : null;
  if (cacheKey && edgeCache) {
    const hit = await edgeCache.match(cacheKey);
    if (hit) return hit;
  }
  headers.set("Content-Type", page ? "text/html; charset=utf-8" : kind.type);
  headers.set("Cross-Origin-Resource-Policy", page ? "same-site" : "same-origin");
  if (encoding) headers.set("Content-Encoding", encoding);
  // Public free/demo builds use public immutable edge caching on /r/; paid/draft builds stay private.
  headers.set(
    "Cache-Control",
    page
      ? "no-cache, no-transform"
      : isPublicRoute
        ? "public, max-age=31536000, immutable, no-transform"
        : "private, max-age=31536000, immutable, no-transform",
  );
  headers.set("Content-Security-Policy", `${glintPolicy}; frame-ancestors ${grant.origin}`);
  if (page && grant.sensors) {
    headers.set(
      "Permissions-Policy",
      `camera=${grant.sensors.cam ? "(self)" : "()"}, microphone=${grant.sensors.mic ? "(self)" : "()"}, accelerometer=${grant.sensors.motion ? "(self)" : "()"}, gyroscope=${grant.sensors.motion ? "(self)" : "()"}, geolocation=(), payment=(), usb=()`,
    );
  }
  if (grant.advanced) {
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  }
  const supportsRanges = !encoding && !page && entry.method === 0;
  if (supportsRanges) headers.set("Accept-Ranges", "bytes");
  const wireLength = entry.method === 0 ? entry.compressed : entry.size;
  if (request.method === "HEAD") {
    if (!page) headers.set("Content-Length", String(wireLength));
    return new Response(null, { status: 200, headers, ...(encoding ? { encodeBody: "manual" as const } : {}) });
  }
  // Member-relative HTTP 206 Partial Content for identity-coded stored assets (audio/video seeking, .pck streaming).
  if (supportsRanges && rangeHeader) {
    const parsed = parseSingleRange(rangeHeader, entry.compressed);
    if (parsed === "invalid") {
      headers.set("Content-Range", `bytes */${entry.compressed}`);
      return new Response("Range Not Satisfiable", { status: 416, headers });
    }
    if (parsed) {
      const dataOffset = await entryDataOffset(env.UPLOADS, grant.key, entry);
      const length = parsed.end - parsed.start + 1;
      const object = await env.UPLOADS.get(grant.key, { range: { offset: dataOffset + parsed.start, length } });
      if (!object) throw Error("Build Unavailable.");
      headers.set("Content-Range", `bytes ${parsed.start}-${parsed.end}/${entry.compressed}`);
      headers.set("Content-Length", String(length));
      return new Response(object.body, { status: 206, headers });
    }
  }
  const body = await entryBody(env.UPLOADS, grant.key, entry);
  if (path === grant.entry && page) {
    let added = false;
    const tag = bridge(grant);
    return new HTMLRewriter()
      .on("head", { element(head) { if (!added) { head.prepend(tag, { html: true }); added = true; } } })
      .onDocument({ end(end) { if (!added) end.append(tag, { html: true }); } })
      .transform(new Response(body, { status: 200, headers }));
  }
  if (!page) headers.set("Content-Length", String(wireLength));
  const response = new Response(body, { status: 200, headers, ...(encoding ? { encodeBody: "manual" as const } : {}) });
  if (cacheKey && edgeCache && !page && !encoding) {
    context.waitUntil(edgeCache.put(cacheKey, response.clone()));
  }
  return response;
}
const encoder = new TextEncoder();
function decode(value: string) {
  return Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
}
async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
async function verify(token: string, secret: string): Promise<Grant | BuildGrant | LaunchGrant> {
  const [body, mac, ...extra] = token.split(".");
  if (!body || !mac || extra.length || !secret)
    throw Error("Invalid access link.");
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      await key(secret),
      decode(mac),
      encoder.encode(body),
    ))
  )
    throw Error("Invalid access link.");
  const grant = JSON.parse(new TextDecoder().decode(decode(body))) as Grant | BuildGrant | LaunchGrant;
  if (
    grant.v !== 1 ||
    !grant.id ||
    !grant.key ||
    !Number.isSafeInteger(grant.exp) ||
    grant.exp < Date.now() / 1000
  )
    throw Error("Access expired. Request a fresh link from your library.");
  return grant;
}
function safePath(value: string) {
  const decoded = decodeURIComponent(value);
  if (
    !decoded ||
    decoded.startsWith("/") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded) ||
    decoded.split("/").some((p) => p === ".." || p === ".")
  )
    throw Error("Invalid asset path.");
  return decoded;
}
async function backend(
  env: DeliveryEnv,
  payload: Record<string, unknown>,
  path: string,
) {
  const body = JSON.stringify({
    ...payload,
    timestamp: Math.floor(Date.now() / 1000),
  });
  const signature = Array.from(
    new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        await key(env.DELIVERY_SECRET),
        encoder.encode(body),
      ),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const response = await fetch(
    `${env.API_URL.replace(/\/$/, "")}/api/webhooks/marketplace/${path}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Foundry-Delivery-Signature": signature,
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok)
    throw Error("Product access could not be confirmed. Retry from Foundry.");
  return response;
}
async function acknowledge(
  env: DeliveryEnv,
  token: string,
  event: "started" | "response-complete" | "interrupted",
) {
  await backend(env, { token, event }, "delivery");
}
export default {
  async fetch(
    request: Request,
    env: DeliveryEnv,
    context: ExecutionContext,
  ): Promise<Response> {
    const baseHeaders = {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Origin-Agent-Cluster": "?1",
      "Permissions-Policy":
        "camera=(), microphone=(), accelerometer=(), gyroscope=(), geolocation=(), payment=(), usb=()",
    };
    if (!["GET", "HEAD"].includes(request.method))
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { ...baseHeaders, Allow: "GET, HEAD" },
      });
    try {
      const url = new URL(request.url);
      if (url.pathname === "/health")
        return Response.json(
          { status: "ok", service: "foundry-delivery" },
          { headers: baseHeaders },
        );
      const allowed = (env.ALLOWED_ORIGINS || env.LIVE_ORIGIN)
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
      const match = /^\/(play|download)\/([^/]+)\/(.+)$/.exec(url.pathname);
      // Games never share an origin with downloads or Workbench builds; supports both GAMES_HOST and <slug>.GAMES_HOST.
      const isGamesHost = env.GAMES_HOST
        ? url.hostname === env.GAMES_HOST || url.hostname.endsWith(`.${env.GAMES_HOST}`)
        : !match;
      if (isGamesHost)
        return await glintGame(request, env, url, baseHeaders, allowed, context);
      if (!match)
        return new Response("Not Found", { status: 404, headers: baseHeaders });
      const [, placement, token, path] = match,
        grant = await verify(token, env.DELIVERY_SECRET);
      if (!allowed.includes(grant.origin))
        throw Error("This access link was issued by an unrecognized Foundry site.");
      if ("scope" in grant) {
        if (grant.scope !== "alloy-build" || placement !== "play")
          throw Error("This link does not play a Workbench build.");
        return await glintBuild(request, env, grant, safePath(path), baseHeaders, allowed);
      }
      // Product files are downloads; only Workbench builds play here.
      if (placement !== "download" || !["download", "demo"].includes(grant.kind))
        throw Error("This grant does not permit a file download.");
      if (
        !grant.key.startsWith("marketplace/") ||
        grant.key.startsWith("private-agreements/")
      )
        throw Error("Invalid product-file scope.");
      if (request.method === "HEAD")
        await backend(env, { token }, "authorize");
      const object = await env.UPLOADS.get(grant.key, { range: request.headers });
      if (!object)
        return new Response(
          "File Unavailable. Contact the Seller Through Foundry.",
          { status: 404, headers: baseHeaders },
        );
      const headers = new Headers(baseHeaders);
      object.writeHttpMetadata(headers);
      headers.set("Cache-Control", "private, no-store, max-age=0");
      headers.set("ETag", object.httpEtag);
      headers.set("Accept-Ranges", "bytes");
      if (object.range && "offset" in object.range) {
        const range = object.range as { offset: number; length: number };
        headers.set(
          "Content-Range",
          `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`,
        );
        headers.set("Content-Length", String(range.length));
      } else headers.set("Content-Length", String(object.size));
      headers.set("Content-Type", "application/octet-stream");
      const name = grant.name.replace(/[\r\n"\\]/g, "_");
      headers.set(
        "Content-Disposition",
        `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(grant.name)}`,
      );
      headers.set(
        "Content-Security-Policy",
        "default-src 'none'; frame-ancestors 'none'; sandbox",
      );
      if (request.method === "HEAD")
        return new Response(null, {
          status: object.range ? 206 : 200,
          headers,
        });
      const reader = object.body.getReader();
      const first = await reader.read();
      if (first.done) {
        await acknowledge(env, token, "started");
        context.waitUntil(
          acknowledge(env, token, "response-complete").catch(
            () => {},
          ),
        );
        return new Response(new Uint8Array(), {
          status: object.range ? 206 : 200,
          headers,
        });
      }
      await acknowledge(env, token, "started");
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(first.value);
        },
        async pull(controller) {
          try {
            const next = await reader.read();
            if (next.done) {
              controller.close();
              context.waitUntil(
                acknowledge(
                  env,
                  token,
                  "response-complete",
                ).catch(() => {}),
              );
            } else controller.enqueue(next.value);
          } catch (error) {
            controller.error(error);
            context.waitUntil(
              acknowledge(env, token, "interrupted").catch(
                () => {},
              ),
            );
          }
        },
        async cancel() {
          await reader.cancel();
          context.waitUntil(
            acknowledge(env, token, "interrupted").catch(
              () => {},
            ),
          );
        },
      });
      return new Response(stream, {
        status: object.range ? 206 : 200,
        headers,
      });
    } catch (error) {
      return new Response(
        error instanceof Error
          ? error.message
          : "Product Delivery Is Temporarily Unavailable",
        {
          status: 403,
          headers: {
            ...baseHeaders,
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    }
  },
} satisfies ExportedHandler<DeliveryEnv>;
