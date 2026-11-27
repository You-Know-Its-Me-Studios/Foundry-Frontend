import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link, NavLink } from "../components/ApplicationNavigation";
import { ArrowUpRight, CaretDown } from "@/components/icons";
import { publicDestination } from "../domain/workspace-navigation";
import { shouldDismissOnEscape } from "./keyboardShortcuts";

export function HeaderNavigation({
  pathname,
  open = false,
  signedIn = false,
  alloy,
  unread = 0,
  unreadError,
  children
}: {
  pathname: string;
  open?: boolean;
  /** Signed-in members also reach their Workspace from the main navigation. */
  signedIn?: boolean;
  /** Supplied only once the signed-in account is confirmed to have Alloy access. */
  alloy?: string;
  unread?: number;
  unreadError?: string;
  children?: ReactNode;
}) {
  const current = publicDestination(pathname, signedIn);
  return (
    <div id="app-navigation" className="site-navigation" data-open={open}>
      <nav className="primary-navigation" aria-label="Main Navigation">
        {[
          ["/projects", "Projects"],
          ["/people", "People"],
          ["/marketplace", "Marketplace"],
          ["/learning", "Learning"],
          ["/help/foundry/how-it-works", "How It Works"],
          ["/pricing", "Pricing"],
          ...(signedIn ? [["/workspace", "Workspace"]] : [])
        ].map(([path, title]) => (
          <Link
            key={path}
            to={path}
            prefetch="intent"
            className={current === path ? "active" : undefined}
            aria-current={current === path ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
        {alloy && (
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
        )}
      </nav>
      {children}
    </div>
  );
}

export function HeaderAboutNavigation({ open }: { open: boolean }) {
  const more = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    more.current?.removeAttribute("open");
  }, [location.key, open]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!more.current?.contains(event.target as Node)) more.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <nav className="secondary-navigation" aria-label="About Foundry">
      <details
        className="site-more"
        ref={more}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget))
            event.currentTarget.removeAttribute("open");
        }}
        onKeyDown={event => {
          if (
            !event.currentTarget.open ||
            !shouldDismissOnEscape(event.nativeEvent, event.currentTarget)
          )
            return;
          event.preventDefault();
          event.currentTarget.removeAttribute("open");
          event.currentTarget.querySelector("summary")?.focus({ preventScroll: true });
        }}
      >
        <summary>
          More
          <CaretDown size={14} weight="bold" aria-hidden="true" />
        </summary>
        <div>
          <NavLink to="/blog" prefetch="intent">Blog</NavLink>
          <NavLink to="/news" prefetch="intent">News</NavLink>
          <NavLink to="/roadmap" prefetch="intent">Roadmap</NavLink>
        </div>
      </details>
    </nav>
  );
}
