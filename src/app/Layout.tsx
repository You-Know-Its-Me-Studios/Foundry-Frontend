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
  Bell,
  BookmarkSimple,
  Briefcase,
  ChartLine,
  Folder,
  FolderOpen,
  Gear,
  GraduationCap,
  IdentificationCard,
  Notebook,
  ShieldCheck,
  Signature,
  Storefront,
  UserCircle,
  Wallet,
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
import { useApp, usePerson, useWorkspaceSummary } from "./state";

import { hasAlloyWorkspace, useAlloyAccess } from "../alloy/access";
import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { PageLoadingScope } from "../components/loading/Loaders";
import { alloyPath } from "../domain/origins";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { isListingPath } from "../domain/seo";
import { MessagesHost } from "../messaging/Messages";
import { AmityWidgetHost } from "../amity/AmityWidget";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { accountDestinations, isAccountDestination } from "./AccountLayout";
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
  // Undefined until the server confirms access, so the link never appears and then disappears.
  const alloyEntry = hasAlloyWorkspace(useAlloyAccess().data) ? alloyPath("/alloy") : undefined;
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
        {!isHome && !standalonePage && (
          <FoundryFooter />
        )}
      </div>
    </>
  );
}
const accountIcons: Record<string, Icon> = {
  "/workspace/settings": UserCircle,
  "/workspace/business-card": IdentificationCard,
  "/workspace/account": Gear,
  "/workspace/security": ShieldCheck,
  "/workspace/agreements": Signature,
  "/workspace/notifications/preferences": Bell,
  "/workspace/billing": Wallet,
  "/workspace/publishing": Notebook
};
/** Keeps the current link of a scrolling line in view without moving focus. */
function revealCurrent(line: HTMLElement | null) {
  const current = line?.querySelector<HTMLElement>('[aria-current]');
  if (!line || !current || line.contains(document.activeElement)) return;
  const area = line.getBoundingClientRect(),
    item = current.getBoundingClientRect();
  if (item.left < area.left) line.scrollLeft -= area.left - item.left + 16;
  else if (item.right > area.right) line.scrollLeft += item.right - area.right + 16;
}
/** The desk line: a member's own areas as a cream strip under the header, with the current
 * area's sections on a second line. It scrolls sideways on narrow screens. */
function WorkspaceNavigation({ pending: accountPending = false }: { pending?: boolean }) {
  const { workspace, workspaceLoading } = useWorkspaceSummary(),
    location = useLocation();
  const pending = accountPending || (!!workspaceLoading && !workspace);
  const areas = useRef<HTMLElement>(null),
    sections = useRef<HTMLElement>(null);
  const core = [
    ["/workspace/notifications", "Notifications", Bell, "notifications", "primary"],
    ["/workspace/saved", "Bookmarks", BookmarkSimple, "saved", "primary"],
    ["/workspace/files", "My Files", Folder, "files", "desktop"],
    ["/workspace/analytics", "Analytics", ChartLine, "analytics", "desktop"],
    ["/workspace/settings", "Profile & Account", Gear, "settings", "desktop"]
  ] as const;
  const activity = [
    ["projects", "/workspace/projects", "Projects", Folder, "primary"],
    ["learning", "/workspace/learning", "Learning Activity", GraduationCap, "primary"],
    ["content", "/workspace/creator", "Your Content", FolderOpen, "desktop"],
    ["storefront", "/workspace/store", "My Store", Storefront, "desktop"],
    ["library", "/workspace/library", "Library", BookmarkSimple, "desktop"]
  ] as const;
  const context = workspaceContext(location.pathname);
  const activeActivity = activity.filter(
    ([area, path]) =>
      area === "projects" ||
      path === "/workspace/store" ||
      workspace?.areas.includes(area) ||
      context === path
  );
  const links = [
    ...activeActivity.map(
      ([area, path, title, icon, mobileTier]) =>
        [path, title, icon, "activity", area, mobileTier] as const
    ),
    ...core.map(
      ([path, title, icon, tabId, mobileTier]) =>
        [path, title, icon, "account", tabId, mobileTier] as const
    )
  ];
  const selected = isAccountDestination(location.pathname)
    ? "/workspace/settings"
    : context || links.find(([path]) => location.pathname.startsWith(path))?.[0] || "/workspace";
  // Recruitment sits under Projects, and account pages list their sections under Profile & Account.
  const projectSection = workspaceProjectSection(location.pathname);
  const accountCurrent = location.pathname.startsWith("/workspace/portfolio/")
    ? "/workspace/publishing"
    : location.pathname.replace(/\/+$/, "");
  const subLinks: (readonly [string, string, Icon, boolean])[] =
    selected === "/workspace/projects"
      ? [
          ["/workspace/projects", "Your Projects", Folder, projectSection === "list"],
          ["/workspace/recruitment", "Recruitment", Briefcase, projectSection === "recruitment"]
        ]
      : selected === "/workspace/settings"
        ? accountDestinations.map(
            ([href, label]) => [href, label, accountIcons[href] || Gear, accountCurrent === href] as const
          )
        : [];
  const selectedLabel = links.find(([path]) => path === selected)?.[1] || "Your Workspace";
  useLayoutEffect(() => {
    revealCurrent(areas.current);
    revealCurrent(sections.current);
  }, [selected, accountCurrent, projectSection, links.length, pending]);
  const inert = (event: MouseEvent) => {
    if (pending) event.preventDefault();
  };
  return (
    <section
      className="workspace-navigation"
      data-pending={pending || undefined}
      data-account={isAccountDestination(location.pathname) || undefined}
      aria-busy={pending || undefined}
    >
      <div className="workspace-navigation-inner">
        <Link
          to="/workspace"
          prefetch="intent"
          className="workspace-label"
          aria-disabled={pending || undefined}
          tabIndex={pending ? -1 : undefined}
          onClick={inert}
        >
          Your Workspace
        </Link>
        <nav
          id="workspace-navigation-links"
          ref={areas}
          aria-label="Workspace"
          aria-hidden={pending || undefined}
        >
          {links.map(([path, title, LinkIcon, group, tabId, mobileTier]) => (
            <Link
              key={path}
              to={path}
              prefetch="intent"
              data-group={group}
              data-workspace-tab={tabId}
              data-mobile-nav={mobileTier}
              className={selected === path ? "active" : undefined}
              aria-current={selected === path ? "page" : undefined}
              aria-disabled={pending || undefined}
              tabIndex={pending ? -1 : undefined}
              onClick={inert}
            >
              <LinkIcon size={16} aria-hidden="true" />
              <span>{title}</span>
            </Link>
          ))}
        </nav>
      </div>
      {subLinks.length > 0 && (
        <nav
          className="workspace-subnavigation"
          ref={sections}
          aria-label={`${selectedLabel} sections`}
          aria-hidden={pending || undefined}
        >
          {subLinks.map(([href, label, SubIcon, current]) => (
            <Link
              key={href}
              to={href}
              prefetch="intent"
              className={current ? "current" : undefined}
              aria-current={current ? "true" : undefined}
              aria-disabled={pending || undefined}
              tabIndex={pending ? -1 : undefined}
              onClick={inert}
            >
              <SubIcon size={15} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}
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
