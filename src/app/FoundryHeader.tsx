import { forwardRef, type FocusEventHandler, type ReactNode, type Ref } from "react";
import { Link } from "../components/ApplicationNavigation";
import { List, X } from "@phosphor-icons/react";
import { HeaderAboutNavigation, HeaderNavigation } from "./HeaderNavigation";
import { HeaderAccountSlot } from "../components/HeaderAccountSlot";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { FeedbackButton } from "../platform/FeedbackButton";

/** Shared public and interactive presentation. Account identity and browser
 * behavior are supplied by the persistent application layout after startup. */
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
        <button
          ref={toggleRef}
          className="icon-button site-navigation-toggle"
          type="button"
          aria-label={open ? "Close Navigation" : "Open Navigation"}
          aria-expanded={open}
          aria-controls="app-navigation"
          disabled={!onToggle}
          aria-busy={!onToggle || undefined}
          onClick={onToggle}
        >
          {open ? <X size={23} /> : <List size={23} />}
        </button>
        <Link className="brand" to="/" prefetch="intent" aria-label="Foundry Home">
          <img className="foundry-wordmark" src="/media/foundry-wordmark.png" alt="Foundry" width="431" height="144" decoding="async" />
        </Link>
        <HeaderNavigation
          pathname={pathname}
          open={open}
          signedIn={signedIn}
          alloy={alloy}
          unread={unread}
          unreadError={unreadError}
        >
          {collapsed && aboutNavigation}
          {/* On the narrowest phones these leave the top bar and live in this menu instead. */}
          <div className="mobile-nav-utilities">
            <AppearanceMenu buttonClassName="button subtle mobile-nav-utility" disabled={!onToggle} label="Appearance" />
            {signedIn && <FeedbackButton className="button subtle mobile-nav-utility" label="Send Feedback" />}
          </div>
        </HeaderNavigation>
        <div className="header-actions" onFocusCapture={onAccountFocus}>
          {!collapsed && aboutNavigation}
          {!collapsed && <span className="navbar-divider" aria-hidden="true" />}
          <span className="notification-menu header-mobile-overflow-item">
            <AppearanceMenu buttonClassName="icon-button notification-link" disabled={!onToggle} />
          </span>
          <HeaderAccountSlot>{account}</HeaderAccountSlot>
        </div>
      </div>
    </header>
  );
});
