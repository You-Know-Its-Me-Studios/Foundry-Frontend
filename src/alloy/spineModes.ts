import { alloyPath } from "../domain/origins";

/** The primary AppRail entry a screen belongs to inside Alloy's single-rail shell. */
export type SpineMode = "pulse" | "alloy" | "messages" | "hub" | "explore" | "create" | "settings";

/** Dedicated Pulse routes (feed, share, thread, and Alloy profile). */
export function isPulsePath(pathname: string) {
  const path = pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  return (
    path === "/pulse" ||
    path === "/home" ||
    path === "/share" ||
    /^\/posts\/[^/]+$/.test(path) ||
    /^\/people\/[^/]+$/.test(path)
  );
}

/** Public Alloy destinations: Pulse, threads, profiles, and the bare `/` landing for signed-out
 * visitors. Signed-in Alloy members opening `/` land on Adaptive Studio Home. */
export function isHomePath(pathname: string) {
  const path = pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  return path === "/" || isPulsePath(pathname);
}

/** Routes whose AppRail highlight is determined solely from the URL pathname. */
export function treelessMode(pathname: string): SpineMode | undefined {
  if (isPulsePath(pathname)) return "pulse";
  if (pathname.startsWith(alloyPath("/alloy/settings"))) return "settings";
  if (pathname === alloyPath("/alloy/communities")) return "explore";
  if (pathname === alloyPath("/alloy/communities/new")) return "create";
  if (pathname === alloyPath("/alloy/people")) return "messages";
  return undefined;
}
