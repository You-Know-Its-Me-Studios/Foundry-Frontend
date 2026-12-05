import type { ReactNode } from "react";
import { AlloyMark } from "../alloy/AlloyBrand";
import { alloyPath, foundryUrl, playUrl } from "../domain/origins";
import { GlintMark, GlintWordmark } from "../play/brand";
import { Link } from "./ApplicationNavigation";

/** The app a family bar belongs to. Glint Studio is Glint's maker side and keeps Glint current. */
export type FamilyBarApp = "foundry" | "alloy" | "glint" | "studio";

/**
 * The one bar every app shares: the three apps on the left, search in the middle, the inbox and
 * account on the right. The bar fixes that order and the apps themselves; each app supplies its
 * own search and account controls, and its own stylesheet colours the bar (--family-bar-*).
 * Glint Kids has no family bar inside a child profile.
 */
export function FamilyBar({
  app,
  home,
  search,
  actions,
  leading,
  alloyHref,
  alloyUnread = 0,
  alloyUnreadError,
  element: Element = "header",
  className
}: {
  app: FamilyBarApp;
  /** Where the current app's own name leads, as a path in this app's router. */
  home: string;
  /** The middle of the bar. Apps without search (Glint Studio) leave it out. */
  search?: ReactNode;
  /** Inbox and account, or Sign In and Sign Up. */
  actions?: ReactNode;
  /** A control that leads the bar on narrow screens, such as Foundry's Sections button. */
  leading?: ReactNode;
  /** Overrides Alloy's address where the caller already resolved it. */
  alloyHref?: string;
  /** Unread Alloy messages, shown on the Alloy name outside Alloy itself. */
  alloyUnread?: number;
  alloyUnreadError?: string;
  element?: "header" | "div";
  className?: string;
}) {
  const onGlint = app === "glint" || app === "studio";
  const alloyLabel =
    app === "alloy"
      ? "Alloy"
      : `Alloy${alloyUnreadError ? ", Unread Count Unavailable" : alloyUnread ? `, ${alloyUnread} unread messages` : ""}`;
  const foundryName =
    app === "foundry" ? (
      <img
        className="family-app-foundry-wordmark"
        src="/media/foundry-wordmark.png"
        alt="Foundry"
        width="431"
        height="144"
        decoding="async"
      />
    ) : (
      <span className="family-app-foundry">Foundry</span>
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
  const glintName =
    app === "glint" ? (
      <GlintWordmark className="family-app-mark" decorative />
    ) : (
      <>
        <GlintMark className="family-app-mark" decorative />
        <span className="family-app-word family-app-word-glint">Glint</span>
        {app === "studio" && <span className="family-app-sub">Studio</span>}
      </>
    );
  return (
    <Element className={`family-bar${className ? ` ${className}` : ""}`} data-family-app={app}>
      <div className="family-bar-inner">
        {leading && <div className="family-bar-leading">{leading}</div>}
        <nav className="family-apps" aria-label="Apps">
          {app === "foundry" ? (
            <Link className="family-app family-app-is-foundry" to={home} prefetch="intent" aria-current="page" aria-label="Foundry Home">
              {foundryName}
            </Link>
          ) : (
            <a className="family-app family-app-is-foundry" href={foundryUrl("/")} suppressHydrationWarning>
              {foundryName}
            </a>
          )}
          {app === "alloy" ? (
            <Link className="family-app family-app-is-alloy" to={home} aria-current="page" aria-label={alloyLabel}>
              {alloyName}
            </Link>
          ) : (
            <a
              className="family-app family-app-is-alloy"
              href={alloyHref || alloyPath("/alloy")}
              aria-label={alloyLabel}
              title={alloyUnreadError || undefined}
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
            >
              {glintName}
            </Link>
          ) : (
            <a className="family-app family-app-is-glint" href={playUrl("/")} aria-label="Glint" suppressHydrationWarning>
              {glintName}
            </a>
          )}
        </nav>
        {search ? <div className="family-bar-search">{search}</div> : <span className="family-bar-spacer" aria-hidden="true" />}
        {actions && <div className="family-bar-actions">{actions}</div>}
      </div>
    </Element>
  );
}
