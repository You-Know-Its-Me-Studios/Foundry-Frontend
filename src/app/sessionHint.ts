/** Non-secret UI presentation hint indicating this browser last held an active signed-in
 * Foundry session. Used only to prevent flashing the anonymous cold marketing homepage on `/`
 * before session bootstrap completes, and to let the edge worker serve the app shell instead
 * of anonymous marketing HTML for returning signed-in members. Never grants authorization. */
const COOKIE = "foundry_member_hint";
const STORAGE_KEY = "foundry-member-hint";

export function hasMemberHintCookie(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) return false;
  return /(?:^|;\s*)foundry_member_hint=1(?:;|$)/.test(cookieHeader);
}

export function readMemberHint(): boolean {
  if (typeof document === "undefined") return false;
  try {
    if (hasMemberHintCookie(document.cookie)) return true;
  } catch {
    // Cookie access can be restricted; storage still answers.
  }
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(STORAGE_KEY) === "1";
    }
  } catch {
    // Storage is optional.
  }
  return false;
}

export function writeMemberHint(signedIn: boolean) {
  const domain =
    typeof location !== "undefined" && /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname)
      ? "; Domain=joinfoundry.xyz"
      : "";
  const secure =
    typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  try {
    if (typeof document !== "undefined") {
      if (signedIn) {
        document.cookie = `${COOKIE}=1; Path=/; Max-Age=2592000; SameSite=Lax${domain}${secure}`;
      } else {
        document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${domain}${secure}`;
        // Also clear host-only cookie if one was set before domain scoping.
        if (domain) {
          document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
        }
      }
    }
  } catch {
    // Storage below keeps the hint on this origin.
  }
  try {
    if (typeof localStorage !== "undefined") {
      if (signedIn) localStorage.setItem(STORAGE_KEY, "1");
      else localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage is optional.
  }
}
