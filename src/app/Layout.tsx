import { usePageScroll } from "./usePageScroll";
import { authenticationPath, isAuthenticationPath } from "../domain/application";

import { RouteDataProvider, RoutePages, useRouteData } from "./data";
import { OnboardingProvider } from "../onboarding/state";
import { OnboardingShell } from "../onboarding/Gate";
import "../onboarding/onboarding.css";
import { PolicyNotices } from "../components/PolicyNotices";
import { NotificationMenu } from "../components/NotificationMenu";
import {
  publicDestination,
  workspaceContext,
} from "../domain/workspace-navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  List,
  X,
  SquaresFour,
  Folder,
  Users,
  BookmarkSimple,
  Gear,
  Rss,
  Flask,
  CaretDown,
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "./state";
import { Avatar, RequireSession, ErrorBox } from "../components/ui";
import { editorTitles } from "../domain/live-ux";
import type { CommunityKind } from "../domain/expansion";
import { authClient, isDemoMode, isDemoSite } from "../services/api";
import { updatePublicMetadata } from "./publicMetadata";
import { isAccountDestination } from "./AccountLayout";
import { connectionRecovery } from "../services/connection";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/state";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";
function ConnectionStatus() {
  const { appLoading, loadError, refresh } = useApp();
  const connection = useSyncExternalStore(
    connectionRecovery.subscribe,
    connectionRecovery.getSnapshot,
    connectionRecovery.getSnapshot,
  );
  const failed = connection.status === "failed" || !!loadError;
  if (!failed && !appLoading) return null;
  return (
    <aside className="connection-status" role={failed ? "alert" : "status"}>
      <p>
        {failed
          ? loadError || "Foundry could not be reached. Please retry."
          : "Connecting to Foundry…"}
      </p>
      {failed && (
        <button
          className="button subtle"
          onClick={() => {
            if (!connectionRecovery.retry()) void refresh();
          }}
        >
          Retry
        </button>
      )}
    </aside>
  );
}
export function Layout() {
  return <RouteDataProvider><OnboardingProvider><FoundryLayout /></OnboardingProvider></RouteDataProvider>;
}
function FoundryLayout() {
  usePageScroll();
  const routeData = useRouteData();
  const alloyUnread = useAlloyUnread(),
    alloyUnreadError = useAlloyUnreadError();
  const person = usePerson();
  const { data, appLoading, mfaChallenge, account, application } = useApp();
  const hasDemoData =
    data.projects.some((p) => p.demo) || data.profiles.some((p) => p.demo);
  const [menu, setMenu] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    header.current
      ?.querySelector<HTMLAnchorElement>(".primary-navigation a")
      ?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenu(false);
      menuToggle.current?.focus();
    };
    const outside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, [menu]);
  const location = useLocation();
  const isHome = location.pathname === "/";
  useEffect(() => {
    setMenu(false);
    const cancelMetadata = updatePublicMetadata(location.pathname, location.search);
    if (location.hash)
      setTimeout(
        () => document.getElementById(location.hash.slice(1))?.scrollIntoView(),
        100,
      );
    return cancelMetadata;
  }, [location.pathname, location.search, location.hash]);
  if (isAuthenticationPath(location.pathname)) return <main id="main"><Outlet /></main>;
  if (account?.onboardingRequired) return <OnboardingShell>{application === "foundry" && <PolicyNotices />}<Outlet key={data.session.profileId || "public"} /></OnboardingShell>;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header
        className={`site-header${isHome ? " foundry-home-header" : ""}`}
        ref={header}
        onBlur={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget as Node)
          )
            setMenu(false);
        }}
      >
        <div className="site-header-inner">
          <Link className="brand" to="/" aria-label="Foundry Home">
            <img src="/media/foundry-mark.webp?v=amber" alt="" />
            <span>foundry</span>
          </Link>
          <div id="app-navigation" className="site-navigation" data-open={menu}>
            <nav className="primary-navigation" aria-label="Main Navigation">
              {[
                ["/", "Home"],
                ["/projects", "Projects"],
                ["/people", "People"],
                ["/marketplace", "Marketplace"],
                ["/learning", "Learning"],
                ["/news", "News"],
              ].filter(([path]) => !isHome || path !== "/").map(([path, title]) => (
                <Link
                  key={path}
                  to={path}
                  className={
                    publicDestination(location.pathname) === path
                      ? "active"
                      : undefined
                  }
                  aria-current={
                    publicDestination(location.pathname) === path
                      ? "page"
                      : undefined
                  }
                >
                  {title}
                </Link>
              ))}
              <a
                href={isDemoMode ? ALLOY_PRODUCTION_URL : "/alloy"}
                target="_blank"
                rel="noopener noreferrer"
                className="alloy-entry"
                aria-label={`Alloy, opens in a new tab${alloyUnreadError ? ", Unread Count Unavailable" : alloyUnread ? `, ${alloyUnread} unread messages` : ""}`}
                title={alloyUnreadError || "Open Alloy in a New Tab"}
              >
                <span>Alloy</span>
                <ArrowUpRight size={15} aria-hidden="true" />
                {alloyUnread > 0 && !alloyUnreadError && (
                  <span className="alloy-entry-unread" aria-hidden="true">
                    {alloyUnread > 99 ? "99+" : alloyUnread}
                  </span>
                )}
              </a>
            </nav>
            <nav className="secondary-navigation" aria-label="About Foundry">
              <NavLink to="/pricing">Pricing</NavLink>
              {!isHome && <NavLink to="/how-it-works">How It Works</NavLink>}
              {isDemoMode && <NavLink to="/preview">Preview Controls</NavLink>}
            </nav>
          </div>
          <div
            className="header-actions"
            onFocusCapture={(event) => {
              if ((event.target as Node) !== menuToggle.current) setMenu(false);
            }}
          >
            <HeaderAccount />
            <button
              ref={menuToggle}
              className="icon-button site-navigation-toggle"
              aria-label={menu ? "Close Navigation" : "Open Navigation"}
              aria-expanded={menu}
              aria-controls="app-navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={23} /> : <List size={23} />}
            </button>
          </div>
        </div>
      </header>
      {person &&
        !mfaChallenge &&
        (location.pathname.startsWith("/workspace") ||
          location.pathname.startsWith("/manage/") ||
          location.pathname === "/projects/new" ||
          /^\/projects\/[^/]+\/edit/.test(location.pathname)) && (
          <WorkspaceNavigation />
        )}
      <div className={`app-content${isHome ? " foundry-home-content" : ""}`}>
        <main id="main">
          <ConnectionStatus />
          <PolicyNotices />
          {routeData.loading && !isHome ? <p role="status" className="container section">Loading…</p> : routeData.error && !isHome ? <div className="container section"><p role="alert">{routeData.error.message}</p><button className="button subtle" onClick={() => void routeData.refresh()}>Retry</button></div> : <><Outlet key={data.session.profileId || "public"} />{!isHome && <div className="container"><RoutePages /></div>}</>}
        </main>
        {location.pathname !== "/" && (
          <footer className="site-footer">
            <div className="footer-top">
              <div>
                <Link className="wordmark" to="/">
                  Foundry
                </Link>
              </div>
              <div>
                <strong>Explore</strong>
                <Link to="/projects">Projects</Link>
                <Link to="/people">People</Link>
                <Link to="/learning">Learning</Link>
                <Link to="/marketplace">Marketplace</Link>
                <Link to="/how-it-works">How It Works</Link>
              </div>
              <div>
                <strong>Foundry</strong>
                <Link to="/about">About</Link>
                <Link to="/help">Help & FAQ</Link>
                <Link to="/guidelines">Community Guidelines</Link>
              </div>
              <div>
                <strong>The Details</strong>
                <Link to="/news">News</Link>
                <Link to="/terms">Terms of Service</Link>
                <Link to="/commercial-access-agreement">
                  Foundry Commercial Access Agreement
                </Link>
                <Link to="/privacy">Privacy Policy</Link>
                <Link to="/pricing">Pricing</Link>
                {isDemoSite && (
                  <a href="https://joinfoundry.xyz">Live Foundry</a>
                )}
                {isDemoMode && <Link to="/preview">About This Preview</Link>}
              </div>
            </div>
            <div className="footer-bottom">
              <span>Foundry · 2026</span>
              {(isDemoMode || hasDemoData) && (
                <span>Demo Content Included</span>
              )}
            </div>
          </footer>
        )}
      </div>
      {(isDemoMode || hasDemoData) && (
        <aside className="demo-ribbon" aria-label="Prototype Status">
          <span>
            <span className="status-dot" />
            {isDemoSite
              ? "Demo Site"
              : isDemoMode
                ? "Concept Preview"
                : "Demo Preview"}{" "}
            <span className="ribbon-detail">
              ·{" "}
              {isDemoSite
                ? "Sample Data & Simulated Payments"
                : "Fictional Sample Data"}
            </span>
          </span>
          <Link to={isDemoMode ? "/preview" : "/help#demo-data"}>
            <Flask size={14} />
            {!isDemoMode
              ? "About Demo Data"
              : person
                ? `${person.name.split(" ")[0]} · Switch Persona`
                : "Explore Demo Personas"}
            <ArrowRight size={14} />
          </Link>
        </aside>
      )}
    </>
  );
}
function HeaderAccount() {
  const person = usePerson(),
    { appLoading, mfaChallenge, application } = useApp(),
    location = useLocation(), navigate = useNavigate(), task = useTask();
  const [open, setOpen] = useState(false),
    root = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  if (appLoading)
    return (
      <span className="header-account-loading muted" aria-busy="true">
        Account
      </span>
    );
  if (!person || mfaChallenge)
    return (
      <Link
        className="button subtle header-sign-in"
        to={authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/sign-in", application, location.pathname + location.search)}
      >
        {mfaChallenge ? "Complete Sign-In" : "Log In"}
      </Link>
    );
  return (
    <div className="header-account">
      <NotificationMenu key={person.id} />
      <div
        className="header-profile"
        ref={root}
        onBlur={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget as Node)
          )
            setOpen(false);
        }}
      >
        <Link
          className="account-link"
          to="/workspace"
          aria-label={`${person.name} · Workspace`}
          title={`${person.name} · Workspace`}
        >
          <Avatar person={person} size="small" />
        </Link>
        <button
          className="icon-button account-toggle"
          ref={toggle}
          aria-label="Account Options"
          aria-expanded={open}
          aria-controls="account-options"
          onClick={() => setOpen(!open)}
        >
          <CaretDown size={16} />
        </button>
        {open && (
          <nav
            id="account-options"
            className="header-account-menu"
            aria-label="Account Options"
          >
            <span className="header-account-name">{person.name}</span>
            <Link to="/workspace/files"><Folder size={18} /> My Files</Link>
            <Link to="/workspace">
              <SquaresFour size={18} /> Workspace
            </Link>
            <Link to="/workspace/settings">
              <Gear size={18} /> Profile & Account
            </Link>
            <Link to="/workspace/notifications/preferences">
              <Bell size={18} /> Notification Preferences
            </Link>
            <button disabled={task.pending} onClick={() => void task.run(async () => { await authClient.logout(); navigate(authenticationPath("/sign-in", application), { replace: true }); })}>Sign Out</button>
            <button disabled={task.pending} onClick={() => void task.run(async () => { await authClient.logoutAll(); navigate(authenticationPath("/sign-in", application), { replace: true }); })}>Sign Out of Both Apps</button>
            <ErrorBox error={task.error} />
          </nav>
        )}
      </div>
    </div>
  );
}
function WorkspaceNavigation() {
  const person = usePerson(),
    { workspace } = useApp(),
    location = useLocation();
  const [open, setOpen] = useState(false),
    toggle = useRef<HTMLButtonElement>(null),
    root = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  const core = [
    ["/workspace", "Home", SquaresFour],
    ["/workspace/notifications", "Notifications", Bell],
    ["/workspace/saved", "Bookmarks", BookmarkSimple],
    ["/workspace/files", "My Files", Folder],
    ["/workspace/settings", "Profile & Account", Gear],
  ] as const;
  const activity = [
    ["projects", "/workspace/projects", "Your Projects", Folder],
    ["recruitment", "/workspace/recruitment", "Recruitment", Users],
    ["learning", "/workspace/learning", "Learning Activity", Rss],
    ["content", "/workspace/creator", "Your Content", Folder],
    [
      "storefront",
      "/workspace/storefront",
      workspace?.storeCount && workspace.storeInvitationsCount === workspace.storeCount
        ? "Storefront Invitations"
        : !!workspace?.ownedStoreCount
          ? "Your Storefront"
          : workspace?.stores.length
            ? "Managed Storefronts"
            : "Storefront Activity",
      Folder,
    ],
    ["library", "/workspace/library", "Library", BookmarkSimple],
    ["teams", "/workspace/teams", "Crews & Studios", Users],
    ["publishing", "/workspace/publishing", "Portfolio Publishing", Rss],
  ] as const;
  const context = workspaceContext(location.pathname);
  const activeActivity = activity.filter(
    ([area, path]) => workspace?.areas.includes(area) || context === path,
  );
  const links = [
    ...core,
    ...activeActivity.map(
      ([, path, title, icon]) => [path, title, icon] as const,
    ),
  ];
  const selected = isAccountDestination(location.pathname)
    ? "/workspace/settings"
    : context ||
      links.find(
        ([path]) => path !== "/workspace" && location.pathname.startsWith(path),
      )?.[0] ||
      "/workspace";
  const selectedLabel =
    links.find(([path]) => path === selected)?.[1] || "Your Workspace";
  return (
    <section
      className="workspace-navigation"
      ref={root}
      data-open={open}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget as Node)
        )
          setOpen(false);
      }}
    >
      <div className="workspace-navigation-heading">
        <Link to="/workspace" className="workspace-label">
          Your Workspace
        </Link>
        <button
          ref={toggle}
          className="workspace-navigation-toggle"
          aria-expanded={open}
          aria-controls="workspace-navigation-links"
          onClick={() => setOpen(!open)}
        >
          <span>{selectedLabel}</span>
          <CaretDown size={18} />
        </button>
      </div>
      <nav id="workspace-navigation-links" aria-label="Workspace">
        {links.map(([path, title, Icon]) => (
          <Link
            key={path}
            to={path}
            className={selected === path ? "active" : undefined}
            aria-current={selected === path ? "page" : undefined}
          >
            <Icon size={17} />
            <span>{title}</span>
          </Link>
        ))}
        {person?.moderator && (
          <NavLink to="/moderation">
            <Users size={17} />
            <span>Moderation</span>
          </NavLink>
        )}
      </nav>
    </section>
  );
}
export function WorkspaceLayout() {
  return (
    <RequireSession>
      <div className="workspace-main container section">
        <Outlet />
      </div>
    </RequireSession>
  );
}
