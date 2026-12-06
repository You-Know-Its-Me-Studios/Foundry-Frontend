import { ALLOY_ORIGIN, alloyPath, browserHostname, isAlloyHostname, isGlintPage, glintPath } from "./origins";
import { DEV_PREVIEW_HOST } from "./site-hosts";
export type Application = "foundry" | "alloy";
export const isApplication = (value: unknown): value is Application =>
  value === "foundry" || value === "alloy";
function canonicalPath(pathname: string): string | undefined {
  try {
    if (/%(?:2f|5c|00)/i.test(pathname)) return;
    const decoded = decodeURIComponent(new URL(pathname, "https://application.invalid").pathname);
    if (/[\\\u0000-\u0020\u007f]/.test(decoded) || /%[0-9a-f]{2}/i.test(decoded)) return;
    return decoded.toLowerCase();
  } catch {
    return;
  }
}
export const isAuthenticationPath = (path: string) =>
  /^\/(?:sign-in(?:\/mfa)?|register|sign-up|verify-email|forgot-password|reset-password)\/?$/.test(
    canonicalPath(path) || ""
  );

/** Product routes are authoritative; only shared account routes accept app=. */
export function resolveApplication(
  pathname: string,
  search = "",
  hostname = browserHostname()
): Application {
  const path = canonicalPath(pathname);
  if (isAlloyHostname(hostname)) return "alloy";
  if (path && /^\/alloy(?:\/|$)/.test(path)) return "alloy";
  const requested = new URLSearchParams(search).get("app");
  return isAuthenticationPath(pathname) && isApplication(requested) ? requested : "foundry";
}
/** A safe destination for `application`, otherwise its home. Glint uses Foundry's session; on a
 * Glint page that home is Glint's own, since Glint has no /workspace. */
export function safeApplicationDestination(
  value: string | null | undefined,
  application: Application
): string {
  const fallback = application === "alloy"
    ? isAlloyHostname(browserHostname()) ? "/" : browserHostname() === DEV_PREVIEW_HOST ? "/alloy" : ALLOY_ORIGIN
    : isGlintPage() ? glintPath("/") : "/workspace";
  if (
    !value ||
    value.length > 2048 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value)
  )
    return fallback;
  const parsed = new URL(value, "https://application.invalid");
  const path = canonicalPath(parsed.pathname);
  if (!path) return fallback;
  if (isAuthenticationPath(path)) return fallback;
  const alloy =
    /^\/alloy(?:\/|$)/.test(path) ||
    (isAlloyHostname(browserHostname()) &&
      (path === "/" ||
        /^\/(?:messages|people|posts|dashboard|communities|settings|invites|search|analytics|amity|files|notifications|share)(?:\/|$)/.test(
          path
        )));
  return (alloy ? "alloy" : "foundry") === application
    ? application === "alloy"
      ? alloyPath(parsed.pathname + parsed.search + parsed.hash)
      : parsed.pathname + parsed.search + parsed.hash
    : fallback;
}
export function authenticationPath(
  path: string,
  application: Application,
  next?: string,
  extra: Record<string, string> = {}
) {
  const params = new URLSearchParams({ ...extra, app: application });
  if (next) params.set("next", safeApplicationDestination(next, application));
  return `${path}?${params}`;
}

/** Canonicalize the server's authenticated redirect. */
export function authenticationResultDestination(
  value: string | undefined,
  application: Application,
  fallback?: string
) {
  return safeApplicationDestination(value || fallback, application);
}
