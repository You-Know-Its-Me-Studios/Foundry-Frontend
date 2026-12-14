
export interface SitemapEnv { SITEMAPS?: R2Bucket; ASSETS?: Fetcher }
interface FileDescriptor { path?: string; key: string; sha256: string; bytes: number }
interface SitemapManifest { version: 1; fence: number; generation: string; generatedAt: string; index: FileDescriptor; files: FileDescriptor[] }
const PREFIX = "public-discovery/v1/";
const GENERATION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FILE = /^(?:pages|(?:people|projects|roles|resources|sessions|courses|products|stores|links|presskits)-[1-9]\d{0,5})\.xml$/;
const HASH = /^[0-9a-f]{64}$/;
const LIMIT = 50 * 1024 * 1024;
// Pages re-authorize on every request, so an older inventory exposes nothing; it only goes stale.
const MAX_AGE = 7 * 24 * 60 * 60000;
function unavailable(status = 503) {
  return new Response(status === 404 ? "Not Found\n" : "Sitemap files are temporarily unavailable.\n", { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...(status === 503 ? { "Retry-After": "60" } : {}) } });
}
function descriptor(value: unknown, key: string): value is FileDescriptor {
  if (!value || typeof value !== "object") return false;
  const file = value as FileDescriptor;
  return file.key === key && typeof file.sha256 === "string" && HASH.test(file.sha256) && Number.isSafeInteger(file.bytes) && file.bytes > 0 && file.bytes <= LIMIT;
}
async function manifest(bucket: R2Bucket): Promise<SitemapManifest> {
  const object = await bucket.get(PREFIX + "current.json");
  if (!object || object.size > 16 * 1024 * 1024) throw new Error("Sitemap manifest unavailable");
  const value = await object.json<SitemapManifest>();
  if (value.version !== 1 || !Number.isSafeInteger(value.fence) || value.fence < 1 || !GENERATION.test(value.generation) || typeof value.generatedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.generatedAt) || !Number.isFinite(Date.parse(value.generatedAt)) || !Array.isArray(value.files) || !value.files.length || value.files.length > 50000 || !descriptor(value.index, `${PREFIX}generations/${value.generation}/index.xml`)) throw new Error("Invalid sitemap manifest");
  const seen = new Set<string>();
  for (const file of value.files) {
    if (typeof file.path !== "string") throw new Error("Invalid sitemap path");
    const name = file.path.slice(`/sitemaps/${value.generation}/`.length);
    if (file.path !== `/sitemaps/${value.generation}/${name}` || !FILE.test(name) || seen.has(file.path) || !descriptor(file, `${PREFIX}generations/${value.generation}/${name}`)) throw new Error("Invalid sitemap descriptor");
    seen.add(file.path);
  }
  if (!seen.has(`/sitemaps/${value.generation}/pages.xml`)) throw new Error("Static sitemap missing from generation");
  return value;
}
function matchesEtag(header: string | null, etag: string): boolean {
  if (!header) return false;
  const normalize = (value: string) => value.trim().replace(/^W\//i, "");
  const target = normalize(etag);
  return header.split(",").some(part => {
    const candidate = part.trim();
    return candidate === "*" || normalize(candidate) === target;
  });
}
async function serve(bucket: R2Bucket, key: string, request: Request, expected?: FileDescriptor) {
  const object = request.method === "HEAD" ? await bucket.head(key) : await bucket.get(key);
  if (!object) return unavailable(expected ? 503 : 404);
  const hash = object.customMetadata?.sha256;
  if (!hash || !HASH.test(hash) || object.size < 1 || object.size > LIMIT || expected && (object.size !== expected.bytes || hash !== expected.sha256)) return unavailable();
  const baseHeaders: Record<string, string> = {
    "Cache-Control": "public, max-age=300, no-transform",
    "ETag": object.httpEtag,
    "Last-Modified": object.uploaded.toUTCString(),
    "X-Content-Type-Options": "nosniff",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    ...(new URL(request.url).hostname !== "joinfoundry.xyz" ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
  };
  if (matchesEtag(request.headers.get("If-None-Match"), object.httpEtag)) {
    const stream = (object as R2ObjectBody).body as { cancel?: () => Promise<void> } | undefined;
    if (request.method !== "HEAD" && typeof stream?.cancel === "function") await stream.cancel();
    return new Response(null, { status: 304, headers: baseHeaders });
  }
  let body: ArrayBuffer | ReadableStream | Uint8Array | null = null;
  let byteLength = object.size;
  if (request.method !== "HEAD") {
    const bodyObject = object as R2ObjectBody;
    if (typeof bodyObject.arrayBuffer === "function") {
      const buffer = await bodyObject.arrayBuffer();
      body = buffer;
      byteLength = buffer.byteLength;
    } else {
      body = bodyObject.body;
    }
  }
  return new Response(body, { headers: {
    "Content-Type": "application/xml; charset=utf-8",
    "Content-Length": String(byteLength),
    ...baseHeaders,
  } });
}
/** Discovery snapshots come only from R2. The producer's separate build artifact
 * comes directly from ASSETS; neither path falls through to an API or SPA. */
async function resource(request: Request, env: SitemapEnv): Promise<Response | undefined> {
  const url = new URL(request.url), path = url.pathname;
  if (path === "/sitemap-pages.xml") {
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    if (!env.ASSETS) return unavailable();
    const source = await env.ASSETS.fetch(new Request(new URL(path, url.origin), { method: request.method }));
    if (!source.ok || !source.headers.get("content-type")?.includes("xml")) return unavailable();
    const headers = new Headers(source.headers);
    headers.set("Content-Type", "application/xml; charset=utf-8");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(request.method === "HEAD" ? null : source.body, { status: source.status, headers });
  }
  if (path !== "/sitemap.xml" && path !== "/sitemap-foundry.xml" && path !== "/sitemaps" && !path.startsWith("/sitemaps/")) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  if (!env.SITEMAPS) return unavailable();
  try {
    const current = await manifest(env.SITEMAPS);
    if (Date.now() - Date.parse(current.generatedAt) > MAX_AGE || Date.parse(current.generatedAt) > Date.now() + 60000) return unavailable();
    const parts = /^\/sitemaps\/([^/]+)\/([^/]+)$/.exec(path);
    if (parts) {
      if (!GENERATION.test(parts[1]) || !FILE.test(parts[2])) return unavailable(404);
      // Generation URLs are internal; current or retired, each one moves to its stable URL.
      return new Response(null, { status: 301, headers: { Location: `https://joinfoundry.xyz/sitemaps/${parts[2]}`, "Cache-Control": "no-store" } });
    }
    const isCompleteSitemap = path === "/sitemap.xml" || path === "/sitemap-foundry.xml" || path === "/sitemaps/all.xml";
    if (!isCompleteSitemap && !FILE.test(path.slice("/sitemaps/".length))) return unavailable(404);
    const file = isCompleteSitemap ? current.index : current.files.find(item => item.path === `/sitemaps/${current.generation}/${path.slice("/sitemaps/".length)}`);
    return file ? await serve(env.SITEMAPS, file.key, request, file) : unavailable(404);
  } catch (error) {
    console.error("Sitemap file delivery failed", error instanceof Error ? error.message : "Unknown storage error");
    return unavailable();
  }
}

export async function sitemapResource(request: Request, env: SitemapEnv): Promise<Response | undefined> {
  const response = await resource(request, env);
  if (!response) return undefined;
  if (request.method === "HEAD" && response.body !== null) return new Response(null, response);
  return response;
}
