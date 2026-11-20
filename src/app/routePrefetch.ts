import {
  isValidElement,
  useContext,
  useEffect,
  useRef,
  type FocusEvent,
  type PointerEvent,
  type ReactNode
} from "react";
import { createPath, matchRoutes, type RouteObject, type To } from "react-router-dom";
import { AppContext } from "./state";

/** Loads a route's page code (and its data, when the page reads route data) once the person shows
 * they mean to open a link: the pointer settles on it, they press it, or they reach it from the
 * keyboard. Sweeping across links, or links scrolling under a still pointer, loads nothing. */

/** How long the pointer must rest on a link (moving less than SETTLE_PX) before it counts. */
const INTENT_MS = 100;
const SETTLE_PX = 6;
/** Links that pass under the pointer this soon after a scroll were not pointed at. */
const SCROLL_GRACE_MS = 300;

type Preload = () => Promise<unknown>;
let routes: RouteObject[] = [];
/** The router's route table, for matching a link to the lazily loaded pages it would render. */
export function registerPrefetchRoutes(next: RouteObject[]) {
  routes = next;
}

const loaded = new Set<string>();
function pagesIn(node: ReactNode, found: Preload[]) {
  if (Array.isArray(node)) node.forEach(child => pagesIn(child, found));
  else if (isValidElement(node)) {
    const preload = (node.type as { preload?: unknown }).preload;
    if (typeof preload === "function") found.push(preload as Preload);
    pagesIn((node.props as { children?: ReactNode }).children, found);
  }
}

let lastScroll = -Infinity;
let watchingScroll = false;
function watchScroll() {
  if (watchingScroll || typeof window === "undefined") return;
  watchingScroll = true;
  const mark = () => (lastScroll = performance.now());
  window.addEventListener("scroll", mark, { capture: true, passive: true });
  window.addEventListener("wheel", mark, { capture: true, passive: true });
}
const justScrolled = () => performance.now() - lastScroll < SCROLL_GRACE_MS;

type Context = NonNullable<React.ContextType<typeof AppContext>>;
function prefetch(href: string, app: Context | null | undefined) {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) return;
  const target = url.pathname + url.search;
  if (target === window.location.pathname + window.location.search) return;
  // Page code: once per path, retried if the download failed.
  if (!loaded.has(url.pathname)) {
    loaded.add(url.pathname);
    const found: Preload[] = [];
    for (const match of matchRoutes(routes, url.pathname) || []) pagesIn(match.route.element, found);
    void Promise.all(found.map(load => load())).catch(() => loaded.delete(url.pathname));
  }
  // Route data, through the same cache the page reads; it skips entries that are still fresh.
  // Signed-out visitors cannot read workspace data, so nothing is requested for it.
  if (!app?.resources) return;
  if (!app.data.session.profileId && /^\/(?:workspace|manage)(?:\/|$)/.test(url.pathname)) return;
  void import("./data").then(({ warmRouteData }) => warmRouteData(app.resources, target).ready).catch(() => undefined);
}

type Handlers = {
  onPointerEnter?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onPointerUp?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onPointerCancel?: (event: PointerEvent<HTMLAnchorElement>) => void;
  onFocus?: (event: FocusEvent<HTMLAnchorElement>) => void;
  onBlur?: (event: FocusEvent<HTMLAnchorElement>) => void;
};

/** Intent handlers for a link to `to`, chained after the link's own handlers. Returns the link's
 * handlers unchanged when `to` is undefined (prefetching not requested). */
export function useIntentPrefetch(to: To | undefined, own: Handlers): Handlers {
  const app = useContext(AppContext);
  const timer = useRef<number | undefined>(undefined);
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const pressed = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (to === undefined) return own;
  const href = typeof to === "string" ? to : createPath(to);
  const cancel = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  const now = () => {
    cancel();
    prefetch(href, app);
  };
  const later = () => {
    cancel();
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      // The page moved under a resting pointer: wait for the pointer itself to move.
      if (justScrolled()) anchor.current = null;
      else prefetch(href, app);
    }, INTENT_MS);
  };
  const hover = (event: PointerEvent) => event.pointerType === "mouse" || event.pointerType === "pen";
  return {
    ...own,
    onPointerEnter: event => {
      own.onPointerEnter?.(event);
      watchScroll();
      if (!hover(event)) return;
      anchor.current = justScrolled() ? null : { x: event.clientX, y: event.clientY };
      if (anchor.current) later();
    },
    onPointerMove: event => {
      own.onPointerMove?.(event);
      if (!hover(event)) return;
      const start = anchor.current;
      // Still travelling across the link: restart the wait from here.
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > SETTLE_PX) {
        anchor.current = { x: event.clientX, y: event.clientY };
        later();
      }
    },
    onPointerLeave: event => {
      own.onPointerLeave?.(event);
      anchor.current = null;
      pressed.current = false;
      cancel();
    },
    onPointerDown: event => {
      own.onPointerDown?.(event);
      // A mouse press is explicit. A finger may be starting a scroll, so it must hold still
      // briefly or lift as a tap; the browser cancels the pointer when it becomes a scroll.
      if (hover(event)) now();
      else {
        pressed.current = true;
        later();
      }
    },
    onPointerUp: event => {
      own.onPointerUp?.(event);
      if (pressed.current) {
        pressed.current = false;
        now();
      }
    },
    onPointerCancel: event => {
      own.onPointerCancel?.(event);
      pressed.current = false;
      cancel();
    },
    onFocus: event => {
      own.onFocus?.(event);
      // Keyboard focus only; a mouse press already prefetched. Tabbing past does not count.
      if (event.currentTarget.matches(":focus-visible")) later();
    },
    onBlur: event => {
      own.onBlur?.(event);
      cancel();
    }
  };
}
