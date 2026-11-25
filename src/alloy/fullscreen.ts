import { useEffect, useState, type RefObject } from "react";

/**
 * Fullscreen for one element. Where the browser cannot make that element fullscreen (iOS Safari
 * has no element fullscreen, and a browser may refuse the request), the element fills the window
 * instead: `fallback` is then true and the caller marks it `data-fullscreen="true"` for its CSS.
 * Escape leaves either mode.
 */
export function useFullscreen<T extends HTMLElement>(target: RefObject<T | null>, onError: (error: unknown) => void) {
  const [native, setNative] = useState(false),
    [fallback, setFallback] = useState(false);
  useEffect(() => {
    const change = () => setNative(!!target.current && document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [target]);
  useEffect(() => {
    if (!fallback) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFallback(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [fallback]);
  const toggle = () => {
    if (native) {
      void document.exitFullscreen().catch(onError);
      return;
    }
    if (fallback) {
      setFallback(false);
      return;
    }
    const element = target.current;
    if (!element) return;
    if (typeof element.requestFullscreen !== "function") {
      setFallback(true);
      return;
    }
    void element.requestFullscreen().catch(() => setFallback(true));
  };
  return { active: native || fallback, fallback, toggle };
}
