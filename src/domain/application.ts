import { ALLOY_ORIGIN, alloyPath, browserHostname, isAlloyHostname, isAdminHostname } from "./origins";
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
  /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password)\/?$/.test(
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
  if (path && /^\/alloy\/.+/.test(path)) return "alloy";
  const requested = new URLSearchParams(search).get("app");
  return (isAuthenticationPath(pathname) || path === "/onboarding") && isApplication(requested)
    ? requested
    : "foundry";
}
export function safeApplicationDestination(
  value: string | null | undefined,
  application: Application
): string {
  const fallback = application === "alloy"
    ? isAlloyHostname(browserHostname()) ? "/" : ALLOY_ORIGIN
    : "/workspace";
  if (
    !value ||
    value.length > 2048 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value)
  )
    return fallback;
  const parsed = new URL(value, "https://application.invalid");
  if (
    application === "foundry" &&
    isAdminHostname(browserHostname()) &&
    (parsed.pathname === "/" ||
      /^\/(?:marketplace|status|moderation|policies)(?:\/|$)/.test(parsed.pathname))
  )
    parsed.pathname = `/administration${parsed.pathname === "/" ? "" : parsed.pathname}`;
  const path = canonicalPath(parsed.pathname);
  if (!path) return fallback;
  // Foundry's exact /alloy URL is public product information. An Alloy
  // authentication return to its former root still opens the real application.
  if (application === "alloy" && (path === "/alloy" || path === "/alloy/")) return fallback;
  if (isAuthenticationPath(path) || path === "/onboarding" || path === "/alloy/onboarding")
    return fallback;
  const alloy =
    /^\/alloy\/.+/.test(path) ||
    (isAlloyHostname(browserHostname()) &&
      (path === "/" ||
        /^\/(?:messages|people|communities|settings|invites|live|search|templates|analytics|flux|files|notifications)(?:\/|$)/.test(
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
export const onboardingPath = (application: Application, next?: string) =>
  authenticationPath(
    application === "alloy" ? alloyPath("/alloy/onboarding") : "/onboarding",
    application,
    next
  );

/** A same-tab policy detour may carry orientation, scoped to the current account/app. */
export function setupReturnDestination(
  state: unknown,
  application: Application,
  profileId: string | null | undefined
) {
  if (!profileId || !state || typeof state !== "object" || !("setupReturn" in state)) return;
  const value = state.setupReturn;
  if (
    !value ||
    typeof value !== "object" ||
    !("profileId" in value) ||
    value.profileId !== profileId ||
    !("application" in value) ||
    value.application !== application ||
    !("next" in value) ||
    typeof value.next !== "string"
  )
    return;
  return onboardingPath(
    application,
    value.next ? safeApplicationDestination(value.next, application) : undefined
  );
}

/** Canonicalize the server's authenticated redirect, including its onboarding gate. */
export function authenticationResultDestination(
  value: string | undefined,
  application: Application,
  fallback?: string
) {
  if (
    value &&
    [
      application === "alloy" ? alloyPath("/alloy/onboarding") : "/onboarding",
      ...(application === "alloy" ? ["/alloy/onboarding"] : [])
    ].includes(value.split("?", 1)[0])
  ) {
    const params = new URLSearchParams(value.split("?")[1]);
    return onboardingPath(
      application,
      params.get("next") || (application === "foundry" ? undefined : fallback)
    );
  }
  return safeApplicationDestination(value || fallback, application);
}
