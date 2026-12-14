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

/**
 * Stabilizes vertical scroll position when switching tabs on a sticky tab bar:
 * - If the tab bar is not yet stuck, leaves scroll untouched (0px movement).
 * - If the tab bar is stuck against its top offset, snaps scroll directly to the
 *   exact offset where the tab bar stays pinned at the same viewport pixel while
 *   the newly selected tab's content starts cleanly beneath it.
 */
export function pinStickyTabBar(tabBar: HTMLElement | null) {
  if (!tabBar || typeof window === "undefined") return;
  const style = window.getComputedStyle(tabBar);
  if (style.position !== "sticky") return;
  const stickyTop = Number.parseFloat(style.top);
  if (!Number.isFinite(stickyTop)) return;

  const currentTop = tabBar.getBoundingClientRect().top;
  if (currentTop > stickyTop + 1.5) return;

  const prevPosition = tabBar.style.position;
  let naturalDocTop: number;
  try {
    tabBar.style.position = "static";
    naturalDocTop = tabBar.getBoundingClientRect().top + window.scrollY;
  } finally {
    tabBar.style.position = prevPosition;
  }

  const stickScrollY = Math.max(0, Math.ceil(naturalDocTop - stickyTop));
  if (window.scrollY > stickScrollY) {
    window.scrollTo({ left: window.scrollX, top: stickScrollY, behavior: "instant" });
  }
}
