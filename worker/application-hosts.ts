import { ALLOY_ORIGIN, ADMIN_ORIGIN, isAlloyHostname, isAdminHostname } from "../src/domain/origins";
const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/;
export function applicationHostRedirect(request: Request): Response | undefined {
  const url = new URL(request.url), foundry = ["joinfoundry.xyz", "www.joinfoundry.xyz"].includes(url.hostname);
  if (foundry && url.pathname === "/alloy/") {
    url.pathname = "/alloy";
    url.protocol = "https:";
    url.hostname = "joinfoundry.xyz";
    return new Response(null, { status: 308, headers: { Location: url.href, "Cache-Control": "no-store" } });
  }
  if (foundry && (/^\/alloy\//.test(url.pathname) || accountPath.test(url.pathname) && url.searchParams.get("app") === "alloy")) {
    const target = new URL(ALLOY_ORIGIN); target.pathname = url.pathname.replace(/^\/alloy(?=\/|$)/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  if (foundry && /^\/administration(?:\/|$)/.test(url.pathname)) {
    const target = new URL(ADMIN_ORIGIN); target.pathname = url.pathname.replace(/^\/administration/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store" } });
  }
  const prefix = isAlloyHostname(url.hostname) ? "/alloy" : isAdminHostname(url.hostname) ? "/administration" : undefined;
  if (prefix && (url.pathname === prefix || url.pathname.startsWith(prefix + "/"))) {
    url.pathname = url.pathname.slice(prefix.length) || "/";
    return new Response(null, { status: 308, headers: { Location: url.href, "Cache-Control": "no-store" } });
  }
}
export async function applicationShell(request: Request, assets: Fetcher): Promise<Response | undefined> {
  const url = new URL(request.url), alloy = isAlloyHostname(url.hostname), admin = isAdminHostname(url.hostname);
  if (!alloy && !admin) return;
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:assets|media|presentation-images|evidence|licenses)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = await assets.fetch(new Request(new URL("/index.html", url.origin), { headers: { Accept: "text/html" } }));
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex, nofollow"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  const result = new HTMLRewriter().on("title", { element: element => { element.setInnerContent(alloy ? "Alloy" : "Foundry Administration"); } }).on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-mark.svg?v=copper"); } }).on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } }).transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
