import { controlLabel } from "../components/ui";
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
        "/projects/new": "Start a Project",
        "/people": "People",
        "/learning": "Resources",
        "/learning/sessions": "Sessions & Challenges",
        "/learning/reviews": "Get Feedback",
        "/learning/tools": "Tools",
        "/marketplace": "Marketplace",
        "/marketplace/cart": "Cart",
        "/workspace/storefront": "Your Storefront",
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
        "/onboarding": "Set Up Your Profile",
        "/workspace": "Dashboard",
        "/workspace/projects": "Your Projects",
        "/workspace/recruitment": "Recruitment",
        "/workspace/messages": "Messages",
        "/workspace/saved": "Saved Items",
        "/workspace/updates": "Followed Updates",
        "/workspace/notifications": "Notifications",
        "/workspace/settings": "Profile & Preferences",
        "/workspace/account": "Account",
        "/workspace/billing": "Billing & Credits",
        "/workspace/analytics": "Engagement Analytics",
        "/workspace/learning": "Learning & Work",
        "/workspace/creator": "Creator Studio",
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
  const unread = data.notifications.filter((n) => !n.read).length;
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
              <Link
                className="icon-button notification-link"
                to="/workspace/notifications"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
              >
                <Bell size={21} />
                {unread > 0 && <span className="notification-dot" />}
              </Link>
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
  const person = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const destinations = [
    ["/workspace", "Dashboard"],
    ["/workspace/projects", "Projects"],
    ["/workspace/recruitment", "Recruitment"],
    ["/workspace/messages", "Messages"],
    ["/workspace/saved", "Saved"],
    ["/workspace/updates", "Following"],
    ["/workspace/notifications", "Notifications"],
    ["/workspace/learning", "Learning & Work"],
    ["/workspace/creator", "Creator Studio"],
    ["/workspace/storefront", "Your Storefront"],
    ["/workspace/library", "Your Library"],
    ["/workspace/marketplace-support", "Product Support"],
    ["/workspace/publishing", "Portfolio Publishing"],
    ["/workspace/billing", "Billing & Credits"],
    ["/workspace/analytics", "Analytics"],
    ["/workspace/settings", "Profile & Preferences"],
    ["/workspace/account", "Account"],
    ...(person?.moderator ? [["/moderation", "Moderation"]] : []),
  ];
  const selected =
    destinations.find(
      ([path]) => path !== "/workspace" && location.pathname.startsWith(path),
    )?.[0] ||
    (location.pathname.includes("/editor/")
      ? [
          "products",
          "resources",
          "rolePlans",
          "campaigns",
          "support",
          "alerts",
          "sponsorships",
        ].includes(location.pathname.split("/")[3])
        ? "/workspace/creator"
        : location.pathname.includes("/portfolios/")
          ? "/workspace/publishing"
          : "/workspace/learning"
      : "/workspace");
  return (
    <RequireSession>
      <div className="workspace-shell">
        <aside className="workspace-nav">
          {!isDemoMode && (
            <div className="workspace-mobile-nav">
              <Field label="Workspace Section">
                <select
                  value={selected}
                  onChange={(e) => navigate(e.target.value)}
                >
                  {destinations.map(([path, title]) => (
                    <option value={path} key={path}>
                      {title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
          <Link to="/workspace" className="workspace-label">
            Your Workspace
          </Link>
          <nav aria-label="Workspace">
            {[
              ["/workspace", "Dashboard", SquaresFour],
              ["/workspace/projects", "Projects", Folder],
              ["/workspace/recruitment", "Recruitment", Users],
              ["/workspace/messages", "Messages", ChatCircle],
              ["/workspace/saved", "Saved", BookmarkSimple],
              ["/workspace/updates", "Following", Rss],
              ["/workspace/notifications", "Notifications", Bell],
              ["/workspace/learning", "Learning & Work", Users],
              ["/workspace/creator", "Creator Studio", Folder],
              ["/workspace/storefront", "Your Storefront", Folder],
              ["/workspace/library", "Your Library", BookmarkSimple],
              ["/workspace/marketplace-support", "Product Support", ChatCircle],
              ["/workspace/publishing", "Portfolio Publishing", Rss],
              ["/workspace/billing", "Billing & Credits", Gear],
              ["/workspace/analytics", "Analytics", SquaresFour],
              [
                "/workspace/settings",
                isDemoMode ? "Settings" : "Profile & Preferences",
                Gear,
              ],
            ].map(([path, label, Icon]) => (
              <NavLink
                key={String(path)}
                to={String(path)}
                end={path === "/workspace"}
              >
                {typeof Icon !== "string" && <Icon size={18} />}
                <span>{String(label)}</span>
              </NavLink>
            ))}
            {(!isDemoMode || isDemoSite) && (
              <NavLink to="/workspace/account">
                <Gear size={18} />
                <span>Account</span>
              </NavLink>
            )}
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
