import { forwardRef, type FocusEventHandler, type ReactNode, type Ref } from "react";
import { List, X } from "@/components/icons";
import { HeaderAboutNavigation, HeaderNavigation } from "./HeaderNavigation";
import { FamilyBar } from "../components/FamilyBar";
import { HeaderAccountSlot } from "../components/HeaderAccountSlot";
import { HeaderSearch } from "../components/HeaderSearch";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { ThemeToggle } from "../components/ThemeToggle";
import { FeedbackButton } from "../platform/FeedbackButton";
import { alloyPath, playUrl } from "../domain/origins";
import { AlloyMark } from "../alloy/AlloyBrand";
import { GlintMark } from "../play/brand";

/** Foundry's header: the family bar (the three apps, search, inbox and account) stays at the top
 * of the page, and the section strip under it carries Foundry's four sections, the guides and a
 * member's Workspace. When the strip no longer fits, its links move into the Sections drawer. */
export const FoundryHeader = forwardRef<
  HTMLElement,
  {
    pathname: string;
    open?: boolean;
    collapsed?: boolean;
    signedIn?: boolean;
    alloy?: string;
    unread?: number;
    unreadError?: string;
    account?: ReactNode;
    toggleRef?: Ref<HTMLButtonElement>;
    onToggle?: () => void;
    onBlur?: FocusEventHandler<HTMLElement>;
    onAccountFocus?: FocusEventHandler<HTMLDivElement>;
  }
>(function FoundryHeader(
  {
    pathname,
    open = false,
    collapsed,
    signedIn,
    alloy,
    unread = 0,
    unreadError,
    account,
    toggleRef,
    onToggle,
    onBlur,
    onAccountFocus
  },
  ref
) {
  return (
    <header
      className="site-header"
      ref={ref}
      data-navigation={collapsed === undefined ? undefined : collapsed ? "collapsed" : "inline"}
      onBlur={onBlur}
    >
      <FamilyBar
        app="foundry"
        home="/"
        element="div"
        alloyHref={alloy}
        alloyUnread={unread}
        alloyUnreadError={unreadError}
        leading={
          <button
            ref={toggleRef}
            className="site-navigation-toggle"
            type="button"
            aria-label={open ? "Close Sections" : "Open Sections"}
            aria-expanded={open}
            aria-controls="app-navigation"
            disabled={!onToggle}
            aria-busy={!onToggle || undefined}
            onClick={onToggle}
          >
            {open ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
            <span>Sections</span>
          </button>
        }
        search={<HeaderSearch id="foundry-masthead-search" className="site-masthead-search" />}
        actions={
          <div className="header-actions" onFocusCapture={onAccountFocus}>
            <span className="notification-menu header-mobile-overflow-item">
              <AppearanceMenu
                buttonClassName="icon-button appearance-header-button"
                iconSize={20}
                disabled={!onToggle}
              />
            </span>
            <HeaderAccountSlot>{account}</HeaderAccountSlot>
          </div>
        }
      />
      <div className="site-section-line">
        <div className="site-header-inner">
          <HeaderNavigation pathname={pathname} open={open} signedIn={signedIn}>
            <HeaderAboutNavigation open={open} signedIn={signedIn} />
            {/* In the Sections drawer the bar's search and the utilities come along. */}
            <div className="site-drawer-extras">
              <HeaderSearch id="foundry-drawer-search" className="site-drawer-search" />
              <div className="site-drawer-apps">
                <p className="site-drawer-heading">Apps</p>
                <nav className="site-products" aria-label="More from Foundry">
                  <a href={alloy || alloyPath("/alloy")} className="alloy-entry" suppressHydrationWarning>
                    <AlloyMark decorative />
                    <span>Alloy</span>
                    {unread > 0 && !unreadError && (
                      <span className="alloy-entry-unread" aria-hidden="true">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </a>
                  <a href={playUrl("/")} className="play-entry" suppressHydrationWarning>
                    <GlintMark decorative />
                    <span>Glint</span>
                  </a>
                </nav>
              </div>
              <div className="site-drawer-theme">
                <p className="site-drawer-heading">Appearance</p>
                <ThemeToggle disabled={!onToggle} compact />
              </div>
              {signedIn && (
                <div className="mobile-nav-utilities">
                  <FeedbackButton className="button subtle small mobile-nav-utility" label="Send Feedback" />
                </div>
              )}
            </div>
          </HeaderNavigation>
        </div>
      </div>
    </header>
  );
});
