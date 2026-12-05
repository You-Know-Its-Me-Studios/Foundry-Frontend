import { DataState } from "../components/ExpansionUI";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { isAuthenticationPath, setupReturnDestination } from "../domain/application";
import { isPublicPortfolioPath } from "../domain/site-hosts";
import { FoundryHeader } from "./FoundryHeader";
import { followPageFragment } from "./fragmentScroll";
import { HeaderAccount } from "./HeaderAccount";
import { headerNeedsCollapse } from "./headerFit";
import { shouldDismissOnEscape } from "./keyboardShortcuts";
import { usePageScroll } from "./usePageScroll";

import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BookmarkSimple,
  BookOpen,
  CaretLeft,
  CaretRight,
  File,
  Folder,
  FolderOpen,
  Gear,
  GearSix,
  House,
  IdentificationCard,
  List,
  Notebook,
  Pulse,
  ShieldCheck,
  Signature,
  Sparkle,
  SquaresFour,
  Tag,
  UserCircle,
  Users,
  Wallet,
  X,
  type Icon
} from "@/components/icons";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject
} from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PolicyNotices } from "../components/PolicyNotices";
import { ContentLoading, ErrorBox, RequireSession } from "../components/ui";
import { layoutFamily } from "../domain/layout-family";
import { workspaceContext, workspaceProjectSection } from "../domain/workspace-navigation";
import { OnboardingShell } from "../onboarding/Gate";
import "../onboarding/onboarding.css";
import { OnboardingProvider } from "../onboarding/state";
import { RouteDataProvider, RoutePages, useRouteData } from "./data";
import { useApp, useNotificationSummary, usePerson, useWorkspaceSummary } from "./state";

