import { alloyPath } from "../domain/origins";

/** The spine entry a screen belongs to. Alloy, Direct Messages and a Hub list their contents in the
 * tree; the other modes fill the page on their own. */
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
 * visitors. Signed-in Alloy members opening `/` land directly on the Studio Floor. */
export function isHomePath(pathname: string) {
  const path = pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  return path === "/" || isPulsePath(pathname);
}

/** The modes the address decides on its own. None of them has a tree, so the shell shown while
 * Alloy loads can leave the tree out too. This module stays small: the main bundle imports it. */
export function treelessMode(pathname: string): SpineMode | undefined {
  if (isPulsePath(pathname)) return "pulse";
  if (pathname.startsWith(alloyPath("/alloy/settings"))) return "settings";
  if (pathname === alloyPath("/alloy/communities")) return "explore";
  if (pathname === alloyPath("/alloy/communities/new")) return "create";
  return undefined;
}
