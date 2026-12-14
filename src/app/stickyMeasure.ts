import { useLayoutEffect, type RefObject } from "react";

/**
 * Measures the rendered border-box height of a sticky navbar/subnav element and writes it
 * to a CSS custom property so downstream sticky bars, sidebars, and scroll margins always
 * respect the actual navbar height across viewports, zoom levels, and line wraps.
 */
export function useSyncStickyHeight(
  ref: RefObject<HTMLElement | null>,
  cssVar: string,
  resolveTarget?: (element: HTMLElement) => HTMLElement | null
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof document === "undefined") return;
    const target = resolveTarget ? resolveTarget(element) : document.documentElement;
    if (!target) return;

    let last = -1;
    const apply = () => {
      const rect = element.getBoundingClientRect();
      const next = Math.round(rect.height * 100) / 100;
      if (next <= 0 || next === last) return;
      last = next;
      target.style.setProperty(cssVar, `${next}px`);
    };

    apply();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(apply);
      observer.observe(element);
      return () => {
        observer.disconnect();
        if (resolveTarget) {
          target.style.removeProperty(cssVar);
        }
      };
    }

    window.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      if (resolveTarget) {
        target.style.removeProperty(cssVar);
      }
    };
  }, [ref, cssVar, resolveTarget]);
}
