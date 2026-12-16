import {
  createContext,
  createElement,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode
} from "react";

/** Whether the app rail is collapsed to its 60px strip of icons. One choice serves every app: the
 * foundry_rail cookie, shared across joinfoundry.xyz and its subdomains, and localStorage
 * foundry-rail. <html data-rail="collapsed"> carries it to CSS, which alone sets the rail's width.
 * Theater mode sets <html data-rail-theater="true"> to hide the rail completely without altering
 * the persisted collapsed preference. */
const STORAGE_KEY = "foundry-rail";
const COOKIE = "foundry_rail";
/** Keys from the per-app rails this one replaced. */
const RETIRED_KEYS = [/^foundry:workspace:sidebar-collapsed$/, /^foundry:alloy:spine-collapsed:/];

export type RailMode = "expanded" | "collapsed" | "theater";

export const RAIL_THEATER_EVENT = "foundry:rail-theater";
export const RAIL_THEATER_CHANGE_EVENT = "foundry:rail-theater-change";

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
let theater = false;
let mobileOpen = false;
let tourForceExpanded = false;
let eventBridgeInstalled = false;

const collapsedListeners = new Set<() => void>();
const theaterListeners = new Set<() => void>();
const mobileListeners = new Set<() => void>();

function markCollapsed(value: boolean) {
  if (typeof document === "undefined") return;
  if (value) document.documentElement.setAttribute("data-rail", "collapsed");
  else document.documentElement.removeAttribute("data-rail");
}

function markTheater(value: boolean) {
  if (typeof document === "undefined") return;
  if (value) document.documentElement.setAttribute("data-rail-theater", "true");
  else document.documentElement.removeAttribute("data-rail-theater");
}

function computeMode(isCollapsed: boolean, isTheater: boolean): RailMode {
  if (isTheater) return "theater";
  return isCollapsed ? "collapsed" : "expanded";
}

function dispatchRailChange() {
  if (typeof window === "undefined" || typeof CustomEvent === "undefined") return;
  const isCollapsed = collapsed ?? false;
  window.dispatchEvent(
    new CustomEvent(RAIL_THEATER_CHANGE_EVENT, {
      detail: {
        theater,
        collapsed: isCollapsed,
        mode: computeMode(isCollapsed, theater)
      }
    })
  );
}

function ensureEventBridge() {
  if (eventBridgeInstalled || typeof window === "undefined") return;
  eventBridgeInstalled = true;
  window.addEventListener(RAIL_THEATER_EVENT, event => {
    const detail = (event as CustomEvent<{ active?: boolean; toggle?: boolean } | undefined>).detail;
    if (detail && typeof detail.active === "boolean") {
      setRailTheater(detail.active);
    } else {
      toggleRailTheater();
    }
  });
}

function collapsedSnapshot() {
  ensureEventBridge();
  if (collapsed === undefined) {
    collapsed = read();
    markCollapsed(!tourForceExpanded && collapsed);
    removeRetiredKeys();
  }
  return tourForceExpanded ? false : collapsed;
}

function theaterSnapshot() {
  ensureEventBridge();
  return tourForceExpanded ? false : theater;
}

function mobileSnapshot() {
  return mobileOpen;
}

function subscribeCollapsed(listener: () => void) {
  ensureEventBridge();
  collapsedListeners.add(listener);
  return () => void collapsedListeners.delete(listener);
}

function subscribeTheater(listener: () => void) {
  ensureEventBridge();
  theaterListeners.add(listener);
  return () => void theaterListeners.delete(listener);
}

function subscribeMobile(listener: () => void) {
  mobileListeners.add(listener);
  return () => void mobileListeners.delete(listener);
}

