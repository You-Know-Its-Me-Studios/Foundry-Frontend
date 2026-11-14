import { useContext, useLayoutEffect } from "react";
import { UNSAFE_DataRouterStateContext, useLocation } from "react-router-dom";
import { useApp } from "./state";

/** Restore only page scrolling; conversations own their message/anchor restoration. */
export function usePageScroll(selector?: string) {
  const { resources, data } = useApp(),
    location = useLocation();
  // A navigation made with `preventScrollReset` (a tab, filter or search change
  // within the page) keeps the reader where they are instead of restoring.
  const keepPosition = !!useContext(UNSAFE_DataRouterStateContext)?.preventScrollReset;
  const authoring = !selector && /^\/workspace\/courses\/[^/]+\/edit\/?$/.test(location.pathname);
  const key = `${selector || "document"}:${location.pathname}${authoring ? "" : location.search}`;
  useLayoutEffect(() => {
    const element = selector ? document.querySelector<HTMLElement>(selector) : undefined;
    if (
      (selector && !element) ||
      location.hash ||
      /^\/alloy\/messages\/[^/]+/.test(location.pathname)
    )
      return;
    const target = resources.position(key) || { x: 0, y: 0 };
    const surface = element || window;
    let restoring = !keepPosition;
    const position = () => ({
      x: element ? element.scrollLeft : window.scrollX,
      y: element ? element.scrollTop : window.scrollY
    });
    const restore = () => {
      if (!restoring) return;
      // Route restoration must not inherit the site's smooth anchor scrolling.
      surface.scrollTo({ left: target.x, top: target.y, behavior: "instant" });
      if (Math.abs(position().y - target.y) < 2) {
        restoring = false;
        observer.disconnect();
      }
    };
    const observer = new ResizeObserver(restore);
    if (restoring)
      observer.observe(
        element?.firstElementChild || document.getElementById("main") || document.body
      );
    const stop = () => {
      restoring = false;
      observer.disconnect();
    };
    const save = () => {
      if (!restoring) resources.position(key, position());
    };
    surface.addEventListener("scroll", save, { passive: true });
    surface.addEventListener("wheel", stop, { passive: true });
    surface.addEventListener("touchstart", stop, { passive: true });
    surface.addEventListener("keydown", stop);
    const frame = requestAnimationFrame(restore);
    return () => {
      if (!restoring) resources.position(key, position());
      cancelAnimationFrame(frame);
      observer.disconnect();
      surface.removeEventListener("scroll", save);
      surface.removeEventListener("wheel", stop);
      surface.removeEventListener("touchstart", stop);
      surface.removeEventListener("keydown", stop);
    };
  }, [
    resources,
    resources.epoch,
    data.session.profileId,
    key,
    selector,
    location.hash,
    location.pathname,
    keepPosition
  ]);
}
