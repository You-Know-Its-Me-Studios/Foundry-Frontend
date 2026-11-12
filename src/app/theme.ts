import { useSyncExternalStore } from "react";

/** Light or dark presentation, shared by Foundry, Alloy and Administration.
 * The choice lives in a cookie on the parent domain so every subdomain reads the
 * same value, with local storage as the fallback for local development. The
 * startup script in public/application-branding.js applies it before first paint. */
export type ThemeMode = "light" | "dark";

const COOKIE = "foundry_theme",
  STORAGE = "foundry-theme",
  PARENT_DOMAIN = "joinfoundry.xyz";
export const THEME_BACKGROUND: Record<ThemeMode, string> = { light: "#F5F2EB", dark: "#161A18" };
const listeners = new Set<() => void>();
type WindowWithCookieStore = Window & {
  cookieStore?: Pick<EventTarget, "addEventListener" | "removeEventListener">;
};
let current: ThemeMode | undefined;

const valid = (value: unknown): value is ThemeMode => value === "light" || value === "dark";

function sharedDomain() {
  const host = location.hostname.toLowerCase();
  return host === PARENT_DOMAIN || host.endsWith(`.${PARENT_DOMAIN}`) ? PARENT_DOMAIN : undefined;
}

function stored(): ThemeMode {
  if (typeof document === "undefined") return "light";
  const cookie = document.cookie.match(/(?:^|;\s*)foundry_theme=(light|dark)(?:;|$)/)?.[1];
  if (valid(cookie)) return cookie;
  try {
    const local = localStorage.getItem(STORAGE);
    if (valid(local)) return local;
  } catch {
    /* storage unavailable */
  }
  return "light";
}

function apply(mode: ThemeMode) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_BACKGROUND[mode]);
}

function changed(mode: ThemeMode) {
  if (mode === current) return;
  current = mode;
  apply(mode);
  listeners.forEach(listener => listener());
}

export function getTheme(): ThemeMode {
  return (current ??= stored());
}

export function setTheme(mode: ThemeMode) {
  const domain = sharedDomain(),
    secure = location.protocol === "https:";
  document.cookie = `${COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax${domain ? `; Domain=${domain}` : ""}${secure ? "; Secure" : ""}`;
  try {
    localStorage.setItem(STORAGE, mode);
  } catch {
    /* storage unavailable */
  }
  changed(mode);
}

/** Other tabs on the same site report through storage events; the other
 * application's tabs share only the cookie, so it is re-read on return. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", reread);
    window.addEventListener("focus", reread);
    document.addEventListener("visibilitychange", reread);
    (window as WindowWithCookieStore).cookieStore?.addEventListener("change", reread);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("storage", reread);
    window.removeEventListener("focus", reread);
    document.removeEventListener("visibilitychange", reread);
    (window as WindowWithCookieStore).cookieStore?.removeEventListener("change", reread);
  };
}

function reread() {
  if (document.visibilityState === "hidden") return;
  changed(stored());
}

export function useTheme(): [ThemeMode, (mode: ThemeMode) => void] {
  return [useSyncExternalStore(subscribe, getTheme, () => "light" as const), setTheme];
}