export function setRailCollapsed(value: boolean) {
  collapsed = value;
  markCollapsed(value);
  const state = value ? "collapsed" : "expanded";
  const domain =
    typeof location !== "undefined" && /(?:^|\.)joinfoundry\.xyz$/i.test(location.hostname)
      ? "; Domain=joinfoundry.xyz"
      : "";
  const secure =
    typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  try {
    if (typeof document !== "undefined") {
      document.cookie = `${COOKIE}=${state}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    }
  } catch {
    // Storage below keeps the choice on this origin.
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, state);
    }
  } catch {
    // The current page keeps the choice when storage is blocked.
  }
  collapsedListeners.forEach(listener => listener());
  dispatchRailChange();
}

export function toggleRailCollapsed(): boolean {
  const next = !collapsedSnapshot();
  setRailCollapsed(next);
  return next;
}

export function getRailTheater(): boolean {
  return theater;
}

export function setRailTheater(active: boolean) {
  if (theater === active) {
    markTheater(active);
    return;
  }
  theater = active;
  markTheater(active);
  theaterListeners.forEach(listener => listener());
  dispatchRailChange();
}

export function toggleRailTheater(): boolean {
  const next = !theater;
  setRailTheater(next);
  return next;
}

export function getMobileRailOpen(): boolean {
  return mobileOpen;
}

export function setMobileRailOpen(open: boolean) {
  if (mobileOpen === open) return;
  mobileOpen = open;
  mobileListeners.forEach(listener => listener());
}

export function toggleMobileRailOpen(): boolean {
  const next = !mobileOpen;
  setMobileRailOpen(next);
  return next;
}

/** Temporarily expands the desktop left siderail during the guided tour without altering the
 * member's saved collapsed/theater preference. */
export function setTourRailExpanded(active: boolean) {
  if (tourForceExpanded === active) return;
  tourForceExpanded = active;
  const savedCollapsed = collapsed ?? read();
  markCollapsed(!active && savedCollapsed);
  markTheater(!active && theater);
  collapsedListeners.forEach(listener => listener());
  theaterListeners.forEach(listener => listener());
  dispatchRailChange();
}

/** The saved choice. Server rendering and hydration read "expanded"; the inline script has already
 * drawn the saved width, and React catches up right after. */
export function useRailCollapsed() {
  return useSyncExternalStore(subscribeCollapsed, collapsedSnapshot, () => false);
}

/** Whether Theater Mode is hiding the desktop siderail completely. */
export function useRailTheater() {
  return useSyncExternalStore(subscribeTheater, theaterSnapshot, () => false);
}

/** Whether the responsive mobile slide-over siderail drawer is open. */
export function useMobileRailOpen() {
  return useSyncExternalStore(subscribeMobile, mobileSnapshot, () => false);
}

export type ShellRailState = {
  collapsed: boolean;
  theater: boolean;
  mobileOpen: boolean;
  mode: RailMode;
  setCollapsed: (collapsed: boolean) => void;
  toggleCollapsed: () => void;
  setTheater: (active: boolean) => void;
  toggleTheater: () => void;
  setMobileOpen: (open: boolean) => void;
  toggleMobileOpen: () => void;
};

function useDirectShellRail(): ShellRailState {
  const isCollapsed = useRailCollapsed();
  const isTheater = useRailTheater();
  const isMobileOpen = useMobileRailOpen();
  return useMemo(
    () => ({
      collapsed: isCollapsed,
      theater: isTheater,
      mobileOpen: isMobileOpen,
      mode: computeMode(isCollapsed, isTheater),
      setCollapsed: setRailCollapsed,
      toggleCollapsed: () => {
        toggleRailCollapsed();
      },
      setTheater: setRailTheater,
      toggleTheater: () => {
        toggleRailTheater();
      },
      setMobileOpen: setMobileRailOpen,
      toggleMobileOpen: () => {
        toggleMobileRailOpen();
      }
    }),
    [isCollapsed, isTheater, isMobileOpen]
  );
}

const ShellRailContext = createContext<ShellRailState | null>(null);

export function ShellRailProvider({ children }: { children: ReactNode }) {
  const value = useDirectShellRail();
  return createElement(ShellRailContext.Provider, { value }, children);
}

/** Shared hook for reading and controlling the collapsible left siderail and Theater Mode.
 * Works both inside <ShellRailProvider> (Layout) and in standalone shells (Live, Glint). */
export function useShellRail(): ShellRailState {
  const ctx = useContext(ShellRailContext);
  const direct = useDirectShellRail();
  return ctx ?? direct;
}
