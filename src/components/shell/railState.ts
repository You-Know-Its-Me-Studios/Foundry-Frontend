import { useSyncExternalStore } from "react";

/** Whether the app rail is collapsed to its 64px strip of icons. One choice serves every app: the
 * foundry_rail cookie, shared across joinfoundry.xyz and its subdomains, and localStorage
 * foundry-rail. <html data-rail="collapsed"> carries it to CSS, which alone sets the rail's width. */
const STORAGE_KEY = "foundry-rail";
const COOKIE = "foundry_rail";
/** Keys from the per-app rails this one replaced. */
const RETIRED_KEYS = [/^foundry:workspace:sidebar-collapsed$/, /^foundry:alloy:spine-collapsed:/];

/** Marks <html> before first paint on pages the edge renders ahead of the app (Foundry's public
 * pages), so their rail is drawn at the saved width. index.html runs this exact text inline and the
 * worker allows it by its hash (worker/index.ts); change both together. */
export const RAIL_STATE_SCRIPT =
  '(function(){try{var m=document.cookie.match(/(?:^|;\\s*)foundry_rail=(collapsed|expanded)/);var v=m?m[1]:localStorage.getItem("foundry-rail");if(v==="collapsed")document.documentElement.setAttribute("data-rail","collapsed");}catch(e){}})();';

function read(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const cookie = document.cookie.match(/(?:^|;\s*)foundry_rail=(collapsed|expanded)/)?.[1];
    if (cookie) return cookie === "collapsed";
  } catch {
    // Cookie access can be restricted; storage still answers.
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === "collapsed";
  } catch {
    return false;
  }
}

function removeRetiredKeys() {
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key && RETIRED_KEYS.some(pattern => pattern.test(key))) localStorage.removeItem(key);
    }
  } catch {
    // Storage is optional.
  }
}

let collapsed: boolean | undefined;
const listeners = new Set<() => void>();

function mark(value: boolean) {
  if (value) document.documentElement.setAttribute("data-rail", "collapsed");
  else document.documentElement.removeAttribute("data-rail");
}

function snapshot() {
  if (collapsed === undefined) {
    collapsed = read();
    mark(collapsed);
    removeRetiredKeys();
  }
  return collapsed;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setRailCollapsed(value: boolean) {
  collapsed = value;
  mark(value);
  const state = value ? "collapsed" : "expanded";
  const domain = /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname) ? "; Domain=joinfoundry.xyz" : "";
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie = `${COOKIE}=${state}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
  } catch {
    // Storage below keeps the choice on this origin.
  }
  try {
    localStorage.setItem(STORAGE_KEY, state);
  } catch {
    // The current page keeps the choice when storage is blocked.
  }
  listeners.forEach(listener => listener());
}

/** The saved choice. Server rendering and hydration read "expanded"; the inline script has already
 * drawn the saved width, and React catches up right after. */
export function useRailCollapsed() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
