import { forwardRef, useEffect, useRef, type FocusEventHandler, type FormEvent, type ReactNode, type Ref } from "react";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowUpRight, List, MagnifyingGlass, X } from "@/components/icons";
import { HeaderAboutNavigation, HeaderNavigation } from "./HeaderNavigation";
import { HeaderAccountSlot } from "../components/HeaderAccountSlot";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { ThemeToggle } from "../components/ThemeToggle";
import { FeedbackButton } from "../platform/FeedbackButton";
import { playUrl } from "../domain/origins";
import { AlloyMark } from "../alloy/AlloyBrand";
import { GlintMark } from "../play/brand";

function SearchForm({ id, className }: { id: string; className: string }) {
  const navigate = useNavigate();
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const q = String(form.get("q") || "").trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };
  return (
    <form action="/search" method="get" onSubmit={handleSubmit} className={`search-input ${className}`} role="search" aria-label="Search Foundry">
      <MagnifyingGlass size={18} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        Search Foundry
      </label>
      <input id={id} name="q" type="search" placeholder="Search projects, people, tools, courses" maxLength={200} />
    </form>
  );
}

/** Foundry's header: a top bar that scrolls with the page (wordmark, search, sister products)
 * above the section line, which stays put and carries the sections and the account. */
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
  const nameplate = useRef<HTMLDivElement>(null);
  // Once the nameplate has scrolled away, the section line shows the small mark as the way home.
  useEffect(() => {
    const element = nameplate.current;
    const header = element?.closest<HTMLElement>(".site-header");
    if (!element || !header || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete header.dataset.stuck;
      else header.dataset.stuck = "true";
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete header.dataset.stuck;
    };
  }, []);
  const alloyLabel = `Alloy, opens in a new tab${unreadError ? ", Unread Count Unavailable" : unread ? `, ${unread} unread messages` : ""}`;
  const products = (
    <>
      <a
        href={playUrl("/")}
        target="_blank"
        rel="noopener noreferrer"
        className="play-entry"
        aria-label="Glint Games, opens in a new tab"
        title="Open Glint Games in a New Tab"
        suppressHydrationWarning
      >
        <GlintMark decorative />
        <span>Glint Games</span>
        <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
      </a>
      {alloy && (
        <a
          href={alloy}
          target="_blank"
          rel="noopener noreferrer"
          className="alloy-entry"
          aria-label={alloyLabel}
          title={unreadError || "Open Alloy in a New Tab"}
        >
          <AlloyMark decorative />
          <span>Alloy</span>
          <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
          {unread > 0 && !unreadError && (
            <span className="alloy-entry-unread" aria-hidden="true">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </a>
      )}
    </>
  );
  return (
    <header
      className="site-header"
      ref={ref}
      data-navigation={collapsed === undefined ? undefined : collapsed ? "collapsed" : "inline"}
      onBlur={onBlur}
    >
      <div className="site-nameplate" ref={nameplate}>
        <div className="site-nameplate-inner">
          <div className="site-brand-group">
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
          <SearchForm id="foundry-masthead-search" className="site-masthead-search" />
          <nav className="site-products" aria-label="More from Foundry">
            {products}
          </nav>
        </div>
      </div>
      <div className="site-section-line">
        <div className="site-header-inner">
          <Link
            className="site-mobile-mark"
            to="/"
            prefetch="intent"
            aria-label="Foundry Home"
          >
            <img src="/media/foundry-f.png" alt="" width="139" height="144" decoding="async" />
          </Link>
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
          <Link className="site-stuck-mark" to="/" prefetch="intent" aria-hidden="true" tabIndex={-1}>
            <img src="/media/foundry-f.png" alt="" width="28" height="28" decoding="async" />
          </Link>
          <HeaderNavigation pathname={pathname} open={open} signedIn={signedIn}>
            <HeaderAboutNavigation open={open} />
            {/* In the Sections drawer the nameplate's search, sister products and utilities come along. */}
            <div className="site-drawer-extras">
              <SearchForm id="foundry-drawer-search" className="site-drawer-search" />
              <div className="site-drawer-apps">
                <p className="site-drawer-heading">Companion Apps</p>
                <nav className="site-products" aria-label="More from Foundry">
                  {products}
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
          <div className="header-actions" onFocusCapture={onAccountFocus}>
            <span className="notification-menu header-mobile-overflow-item">
              <AppearanceMenu
                buttonClassName="button subtle small appearance-header-button"
                iconSize={18}
                disabled={!onToggle}
                showThemeLabel
              />
            </span>
            <HeaderAccountSlot>{account}</HeaderAccountSlot>
          </div>
        </div>
      </div>
    </header>
  );
});
