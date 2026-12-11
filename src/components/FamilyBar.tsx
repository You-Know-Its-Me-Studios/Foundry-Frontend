import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { MagnifyingGlass, X } from "@/components/icons";
import { AlloyMark } from "../alloy/AlloyBrand";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { alloyPath, foundryUrl, glintUrl } from "../domain/origins";
import { GlintMark } from "../glint/brand";
import { FoundryWordmark } from "./FoundryBrand";
import { Link } from "./ApplicationNavigation";
import { AppearanceMenu } from "./AppearanceMenu";
import type { ShellApp } from "./shell/ShellLink";

/** The app a family bar belongs to. Glint Studio is Glint's maker side and keeps Glint current. */
export type FamilyBarApp = ShellApp;

/**
 * The one bar every app shares, drawn once in styles/family.css: always forge ink, 56px tall and
 * full width. On the left the three apps; in the middle the app's search; on the right, in this
 * order, the theme control, Amity, Messages, Notifications and the account (or Sign In and Sign Up).
 * Each app supplies only the controls' data. Glint Kids has no family bar inside a child profile.
 * index.html, alloy.html and glint.html paint a static copy of the left side before the app loads;
 * keep their markup in step with this one.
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
  alloyHref,
  alloyUnread = 0,
  alloyUnreadError,
  quietApps = false,
  element: Element = "header",
  className
}: {
  app: FamilyBarApp;
  /** Where the current app's own name leads, as a path in this app's router. */
  home: string;
  /** The middle of the bar: the platform search (components/search) in every app. On phones it
   * opens from the search button as a full-width sheet under the bar. */
  search?: ReactNode;
  /** A short app status before the theme control, such as Glint's free play left. */
  status?: ReactNode;
  amity?: ReactNode;
  messages?: ReactNode;
  notifications?: ReactNode;
  /** The account menu. */
  account?: ReactNode;
  /** In place of the account: Sign In and Sign Up, or a page's own entry such as Verify Email. */
  actions?: ReactNode;
  /** Overrides Alloy's address where the caller already resolved it. */
  alloyHref?: string;
  /** Unread Alloy messages, shown on the Alloy name outside Alloy itself. */
  alloyUnread?: number;
  alloyUnreadError?: string;
  /** Visually quiet inactive app links (used on Glint Arcade while preserving pre-paint parity). */
  quietApps?: boolean;
  element?: "header" | "div";
  className?: string;
}) {
  const location = useLocation();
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
      if (!sheet.current?.contains(target) && !searchToggle.current?.contains(target)) setSearching(false);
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
  const onGlint = app === "glint" || app === "studio";
  const alloyLabel =
    app === "alloy"
      ? "Alloy"
      : `Alloy${alloyUnreadError ? ", Unread Count Unavailable" : alloyUnread ? `, ${alloyUnread} unread messages` : ""}`;
  const foundryName = (
    <FoundryWordmark className="family-app-foundry-wordmark" decorative={app === "foundry"} />
  );
  const alloyName = (
    <>
      <AlloyMark className="family-app-mark" decorative />
      <span className="family-app-word">Alloy</span>
      {app !== "alloy" && alloyUnread > 0 && !alloyUnreadError && (
        <span className="family-app-unread" aria-hidden="true">
          {alloyUnread > 99 ? "99+" : alloyUnread}
        </span>
      )}
    </>
  );
  const glintName = (
    <>
      <GlintMark className="family-app-mark" decorative />
      <span className="family-app-word">Glint</span>
      {app === "studio" && <span className="family-app-sub">Studio</span>}
    </>
  );
  return (
    <Element
      className={`family-bar${className ? ` ${className}` : ""}`}
      data-family-app={app}
      data-quiet-apps={quietApps ? "true" : undefined}
      data-search={searching ? "open" : undefined}
    >
      <div className="family-bar-inner">
        <nav className="family-apps" aria-label="Apps">
          {app === "foundry" ? (
            <Link
              className="family-app family-app-is-foundry"
              to={home}
              prefetch="intent"
              aria-current="page"
              aria-label="Foundry Home"
              title="Foundry: Build, test, ship, and play software and games."
            >
              {foundryName}
            </Link>
          ) : (
            <a
              className="family-app family-app-is-foundry"
              href={foundryUrl("/")}
              title="Foundry: Build, test, ship, and play software and games."
              suppressHydrationWarning
            >
              {foundryName}
            </a>
          )}
          {app === "alloy" ? (
            <Link
              className="family-app family-app-is-alloy"
              to={home}
              aria-current="page"
              aria-label={alloyLabel}
              title="Team Hubs & Devlogs (Alloy)"
            >
              {alloyName}
            </Link>
          ) : (
            <a
              className="family-app family-app-is-alloy"
              href={alloyHref || alloyPath("/alloy")}
              aria-label={alloyLabel}
              title={alloyUnreadError || "Team Hubs & Devlogs (Alloy)"}
              suppressHydrationWarning
            >
              {alloyName}
            </a>
          )}
          {onGlint ? (
            <Link
              className="family-app family-app-is-glint"
              to={home}
              aria-current="page"
              aria-label={app === "studio" ? "Glint Studio" : "Glint"}
              title="Browser Games (Glint)"
            >
              {glintName}
            </Link>
          ) : (
            <a
              className="family-app family-app-is-glint"
              href={glintUrl("/")}
              aria-label="Glint"
              title="Browser Games (Glint)"
              suppressHydrationWarning
            >
              {glintName}
            </a>
          )}
        </nav>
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
              {searching ? <X size={20} aria-hidden="true" /> : <MagnifyingGlass size={20} aria-hidden="true" />}
            </button>
          )}
          {status && <div className="family-bar-status">{status}</div>}
          <AppearanceMenu buttonClassName="family-bar-icon family-bar-theme" />
          {amity}
          {messages}
          {notifications}
          {account ?? actions}
        </div>
      </div>
    </Element>
  );
}

/** Sign In and Sign Up in the bar for a visitor: text, then the one filled control. */
export function FamilyBarSignedOut({ signIn, signUp }: { signIn: string; signUp?: string }) {
  return (
    <>
      <Link className="family-bar-signin" to={signIn}>
        Sign In
      </Link>
      {signUp && (
        <Link className="family-bar-signup" to={signUp}>
          Sign Up
        </Link>
      )}
    </>
  );
}
