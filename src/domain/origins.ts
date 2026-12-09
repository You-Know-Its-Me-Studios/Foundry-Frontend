import { DEV_PREVIEW_HOST } from "./site-hosts";

export const FOUNDRY_ORIGIN = "https://joinfoundry.xyz";
export const ALLOY_ORIGIN = "https://alloy.joinfoundry.xyz";
export const isAlloyHostname = (hostname: string) =>
  hostname.toLowerCase() === "alloy.joinfoundry.xyz";
let renderHostname: string | undefined;
export const browserHostname = () =>
  renderHostname ?? (typeof window === "undefined" ? "joinfoundry.xyz" : window.location.hostname);
/** Renders a page at the edge with the addresses it has on `hostname` (Glint's links on Glint's
 * host). `render` is synchronous, so no other request's render runs while the host is set. */
export function renderingOnHost<T>(hostname: string, render: () => T): T {
  const previous = renderHostname;
  renderHostname = hostname;
  try {
    return render();
  } finally {
    renderHostname = previous;
  }
}
export const GLINT_ORIGIN = "https://glint.joinfoundry.xyz";
/** Glint: a Foundry-account browser-game site on its own host (GLINT_ORIGIN). */
export const isGlintHostname = (hostname: string) =>
  hostname.toLowerCase() === new URL(GLINT_ORIGIN).hostname;
/** Hosts that serve Glint under /glint, since they have no Glint host of their own. */
export const servesGlintUnderPath = (hostname = browserHostname()) =>
  ["localhost", "127.0.0.1", "[::1]", DEV_PREVIEW_HOST].includes(hostname.toLowerCase());
/** A link to a Glint page from Foundry or Alloy: Glint's own host, or /glint where Glint is served
 * under a path (locally and on the dev preview). */
export const glintUrl = (path: string) => (servesGlintUnderPath() ? `/glint${path}` : `${GLINT_ORIGIN}${path}`);
/** A Foundry page from Glint or Alloy: Foundry's host, or the same host where Foundry serves them
 * under a path (locally and on the dev preview). */
export const foundryUrl = (path: string) => {
  const host = browserHostname();
  return isGlintHostname(host) || isAlloyHostname(host) ? `${FOUNDRY_ORIGIN}${path}` : path;
};
/** True on a Glint page: anywhere on Glint's own host, or under /glint where Glint is served under a
 * path (locally and on the dev preview). */
export const isGlintPage = (
  pathname = typeof window === "undefined" ? "/" : window.location.pathname,
  hostname = browserHostname()
) => isGlintHostname(hostname) || (servesGlintUnderPath(hostname) && /^\/glint(?:\/|$)/.test(pathname));
/** A Glint address on the current host: the root on Glint's host, /glint locally and on the dev preview. */
export function glintPath(path: string) {
  if (isGlintHostname(browserHostname())) return path;
  return path === "/" ? "/glint" : `/glint${path}`;
}
export function alloyPath(path: string) {
  const host = browserHostname();
  if (isAlloyHostname(host))
    return path.replace(/^\/alloy(?=\/|[?#]|$)/, "") || "/";
  if (path === "/alloy") {
    // The dev preview serves Alloy under /alloy on its own host, as local development does.
    const local = ["localhost", "127.0.0.1", "[::1]", DEV_PREVIEW_HOST].includes(host);
    const browserDev = typeof window !== "undefined" && import.meta.env.DEV;
    return local || browserDev ? "/alloy" : ALLOY_ORIGIN;
  }
  return path;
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
      "glint.joinfoundry.xyz"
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
      GLINT_ORIGIN,
      "https://www.joinfoundry.xyz"
    ].includes(url.origin) ||
    url.username ||
    url.password
  )
    return value;
  if (/^\/alloy\/.+/.test(url.pathname) || url.pathname === "/alloy" && isAlloyHostname(hostname)) {
    url.pathname = url.pathname.replace(/^\/alloy/, "") || "/";
    url.hostname = "alloy.joinfoundry.xyz";
  } else if (
    isAlloyHostname(hostname) &&
    /^(?:\/(?:workspace|projects|testing|marketplace|stores|learning|pricing|help|terms|privacy|portfolio|blog)(?:\/|$)|\/people\/)/.test(
      url.pathname
    )
  )
    url.hostname = "joinfoundry.xyz";
  else if (
    isGlintHostname(hostname) &&
    /^(?:\/(?:workspace|projects|testing|marketplace|stores|learning|pricing|terms|privacy|portfolio|blog)(?:\/|$)|\/people\/)/.test(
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
