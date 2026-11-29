import { alloyPath } from "../domain/origins";

/** The spine entry a screen belongs to. Alloy, Direct Messages and a Hub list their contents in the
 * tree; the other modes fill the page on their own. */
export type SpineMode = "pulse" | "alloy" | "messages" | "hub" | "explore" | "create" | "settings";

/** Pulse, a thread and an Alloy profile are public: they open without an account or Alloy access.
 * The share screen is Pulse with a draft, so members without Alloy access can share too. */
export function isHomePath(pathname: string) {
  const path = pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  return (
    path === "/" ||
    path === "/home" ||
    path === "/share" ||
    /^\/posts\/[^/]+$/.test(path) ||
    /^\/people\/[^/]+$/.test(path)
  );
}

/** The modes the address decides on its own. None of them has a tree, so the shell shown while
 * Alloy loads can leave the tree out too. This module stays small: the main bundle imports it. */
export function treelessMode(pathname: string): SpineMode | undefined {
  if (isHomePath(pathname)) return "pulse";
  if (pathname.startsWith(alloyPath("/alloy/settings"))) return "settings";
  if (pathname === alloyPath("/alloy/communities")) return "explore";
  if (pathname === alloyPath("/alloy/communities/new")) return "create";
  return undefined;
}
