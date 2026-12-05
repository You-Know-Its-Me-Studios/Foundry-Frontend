import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link, NavLink } from "../components/ApplicationNavigation";
import { CaretDown, SquaresFour } from "@/components/icons";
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

/** The section strip: Foundry's four sections on the left; on the right the two guides for a
 * visitor, or a member's own Workspace, and then More. */
export function HeaderNavigation({
  pathname,
  open = false,
  signedIn = false,
  children
}: {
  pathname: string;
  open?: boolean;
  /** Signed-in members reach their Workspace from the strip; the guides move under More. */
  signedIn?: boolean;
  children?: ReactNode;
}) {
  const current = publicDestination(pathname, signedIn);
  const link = (path: string, title: ReactNode, className?: string) => (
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
      <nav className="primary-navigation" aria-label="Foundry sections">
        {sections.map(([path, title]) => link(path, title, "site-section"))}
      </nav>
      <span className="site-navigation-gap" aria-hidden="true" />
      <nav className="primary-navigation site-guides" aria-label={signedIn ? "Your Workspace" : "Guides"}>
        {signedIn
          ? link(
              "/workspace",
              <>
                <SquaresFour size={16} aria-hidden="true" />
                Workspace
              </>,
              "site-workspace-entry"
            )
          : guides.map(([path, title]) => link(path, title, "site-guide"))}
      </nav>
      {children}
    </div>
  );
}

export function HeaderAboutNavigation({ open, signedIn = false }: { open: boolean; signedIn?: boolean }) {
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
          {signedIn &&
            guides.map(([path, title]) => (
              <NavLink key={path} to={path} prefetch="intent">
                {title}
              </NavLink>
            ))}
          <NavLink to="/blog" prefetch="intent">Blog</NavLink>
          <NavLink to="/news" prefetch="intent">News</NavLink>
          <NavLink to="/roadmap" prefetch="intent">Roadmap</NavLink>
        </div>
      </details>
    </nav>
  );
}
