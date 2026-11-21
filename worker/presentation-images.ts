import { applicationSetCookie, publicReadHeaders } from "./edge-identity";

type Env = { API_BASE_URL: string; PAYMENT_JOB_SECRET?: string };
const failure = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** Cache immutable bytes, never the authority to read them. Even browser 304s
 * require a fresh anonymous origin check, with no stale-on-error fallback. */
export async function presentationImage(request: Request, env: Env, context: ExecutionContext): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/presentation-images/")) return;
  if (!["GET", "HEAD"].includes(request.method)) return failure(405);
  if (!/^\/presentation-images\/[a-zA-Z0-9_-]{1,160}\/[a-f0-9]{32}\/\d{1,4}\.webp$/.test(url.pathname) || url.search) return failure(404);
  const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}${url.pathname}`);
  // A private cache namespace prevents assets or public fetch caching from
  // returning these bytes without passing through this authorization gate.
  const key = new Request(`${url.origin}/__image-bytes/${encodeURIComponent(endpoint.origin)}${url.pathname}`);
  const cache = await caches.open("presentation-images-v1");
  const cached = await cache.match(key);
  const method = cached || request.method === "HEAD" ? "HEAD" : "GET";
  try {
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET, method);
    headers.set("Accept", "image/webp");
    const checked = await fetch(endpoint, { method, headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (checked.status !== 200 || checked.headers.get("X-Public-Image") !== "1" || checked.headers.get("Content-Type") !== "image/webp" || applicationSetCookie(checked.headers)) {
      if (cached) context.waitUntil(cache.delete(key));
      await checked.body?.cancel();
      return failure([403, 404].includes(checked.status) ? 404 : 503);
    }
    const bytes = Number(checked.headers.get("Content-Length"));
    if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > 10 * 1024 * 1024) { await checked.body?.cancel(); return failure(503); }
    const responseHeaders = new Headers({
      "Content-Type": "image/webp", "Content-Length": String(bytes),
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-site",
      "X-Image-Cache": cached ? "HIT" : "MISS",
    });
    for (const name of ["ETag", "Server-Timing"]) { const value = checked.headers.get(name); if (value) responseHeaders.set(name, value); }
    const etag = checked.headers.get("ETag");
    if (cached && (cached.headers.get("ETag") !== etag || cached.headers.get("Content-Length") !== String(bytes))) {
      context.waitUntil(cache.delete(key));
      return failure(503);
    }
    if (etag && request.headers.get("If-None-Match") === etag) {
      await checked.body?.cancel();
      responseHeaders.delete("Content-Length");
      return new Response(null, { status: 304, headers: responseHeaders });
    }
    if (request.method === "HEAD") return new Response(null, { headers: responseHeaders });
    const response = new Response(cached ? cached.body : checked.body, { headers: responseHeaders });
    if (!cached) {
      const stored = response.clone();
      stored.headers.set("Cache-Control", "public, max-age=86400, immutable");
      context.waitUntil(cache.put(key, stored));
    }
    return response;
  } catch {
    return failure(503);
  }
}
