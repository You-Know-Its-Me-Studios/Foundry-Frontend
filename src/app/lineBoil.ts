/** Workshop line boil. Ink outlines are filtered through the `#boil` and `#boil-sm`
 * SVG filters defined in index.html. Cycling their turbulence seeds re-draws
 * the outlines at the same rate as the loader artwork. */
import { useSyncExternalStore } from "react";

export const BOIL_RATE = 6;
export const BOIL_SEEDS = ["1", "7", "13"] as const;

const storageKey = "foundry-line-boil";
const cookieName = "foundry_line_boil";
const initial = { enabled: true, reducedMotion: false };
let snapshot = initial;
const listeners = new Set<() => void>();

function update(enabled: boolean, reducedMotion: boolean) {
  if (snapshot.enabled === enabled && snapshot.reducedMotion === reducedMotion) return;
  snapshot = { enabled, reducedMotion };
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const shareDomain = (target: Document) =>
  target.location?.protocol === "https:" &&
  /(?:^|\.)joinfoundry\.xyz$/i.test(target.location.hostname);

function readPreference(target: Document): boolean | undefined {
  if (shareDomain(target)) {
    try {
      const value = target.cookie.match(/(?:^|;\s*)foundry_line_boil=(on|off)(?:;|$)/)?.[1];
      if (value) return value === "on";
    } catch {
      // The origin's saved preference can still be read when cookies are blocked.
    }
  }
  try {
    const value = target.defaultView?.localStorage.getItem(storageKey);
    if (value === "on" || value === "off") return value === "on";
  } catch {
    // The current page still accepts changes when storage is blocked.
  }
  return undefined;
}

export function setLineBoilEnabled(enabled: boolean) {
  const value = enabled ? "on" : "off";
  update(enabled, snapshot.reducedMotion);
  if (shareDomain(document)) {
    try {
      document.cookie = `${cookieName}=${value}; Path=/; Domain=joinfoundry.xyz; Max-Age=31536000; SameSite=Lax; Secure`;
    } catch {
      // Local storage is the fallback for this origin.
    }
  }
  try {
    window.localStorage.setItem(storageKey, value);
  } catch {
    // The current page keeps the in-memory setting.
  }
}

export function useLineBoil() {
  return useSyncExternalStore(subscribe, () => snapshot, () => initial);
}

export function installLineBoil(target: Document = document) {
  const view = target.defaultView;
  if (!view) return () => {};
  const reduce = view.matchMedia("(prefers-reduced-motion: reduce)");
  let timer: number | undefined,
    drawing = 0;
  const draw = (seed: string) => {
    for (const turbulence of target.querySelectorAll("feTurbulence[data-boil]"))
      turbulence.setAttribute("seed", seed);
  };
  const sync = () => {
    const still = !snapshot.enabled || snapshot.reducedMotion;
    const animate = !still && target.visibilityState !== "hidden";
    if (animate && timer === undefined)
      timer = view.setInterval(() => {
        drawing = (drawing + 1) % BOIL_SEEDS.length;
        draw(BOIL_SEEDS[drawing]);
      }, 1000 / BOIL_RATE);
    else if (!animate && timer !== undefined) {
      view.clearInterval(timer);
      timer = undefined;
    }
    if (still) {
      drawing = 0;
      draw(BOIL_SEEDS[0]);
    }
  };
  const restore = () => update(readPreference(target) ?? snapshot.enabled, reduce.matches);
  const visibilityChanged = () => {
    if (target.visibilityState !== "hidden") restore();
    sync();
  };
  const storageChanged = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) restore();
  };
  update(readPreference(target) ?? initial.enabled, reduce.matches);
  const unsubscribe = subscribe(sync);
  reduce.addEventListener("change", restore);
  target.addEventListener("visibilitychange", visibilityChanged);
  view.addEventListener("focus", restore);
  view.addEventListener("pageshow", restore);
  view.addEventListener("storage", storageChanged);
  sync();
  return () => {
    unsubscribe();
    reduce.removeEventListener("change", restore);
    target.removeEventListener("visibilitychange", visibilityChanged);
    view.removeEventListener("focus", restore);
    view.removeEventListener("pageshow", restore);
    view.removeEventListener("storage", storageChanged);
    if (timer !== undefined) view.clearInterval(timer);
    timer = undefined;
    draw(BOIL_SEEDS[0]);
  };
}
