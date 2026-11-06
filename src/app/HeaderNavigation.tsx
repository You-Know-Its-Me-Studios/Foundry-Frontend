import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { publicDestination } from "../domain/workspace-navigation";
import { shouldDismissOnEscape } from "./keyboardShortcuts";

export function HeaderNavigation({
  pathname,
  open = false,
  alloy = "/alloy",
  unread = 0,
  unreadError,
}: {
  pathname: string;
  open?: boolean;
  alloy?: string;
  unread?: number;
  unreadError?: string;
}) {
  const more = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => { more.current?.removeAttribute("open"); }, [location.key, open]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!more.current?.contains(event.target as Node)) more.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <div id="app-navigation" className="site-navigation" data-open={open}>
      <nav className="primary-navigation" aria-label="Main Navigation">
        {[
          ["/explore", "Explore"],
          ["/feedback", "Feedback"],
          ["/learn", "Learn"],
          ["/people", "People"],
        ]
          .map(([path, title]) => (
            <Link
              key={path}
              to={path}
              className={
                pathname === path || publicDestination(pathname) === path ? "active" : undefined
              }
              aria-current={
                pathname === path || publicDestination(pathname) === path ? "page" : undefined
              }
            >
              {title}
            </Link>
          ))}
        <a
          href={alloy}
          className="alloy-entry"
          aria-label={`Alloy workspace${unreadError ? ", unread count unavailable" : unread ? `, ${unread} unread messages` : ""}`}
          title={unreadError || "Discuss, review and revise in Alloy"}
        >
          <span>Alloy workspace</span>
          {unread > 0 && !unreadError && (
            <span className="alloy-entry-unread" aria-hidden="true">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </a>
      </nav>
      <nav className="secondary-navigation" aria-label="About Foundry">
        <NavLink to="/share">Share work</NavLink>
        <details
          className="site-more"
          ref={more}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open");
          }}
          onKeyDown={event => {
            if (!event.currentTarget.open || !shouldDismissOnEscape(event.nativeEvent, event.currentTarget)) return;
            event.preventDefault();
            event.currentTarget.removeAttribute("open");
            event.currentTarget.querySelector("summary")?.focus({ preventScroll: true });
          }}
        >
          <summary>More</summary>
          <div><NavLink to="/opportunities">Opportunities</NavLink><NavLink to="/marketplace">Marketplace</NavLink><NavLink to="/news">News</NavLink><NavLink to="/pricing">Pricing</NavLink><NavLink to="/help">Help</NavLink></div>
        </details>
      </nav>
    </div>
  );
}
