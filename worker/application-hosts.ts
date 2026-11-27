import { ALLOY_ORIGIN, isAlloyHostname, isPlayHostname } from "../src/domain/origins";
const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/;
export function applicationHostRedirect(request: Request): Response | undefined {
  const url = new URL(request.url), foundry = ["joinfoundry.xyz", "www.joinfoundry.xyz"].includes(url.hostname);
  if (foundry && (/^\/alloy\//.test(url.pathname) || accountPath.test(url.pathname) && url.searchParams.get("app") === "alloy")) {
    const target = new URL(ALLOY_ORIGIN); target.pathname = url.pathname.replace(/^\/alloy(?=\/|$)/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  const prefix = isAlloyHostname(url.hostname) ? "/alloy" : undefined;
  if (prefix && (url.pathname === prefix || url.pathname.startsWith(prefix + "/"))) {
    url.pathname = url.pathname.slice(prefix.length) || "/";
    return new Response(null, { status: 308, headers: { Location: url.href, "Cache-Control": "no-store" } });
  }
}
/** Foundry Play's host serves only its own app, open to search engines. The full-screen player
 * page is cross-origin isolated, for games that need advanced browser features. */
async function playShell(request: Request, assets: Fetcher, url: URL): Promise<Response | undefined> {
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : "User-agent: *\nAllow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (/^\/(?:assets|media|presentation-images)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = await assets.fetch(new Request(new URL("/index.html", url.origin), { headers: { Accept: "text/html" } }));
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  if (/^\/games\/[a-z0-9-]{3,48}\/play$/.test(url.pathname)) {
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  }
  const result = new HTMLRewriter().on("title", { element: element => { element.setInnerContent("Foundry Play"); } }).on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/png"); element.setAttribute("href", "/media/foundry-f.png"); } }).on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } }).transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
export async function applicationShell(request: Request, assets: Fetcher): Promise<Response | undefined> {
  const url = new URL(request.url), alloy = isAlloyHostname(url.hostname);
  if (isPlayHostname(url.hostname)) return playShell(request, assets, url);
  if (!alloy) return;
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:assets|media|presentation-images|evidence|licenses)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = await assets.fetch(new Request(new URL("/index.html", url.origin), { headers: { Accept: "text/html" } }));
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex, nofollow"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  const result = new HTMLRewriter().on("title", { element: element => { element.setInnerContent("Alloy"); } }).on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", "/media/alloy-mark.svg?v=copper"); } }).on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } }).transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
