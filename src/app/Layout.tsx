import { controlLabel } from "../components/ui";
import { PolicyNotices } from "../components/PolicyNotices";
import { NotificationMenu } from "../components/NotificationMenu";
import { workspaceContext } from "../domain/workspace-navigation";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowRight,
  Bell,
  List,
  X,
  SquaresFour,
  Folder,
  Users,
  ChatCircle,
  BookmarkSimple,
  Gear,
  Rss,
  Flask,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "./state";
import { Avatar, RequireSession, Field } from "../components/ui";
import { editorTitles } from "../domain/live-ux";
import type { CommunityKind } from "../domain/expansion";
import { isDemoMode, isDemoSite } from "../services/api";
import { informationMetadata } from "../content/information-metadata";
import { isAccountDestination } from "./AccountLayout";
export function Layout() {
  const person = usePerson();
  const { data } = useApp();
  const hasDemoData =
    data.projects.some((p) => p.demo) || data.profiles.some((p) => p.demo);
  const [menu, setMenu] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenu(false);
      menuToggle.current?.focus();
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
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
        "/workspace/messages": "Messages",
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
        "/moderation/discord": "Discord Reports & Operations",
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
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Foundry Home">
          <img src="/media/foundry-mark.webp" alt="" />
          <span>foundry</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main Navigation">
          <NavLink to="/projects">Projects</NavLink>
          <NavLink to="/people">People</NavLink>
          <NavLink to="/marketplace">Marketplace</NavLink>
          <NavLink to="/learning">Learning</NavLink>
          <NavLink to="/pricing">Pricing</NavLink>
          <NavLink to="/how-it-works">How It Works</NavLink>
        </nav>
        <div className="header-actions">
          {person ? (
            <>
              <NotificationMenu key={person.id} />
              <Link
                className="account-link"
                to="/workspace"
                aria-label={!isDemoMode ? "Workspace" : undefined}
              >
                <Avatar person={person} size="small" />
                <span>Workspace</span>
              </Link>
            </>
          ) : (
            <Link className="login-link" to="/sign-in">
              Log In
            </Link>
          )}
          <Link className="button header-cta" to="/projects/new">
            Start a Project <ArrowRight size={17} />
          </Link>
          <button
            ref={menuToggle}
            className="icon-button mobile-menu-button"
            aria-label={menu ? "Close Navigation" : "Open Navigation"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {controlLabel(menu ? <X size={25} /> : <List size={25} />)}
          </button>
        </div>
        {menu && (
          <nav className="mobile-nav" aria-label="Mobile Navigation">
            <NavLink to="/projects">Projects</NavLink>
            <NavLink to="/people">People</NavLink>
            <NavLink to="/marketplace">Marketplace</NavLink>
            <NavLink to="/learning">Learning</NavLink>
            <NavLink to="/pricing">Pricing</NavLink>
            <NavLink to="/how-it-works">How It Works</NavLink>
            <NavLink to={person ? "/workspace" : "/sign-in"}>
              {controlLabel(person ? "Workspace" : "Log In")}
            </NavLink>
            <NavLink to="/projects/new">Start a Project</NavLink>
            {isDemoMode && <NavLink to="/preview">Preview Controls</NavLink>}
          </nav>
        )}
      </header>
      <main id="main">
        <PolicyNotices />
        <Outlet />
      </main>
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
            {!isDemoMode && (
              <Link to="/workspace/account?connect=discord#discord">
                Discord
              </Link>
            )}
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
            {isDemoSite && <a href="https://joinfoundry.xyz">Live Foundry</a>}
            {isDemoMode && <Link to="/preview">About This Preview</Link>}
          </div>
        </div>
        <div className="footer-bottom">
          <span>Foundry · 2026</span>
          {(isDemoMode || hasDemoData) && <span>Demo Content Included</span>}
        </div>
      </footer>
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
export function WorkspaceLayout() {
  const person = usePerson(),
    { workspace } = useApp(),
    navigate = useNavigate(),
    location = useLocation();
  const core = [
    ["/workspace", "Home", SquaresFour],
    ["/workspace/messages", "Messages", ChatCircle],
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
  return (
    <RequireSession>
      <div className="workspace-shell">
        <aside className="workspace-nav">
          <div className="workspace-mobile-nav">
            <Field label="Workspace Section">
              <select
                value={selected}
                onChange={(e) => navigate(e.target.value)}
              >
                {links.map(([path, title]) => (
                  <option value={path} key={path}>
                    {title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Link to="/workspace" className="workspace-label">
            Your Workspace
          </Link>
          <nav aria-label="Workspace">
            {core.map(([path, title, Icon]) => (
              <Link
                key={path}
                to={path}
                className={selected === path ? "active" : undefined}
                aria-current={selected === path ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{title}</span>
              </Link>
            ))}
            {!!activeActivity.length && (
              <span className="workspace-group-label">Your Activity</span>
            )}
            {activeActivity.map(([, path, title, Icon]) => (
              <Link
                key={path}
                to={path}
                className={selected === path ? "active" : undefined}
                aria-current={selected === path ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{title}</span>
              </Link>
            ))}
            {person?.moderator && (
              <NavLink to="/moderation">
                <Users size={18} />
                <span>Moderation</span>
              </NavLink>
            )}
          </nav>
        </aside>
        <div className="workspace-main">
          <Outlet />
        </div>
      </div>
    </RequireSession>
  );
}
