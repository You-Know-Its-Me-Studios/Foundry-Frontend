import { forwardRef, type FocusEventHandler, type ReactNode, type Ref } from "react";
import { Link } from "../components/ApplicationNavigation";
import { List, MagnifyingGlass, X } from "@/components/icons";
import { HeaderAboutNavigation, HeaderNavigation } from "./HeaderNavigation";
import { HeaderAccountSlot } from "../components/HeaderAccountSlot";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { FeedbackButton } from "../platform/FeedbackButton";

/** Product A · Foundry two-tier editorial masthead (76px masthead row + 48px ruled section line). */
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
    unread,
    unreadError,
    account,
    toggleRef,
    onToggle,
    onBlur,
    onAccountFocus
  },
  ref
) {
  const aboutNavigation = <HeaderAboutNavigation open={open} />;
  return (
    <header
      className="site-header"
      ref={ref}
      data-navigation={collapsed === undefined ? undefined : collapsed ? "collapsed" : "inline"}
      onBlur={onBlur}
    >
      <div className="site-header-inner">
        <div className="site-masthead-row">
          <div className="site-masthead-left">
            <button
              ref={toggleRef}
              className="icon-button site-navigation-toggle"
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
            <Link className="brand" to="/" prefetch="intent" aria-label="Foundry Home">
              <img
                className="foundry-wordmark"
                src="/media/foundry-wordmark.png"
                alt="Foundry"
                width="431"
                height="144"
                decoding="async"
              />
            </Link>
          </div>
          <form
            action="/projects"
            method="get"
            className="site-masthead-search search-input"
            role="search"
            aria-label="Search Foundry"
          >
            <MagnifyingGlass size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="foundry-masthead-search">
              Search Foundry
            </label>
            <input
              id="foundry-masthead-search"
              name="search"
              type="search"
              placeholder="Search projects, roles, or tools…"
              maxLength={200}
            />
          </form>
          <div className="header-actions" onFocusCapture={onAccountFocus}>
            <span className="notification-menu header-mobile-overflow-item">
              <AppearanceMenu buttonClassName="icon-button notification-link" disabled={!onToggle} />
            </span>
            <HeaderAccountSlot>{account}</HeaderAccountSlot>
          </div>
        </div>
        <HeaderNavigation
          pathname={pathname}
          open={open}
          signedIn={signedIn}
          alloy={alloy}
          unread={unread}
          unreadError={unreadError}
        >
          {aboutNavigation}
          {/* On narrow screens utilities move into the Sections drawer. */}
          <div className="mobile-nav-utilities">
            <AppearanceMenu
              buttonClassName="button subtle mobile-nav-utility"
              disabled={!onToggle}
              label="Appearance"
            />
            {signedIn && (
              <FeedbackButton className="button subtle mobile-nav-utility" label="Send Feedback" />
            )}
          </div>
        </HeaderNavigation>
      </div>
    </header>
  );
});
