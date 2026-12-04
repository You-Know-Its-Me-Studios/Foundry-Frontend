import { createContext, useContext, useEffect, useState } from "react";

/** True inside Glint's shell, where shared account pages (sign-in, sign-up, MFA, password
 * reset) show Glint's branding instead of Foundry's. */
export const PlaySurface = createContext(false);
export const usePlaySurface = () => useContext(PlaySurface);

const NARROW_MOBILE_QUERY = "(max-width: 767px)";
const COARSE_POINTER_QUERY = "(pointer: coarse)";
const MOBILE_APP_UA = /FoundryMobile|GlintMobile|Capacitor|ReactNative|Expo|CFNetwork|OkHttp|Dalvik/i;
const PHONE_UA = /Android.*Mobile|iPhone|iPod|IEMobile|Opera Mini|BlackBerry|webOS/i;
const TABLET_UA = /iPad|Tablet|Android(?!.*Mobile)/i;

function isIpadDesktopUa() {
  if (typeof navigator === "undefined") return false;
  return /Macintosh/i.test(navigator.userAgent || "") && (navigator.maxTouchPoints || 0) > 1;
}

/** True when running inside the native Foundry/Glint mobile app shell. */
export function isPlayMobileApp(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as Window & { __FOUNDRY_MOBILE_APP__?: boolean };
  if (win.__FOUNDRY_MOBILE_APP__) return true;
  return MOBILE_APP_UA.test(navigator.userAgent || "");
}

/** True when the primary input is touch/coarse (phones, tablets, and touch emulation). */
export function isPlayTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.(COARSE_POINTER_QUERY).matches) || isIpadDesktopUa();
}

/** Authoritative device class shared by the Glint UI and SDK host hints. */
export function detectPlayDeviceClass(): "mobile" | "tablet" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (TABLET_UA.test(ua) || isIpadDesktopUa()) return "tablet";
  if (PHONE_UA.test(ua) || isPlayMobileApp()) return "mobile";
  if (typeof window !== "undefined") {
    if (window.matchMedia?.(NARROW_MOBILE_QUERY).matches) return "mobile";
    if (window.matchMedia?.(COARSE_POINTER_QUERY).matches) {
      return window.innerWidth >= 768 ? "tablet" : "mobile";
    }
  }
  return "desktop";
}

/** Authoritative mobile/tablet/app check used across Glint catalog filtering, playback gates,
 * and Kids mode. Keeps Desktop Only games strictly hidden and blocked on phones, tablets,
 * narrow mobile web viewports (<768px), and the mobile app, without falsely locking out
 * desktop computers in split-screen windows. */
export const isPlayMobileScreen = (): boolean => detectPlayDeviceClass() !== "desktop";

/** Follows viewport and pointer changes (orientation turns, DevTools emulation, resizing). */
export function usePlayMobileScreen(): boolean {
  const [mobile, setMobile] = useState(isPlayMobileScreen);
  useEffect(() => {
    const queries = [window.matchMedia?.(NARROW_MOBILE_QUERY), window.matchMedia?.(COARSE_POINTER_QUERY)].filter(
      (q): q is MediaQueryList => Boolean(q),
    );
    const sync = () => setMobile(isPlayMobileScreen());
    sync();
    queries.forEach(q => q.addEventListener("change", sync));
    return () => queries.forEach(q => q.removeEventListener("change", sync));
  }, []);
  return mobile;
}

/** Reactive touch/coarse-pointer hook for touch toolbars and touch-first hints. */
export function usePlayTouchDevice(): boolean {
  const [touch, setTouch] = useState(isPlayTouchDevice);
  useEffect(() => {
    const media = window.matchMedia?.(COARSE_POINTER_QUERY);
    if (!media) return;
    const sync = () => setTouch(isPlayTouchDevice());
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return touch;
}
