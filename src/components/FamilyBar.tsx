import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { List, MagnifyingGlass, SidebarSimple, X } from "@/components/icons";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { FoundryMark } from "./FoundryBrand";
import { Link } from "./ApplicationNavigation";
import { AppearanceMenu } from "./AppearanceMenu";
import { useShellRail } from "./shell/railState";
import {
  useCurrentShellBreadcrumb,
  type ShellBreadcrumbSegment
} from "./shell/shellContext";
import type { ShellApp } from "./shell/ShellLink";

/** The app a top bar belongs to. Glint Studio is Glint's maker side and keeps Glint current. */
export type FamilyBarApp = ShellApp;

const APP_ROOT_CRUMB: Record<FamilyBarApp, ShellBreadcrumbSegment> = {
  foundry: { label: "Foundry", href: "/" },
  alloy: { label: "Alloy", href: "/alloy" },
  glint: { label: "Glint", href: "/glint" },
  studio: { label: "Glint", href: "/glint/studio" }
};

/**
 * Slim 48px unified breadcrumb top bar drawn in styles/family.css:
 * - Left: sidebar collapse/expand (or mobile menu drawer) toggle + crisp route breadcrumb
 *   (ZERO duplicated horizontal Foundry | Alloy | Glint logo bar).
 * - Center/Right: compact global PlatformSearch, Sun/Moon theme menu, notifications/Amity,
 *   and compact account avatar menu (or Sign in + Signal Yellow Start free when signed out).
 */