import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { PageLoadingScope } from "../components/loading/Loaders";
import { alloyPath, playUrl } from "../domain/origins";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { isListingPath } from "../domain/seo";
import { MessagesHost } from "../messaging/Messages";
import { AmityWidgetHost } from "../amity/AmityWidget";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { isAccountDestination } from "./AccountLayout";
import { updatePublicMetadata } from "./publicMetadata";
export function Layout() {
  return (
    <RouteDataProvider>
      <OnboardingProvider>
        <FoundryLayout />
      </OnboardingProvider>
    </RouteDataProvider>
  );
}
function protectedEntry(path: string) {
  return (
    /^\/(?:workspace|manage)(?:\/|$)/.test(path) ||
    path === "/projects/new" ||
    /^\/projects\/[^/]+\/edit\/?$/.test(path) ||
    path === "/marketplace/cart" ||
    /^\/learning\/courses\/[^/]+\/(?:lessons|tests)\//.test(path)
  );
}
function pendingTitle(path: string) {
  if (path === "/marketplace/cart") return "Shopping Cart";
  if (/\/courses\/[^/]+\/edit/.test(path)) return "Course Editor";
  if (/\/courses\//.test(path)) return "Course";
  if (isAccountDestination(path)) return "Profile & Account";
  if (path.startsWith("/manage/")) return "Project Management";
  if (path === "/projects/new" || /^\/projects\/[^/]+\/edit/.test(path)) return "Project Editor";
  return (
    (
      {
        files: "My Files",
        notifications: "Notifications",
        storefront: "Storefront",
        store: "My Store",
        projects: "Projects",
        recruitment: "Recruitment",
        saved: "Bookmarks",
        following: "Following",
        library: "Library",
        learning: "Learning Activity"
      } as Record<string, string>
    )[path.split("/")[2]] || "Your Workspace"
  );
}
/** Route-scoped data gate. The shell, navigation and any enclosing frame stay
 * mounted; only the routed content waits, fails inline or shows its refresh. */
function RouteContent({ children }: { children: ReactNode }) {
  const route = useRouteData(),
    location = useLocation();
  return (
    <DataState
      variant="page"
      errorHeadingLevel={1}
      loadingLabel={`Loading ${foundryPageLabel(location.pathname, location.search)}…`}
      loading={route.loading}
      refreshing={route.refreshing}
      hasData={route.hasData}
      error={route.error}
      retry={() => void route.refresh()}
    >
      {children}
    </DataState>
  );
}
/** While a tab, filter or page of the same route loads, keep the previous
 * content height so the page, its footer and the reader's scroll stay put. */
function useRetainedHeight(
  element: RefObject<HTMLElement | null>,
  pending: boolean,
  identity: string
) {
  const last = useRef<{ identity: string; height: number }>(undefined);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    if (pending) {
      node.style.minHeight = last.current?.identity === identity ? `${last.current.height}px` : "";
      return;
    }
    node.style.minHeight = "";
    const measure = () => {
      last.current = { identity, height: node.offsetHeight };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [element, pending, identity]);
}
function FoundryLayout() {
  usePageScroll();
  const routeData = useRouteData();
  const alloyUnread = useAlloyUnread(),
    alloyUnreadError = useAlloyUnreadError();
  const alloyEntry = alloyPath("/alloy");
  const person = usePerson();
  const {
    data,
    mfaChallenge,
    account,
    application,
    appLoading,
    loadError,
    refresh,
    publicPresentation
  } = useApp();
  const [menu, setMenu] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const location = useLocation();
  const [collapsedNavigation, setCollapsedNavigation] = useState(false);
  const mfaRequired = !!mfaChallenge;
  // Shared portfolios and business cards stand alone, without Foundry's header and footer.
  const standalonePage =
    isPublicPortfolioPath(location.pathname) || /^\/card\/[^/]+\/?$/.test(location.pathname);
  // The header is measured again whenever it appears (see the early returns below).
  const headerShown =
    !standalonePage &&
    !(application === "alloy" && (isAuthenticationPath(location.pathname) || account?.onboardingRequired));
  useLayoutEffect(() => {
    const element = header.current;
    const inner = element?.querySelector<HTMLElement>(".site-header-inner");
    if (!element || !inner) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      setCollapsedNavigation(headerNeedsCollapse(element));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [
    person?.id,
    appLoading,
    mfaRequired,
    alloyEntry,
    alloyUnread,
    alloyUnreadError,
    headerShown
  ]);
  useEffect(() => {
    if (!collapsedNavigation) setMenu(false);
  }, [collapsedNavigation]);
  useEffect(() => {
    if (!menu) return;
    header.current?.querySelector<HTMLAnchorElement>(".primary-navigation a")?.focus();
    const close = (event: KeyboardEvent) => {
      if (!shouldDismissOnEscape(event, header.current)) return;
      event.preventDefault();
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
  const publicSample =
    publicPresentation && /^\/learning\/courses\/[^/]+\/lessons\/[^/]+\/?$/.test(location.pathname);
  const initializing = appLoading && protectedEntry(location.pathname) && !publicSample;
  const pageLabel = foundryPageLabel(location.pathname, location.search);
  // WorkspaceLayout applies the route-data gate inside its own frame.
  const workspaceRoute = /^\/workspace(?:\/|$)/.test(location.pathname);
  const main = useRef<HTMLElement>(null);
  useRetainedHeight(
    main,
    routeData.loading && !routeData.hasData && !routeData.error,
    location.pathname
  );
  useLayoutEffect(() => {
    const mainElement = main.current;
    // Page changes arrive as many mutations; the title is worked out once per frame and
    // applied only when it changes.
    let applied: string | undefined,
      frame = 0;
    const updateTitle = () => {
      // The visible heading has already passed this route's data/access gates.
      // Never retain a private entity label after its content is cleared.
      // Listing pages keep their search title rather than the shorter visible heading.
      const heading =
        !initializing &&
        !isListingPath(location.pathname) &&
        mainElement?.querySelector("h1")?.textContent?.trim();
      const context = pageLabel.includes(" · ")
        ? pageLabel.slice(0, pageLabel.lastIndexOf(" · "))
        : "";
      const label = heading ? (context ? `${context} · ${heading}` : heading) : pageLabel;
      if (label === applied) return;
      applied = label;
      (
        window as Window & {
          applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
        }
      ).applyApplicationBranding?.(
        application === "alloy" ? "/alloy/messages" : location.pathname,
        document,
        brandedTitle(label)
      );
    };
    updateTitle();
    if (!mainElement) return;
    const observer = new MutationObserver(() => {
      // A background tab draws no frames, so its title updates at once.
      if (document.visibilityState === "hidden") return updateTitle();
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        updateTitle();
      });
    });
    observer.observe(mainElement, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [location.pathname, pageLabel, initializing, application]);
  useEffect(() => {
    setMenu(false);
    const cancelMetadata = updatePublicMetadata(location.pathname, location.search);
    return cancelMetadata;
  }, [location.pathname, location.search, location.hash]);
  useEffect(() => {
    return main.current ? followPageFragment(main.current, location.hash) : undefined;
  }, [location.key, location.hash]);
  if (application === "alloy" && isAuthenticationPath(location.pathname))
    return (
      <main id="main">
        <Outlet />
      </main>
    );
  if (application === "alloy" && account?.onboardingRequired)
    return (
      <OnboardingShell>
        <Outlet key={data.session.profileId || "public"} />
      </OnboardingShell>
    );
  const showWorkspaceSidebar =
    (initializing &&
      (location.pathname.startsWith("/workspace") ||
        location.pathname.startsWith("/manage/") ||
        location.pathname === "/projects/new" ||
        /^\/projects\/[^/]+\/edit/.test(location.pathname))) ||
    (!!person &&
      !mfaChallenge &&
      (location.pathname.startsWith("/workspace") ||
        location.pathname.startsWith("/manage/") ||
        location.pathname === "/projects/new" ||
        /^\/projects\/[^/]+\/edit/.test(location.pathname)));
  const contentArea = (
    <div
      className={`app-content${isHome ? " foundry-home-content" : ""}`}
      data-application={application}
      data-layout={layoutFamily(location.pathname, location.search)}
      data-workspace={workspaceRoute || undefined}
    >
      <main id="main" ref={main}>
        {!account?.onboardingRequired && location.pathname !== "/onboarding" && <PolicyNotices />}
        {account?.onboardingRequired &&
          application === "alloy" &&
          location.pathname !== "/onboarding" && (
            <div className="container setup-return-navigation">
              <Link
                className="text-link"
                to={
                  setupReturnDestination(location.state, application, data.session.profileId) ||
                  "/onboarding"
                }
              >
                Back to Account Setup
              </Link>
            </div>
          )}
        {/* One persistent boundary: a router transition into a lazily loaded tool keeps the current page visible until it is ready. */}
        <PageLoadingScope resetKey={location.pathname} label={`Loading ${pageLabel}…`}>
          <Suspense fallback={<ContentLoading variant="page" label={`Loading ${pageLabel}…`} />}>
            {isHome ? (
              <Outlet />
            ) : isAuthenticationPath(location.pathname) ||
              location.pathname === "/onboarding" ||
              account?.onboardingRequired ? (
              <Outlet key={data.session.profileId || "public"} />
            ) : initializing ? (
              <PageFrame className="operational-page app-initialization" aria-busy={!loadError}>
                <header className="page-head page-head-operational">
                  <h1>{pendingTitle(location.pathname)}</h1>
                </header>
                {loadError ? (
                  <>
                    <ErrorBox error={loadError} />
                    <button className="button subtle" onClick={() => void refresh()}>
                      Retry
                    </button>
                  </>
                ) : (
                  <ContentLoading
                    variant="page"
                    label={`Loading ${pendingTitle(location.pathname)}…`}
                  />
                )}
              </PageFrame>
            ) : workspaceRoute ? (
              <Outlet key={data.session.profileId || "public"} />
            ) : (
              <RouteContent>
                <Outlet key={data.session.profileId || "public"} />
                <div className="container">
                  <RoutePages />
                </div>
              </RouteContent>
            )}
          </Suspense>
        </PageLoadingScope>
      </main>
      {!isHome && !standalonePage && <FoundryFooter />}
    </div>
  );
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <MaintenanceNotice />
      {application === "foundry" && <MessagesHost />}
      {application === "foundry" && !standalonePage && <AmityWidgetHost surface="foundry" />}
      {!standalonePage && (
        <FoundryHeader
          ref={header}
          pathname={location.pathname}
          collapsed={collapsedNavigation}
          open={menu}
          signedIn={!!person}
          alloy={alloyEntry}
          unread={alloyUnread}
          unreadError={alloyUnreadError}
          account={<HeaderAccount />}
          toggleRef={menuToggle}
          onToggle={() => setMenu(!menu)}
          onAccountFocus={event => {
            if ((event.target as Node) !== menuToggle.current) setMenu(false);
          }}
          onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
              setMenu(false);
          }}
        />
      )}
      <WorkspaceShellFrame active={showWorkspaceSidebar} pending={initializing}>
        {contentArea}
      </WorkspaceShellFrame>
    </>
  );
}

type WorkspaceLinkItem = {
  to: string;
  label: string;
  Icon: Icon;
  external?: boolean;
  /** Unread or waiting items, shown as a count on the link. */
  count?: number;
};

type WorkspaceGroup = {
  id: string;
  label: string;
  items: WorkspaceLinkItem[];
};

const WORKSPACE_RAIL_STORAGE_KEY = "foundry:workspace:sidebar-collapsed";

/** Always-mounted shell wrapper so navigating between public routes and Workspace never
 * changes the React tree depth of `<Suspense><Outlet /></Suspense>`. When `active` is true,
 * renders the rail on the left (a drawer on narrow screens): a member's own areas, or the
 * settings list while a settings page is open. */
function WorkspaceShellFrame({
  active,
  pending: accountPending = false,
  children
}: {
  active: boolean;
  pending?: boolean;
  children: ReactNode;
}) {
  const { workspace, workspaceLoading } = useWorkspaceSummary();
  const { notificationSummary } = useNotificationSummary();
  const location = useLocation();
  const pending = accountPending || (!!workspaceLoading && !workspace);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof localStorage !== "undefined" && localStorage.getItem(WORKSPACE_RAIL_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const toggleCollapsed = () => {
    setCollapsed(previous => {
      const next = !previous;
      try {
        localStorage.setItem(WORKSPACE_RAIL_STORAGE_KEY, String(next));
      } catch {
        // Ignore unavailable storage.
      }
      return next;
    });
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return;
    drawerRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/";
  const context = workspaceContext(location.pathname);
  const projectSection = workspaceProjectSection(location.pathname);
  const isAccount = isAccountDestination(location.pathname);

  const activePath = isAccount
    ? location.pathname.startsWith("/workspace/portfolio/")
      ? "/workspace/publishing"
      : normalizedPath
    : projectSection === "recruitment"
      ? "/workspace/recruitment"
      : normalizedPath === "/workspace"
        ? "/workspace"
        : context || normalizedPath;

  const hasContentArea =
    workspace?.areas.includes("content") || context === "/workspace/creator" || normalizedPath === "/workspace/creator";

  const workGroups: WorkspaceGroup[] = [
    {
      id: "work",
      label: "Work",
      items: [
        { to: "/workspace", label: "Overview", Icon: House },
        {
          to: "/workspace/notifications",
          label: "Notifications",
          Icon: Bell,
          count: notificationSummary?.unread
        },
        { to: "/workspace/projects", label: "Projects", Icon: Folder },
        { to: "/workspace/recruitment", label: "Recruitment", Icon: Users },
        { to: "/workspace/learning", label: "Learning Activity", Icon: BookOpen },
        { to: "/workspace/files", label: "My Files", Icon: File }
      ]
    },
    {
      id: "studio",
      label: "Creator Studio",
      items: [
        { to: "/workspace/store", label: "My Store", Icon: Tag },
        ...(hasContentArea
          ? [{ to: "/workspace/creator", label: "Your Content", Icon: FolderOpen }]
          : []),
        { to: "/workspace/analytics", label: "Analytics", Icon: Pulse },
        { to: playUrl("/studio"), label: "Glint Studio", Icon: ArrowUpRight, external: true }
      ]
    },
    {
      id: "library",
      label: "Library & Saved",
      items: [
        { to: "/workspace/library", label: "Library", Icon: SquaresFour },
        { to: "/workspace/saved", label: "Bookmarks", Icon: BookmarkSimple }
      ]
    }
  ];
  const settingsGroups: WorkspaceGroup[] = [
    {
      id: "presence",
      label: "Builder Presence",
      items: [
        { to: "/workspace/settings", label: "Profile & Privacy", Icon: UserCircle },
        { to: "/workspace/publishing", label: "Portfolio Publishing", Icon: Notebook },
        { to: "/workspace/business-card", label: "Business Card", Icon: IdentificationCard }
      ]
    },
    {
      id: "account",
      label: "Account",
      items: [
        { to: "/workspace/account", label: "Account & Sign-In", Icon: Gear },
        { to: "/workspace/security", label: "Security", Icon: ShieldCheck },
        { to: "/workspace/billing", label: "Billing & Usage", Icon: Wallet },
        { to: "/workspace/notifications/preferences", label: "Notification Preferences", Icon: Bell },
        { to: "/workspace/agents", label: "AI Agents", Icon: Sparkle },
        { to: "/workspace/agreements", label: "Agreements", Icon: Signature }
      ]
    }
  ];
  // Settings live behind the account menu and the rail's last link; their pages list them here.
  const groups = isAccount ? settingsGroups : workGroups;

  const activeItem = [...workGroups, ...settingsGroups]
    .flatMap(group => group.items)
    .find(item => !item.external && item.to === activePath);
  const currentTitle = activeItem?.label || (isAccount ? "Settings" : "Your Workspace");

  const inert = (event: MouseEvent) => {
    if (pending) event.preventDefault();
  };

  return (
    <div
      className={active ? "workspace-shell" : undefined}
      data-collapsed={active && collapsed ? "" : undefined}
      data-mobile-open={active && mobileOpen ? "" : undefined}
      data-pending={active && pending ? "" : undefined}
    >
      {active && (
        <>
          <div className="workspace-mobile-bar">
            <button
              ref={triggerRef}
              type="button"
              className="workspace-mobile-toggle"
              aria-expanded={mobileOpen}
              aria-controls="workspace-navigation-links"
              onClick={() => setMobileOpen(open => !open)}
            >
              {mobileOpen ? <X size={17} aria-hidden="true" /> : <List size={17} aria-hidden="true" />}
              <span>{isAccount ? "Settings" : "Workspace"}</span>
            </button>
            <span className="workspace-mobile-current">{currentTitle}</span>
          </div>

          {mobileOpen && (
            <div
              className="workspace-drawer-backdrop"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
          )}

          <aside
            ref={drawerRef}
            className="workspace-sidebar"
            data-mode={isAccount ? "settings" : "workspace"}
            aria-label={isAccount ? "Settings" : "Workspace"}
            aria-busy={pending || undefined}
          >
            <div className="workspace-sidebar-head">
              <Link
                to="/workspace"
                prefetch="intent"
                className="workspace-sidebar-title"
                aria-disabled={pending || undefined}
                tabIndex={pending ? -1 : undefined}
                onClick={inert}
              >
                <SquaresFour size={17} aria-hidden="true" />
                <span>Your Workspace</span>
              </Link>
              <button
                type="button"
                className="workspace-drawer-close"
                aria-label="Close Workspace Menu"
                onClick={() => {
                  setMobileOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <nav
              id="workspace-navigation-links"
              className="workspace-sidebar-nav"
              aria-label={isAccount ? "Settings" : "Workspace"}
              aria-hidden={pending || undefined}
            >
              {isAccount && (
                <>
                  <Link
                    to="/workspace"
                    prefetch="intent"
                    className="workspace-sidebar-back"
                    title={collapsed ? "Workspace" : undefined}
                    aria-label="Back to Workspace"
                    aria-disabled={pending || undefined}
                    tabIndex={pending ? -1 : undefined}
                    onClick={inert}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Workspace</span>
                  </Link>
                  <p className="workspace-sidebar-heading">Settings</p>
                </>
              )}
              {groups.map(group => (
                <div className="workspace-sidebar-group" key={group.id} data-group={group.id}>
                  <p className="workspace-sidebar-group-label">{group.label}</p>
                  {group.items.map(item => {
                    if (item.external) {
                      return (
                        <a
                          key={item.to}
                          href={item.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="workspace-sidebar-link is-external"
                          title={collapsed ? `${item.label} (opens in a new tab)` : undefined}
                          aria-disabled={pending || undefined}
                          tabIndex={pending ? -1 : undefined}
                        >
                          <item.Icon size={16} aria-hidden="true" />
                          <span className="workspace-sidebar-link-label">{item.label}</span>
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      );
                    }
                    const current = item.to === activePath;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        prefetch="intent"
                        className={`workspace-sidebar-link${current ? " active" : ""}`}
                        title={collapsed ? item.label : undefined}
                        aria-current={current ? "page" : undefined}
                        aria-disabled={pending || undefined}
                        tabIndex={pending ? -1 : undefined}
                        onClick={event => {
                          inert(event);
                          if (!pending) setMobileOpen(false);
                        }}
                      >
                        <item.Icon size={16} aria-hidden="true" />
                        <span className="workspace-sidebar-link-label">{item.label}</span>
                        {!!item.count && (
                          <span className="workspace-sidebar-count" aria-label={`${item.count} unread`}>
                            {item.count > 99 ? "99+" : item.count}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="workspace-sidebar-foot">
              {!isAccount && (
                <Link
                  to="/workspace/settings"
                  prefetch="intent"
                  className="workspace-sidebar-link"
                  title={collapsed ? "Settings" : undefined}
                  aria-disabled={pending || undefined}
                  tabIndex={pending ? -1 : undefined}
                  onClick={event => {
                    inert(event);
                    if (!pending) setMobileOpen(false);
                  }}
                >
                  <GearSix size={16} aria-hidden="true" />
                  <span className="workspace-sidebar-link-label">Settings</span>
                </Link>
              )}
              <button
                type="button"
                className="workspace-sidebar-collapse"
                aria-label={collapsed ? "Expand Workspace Sidebar" : "Collapse Workspace Sidebar"}
                aria-expanded={!collapsed}
                title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                onClick={toggleCollapsed}
              >
                {collapsed ? (
                  <CaretRight size={16} aria-hidden="true" />
                ) : (
                  <CaretLeft size={16} aria-hidden="true" />
                )}
              </button>
            </div>
          </aside>
        </>
      )}

      <div className={active ? "workspace-shell-body" : undefined}>{children}</div>
    </div>
  );
}
export function WorkspaceLayout() {
  const { pathname } = useLocation();
  const courseAuthoring = /^\/workspace\/courses\/[^/]+\/edit\/?$/.test(pathname);
  return (
    <RequireSession>
      <PageFrame
        className={`workspace-main workspace-frame operational-page${courseAuthoring ? " course-writing-frame" : ""}`}
      >
        <RouteContent>
          <Outlet />
          <RoutePages />
        </RouteContent>
      </PageFrame>
    </RequireSession>
  );
}
