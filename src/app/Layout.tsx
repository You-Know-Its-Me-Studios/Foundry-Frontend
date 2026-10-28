import { PolicyNotices } from "../components/PolicyNotices";
import { NotificationMenu } from "../components/NotificationMenu";
import {
  publicDestination,
  workspaceContext,
} from "../domain/workspace-navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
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
import { useApp, usePerson } from "./state";
import { Avatar, RequireSession } from "../components/ui";
import { editorTitles } from "../domain/live-ux";
import type { CommunityKind } from "../domain/expansion";
import { isDemoMode, isDemoSite } from "../services/api";
import { informationMetadata } from "../content/information-metadata";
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
  if (!failed && !appLoading && connection.status !== "connecting") return null;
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
  const alloyUnread = useAlloyUnread(),
    alloyUnreadError = useAlloyUnreadError();
  const person = usePerson();
  const { data, appLoading, mfaChallenge } = useApp();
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
  useEffect(() => {
    setMenu(false);
    document.title = `Foundry${location.pathname === "/" ? " — Collaborate on AI-led projects" : ` — ${location.pathname.split("/").filter(Boolean).at(-1)?.replaceAll("-", " ")}`}`;
    const information = informationMetadata[location.pathname];
    if (information) document.title = `${information.title} | Foundry`;
    if (!isDemoMode && !information) {
      const paths: Record<string, string> = {
        "/": "Collaborate on AI-Led Projects",
        "/projects": "Projects",
        "/news": "AI Development News",
        "/projects/new": "Start a Project",
        "/people": "People",
        "/learning": "Resources",
        "/learning/start/join": "Join Your First Project",
        "/learning/start/project": "Prepare a Project for Collaborators",
        "/learning/start/work": "Present Work Someone Can Evaluate",
        "/learning/sessions": "Sessions & Challenges",
        "/learning/reviews": "Get Feedback",
        "/learning/tools": "Tools",
        "/marketplace": "Marketplace",
        "/marketplace/cart": "Cart",
        "/workspace/storefront": "Marketplace Selling",
        "/workspace/library": "Your Library",
        "/workspace/marketplace-support": "Product Support",
        "/administration/marketplace": "Marketplace Administration",
        "/crews": "Crews & Studios",
        "/pricing": "Plans & Pricing",
        "/sign-in": "Log In",
        "/register": "Create an Account",
        "/forgot-password": "Recover Your Account",
        "/reset-password": "Choose a New Password",
        "/verify-email": "Verify Your Email",
        "/onboarding": "Choose Your Starting Point",
        "/workspace": "Home",
        "/workspace/projects": "Your Projects",
        "/workspace/recruitment": "Recruitment",
        "/workspace/saved": "Bookmarks",
        "/workspace/updates": "Followed Updates",
        "/workspace/notifications": "Notifications",
        "/workspace/settings": "Your Profile",
        "/workspace/account": "Account",
        "/workspace/teams": "Crews & Studios",
        "/workspace/notifications/preferences": "Notification Preferences",
        "/marketplace/sell": "Start Selling",
        "/workspace/billing": "Billing & Introductions",
        "/workspace/analytics": "Engagement Analytics",
        "/workspace/learning": "Learning Activity",
        "/workspace/creator": "Your Content",
        "/workspace/publishing": "Portfolio Publishing",
        "/moderation": "Moderation",
        "/administration": "Administration",
      };
      const parts = location.pathname.split("/").filter(Boolean);
      let title = paths[location.pathname];
      if (!title && parts[0] === "people")
        title = data.profiles.find((p) => p.id === parts[1])?.name || "Profile";
      if (!title && parts[0] === "projects")
        title =
          (parts[2] === "roles"
            ? data.roles.find((r) => r.id === parts[3])?.title
            : data.projects.find((p) => p.id === parts[1])?.name) || "Project";
      if (!title && parts[0] === "workspace" && parts[1] === "editor")
        title =
          parts[3] === "new"
            ? editorTitles[parts[2] as CommunityKind]
            : "Edit Your Work";
      if (!title)
        title =
          (
            {
              learning: "Learning Resource",
              products: "Product",
              community: "Community Work",
              portfolio: "Portfolio",
              workspace: "Workspace",
            } as Record<string, string>
          )[parts[0]] || "Foundry";
      document.title = `${title} | Foundry`;
    }
    const description =
      information?.description ||
      "Find collaborators for AI-led software and games. Explore project evidence, roles, and professional profiles on Foundry.";
    for (const [attribute, name, value] of [
      ["name", "description", description],
      ["property", "og:title", document.title],
      ["property", "og:description", description],
      ["property", "og:url", `${window.location.origin}${location.pathname}`],
    ]) {
      let tag = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${name}"]`,
      );
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attribute, name);
        document.head.append(tag);
      }
      tag.content = value;
    }
    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = `${window.location.origin}${location.pathname}`;
    if (!location.hash) window.scrollTo(0, 0);
    else
      setTimeout(
        () => document.getElementById(location.hash.slice(1))?.scrollIntoView(),
        100,
      );
  }, [location.pathname, location.hash]);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header
        className="site-header"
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
            <img src="/media/foundry-mark.webp?v=transparent" alt="" />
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
              ].map(([path, title]) => (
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
                aria-label={`Alloy, opens in a new tab${alloyUnreadError ? ", unread count unavailable" : alloyUnread ? `, ${alloyUnread} unread messages` : ""}`}
                title={alloyUnreadError || "Open Alloy in a new tab"}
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
              <NavLink to="/how-it-works">How It Works</NavLink>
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
      <div className="app-content">
        <main id="main">
          <ConnectionStatus />
          <PolicyNotices />
          {!appLoading || location.pathname === "/" ? (
            <Outlet key={data.session.profileId || "public"} />
          ) : null}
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
    { appLoading, mfaChallenge } = useApp(),
    location = useLocation();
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
        to={mfaChallenge ? "/sign-in/mfa" : "/sign-in"}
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
          aria-label="Account options"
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
            aria-label="Account options"
          >
            <span className="header-account-name">{person.name}</span>
            <Link to="/workspace">
              <SquaresFour size={18} /> Workspace
            </Link>
            <Link to="/workspace/settings">
              <Gear size={18} /> Profile & Account
            </Link>
            <Link to="/workspace/notifications/preferences">
              <Bell size={18} /> Notification Preferences
            </Link>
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
      workspace?.stores.length && workspace.stores.every((s) => s.invitation)
        ? "Storefront Invitations"
        : workspace?.stores.some((s) => s.owner)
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
