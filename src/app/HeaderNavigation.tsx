import { Link, NavLink } from "react-router-dom";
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
        <details className="site-more"><summary>More</summary><div><NavLink to="/opportunities">Opportunities</NavLink><NavLink to="/marketplace">Marketplace</NavLink><NavLink to="/news">News</NavLink><NavLink to="/pricing">Pricing</NavLink><NavLink to="/help">Help</NavLink></div></details>
      </nav>
    </div>
  );
}
