interface DeliveryEnv {
  UPLOADS: R2Bucket;
  DELIVERY_SECRET: string;
  API_URL: string;
  LIVE_ORIGIN: string;
  /** Comma-separated origins whose backend may issue access links. */
  ALLOWED_ORIGINS?: string;
}
interface Grant {
  v: 1;
  id: string;
  fileId: string;
  productId: string;
  buyerId: string | null;
  entitlementId: string | null;
  prefix: string;
  key: string;
  kind: "download" | "play" | "demo";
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
/** The file types a build may contain. The backend refuses any other type when the build is shared. */
const buildTypes: Record<string, string> = {
  html: "text/html",
  htm: "text/html",
  js: "application/javascript",
  mjs: "application/javascript",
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
const playPolicy =
  "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'";
type ZipEntry = { offset: number; compressed: number; size: number; method: number };
/** Each archive's file list, kept while this instance lives and dropped when the object changes. */
const directories = new Map<string, { etag: string; entries: Map<string, ZipEntry> }>();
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
  if (cached?.etag === head.etag) return cached.entries;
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
    // Encrypted files and folders are never served.
    if (!(u16(list, at + 8) & 1) && !name.endsWith("/"))
      entries.set(name.normalize("NFC"), {
        method: u16(list, at + 10),
        compressed: u32(list, at + 20),
        size: u32(list, at + 24),
        offset: u32(list, at + 42),
      });
    at += 46 + nameLength + u16(list, at + 30) + u16(list, at + 32);
  }
  if (directories.size >= 64) directories.clear();
  directories.set(key, { etag: head.etag, entries });
  return entries;
}
async function playBuild(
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
      ? (await buildDirectory(env.UPLOADS, grant.key))?.get(path.normalize("NFC"))
      : undefined;
  if (!entry || ![0, 8].includes(entry.method))
    return new Response("This file is not in the build.", { status: 404, headers: baseHeaders });
  const headers = new Headers(baseHeaders);
  headers.set("Content-Type", type);
  headers.set("Content-Security-Policy", `${playPolicy}; frame-ancestors ${allowed.join(" ")}`);
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  const local = await bytesOf(env.UPLOADS, grant.key, { offset: entry.offset, length: 30 });
  if (u32(local, 0) !== 0x04034b50) throw Error("This build's ZIP could not be read.");
  if (!entry.compressed) return new Response(new Uint8Array(), { status: 200, headers });
  const object = await env.UPLOADS.get(grant.key, {
    range: {
      offset: entry.offset + 30 + u16(local, 26) + u16(local, 28),
      length: entry.compressed,
    },
  });
  if (!object) throw Error("Build Unavailable.");
  let sent = 0;
  // A file never grows past the size its archive declares.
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
  return new Response(body.pipeThrough(bounded), { status: 200, headers });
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
async function verify(token: string, secret: string): Promise<Grant | BuildGrant> {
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
  const grant = JSON.parse(new TextDecoder().decode(decode(body))) as Grant | BuildGrant;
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
        "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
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
      const match = /^\/(play|download)\/([^/]+)\/(.+)$/.exec(url.pathname);
      if (!match)
        return new Response("Not Found", { status: 404, headers: baseHeaders });
      const [, placement, token, path] = match,
        grant = await verify(token, env.DELIVERY_SECRET);
      const allowed = (env.ALLOWED_ORIGINS || env.LIVE_ORIGIN)
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
      if (!allowed.includes(grant.origin))
        throw Error("This access link was issued by an unrecognized Foundry site.");
      if ("scope" in grant) {
        if (grant.scope !== "alloy-build" || placement !== "play")
          throw Error("This link does not play a Workbench build.");
        return await playBuild(request, env, grant, safePath(path), baseHeaders, allowed);
      }
      const play = placement === "play";
      if (play && (!grant.prefix || !["play", "demo"].includes(grant.kind)))
        throw Error("This grant does not permit browser play.");
      if (!play && grant.kind === "play")
        throw Error("This grant does not permit a file download.");
      const objectKey = play ? grant.prefix + safePath(path) : grant.key;
      if (
        play &&
        (!grant.prefix.startsWith("marketplace/browser/") ||
          !objectKey.startsWith(grant.prefix))
      )
        throw Error("Invalid browser-build scope.");
      if (
        !grant.key.startsWith("marketplace/") ||
        grant.key.startsWith("private-agreements/")
      )
        throw Error("Invalid product-file scope.");
      if (request.method === "HEAD")
        await backend(env, { token }, "authorize");
      const object = await env.UPLOADS.get(objectKey, { range: request.headers });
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
      if (play) {
        headers.set(
          "Content-Security-Policy",
          `default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors ${env.LIVE_ORIGIN}`,
        );
      } else {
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
      }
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
