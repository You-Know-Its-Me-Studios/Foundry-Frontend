import { AdministrationNavigation } from "../prelaunch/AdminShell";
import { DataState } from "../components/ExpansionUI";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { FoundryHeader } from "./FoundryHeader";
import { headerNeedsCollapse } from "./headerFit";
import { HeaderAccount } from "./HeaderAccount";
import { usePageScroll } from "./usePageScroll";
import { followPageFragment } from "./fragmentScroll";
import { shouldDismissOnEscape } from "./keyboardShortcuts";
import { isAuthenticationPath, setupReturnDestination } from "../domain/application";

import { RouteDataProvider, RoutePages, useRouteData } from "./data";
import { OnboardingProvider } from "../onboarding/state";
import { OnboardingShell } from "../onboarding/Gate";
import "../onboarding/onboarding.css";
import { PolicyNotices } from "../components/PolicyNotices";
import { workspaceContext } from "../domain/workspace-navigation";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject
} from "react";
import { layoutFamily } from "../domain/layout-family";
import { Outlet, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  Bell,
  Folder,
  Users,
  BookmarkSimple,
  Gear,
  Rss,
  Flask,
  CaretDown
} from "@phosphor-icons/react";
import { useApp, usePerson } from "./state";
import { RequireSession, ErrorBox, ContentLoading } from "../components/ui";
import { isDemoMode } from "../services/api";
import { updatePublicMetadata } from "./publicMetadata";
import { isAccountDestination } from "./AccountLayout";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/state";
import { hasAlloyWorkspace, useAlloyAccess } from "../alloy/access";
import { ALLOY_PRODUCTION_URL } from "../alloy/navigation";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { FeedbackButton } from "../platform/FeedbackButton";
import { PageLoadingScope } from "../components/loading/Loaders";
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
    /^\/(?:workspace|manage|moderation|administration)(?:\/|$)/.test(path) ||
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
  if (path.startsWith("/moderation")) return "Moderation";
  if (path.startsWith("/administration")) return "Administration";
  return (
    (
      {
        files: "My Files",
        notifications: "Notifications",
        storefront: "Storefront",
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
  // Undefined until the server confirms access, so the link never appears and then disappears.
  const alloyEntry = hasAlloyWorkspace(useAlloyAccess().data) ? ALLOY_PRODUCTION_URL : undefined;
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
    location.pathname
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
    const updateTitle = () => {
      // The visible heading has already passed this route's data/access gates.
      // Never retain a private entity label after its content is cleared.
      const heading = !initializing && mainElement?.querySelector("h1")?.textContent?.trim();
      const context = pageLabel.includes(" · ")
        ? pageLabel.slice(0, pageLabel.lastIndexOf(" · "))
        : "";
      const label = heading ? (context ? `${context} · ${heading}` : heading) : pageLabel;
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
    const observer = new MutationObserver(updateTitle);
    observer.observe(mainElement, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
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
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <MaintenanceNotice />
      <FoundryHeader
        ref={header}
        pathname={location.pathname}
        collapsed={collapsedNavigation}
        open={menu}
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
      {((initializing &&
        (location.pathname.startsWith("/workspace") ||
          location.pathname.startsWith("/manage/") ||
          location.pathname === "/projects/new" ||
          /^\/projects\/[^/]+\/edit/.test(location.pathname))) ||
        (person &&
          !mfaChallenge &&
          (location.pathname.startsWith("/workspace") ||
            location.pathname.startsWith("/manage/") ||
            location.pathname === "/projects/new" ||
            /^\/projects\/[^/]+\/edit/.test(location.pathname)))) && (
        <WorkspaceNavigation pending={initializing} />
      )}
      <div
        className={`app-content${isHome ? " foundry-home-content" : ""}${/^\/(?:administration|moderation)(?:\/|$)/.test(location.pathname) ? " admin-surface" : ""}`}
        data-application={application}
        data-layout={layoutFamily(location.pathname, location.search)}
        data-workspace={workspaceRoute || undefined}
      >
        {/^\/(?:administration|moderation)(?:\/|$)/.test(location.pathname) && (
          <AdministrationNavigation />
        )}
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
        {location.pathname !== "/" && (
          <FoundryFooter
            alloy={isDemoMode ? ALLOY_PRODUCTION_URL : "/alloy"}
            demoContent={isDemoMode}
            previewLinks={
              <>
                {account && !isDemoMode && <FeedbackButton />}
                {isDemoMode && <Link to="/preview">About This Preview</Link>}
              </>
            }
          />
        )}
      </div>
      {isDemoMode && (
        <aside className="demo-ribbon" aria-label="Prototype Status">
          <span>
            <span className="status-dot" />
            {"Concept Preview"} <span className="ribbon-detail">· {"Fictional Sample Data"}</span>
          </span>
          <Link to="/preview">
            <Flask size={14} />
            {person ? `${person.name.split(" ")[0]} · Switch Persona` : "Explore Demo Personas"}
            <ArrowRight size={14} />
          </Link>
        </aside>
      )}
    </>
  );
}
function WorkspaceNavigation({ pending: accountPending = false }: { pending?: boolean }) {
  const { workspace, workspaceLoading } = useApp(),
    location = useLocation();
  const pending = accountPending || (!!workspaceLoading && !workspace);
  const [open, setOpen] = useState(false),
    toggle = useRef<HTMLButtonElement>(null),
    root = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, root.current)) {
        event.preventDefault();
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
    ["/workspace/notifications", "Notifications", Bell],
    ["/workspace/saved", "Bookmarks", BookmarkSimple],
    ["/workspace/files", "My Files", Folder],
    ["/workspace/analytics", "Analytics", Rss],
    ["/workspace/templates", "Templates", Folder],
    ["/workspace/settings", "Profile & Account", Gear]
  ] as const;
  const activity = [
    ["projects", "/workspace/projects", "Your Projects", Folder],
    ["recruitment", "/workspace/recruitment", "Recruitment", Users],
    ["learning", "/workspace/learning", "Learning Activity", Rss],
    ["content", "/workspace/creator", "Your Content", Folder],
    ["content", "/workspace/courses", "Manage Courses", Rss],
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
      Folder
    ],
    ["library", "/workspace/library", "Library", BookmarkSimple],
    ["teams", "/workspace/teams", "Hubs", Users],
    ["publishing", "/workspace/publishing", "Portfolio Publishing", Rss]
  ] as const;
  const context = workspaceContext(location.pathname);
  const activeActivity = activity.filter(
    ([area, path]) =>
      area === "recruitment" ||
      path === "/workspace/courses" ||
      workspace?.areas.includes(area) ||
      context === path
  );
  const links = [
    ...core,
    ...activeActivity.map(([, path, title, icon]) => [path, title, icon] as const)
  ];
  const selected = isAccountDestination(location.pathname)
    ? "/workspace/settings"
    : context || links.find(([path]) => location.pathname.startsWith(path))?.[0] || "/workspace";
  const selectedLabel = links.find(([path]) => path === selected)?.[1] || "Your Workspace";
  useLayoutEffect(() => {
    const nav = root.current?.querySelector<HTMLElement>("nav");
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (
      !nav ||
      !current ||
      nav.contains(document.activeElement) ||
      getComputedStyle(nav).display === "none"
    )
      return;
    const area = nav.getBoundingClientRect(),
      item = current.getBoundingClientRect();
    if (item.left < area.left) nav.scrollLeft -= area.left - item.left;
    else if (item.right > area.right) nav.scrollLeft += item.right - area.right;
  }, [selected, links.length, pending]);
  return (
    <section
      className="workspace-navigation"
      data-pending={pending || undefined}
      data-account={isAccountDestination(location.pathname) || undefined}
      aria-busy={pending || undefined}
      ref={root}
      data-open={open}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          setOpen(false);
      }}
    >
      <div className="workspace-navigation-heading">
        <Link
          to="/workspace"
          className="workspace-label"
          aria-disabled={pending || undefined}
          tabIndex={pending ? -1 : undefined}
          onClick={event => {
            if (pending) event.preventDefault();
          }}
        >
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
      <nav
        id="workspace-navigation-links"
        aria-label="Workspace"
        aria-hidden={pending || undefined}
      >
        {links.map(([path, title]) => (
          <Link
            key={path}
            to={path}
            className={selected === path ? "active" : undefined}
            aria-current={selected === path ? "page" : undefined}
            aria-disabled={pending || undefined}
            tabIndex={pending ? -1 : undefined}
            onClick={event => {
              if (pending) event.preventDefault();
            }}
          >
            <span>{title}</span>
          </Link>
        ))}
      </nav>
    </section>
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
