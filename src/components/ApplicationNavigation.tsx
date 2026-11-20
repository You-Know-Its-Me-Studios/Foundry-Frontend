import { forwardRef, useEffect, useCallback } from "react";
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
  useNavigate as useRouterNavigate,
  type LinkProps,
  type NavLinkProps,
  type NavigateProps,
  type NavigateFunction,
  type NavigateOptions,
  type To
} from "react-router-dom";
import { canonicalDestination } from "../domain/origins";
import { useIntentPrefetch } from "../app/routePrefetch";
function destination(to: To): To {
  if (typeof to === "string") return canonicalDestination(to);
  if (!to.pathname?.startsWith("/")) return to;
  const next = canonicalDestination(`${to.pathname}${to.search || ""}${to.hash || ""}`);
  return next;
}
/** `prefetch="intent"` loads the destination page's code and data once the person clearly means to
 * open the link (src/app/routePrefetch.ts). Links do not prefetch by default. */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(({ prefetch, ...props }, ref) => {
  const to = destination(props.to);
  const handlers = useIntentPrefetch(prefetch === "intent" ? to : undefined, props);
  return <RouterLink {...props} {...handlers} to={to} ref={ref} />;
});
export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(({ prefetch, ...props }, ref) => {
  const to = destination(props.to);
  const handlers = useIntentPrefetch(prefetch === "intent" ? to : undefined, props);
  return <RouterNavLink {...props} {...handlers} to={to} ref={ref} />;
});
export function useNavigate(): NavigateFunction {
  const navigate = useRouterNavigate();
  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === "number") return navigate(to);
      const next = destination(to);
      if (
        typeof next === "string" &&
        /^https:\/\//.test(next) &&
        new URL(next).origin !== window.location.origin
      ) {
        if (options?.replace) window.location.replace(next);
        else window.location.assign(next);
        return;
      }
      return navigate(next, options);
    },
    [navigate]
  ) as NavigateFunction;
}
export function Navigate(props: NavigateProps) {
  const next = destination(props.to);
  const external =
    typeof next === "string" &&
    /^https:\/\//.test(next) &&
    typeof window !== "undefined" &&
    new URL(next).origin !== window.location.origin;
  useEffect(() => {
    if (external && typeof next === "string") window.location.replace(next);
  }, [external, next]);
  if (external) return null;
  return <RouterNavigate {...props} to={next} />;
}