export function FamilyBar({
  app,
  home,
  search,
  status,
  amity,
  messages,
  notifications,
  account,
  actions,
  alloyHref: _alloyHref,
  alloyUnread: _alloyUnread = 0,
  alloyUnreadError: _alloyUnreadError,
  quietApps = false,
  railToggle = false,
  hasRail = false,
  sectionLabel,
  breadcrumbs,
  element: Element = "header",
  className
}: {
  app: FamilyBarApp;
  /** Where the compact fallback brand mark leads when the rail is absent or hidden. */
  home: string;
  /** The platform search control (components/search). On phones it opens as a sheet under the bar. */
  search?: ReactNode;
  /** A short app status before the theme control, such as Glint's free play left. */
  status?: ReactNode;
  amity?: ReactNode;
  messages?: ReactNode;
  notifications?: ReactNode;
  /** The account menu. */
  account?: ReactNode;
  /** In place of the account: Sign in and Start free, or a page's own entry such as Verify Email. */
  actions?: ReactNode;
  /** Kept for standalone caller compatibility. */
  alloyHref?: string;
  /** Kept for standalone caller compatibility. */
  alloyUnread?: number;
  /** Kept for standalone caller compatibility. */
  alloyUnreadError?: string;
  /** Kept for standalone caller compatibility. */
  quietApps?: boolean;
  /** Show the collapsible siderail / mobile slide-over drawer toggle button on the left. */
  railToggle?: boolean;
  /** True when the desktop left siderail is mounted beside this bar (offsets bar by --app-rail-width). */
  hasRail?: boolean;
  /** Single-segment fallback section label when `breadcrumbs` is omitted. */
  sectionLabel?: string;
  /** Structured route breadcrumb segments shown on the left side of the 48px top bar. */
  breadcrumbs?: readonly ShellBreadcrumbSegment[];
  element?: "header" | "div";
  className?: string;
}) {
  const location = useLocation();
  const rail = useShellRail();
  const pushedBreadcrumb = useCurrentShellBreadcrumb();
  const [searching, setSearching] = useState(false);
  const searchId = useId();
  const sheet = useRef<HTMLDivElement>(null),
    searchToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => setSearching(false), [location.key]);
  useEffect(() => {
    if (!searching) return;
    sheet.current?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!sheet.current?.contains(target) && !searchToggle.current?.contains(target))
        setSearching(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (!shouldDismissOnEscape(event, sheet.current)) return;
      event.preventDefault();
      setSearching(false);
      searchToggle.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [searching]);

  const resolvedCrumbs: readonly ShellBreadcrumbSegment[] =
    pushedBreadcrumb && pushedBreadcrumb.length > 0
      ? pushedBreadcrumb
      : breadcrumbs && breadcrumbs.length > 0
        ? breadcrumbs
        : sectionLabel
          ? [APP_ROOT_CRUMB[app], { label: sectionLabel }]
          : [APP_ROOT_CRUMB[app]];

  const railToggleLabel = rail.theater
    ? "Show Sidebar (Exit Theater Mode)"
    : rail.collapsed
      ? "Expand Sidebar"
      : "Collapse Sidebar";

  const handleRailToggle = () => {
    const isMobileViewport =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 959px)").matches;
    if (isMobileViewport) {
      rail.toggleMobileOpen();
      return;
    }
    if (rail.theater) {
      rail.setTheater(false);
      return;
    }
    rail.toggleCollapsed();
  };

  // Show compact Foundry brand emblem inside the top bar when there is no visible left siderail
  // (auth pages, theater mode, or mobile viewports < 960px via CSS).
  const showStandaloneBrand = !hasRail || rail.theater;

  return (
    <Element
      className={`family-bar${className ? ` ${className}` : ""}`}
      data-family-app={app}
      data-has-rail={hasRail ? "true" : undefined}
      data-quiet-apps={quietApps ? "true" : undefined}
      data-search={searching ? "open" : undefined}
    >
      <div className="family-bar-inner">
        <div className="family-bar-left">
          {railToggle && (
            <button
              type="button"
              className="family-bar-icon family-bar-rail-toggle"
              data-theater={rail.theater ? "true" : undefined}
              aria-label={railToggleLabel}
              aria-expanded={!rail.collapsed && !rail.theater}
              title={railToggleLabel}
              onClick={handleRailToggle}
            >
              <SidebarSimple className="family-bar-rail-icon-desktop" size={18} aria-hidden="true" />
              <List className="family-bar-rail-icon-mobile" size={18} aria-hidden="true" />
            </button>
          )}
          <Link
            className={`family-bar-brand${showStandaloneBrand ? " is-visible" : ""}`}
            to={home}
            prefetch="intent"
            aria-label="Foundry Home"
            title="Foundry"
          >
            <span className="family-bar-brand-tile" aria-hidden="true">
              <FoundryMark className="family-bar-brand-mark" decorative />
            </span>
            {!hasRail && <span className="family-bar-brand-word">Foundry</span>}
          </Link>
          {resolvedCrumbs.length > 0 && (
            <nav className="family-bar-breadcrumb" aria-label="Breadcrumb">
              {resolvedCrumbs.map((segment, index) => {
                const isLast = index === resolvedCrumbs.length - 1;
                return (
                  <Fragment key={`${segment.label}-${index}`}>
                    {index > 0 && (
                      <span className="family-bar-breadcrumb-sep" aria-hidden="true">
                        /
                      </span>
                    )}
                    {isLast || !segment.href ? (
                      <span
                        className={
                          isLast ? "family-bar-breadcrumb-current" : "family-bar-breadcrumb-root"
                        }
                        aria-current={isLast ? "page" : undefined}
                      >
                        {segment.label}
                      </span>
                    ) : (
                      <Link
                        className="family-bar-breadcrumb-link"
                        to={segment.href}
                        prefetch="intent"
                      >
                        {segment.label}
                      </Link>
                    )}
                  </Fragment>
                );
              })}
            </nav>
          )}
        </div>
        {search ? (
          <div className="family-bar-search" id={searchId} ref={sheet}>
            {search}
          </div>
        ) : (
          <span className="family-bar-spacer" aria-hidden="true" />
        )}
        <div className="family-bar-actions">
          {search && (
            <button
              ref={searchToggle}
              type="button"
              className="family-bar-icon family-bar-search-toggle"
              aria-label={searching ? "Close Search" : "Search"}
              aria-expanded={searching}
              aria-controls={searchId}
              onClick={() => setSearching(value => !value)}
            >
              {searching ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <MagnifyingGlass size={18} aria-hidden="true" />
              )}
            </button>
          )}
          {status && <div className="family-bar-status">{status}</div>}
          <AppearanceMenu buttonClassName="family-bar-icon family-bar-theme" iconSize={18} />
          {amity}
          {messages}
          {notifications}
          {account ?? actions}
        </div>
      </div>
    </Element>
  );
}

/** Signed-out controls in the top bar: clean Sign in + flat Signal Yellow Start free button. */
export function FamilyBarSignedOut({ signIn, signUp }: { signIn: string; signUp?: string }) {
  return (
    <>
      <Link className="family-bar-signin" to={signIn}>
        Sign in
      </Link>
      {signUp && (
        <Link className="family-bar-signup" to={signUp}>
          Start free
        </Link>
      )}
    </>
  );
}
