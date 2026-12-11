import { createContext, useContext, useEffect, useState } from "react";
import {
  getClientPreviewOverrides,
  subscribeClientPreviewOverrides
} from "../debug/bridge";

/** True inside Glint's shell, where shared account pages (sign-in, sign-up, MFA, password
 * reset) show Glint's branding instead of Foundry's. */
export const GlintSurface = createContext(false);
export const useGlintSurface = () => useContext(GlintSurface);

const readPreviewOverrides = () => getClientPreviewOverrides();
const subscribePreviewOverrides = (listener: () => void) =>
  subscribeClientPreviewOverrides(listener);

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
export function isGlintMobileApp(): boolean {
  const override = readPreviewOverrides().screenMode;
  if (override === "mobile_app") return true;
  if (override === "desktop" || override === "tablet" || override === "mobile") return false;
  if (typeof window === "undefined") return false;
  const win = window as Window & { __FOUNDRY_MOBILE_APP__?: boolean };
  if (win.__FOUNDRY_MOBILE_APP__) return true;
  return MOBILE_APP_UA.test(navigator.userAgent || "");
}

/** True when the primary input is touch/coarse (phones, tablets, and touch emulation). */
export function isGlintTouchDevice(): boolean {
  const touch = readPreviewOverrides().touchEmulation;
  if (touch === "coarse") return true;
  if (touch === "fine") return false;
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.(COARSE_POINTER_QUERY).matches) || isIpadDesktopUa();
}

/** Authoritative device class shared by the Glint UI and SDK host hints. */
export function detectGlintDeviceClass(): "mobile" | "tablet" | "desktop" {
  const screen = readPreviewOverrides().screenMode;
  if (screen === "desktop") return "desktop";
  if (screen === "tablet") return "tablet";
  if (screen === "mobile" || screen === "mobile_app") return "mobile";
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (TABLET_UA.test(ua) || isIpadDesktopUa()) return "tablet";
  if (PHONE_UA.test(ua) || isGlintMobileApp()) return "mobile";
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
export const isGlintMobileScreen = (): boolean => detectGlintDeviceClass() !== "desktop";

/** Follows viewport and pointer changes (orientation turns, DevTools emulation, resizing). */
export function useGlintMobileScreen(): boolean {
  const [mobile, setMobile] = useState(isGlintMobileScreen);
  useEffect(() => {
    const queries = [window.matchMedia?.(NARROW_MOBILE_QUERY), window.matchMedia?.(COARSE_POINTER_QUERY)].filter(
      (q): q is MediaQueryList => Boolean(q),
    );
    const sync = () => setMobile(isGlintMobileScreen());
    sync();
    queries.forEach(q => q.addEventListener("change", sync));
    const unsubscribe = subscribePreviewOverrides(sync);
    window.addEventListener("foundry:preview-changed", sync);
    return () => {
      queries.forEach(q => q.removeEventListener("change", sync));
      unsubscribe();
      window.removeEventListener("foundry:preview-changed", sync);
    };
  }, []);
  return mobile;
}

/** Reactive touch/coarse-pointer hook for touch toolbars and touch-first hints. */
export function useGlintTouchDevice(): boolean {
  const [touch, setTouch] = useState(isGlintTouchDevice);
  useEffect(() => {
    const media = window.matchMedia?.(COARSE_POINTER_QUERY);
    const sync = () => setTouch(isGlintTouchDevice());
    sync();
    media?.addEventListener("change", sync);
    const unsubscribe = subscribePreviewOverrides(sync);
    window.addEventListener("foundry:preview-changed", sync);
    return () => {
      media?.removeEventListener("change", sync);
      unsubscribe();
      window.removeEventListener("foundry:preview-changed", sync);
    };
  }, []);
  return touch;
}
