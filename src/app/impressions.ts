import { useCallback } from "react";
import { analyticsEnabled, analyticsVisitorId, trackEvent } from "./activityClient";
import { request } from "../services/api";

/**
 * Impressions: something counts as seen once at least half of it is visible for at least a second,
 * or, when it is taller than that allows, once it fills at least half the screen for a second.
 * Product cards become discovery impressions in creator analytics; Alloy Home posts count the unique
 * people who saw them. The server applies the counting rules (automation, owners, staff, authors).
 */
const SEEN_MS = 1000;
type Tracker = { observe: (element: Element, id: string) => () => void };
function visibilityTracker(onSeen: (id: string) => void): Tracker {
  const ids = new WeakMap<Element, string>(), timers = new Map<Element, ReturnType<typeof setTimeout>>();
  let observer: IntersectionObserver | undefined;
  const stop = (element: Element) => {
    clearTimeout(timers.get(element));
    timers.delete(element);
  };
  return {
    observe(element, id) {
      if (typeof IntersectionObserver === "undefined") return () => undefined;
      observer ??= new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            const seen = ids.get(entry.target);
            if (!seen) continue;
            const screen = entry.rootBounds?.height ?? window.innerHeight;
            if (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= screen / 2) {
              if (!timers.has(entry.target))
                timers.set(entry.target, setTimeout(() => {
                  timers.delete(entry.target);
                  onSeen(seen);
                }, SEEN_MS));
            } else stop(entry.target);
          }
        },
        // Finer steps report a tall element as more of it scrolls into view.
        { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] }
      );
      ids.set(element, id);
      observer.observe(element);
      return () => {
        stop(element);
        ids.delete(element);
        observer?.unobserve(element);
      };
    }
  };
}

/** A callback ref that reports `id` to the tracker while the element is mounted. */
function useSeenRef(tracker: Tracker, id: string | undefined) {
  return useCallback(
    (element: Element | null) => (element && id ? tracker.observe(element, id) : undefined),
    [tracker, id]
  );
}

// Products: once per session, product and 30 minutes, through the analytics pipeline.
const PRODUCT_WINDOW = 30 * 60000,
  PRODUCTS_KEY = "foundry:impressions:products";
const shownProducts = new Map<string, number>();
const products = visibilityTracker(productId => {
  if (!analyticsEnabled()) return;
  const now = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem(PRODUCTS_KEY) || "{}") as Record<string, number>;
    for (const [id, at] of Object.entries(saved)) if (!shownProducts.has(id)) shownProducts.set(id, at);
  } catch {
    /* The in-memory record still limits this page's impressions. */
  }
  if (now - (shownProducts.get(productId) || 0) < PRODUCT_WINDOW) return;
  shownProducts.set(productId, now);
  try {
    const recent = Object.fromEntries([...shownProducts].filter(([, at]) => now - at < PRODUCT_WINDOW));
    sessionStorage.setItem(PRODUCTS_KEY, JSON.stringify(recent));
  } catch {
    /* Storage can be unavailable; the in-memory record is enough for this page. */
  }
  trackEvent("content.impression", { props: { kind: "marketplace-product", targetId: productId } });
});
/** Ref for a Marketplace product card: a discovery impression once it has been seen. */
export const useProductImpression = (productId: string | undefined) => useSeenRef(products, productId);

// Alloy Home posts: batched every few seconds and when the page is hidden.
const FLUSH_MS = 4000;
const pendingPosts = new Set<string>(),
  sentPosts = new Set<string>();
let postTimer: ReturnType<typeof setTimeout> | undefined;
async function flushPostImpressions() {
  if (postTimer) clearTimeout(postTimer);
  postTimer = undefined;
  const postIds = [...pendingPosts].slice(0, 50);
  if (!postIds.length) return;
  for (const id of postIds) pendingPosts.delete(id);
  try {
    await request("/alloy/home/impressions", "POST", { postIds, visitorId: analyticsVisitorId() });
  } catch {
    // Not counted this time; another view later can count it.
    for (const id of postIds) sentPosts.delete(id);
  }
  if (pendingPosts.size) postTimer = setTimeout(() => void flushPostImpressions(), FLUSH_MS);
}
/** Counts this viewer on a post; opening its thread counts at once. */
export function countPostSeen(postId: string) {
  if (!analyticsEnabled() || sentPosts.has(postId)) return;
  sentPosts.add(postId);
  pendingPosts.add(postId);
  postTimer ??= setTimeout(() => void flushPostImpressions(), FLUSH_MS);
}
const posts = visibilityTracker(countPostSeen);
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushPostImpressions();
  });
/** Ref for an Alloy Home post: counts the viewer once they have seen it. */
export const usePostImpression = (postId: string | undefined) => useSeenRef(posts, postId);
