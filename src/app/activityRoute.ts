export type RouteApplication = "foundry" | "alloy" | "glint";

function resolveHostname(hostname?: string): string {
  if (typeof hostname === "string") return hostname.toLowerCase();
  if (typeof location !== "undefined" && typeof location.hostname === "string") {
    return location.hostname.toLowerCase();
  }
  return "";
}

/** Application surface owning a path/host pair so Glint and Alloy "/" never collide with Foundry "/". */
export function routeApplication(path: string, hostname?: string): RouteApplication {
  const host = resolveHostname(hostname);
  if (host === "glint.joinfoundry.xyz" || host.startsWith("glint.")) return "glint";
  if (host === "alloy.joinfoundry.xyz" || host.startsWith("alloy.")) return "alloy";
  if (path === "/glint" || path.startsWith("/glint/")) return "glint";
  if (path === "/alloy" || path.startsWith("/alloy/")) return "alloy";
  return "foundry";
}

function normalizeGlintSubpath(sub: string): string {
  if (sub === "/") return "/glint";
  const exact = new Set([
    "/glint-pass",
    "/studio",
    "/search",
    "/jams",
    "/rooms",
    "/help",
    "/library",
    "/account",
    "/notifications",
    "/register",
    "/sign-in",
    "/verify-email"
  ]);
  if (exact.has(sub)) return `/glint${sub}`;
  const shapes: [RegExp, string][] = [
    [/^\/games\/[^/]+$/, "/glint/games/:slug"],
    [/^\/genres\/[^/]+$/, "/glint/genres/:genre"],
    [/^\/creators\/[^/]+$/, "/glint/creators/:handle"],
    [/^\/jams\/[^/]+$/, "/glint/jams/:slug"],
    [/^\/studio\/.+$/, "/glint/studio/:section"]
  ];
  for (const [pattern, shape] of shapes) if (pattern.test(sub)) return shape;
  return "/glint/other";
}

/** Known route shapes only. Unknown paths are grouped to avoid storing names or IDs. */
export function routePattern(path: string, hostname?: string): string {
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path || "/";
  const host = resolveHostname(hostname);
  const isGlintHost = host === "glint.joinfoundry.xyz" || host.startsWith("glint.");
  const isAlloyHost = host === "alloy.joinfoundry.xyz" || host.startsWith("alloy.");

  if (isGlintHost || normalized === "/glint" || normalized.startsWith("/glint/")) {
    const sub =
      normalized === "/glint"
        ? "/"
        : normalized.startsWith("/glint/")
          ? normalized.slice(6) || "/"
          : normalized;
    return normalizeGlintSubpath(sub);
  }

  if (isAlloyHost && normalized !== "/alloy" && !normalized.startsWith("/alloy/")) {
    if (normalized === "/") return "/alloy";
    if (/^\/[a-z-]{1,40}$/.test(normalized)) return `/alloy${normalized}`;
    return "/alloy/:section";
  }

  const exact = new Set([
    "/",
    "/register",
    "/sign-in",
    "/verify-email",
    "/welcome",
    "/business-card",
    "/try/business-card",
    "/try/package-xray",
    "/try/github-import",
    "/try/resume",
    "/mcp",
    "/testing",
    "/testing/new",
    "/testing/me",
    "/about",
    "/roadmap",
    "/marketplace",
    "/marketplace/cart",
    "/marketplace/sell",
    "/learning",
    "/learning/courses",
    "/projects",
    "/people",
    "/pricing",
    "/blog",
    "/help",
    "/workspace",
    "/workspace/testing",
    "/workspace/storefront",
    "/workspace/store",
    "/alloy",
    "/glint-pass",
    "/studio",
    "/search"
  ]);
  if (exact.has(normalized)) return normalized;
  const shapes: [RegExp, string][] = [
    [/^\/compare\/[^/]+$/, "/compare/:slug"],
    [/^\/testing\/claims\/[^/]+$/, "/testing/claims/:claimId"],
    [/^\/testing\/manage\/[^/]+$/, "/testing/manage/:id"],
    [/^\/testing\/[^/]+$/, "/testing/:id"],
    [/^\/games\/[^/]+$/, "/games/:slug"],
    [/^\/genres\/[^/]+$/, "/genres/:genre"],
    [/^\/creators\/[^/]+$/, "/creators/:handle"],
    [/^\/card\/[^/]+$/, "/card/:slug"],
    [/^\/marketplace\/products\/[^/]+$/, "/marketplace/products/:id"],
    [/^\/stores\/[^/]+$/, "/stores/:id"],
    [/^\/blog\/[^/]+$/, "/blog/:slug"],
    [/^\/help\/[^/]+\/[^/]+$/, "/help/:section/:slug"],
    [/^\/help\/[^/]+$/, "/help/:section"],
    [/^\/projects\/new$/, "/projects/new"],
    [/^\/projects\/[^/]+\/presskit$/, "/projects/:id/presskit"],
    [/^\/projects\/[^/]+\/edit$/, "/projects/:id/edit"],
    [/^\/projects\/[^/]+$/, "/projects/:id"],
    [/^\/people\/[^/]+$/, "/people/:id"],
    [/^\/learning\/courses\/[^/]+\/edit$/, "/learning/courses/:id/edit"],
    [/^\/learning\/courses\/[^/]+$/, "/learning/courses/:id"],
    [/^\/learning\/[^/]+$/, "/learning/:id"],
    [/^\/workspace\/marketplace\/products\/[^/]+$/, "/workspace/marketplace/products/:id"],
    [/^\/alloy\/.+$/, "/alloy/:section"]
  ];
  for (const [pattern, shape] of shapes) if (pattern.test(normalized)) return shape;
  if (/^\/(?:workspace|marketplace|learning|alloy)\/[a-z-]{1,40}$/.test(normalized)) return normalized;
  return "/other";
}
