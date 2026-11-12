import {
  onboardingPath,
  safeApplicationDestination,
  type Application
} from "../domain/application";

const key = (application: Application, profileId: string) =>
  `foundry:setup-return:${application}:${profileId}`;
/** Task orientation only. This never contains or establishes verification/assurance. */
export function validatedSetupReturn(value: unknown, application: Application): string | undefined {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value)
  )
    return;
  const url = new URL(value, "https://application.invalid");
  if (
    url.pathname !== (application === "alloy" ? "/alloy/onboarding" : "/onboarding") ||
    (url.searchParams.has("app") && url.searchParams.get("app") !== application)
  )
    return;
  return (
    onboardingPath(
      application,
      url.searchParams.get("next")
        ? safeApplicationDestination(url.searchParams.get("next"), application)
        : undefined
    ) + (url.hash === "#identity" ? url.hash : "")
  );
}
export function rememberSetupReturn(
  value: unknown,
  application: Application,
  profileId: string | null | undefined
) {
  const destination = validatedSetupReturn(value, application);
  if (!profileId || !destination) return;
  try {
    sessionStorage.setItem(key(application, profileId), destination);
  } catch {
    /* The authoritative callback or existing safe fallback still applies when browser storage is unavailable. */
  }
}
export function restoredSetupNext(
  application: Application,
  profileId: string | null | undefined
): string | undefined {
  if (!profileId) return;
  try {
    const value = validatedSetupReturn(
      sessionStorage.getItem(key(application, profileId)),
      application
    );
    return value
      ? new URL(value, "https://application.invalid").searchParams.get("next") || undefined
      : undefined;
  } catch {
    return undefined;
  }
}
export function clearSetupReturn(application: Application, profileId: string | null | undefined) {
  if (!profileId) return;
  try {
    sessionStorage.removeItem(key(application, profileId));
  } catch {
    /* Account/application keys remain isolated when browser storage is unavailable. */
  }
}
export function clearApplicationSetupReturns(application: Application) {
  try {
    const prefix = `foundry:setup-return:${application}:`;
    for (const item of Object.keys(sessionStorage))
      if (item.startsWith(prefix)) sessionStorage.removeItem(item);
  } catch {
    /* No stored orientation can be read while browser storage is unavailable. */
  }
}
