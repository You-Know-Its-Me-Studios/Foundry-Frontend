export const FOUNDRY_ORIGIN = "https://joinfoundry.xyz";
/** Legacy subdomains retained only for permanent edge redirects and compatibility checks. */
export const ALLOY_ORIGIN = "https://alloy.joinfoundry.xyz";
export const isAlloyHostname = (hostname: string) =>
  hostname.toLowerCase() === "alloy.joinfoundry.xyz";
let renderHostname: string | undefined;
export const browserHostname = () =>
  renderHostname ?? (typeof window === "undefined" ? "joinfoundry.xyz" : window.location.hostname);
/** Renders a page at the edge with the addresses it has on `hostname`.
 * `render` is synchronous, so no other request's render runs while the host is set. */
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
/** Legacy Glint subdomain detector (edge permanently redirects it to joinfoundry.xyz/glint). */
export const isGlintHostname = (hostname: string) =>
  hostname.toLowerCase() === new URL(GLINT_ORIGIN).hostname;
/** Single-domain default: Glint is served under /glint everywhere except if momentarily accessed
 * on the legacy glint.joinfoundry.xyz subdomain before edge redirect. */
export const servesGlintUnderPath = (hostname = browserHostname()) => !isGlintHostname(hostname);

function normalizeSubpath(prefix: "/alloy" | "/glint", path: string) {
  if (!path || path === "/") return prefix;
  if (path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}#`)) {
    return path;
  }
  return path.startsWith("/") ? `${prefix}${path}` : `${prefix}/${path}`;
}

/** A same-origin link to a Glint page under /glint (never jumps to glint.joinfoundry.xyz). */
export const glintUrl = (path: string) => {
  const normalized = normalizeSubpath("/glint", path);
  const host = browserHostname();
  return isGlintHostname(host) || isAlloyHostname(host) ? `${FOUNDRY_ORIGIN}${normalized}` : normalized;
};
/** A Foundry page link on the unified domain (or absolute joinfoundry.xyz if on a legacy subdomain). */
export const foundryUrl = (path: string) => {
  const host = browserHostname();
  return isGlintHostname(host) || isAlloyHostname(host) ? `${FOUNDRY_ORIGIN}${path}` : path;
};
/** True on a Glint page: under /glint on Foundry's unified domain, or anywhere on legacy glint host. */
export const isGlintPage = (
  pathname = typeof window === "undefined" ? "/" : window.location.pathname,
  hostname = browserHostname()
) => isGlintHostname(hostname) || (servesGlintUnderPath(hostname) && /^\/glint(?:\/|$)/.test(pathname));
/** A Glint address on the current host: /glint/* on Foundry's unified domain (or root on legacy host). */
export function glintPath(path: string) {
  if (isGlintHostname(browserHostname())) {
    return path.replace(/^\/glint(?=\/|[?#]|$)/, "") || "/";
  }
  return normalizeSubpath("/glint", path);
}
/** A same-origin Alloy path under /alloy (never jumps to alloy.joinfoundry.xyz). */
export function alloyPath(path: string) {
  const host = browserHostname();
  if (isAlloyHostname(host)) {
    return path.replace(/^\/alloy(?=\/|[?#]|$)/, "") || "/";
  }
  return normalizeSubpath("/alloy", path);
}
const FOUNDRY_PLATFORM_PATH =
  /^(?:\/(?:workspace|projects|testing|marketplace|stores|learning|pricing|help|terms|privacy|portfolio|blog|live|creator|build-together|showdowns|series|sprints|kits|business-card|try|mcp|compare|links|review|roadmap|receipts|about|guidelines|manage|oauth|sign-in|register|sign-up|verify-email|forgot-password|reset-password)(?:\/|$)|\/people\/)/;
/** Keeps Foundry, Alloy (/alloy/*), and Glint (/glint/*) unified on joinfoundry.xyz and rewrites
 * legacy alloy./glint. subdomain links onto joinfoundry.xyz. Arbitrary external destinations and
 * sandboxed games.joinfoundry.xyz URLs are left untouched. */
export function canonicalDestination(value: string, hostname = browserHostname()): string {
  if (!value.startsWith("/") && !/^https?:\/\//.test(value)) return value;
  const host = hostname.toLowerCase();
  if (
    ![
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
      "alloy.joinfoundry.xyz",
      "glint.joinfoundry.xyz"
    ].includes(host)
  )
    return value;
  let url: URL;
  try {
    url = new URL(value, `https://${host}`);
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
  const relative = value.startsWith("/");
  if (url.origin === ALLOY_ORIGIN) {
    url.hostname = "joinfoundry.xyz";
    if (!(relative && isAlloyHostname(host) && FOUNDRY_PLATFORM_PATH.test(url.pathname))) {
      url.pathname = normalizeSubpath("/alloy", url.pathname);
    }
  } else if (url.origin === GLINT_ORIGIN) {
    url.hostname = "joinfoundry.xyz";
    if (!(relative && isGlintHostname(host) && FOUNDRY_PLATFORM_PATH.test(url.pathname))) {
      url.pathname = normalizeSubpath("/glint", url.pathname);
    }
  } else if (url.origin === "https://www.joinfoundry.xyz") {
    url.hostname = "joinfoundry.xyz";
  }
  return url.origin === `https://${host}`
    ? `${url.pathname}${url.search}${url.hash}`
    : url.href;
}

export function legacyAlloyPath(path: string) {
  return isAlloyHostname(browserHostname()) && !/^\/alloy(?:\/|$)/.test(path)
    ? `/alloy${path === "/" ? "" : path}`
    : path;
}
