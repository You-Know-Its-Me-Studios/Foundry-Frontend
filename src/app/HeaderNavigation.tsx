import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link, NavLink } from "../components/ApplicationNavigation";
import { CaretDown } from "@/components/icons";
import { publicDestination } from "../domain/workspace-navigation";
import { shouldDismissOnEscape } from "./keyboardShortcuts";

const sections = [
  ["/projects", "Projects"],
  ["/people", "People"],
  ["/marketplace", "Marketplace"],
  ["/learning", "Learning"]
] as const;
const guides = [
  ["/help/foundry/how-it-works", "How It Works"],
  ["/pricing", "Pricing"]
] as const;

/** The section line: Foundry's four sections, then the two guides, then a member's own Workspace. */
export function HeaderNavigation({
  pathname,
  open = false,
  signedIn = false,
  children
}: {
  pathname: string;
  open?: boolean;
  /** Signed-in members also reach their Workspace from the section line. */
  signedIn?: boolean;
  children?: ReactNode;
}) {
  const current = publicDestination(pathname, signedIn);
  const link = (path: string, title: string, className?: string) => (
    <Link
      key={path}
      to={path}
      prefetch="intent"
      className={[className, current === path ? "active" : ""].filter(Boolean).join(" ") || undefined}
      aria-current={current === path ? "page" : undefined}
    >
      {title}
    </Link>
  );
  return (
    <div id="app-navigation" className="site-navigation" data-open={open}>
      <nav className="primary-navigation" aria-label="Main Navigation">
        {sections.map(([path, title]) => link(path, title, "site-section"))}
        {guides.map(([path, title]) => link(path, title))}
        {signedIn && link("/workspace", "Workspace", "site-workspace-entry")}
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
