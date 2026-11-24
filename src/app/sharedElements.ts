import { useContext, useEffect, useId, type CSSProperties, type MouseEvent } from "react";
import { matchPath, UNSAFE_ViewTransitionContext, useLocation } from "react-router-dom";
import { useNavigate } from "../components/ApplicationNavigation";
import { browseLocation } from "../domain/browse-return";
import { warmRouteData } from "./data";
import { useApp } from "./state";

/** View-transition names a detail page gives its main image and heading. The result clicked to
 * open the page claims the same names for the duration of the navigation's view transition, so
 * the card's artwork expands into the page's image and its title moves into the heading; going
 * back reverses it. Links that should morph pass `viewTransition` (React Router wraps the
 * navigation in `document.startViewTransition`; without support it navigates normally). */
export const SHARED_ELEMENTS = {
  projectArtwork: "project-artwork",
  projectTitle: "project-title",
  personAvatar: "person-avatar",
  personName: "person-name"
} as const;
type SharedName = (typeof SHARED_ELEMENTS)[keyof typeof SHARED_ELEMENTS];

/** Text morphs as one box: a wrapped inline link is fragmented and would cancel the transition. */
export const sharedText = (name: SharedName): CSSProperties => ({ viewTransitionName: name, display: "inline-block" });

/** The destination pages' code, loaded ahead of a click: a page still loading is captured as a
 * placeholder and nothing can morph into it. */
let preload: (() => Promise<unknown>) | undefined;
let preloaded = false;
export function setSharedDestinationPreload(load: () => Promise<unknown>) {
  preload = load;
}
function preloadDestinations() {
  if (preloaded || !preload) return;
  preloaded = true;
  const load = () => void preload!().catch(() => (preloaded = false));
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(load, { timeout: 2000 });
  else window.setTimeout(load, 300);
}

let selected: { href: string; id: string } | undefined;
const mounted = new Set<string>();
/** The longest a click waits for the destination's data before navigating anyway. */
const WARM_WAIT_MS = 700;

/** Shared-element names for one result linking to `href`. A page can show the same item twice
 * (a spotlight and a grid); while the result that was clicked is on screen only it carries the
 * names, because a name used twice cancels the whole transition. */
export function useSharedElements(href: string) {
  const id = useId();
  // What useViewTransitionState reports, without its data-router requirement: result cards also
  // render under the static router of the Worker's server-rendered pages, where it would throw.
  // Outside a data router the context simply reports no transition.
  const transition = useContext(UNSAFE_ViewTransitionContext);
  const transitioning =
    transition.isTransitioning &&
    (!!matchPath(href, transition.nextLocation.pathname) || !!matchPath(href, transition.currentLocation.pathname));
  const { resources } = useApp();
  const navigate = useNavigate();
  const origin = browseLocation(useLocation());
  useEffect(() => {
    mounted.add(id);
    preloadDestinations();
    return () => void mounted.delete(id);
  }, [id]);
  const owner = transitioning && (!selected || selected.href !== href || selected.id === id || !mounted.has(selected.id));
  return {
    element: (name: SharedName): CSSProperties | undefined => (owner ? { viewTransitionName: name } : undefined),
    text: (name: SharedName): CSSProperties | undefined => (owner ? sharedText(name) : undefined),
    /** Pass to every link of this result that navigates to `href`. Its data loads on intent
     * (hover or focus); a plain click waits briefly for it so the page opens rendered and the
     * morph has a destination, instead of morphing into a loading placeholder. */
    link: {
      viewTransition: true,
      onPointerEnter: () => void warmRouteData(resources, href),
      onFocus: () => void warmRouteData(resources, href),
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        selected = { href, id };
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const warm = warmRouteData(resources, href);
        if (warm.fresh) return;
        event.preventDefault();
        const wait = new Promise(resolve => window.setTimeout(resolve, WARM_WAIT_MS));
        // The click always navigates, whether or not the data arrived first.
        void Promise.race([warm.ready, wait]).catch(() => undefined).then(() =>
          navigate(href, { viewTransition: true, state: origin ? { browseLocation: origin } : undefined })
        );
      }
    }
  };
}
