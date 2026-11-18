export const FOUNDRY_ORIGIN = "https://joinfoundry.xyz";
export const ALLOY_ORIGIN = "https://alloy.joinfoundry.xyz";
export const ADMIN_ORIGIN = "https://admin.joinfoundry.xyz";
export const isAlloyHostname = (hostname: string) =>
  hostname.toLowerCase() === "alloy.joinfoundry.xyz";
export const isAdminHostname = (hostname: string) =>
  hostname.toLowerCase() === "admin.joinfoundry.xyz";
export const browserHostname = () =>
  typeof window === "undefined" ? "joinfoundry.xyz" : window.location.hostname;
export function alloyPath(path: string) {
  const host = browserHostname();
  if (isAlloyHostname(host))
    return path.replace(/^\/alloy(?=\/|[?#]|$)/, "") || "/";
  if (path === "/alloy") {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(host);
    const browserDev = typeof window !== "undefined" && import.meta.env.DEV;
    return local || browserDev ? "/alloy/home" : ALLOY_ORIGIN;
  }
  return path;
}
export function adminPath(path: string) {
  return isAdminHostname(browserHostname())
    ? path.replace(/^\/administration(?=\/|[?#]|$)/, "") || "/"
    : path;
}
/** Only platform routes acquire an application origin. Arbitrary external
 * destinations and user content are never accepted as authentication returns. */
export function canonicalDestination(value: string, hostname = browserHostname()): string {
  if (!value.startsWith("/") && !/^https?:\/\//.test(value)) return value;
  if (
    ![
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
      "alloy.joinfoundry.xyz",
      "admin.joinfoundry.xyz"
    ].includes(hostname.toLowerCase())
  )
    return value;
  let url: URL;
  try {
    url = new URL(value, `https://${hostname}`);
  } catch {
    return value;
  }
  if (
    ![
      FOUNDRY_ORIGIN,
      ALLOY_ORIGIN,
      ADMIN_ORIGIN,
      "https://www.joinfoundry.xyz"
    ].includes(url.origin) ||
    url.username ||
    url.password
  )
    return value;
  if (/^\/alloy\/.+/.test(url.pathname) || url.pathname === "/alloy" && isAlloyHostname(hostname)) {
    url.pathname = url.pathname.replace(/^\/alloy/, "") || "/";
    url.hostname = "alloy.joinfoundry.xyz";
  } else if (/^\/administration(?:\/|$)/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/^\/administration/, "") || "/";
    url.hostname = "admin.joinfoundry.xyz";
  } else if (
    (isAlloyHostname(hostname) || isAdminHostname(hostname)) &&
    /^(?:\/(?:workspace|projects|marketplace|stores|learning|pricing|help|terms|privacy|moderation|portfolio)(?:\/|$)|\/people\/)/.test(
      url.pathname
    )
  )
    url.hostname = "joinfoundry.xyz";
  return url.origin === `https://${hostname}`
    ? `${url.pathname}${url.search}${url.hash}`
    : url.href;
}

export function legacyAlloyPath(path: string) {
  return isAlloyHostname(browserHostname()) && !/^\/alloy(?:\/|$)/.test(path)
    ? `/alloy${path === "/" ? "" : path}`
    : path;
}
