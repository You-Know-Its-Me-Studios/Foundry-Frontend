import { DataState } from "../components/ExpansionUI";
import { FoundryFooter } from "../components/FoundryFooter";
import { HeaderNavigation } from "./HeaderNavigation";
import { HeaderAccountSlot } from "../components/HeaderAccountSlot";
import { usePageScroll } from "./usePageScroll";
import { authenticationPath, isAuthenticationPath } from "../domain/application";

import { RouteDataProvider, RoutePages, useRouteData } from "./data";
import { OnboardingProvider } from "../onboarding/state";
import { OnboardingShell } from "../onboarding/Gate";
import "../onboarding/onboarding.css";
import { PolicyNotices } from "../components/PolicyNotices";
import { NotificationMenu } from "../components/NotificationMenu";
import { workspaceContext } from "../domain/workspace-navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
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
import { Avatar, RequireSession, ErrorBox, Pending } from "../components/ui";
import { editorTitles } from "../domain/live-ux";
import type { CommunityKind } from "../domain/expansion";
import { authClient, isDemoMode, isDemoSite } from "../services/api";
import { updatePublicMetadata } from "./publicMetadata";
import { isAccountDestination } from "./AccountLayout";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/state";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";
export function Layout() {
  return <RouteDataProvider><OnboardingProvider><FoundryLayout /></OnboardingProvider></RouteDataProvider>;
}
function protectedEntry(path: string) {
  return /^\/(?:workspace|manage|moderation|administration)(?:\/|$)/.test(path) || path === "/projects/new" || /^\/projects\/[^/]+\/edit\/?$/.test(path) || path === "/marketplace/cart" || /^\/learning\/courses\/[^/]+\/(?:lessons|tests)\//.test(path);
}
function pendingTitle(path: string) {
  if (path === "/marketplace/cart") return "Shopping Cart";
  if (/\/courses\/[^/]+\/edit/.test(path)) return "Course Editor";
  if (/\/courses\//.test(path)) return "Course";
  if (isAccountDestination(path)) return "Profile & Account";
  if (path.startsWith("/manage/")) return "Project Management";
  if (path === "/projects/new" || /^\/projects\/[^/]+\/edit/.test(path)) return "Project Editor";
  if (path.startsWith("/moderation")) return "Moderation";
  if (path.startsWith("/administration")) return "Administration";
  return ({ files: "My Files", notifications: "Notifications", storefront: "Storefront", recruitment: "Recruitment", saved: "Bookmarks", following: "Following", library: "Library", learning: "Learning Activity" } as Record<string, string>)[path.split("/")[2]] || "Your Workspace";
}
function FoundryLayout() {
  usePageScroll();
  const routeData = useRouteData();
  const alloyUnread = useAlloyUnread(),
    alloyUnreadError = useAlloyUnreadError();
  const person = usePerson();
  const { data, mfaChallenge, account, application, appLoading, loadError, refresh, publicPresentation } = useApp();
  const [menu, setMenu] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const location = useLocation();
  const [collapsedNavigation, setCollapsedNavigation] = useState(false);
  useLayoutEffect(() => {
    const element = header.current;
    const inner = element?.querySelector<HTMLElement>(".site-header-inner");
    if (!element || !inner) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const navigation = element.querySelector<HTMLElement>("#app-navigation");
      const brand = element.querySelector<HTMLElement>(".brand");
      const account = element.querySelector<HTMLElement>(".header-account-slot");
      if (!navigation || !brand) return;
      const probe = navigation.cloneNode(true) as HTMLElement;
      probe.removeAttribute("id");
      probe.dataset.open = "false";
      probe.querySelectorAll("[id]").forEach(child => child.removeAttribute("id"));
      probe.className = "site-navigation site-navigation-measure";
      probe.setAttribute("aria-hidden", "true");
      probe.inert = true;
      inner.append(probe);
      const required = probe.getBoundingClientRect().width + brand.getBoundingClientRect().width + (account?.getBoundingClientRect().width || 0);
      const style = getComputedStyle(inner);
      const available = inner.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const gaps = parseFloat(style.columnGap || "24") * 2;
      probe.remove();
      if (active) setCollapsedNavigation(required + gaps > available);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    void document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, [person?.id, appLoading, !!mfaChallenge, alloyUnread, alloyUnreadError, location.pathname]);
  useEffect(() => { if (!collapsedNavigation) setMenu(false); }, [collapsedNavigation]);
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
  const isHome = location.pathname === "/";
  const publicSample = publicPresentation && /^\/learning\/courses\/[^/]+\/lessons\/[^/]+\/?$/.test(location.pathname);
  const initializing = appLoading && protectedEntry(location.pathname) && !publicSample;
  const pageLabel = foundryPageLabel(location.pathname, location.search);
  useLayoutEffect(() => {
    const main = document.getElementById("main");
    const updateTitle = () => {
      // The visible heading has already passed this route's data/access gates.
      // Never retain a private entity label after its content is cleared.
      const heading = !initializing && main?.querySelector("h1")?.textContent?.trim();
      const context = pageLabel.includes(" · ") ? pageLabel.slice(0, pageLabel.lastIndexOf(" · ")) : "";
      const label = heading ? context ? `${context} · ${heading}` : heading : pageLabel;
      (window as Window & { applyApplicationBranding?: (path: string, target: Document, title?: string) => void }).applyApplicationBranding?.(application === "alloy" ? "/alloy" : location.pathname, document, brandedTitle(label));
    };
    updateTitle();
    if (!main) return;
    const observer = new MutationObserver(updateTitle);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [location.pathname, pageLabel, initializing, application]);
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
        data-navigation={collapsedNavigation ? "collapsed" : "inline"}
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
          <HeaderNavigation
            pathname={location.pathname}
            open={menu}
            alloy={isDemoMode ? ALLOY_PRODUCTION_URL : "/alloy"}
            unread={alloyUnread}
            unreadError={alloyUnreadError}
            preview={isDemoMode}
          />
          <div
            className="header-actions"
            onFocusCapture={(event) => {
              if ((event.target as Node) !== menuToggle.current) setMenu(false);
            }}
          >
            <HeaderAccountSlot><HeaderAccount /></HeaderAccountSlot>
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
      {(initializing && (location.pathname.startsWith("/workspace") || location.pathname.startsWith("/manage/") || location.pathname === "/projects/new" || /^\/projects\/[^/]+\/edit/.test(location.pathname)) || person &&
        !mfaChallenge &&
        (location.pathname.startsWith("/workspace") ||
          location.pathname.startsWith("/manage/") ||
          location.pathname === "/projects/new" ||
          /^\/projects\/[^/]+\/edit/.test(location.pathname))) && (
          <WorkspaceNavigation pending={initializing} />
        )}
      <div className={`app-content${isHome ? " foundry-home-content" : ""}`}>
        <main id="main">
          <PolicyNotices />
          {initializing ? <section className="container section operational-page app-initialization" aria-busy={!loadError}><header className="page-head page-head-operational"><h1>{pendingTitle(location.pathname)}</h1></header>{loadError ? <><ErrorBox error={loadError} /><button className="button subtle" onClick={() => void refresh()}>Retry</button></> : <Pending label="Opening Your Account…" />}</section> : isHome ? <Outlet key={data.session.profileId || "public"} /> : <DataState variant="page" loading={routeData.loading} hasData={routeData.hasData} error={routeData.error} retry={() => void routeData.refresh()}><Outlet key={data.session.profileId || "public"} /><div className="container"><RoutePages /></div></DataState>}
        </main>
        {location.pathname !== "/" && (
          <FoundryFooter alloy={isDemoMode ? ALLOY_PRODUCTION_URL : "/alloy"} demoContent={isDemoMode} previewLinks={<>{isDemoSite && <a href="https://joinfoundry.xyz">Live Foundry</a>}{isDemoMode && <Link to="/preview">About This Preview</Link>}</>} />
        )}
      </div>
      {isDemoMode && (
        <aside className="demo-ribbon" aria-label="Prototype Status">
          <span>
            <span className="status-dot" />
            {isDemoSite
              ? "Demo Site"
              : "Concept Preview"}{" "}
            <span className="ribbon-detail">
              ·{" "}
              {isDemoSite
                ? "Sample Data & Simulated Payments"
                : "Fictional Sample Data"}
            </span>
          </span>
          <Link to="/preview">
            <Flask size={14} />
            {person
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
function WorkspaceNavigation({ pending = false }: { pending?: boolean }) {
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
    ["teams", "/workspace/teams", "Hubs", Users],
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
  useLayoutEffect(() => {
    const nav = root.current?.querySelector<HTMLElement>("nav");
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.contains(document.activeElement) || getComputedStyle(nav).display === "none") return;
    const area = nav.getBoundingClientRect(), item = current.getBoundingClientRect();
    if (item.left < area.left) nav.scrollLeft -= area.left - item.left;
    else if (item.right > area.right) nav.scrollLeft += item.right - area.right;
  }, [selected, links.length, pending]);
  return (
    <section
      className="workspace-navigation"
      aria-busy={pending || undefined}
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
        <Link to="/workspace" className="workspace-label" aria-disabled={pending || undefined} tabIndex={pending ? -1 : undefined} onClick={event => { if (pending) event.preventDefault(); }}>
          Your Workspace
        </Link>
        <button
          ref={toggle}
          disabled={pending}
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
            aria-disabled={pending || undefined}
            tabIndex={pending ? -1 : undefined}
            onClick={event => { if (pending) event.preventDefault(); }}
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
      <div className="workspace-main container section operational-page">
        <Outlet />
      </div>
    </RequireSession>
  );
}
