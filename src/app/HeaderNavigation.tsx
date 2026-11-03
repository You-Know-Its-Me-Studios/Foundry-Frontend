import { Link, NavLink } from "react-router-dom";
import { ArrowUpRight } from "@phosphor-icons/react";
import { publicDestination } from "../domain/workspace-navigation";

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
  return (
    <div id="app-navigation" className="site-navigation" data-open={open}>
      <nav className="primary-navigation" aria-label="Main Navigation">
        {[
          ["/", "Home"],
          ["/projects", "Projects"],
          ["/people", "People"],
          ["/marketplace", "Marketplace"],
          ["/learning", "Learning"],
          ["/news", "News"],
        ]
          .map(([path, title]) => (
            <Link
              key={path}
              to={path}
              className={
                publicDestination(pathname) === path ? "active" : undefined
              }
              aria-current={
                publicDestination(pathname) === path ? "page" : undefined
              }
            >
              {title}
            </Link>
          ))}
        <a
          href={alloy}
          target="_blank"
          rel="noopener noreferrer"
          className="alloy-entry"
          aria-label={`Alloy, opens in a new tab${unreadError ? ", Unread Count Unavailable" : unread ? `, ${unread} unread messages` : ""}`}
          title={unreadError || "Open Alloy in a New Tab"}
        >
          <span>Alloy</span>
          <ArrowUpRight size={15} aria-hidden="true" />
          {unread > 0 && !unreadError && (
            <span className="alloy-entry-unread" aria-hidden="true">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </a>
      </nav>
      <nav className="secondary-navigation" aria-label="About Foundry">
        <NavLink to="/pricing">Pricing</NavLink>
        <NavLink to="/how-it-works">How It Works</NavLink>
      </nav>
    </div>
  );
}
