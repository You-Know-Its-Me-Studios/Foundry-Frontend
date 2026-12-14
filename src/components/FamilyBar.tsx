import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { List, MagnifyingGlass, SidebarSimple, X } from "@/components/icons";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useSyncStickyHeight } from "../app/stickyMeasure";
import { FoundryMark, FoundryWordmark } from "./FoundryBrand";
import { Link } from "./ApplicationNavigation";
import { AppearanceMenu } from "./AppearanceMenu";
import { ThemeToggle } from "./ThemeToggle";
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
  const barRef = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null),
    searchToggle = useRef<HTMLButtonElement>(null);

  useSyncStickyHeight(barRef, "--site-header-height");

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
      ref={barRef as RefObject<never>}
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
            <FoundryMark className="family-bar-brand-mark" decorative />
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

/** Calm marketing top bar for signed-out visitors on `/`: Foundry wordmark on the left,
 * plain-English links on desktop, theme switcher + Sign in + Start free on the right,
 * and on mobile a clean slide-over menu sheet with no left siderail or bottom app bar. */
export function ColdMarketingBar({
  home = "/",
  signIn,
  signUp,
  actions,
  element: Element = "header",
  className
}: {
  home?: string;
  signIn: string;
  signUp: string;
  /** Optional authenticated or MFA controls when previewing the landing page. */
  actions?: ReactNode;
  element?: "header" | "div";
  className?: string;
}) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const sheetId = useId(),
    titleId = useId();
  const barRef = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    menuButton = useRef<HTMLButtonElement>(null),
    restoreFocusRef = useRef(false);

  useSyncStickyHeight(barRef, "--site-header-height");

  const close = (restoreFocus = false) => {
    restoreFocusRef.current = restoreFocus;
    setMenuOpen(false);
  };

  useEffect(() => {
    restoreFocusRef.current = false;
    setMenuOpen(false);
  }, [location.key]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (menuOpen && !element.open) {
      if (typeof element.showModal === "function") element.showModal();
      else element.setAttribute("open", "");
    }
    if (!menuOpen && element.open) {
      if (typeof element.close === "function") element.close();
      else {
        element.removeAttribute("open");
        if (restoreFocusRef.current) {
          restoreFocusRef.current = false;
          menuButton.current?.focus({ preventScroll: true });
        }
      }
    }
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldDismissOnEscape(event, dialog.current)) return;
      event.preventDefault();
      close(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <Element
        ref={barRef as RefObject<never>}
        className={`family-bar family-bar-marketing${className ? ` ${className}` : ""}`}
        data-family-app="foundry"
      >
        <div className="family-bar-inner family-bar-marketing-inner">
          <Link
            className="family-app family-app-is-foundry family-marketing-brand"
            to={home}
            prefetch="intent"
            aria-current="page"
            aria-label="Foundry Home"
            title="Foundry: Build, test, ship, and play software and games."
          >
            <FoundryWordmark className="family-app-foundry-wordmark" decorative />
          </Link>
          <nav className="family-marketing-nav" aria-label="Primary">
            <Link className="family-marketing-link" to="/discover" prefetch="intent">
              Discover
            </Link>
            <Link className="family-marketing-link" to="/glint" prefetch="intent">
              Games
            </Link>
            <Link className="family-marketing-link" to="/testing" prefetch="intent">
              Playtesting
            </Link>
            <Link className="family-marketing-link" to="/marketplace" prefetch="intent">
              Marketplace
            </Link>
            <Link className="family-marketing-link" to="/blog" prefetch="intent">
              Blog
            </Link>
            <Link className="family-marketing-link" to="/pricing" prefetch="intent">
              Pricing
            </Link>
          </nav>
          <div className="family-bar-actions family-marketing-actions">
            <AppearanceMenu buttonClassName="family-bar-icon family-bar-theme" iconSize={18} />
            {actions ?? (
              <>
                <Link className="family-marketing-signin" to={signIn}>
                  Sign in
                </Link>
                <Link className="family-marketing-cta" to={signUp}>
                  Start free
                </Link>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className="family-marketing-menu-toggle"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={sheetId}
              onClick={() => setMenuOpen(true)}
            >
              <List size={18} aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </Element>
      <dialog
        ref={dialog}
        id={sheetId}
        className="family-marketing-sheet family-popover"
        aria-labelledby={titleId}
        onCancel={() => {
          restoreFocusRef.current = true;
        }}
        onClose={() => {
          setMenuOpen(false);
          if (restoreFocusRef.current) {
            restoreFocusRef.current = false;
            menuButton.current?.focus({ preventScroll: true });
          }
        }}
        onClick={event => {
          if (event.target === event.currentTarget) close(true);
        }}
      >
        <div className="family-marketing-sheet-head">
          <h2 id={titleId} className="family-marketing-sheet-title">
            Foundry
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close Menu"
            onClick={() => close(true)}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="family-marketing-sheet-body">
          <nav className="family-marketing-sheet-nav" aria-label="Foundry navigation">
            <Link
              className="family-marketing-sheet-link"
              to="/discover"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Discover
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/glint"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Games
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/testing"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Playtesting
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/marketplace"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Marketplace
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/projects"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Projects
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/learning/courses"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Courses
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/alloy"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Team Hubs (Alloy)
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/blog"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Blog
            </Link>
            <Link
              className="family-marketing-sheet-link"
              to="/pricing"
              prefetch="intent"
              onClick={() => close(false)}
            >
              Pricing
            </Link>
          </nav>
          <section className="family-marketing-sheet-section" aria-label="Appearance">
            <h3>Appearance</h3>
            <ThemeToggle compact fullWidth />
          </section>
          {!actions && (
            <div className="family-marketing-sheet-actions">
              <Link
                className="family-marketing-sheet-cta"
                to={signUp}
                onClick={() => close(false)}
              >
                Start free
              </Link>
              <Link
                className="family-marketing-sheet-signin"
                to={signIn}
                onClick={() => close(false)}
              >
                Sign in
              </Link>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
