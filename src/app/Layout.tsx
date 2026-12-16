import { listCreatorStreams, listShowdowns } from "../creator-platform/api";
import { DataState } from "../components/ExpansionUI";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { isAuthenticationPath } from "../domain/application";
import { isPublicPortfolioPath } from "../domain/site-hosts";
import { FamilyBar } from "../components/FamilyBar";
import { ShellRailProvider } from "../components/shell/railState";
import {
  ShellBreadcrumbProvider,
  UnifiedShellProvider,
  useUnifiedShellContext
} from "../components/shell/shellContext";
import { FoundryHeader } from "./FoundryHeader";
import { followPageFragment } from "./fragmentScroll";
import { HeaderAccount, HeaderDrawerAccount } from "./HeaderAccount";
import { usePageScroll } from "./usePageScroll";

import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject
} from "react";
import { Outlet, useLocation } from "react-router-dom";
import { PolicyNotices } from "../components/PolicyNotices";
import { ContentLoading, ErrorBox, RequireSession } from "../components/ui";
import { layoutFamily } from "../domain/layout-family";
import { RouteDataProvider, RoutePages, useRouteData } from "./data";
import { useExpansion } from "./expansion";
import { readMemberHint } from "./sessionHint";
import { useApp, useNotificationSummary, usePerson, useWorkspaceSummary } from "./state";

import { useAlloyUnread, useAlloyUnreadError } from "../alloy/unread";
import { PageLoadingScope } from "../components/loading/Loaders";
import { alloyPath } from "../domain/origins";
import { brandedTitle, foundryPageLabel } from "../domain/page-title";
import { isListingPath } from "../domain/seo";
import { MessagesHost } from "../messaging/Messages";
import { AmityWidgetHost } from "../amity/AmityWidget";
import { GuidedTourHost } from "../onboarding/GuidedTour";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { isAccountDestination } from "./AccountLayout";
import { WorkspaceSectionNav } from "./WorkspaceSectionNav";
import { updatePublicMetadata } from "./publicMetadata";

export function Layout() {
  return (
    <UnifiedShellProvider>
      <ShellRailProvider>
        <ShellBreadcrumbProvider>
          <RouteDataProvider>
            <FoundryLayout />
          </RouteDataProvider>
        </ShellBreadcrumbProvider>
      </ShellRailProvider>
    </UnifiedShellProvider>
  );
}

function protectedEntry(path: string) {
  return (
    path === "/welcome" ||
    /^\/(?:workspace|manage)(?:\/|$)/.test(path) ||
    path === "/projects/new" ||
    /^\/projects\/[^/]+\/edit\/?$/.test(path) ||
    path === "/marketplace/cart" ||
    /^\/learning\/courses\/[^/]+\/(?:lessons|tests)\//.test(path)
  );
}

function pendingTitle(path: string) {
  if (path === "/welcome") return "Get Started";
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
        profile: "Profile & Links",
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
  const unifiedShell = useUnifiedShellContext();
  const routeData = useRouteData();
  const alloyUnread = useAlloyUnread(),
    alloyUnreadError = useAlloyUnreadError();
  const alloyEntry = alloyPath("/alloy");
  const person = usePerson();
  const {
    data,
    account,
    mfaChallenge,
    application,
    appLoading,
    loadError,
    refresh,
    publicPresentation
  } = useApp();
  const { notificationSummary } = useNotificationSummary();
  const { workspace } = useWorkspaceSummary();
  const location = useLocation();

  const isAlloyRoute = /^\/alloy(?:\/|$)/.test(location.pathname);
  const isGlintRoute = /^\/glint(?:\/|$)/.test(location.pathname);
  const isGlintFullscreen = /^\/glint\/games\/[^/]+\/play\/?$/.test(location.pathname);
  const isGlintKidsLocked =
    /^\/glint\/kids(?:\/|$)/.test(location.pathname) &&
    !/^\/glint\/kids\/parent(?:\/|$)/.test(location.pathname);
  const isEmbeddedSurfaceRoute = isAlloyRoute || isGlintRoute;
  const isLiveRoute = /^\/(?:live|showdowns|build-together)(?:\/|$)/.test(location.pathname);

  // Shared portfolios, business cards, link-in-bio hubs, Glint Kids child sessions, and fullscreen
  // game runners stand alone without Foundry's top bar, rail, and footer.
  const standalonePage =
    isPublicPortfolioPath(location.pathname) ||
    /^\/card\/[^/]+\/?$/.test(location.pathname) ||
    location.pathname.startsWith("/links/") ||
    isGlintFullscreen ||
    isGlintKidsLocked;

  const isAuthPath = isAuthenticationPath(location.pathname);
  const isHome = location.pathname === "/";
  const isDiscover = location.pathname === "/discover";
  const isWelcome = location.pathname === "/welcome";
  const isHomeCanvas = isHome || isDiscover || isWelcome;
  const signedIn = !!person && !mfaChallenge;
  const hasRailSession = (!!account || !!person) && !mfaChallenge;
  const pendingMemberHome = isHome && appLoading && !publicPresentation && readMemberHint();
  const previewLanding =
    isHome && new URLSearchParams(location.search).get("preview") === "landing";
  const coldLanding = isHome && ((!hasRailSession && !pendingMemberHome) || previewLanding);

  const liveSummary = useExpansion(
    "shell:live-count",
    async () => {
      try {
        const [streamsResult, showdownsResult] = await Promise.allSettled([
          listCreatorStreams(),
          listShowdowns()
        ]);
        const liveStreams =
          streamsResult.status === "fulfilled"
            ? (streamsResult.value.items || []).filter(item => item.status === "live").length
            : 0;
        const liveShowdowns =
          showdownsResult.status === "fulfilled"
            ? (showdownsResult.value.items || []).filter(
                item => item.status === "live" || item.status === "voting"
              ).length
            : 0;
        return liveStreams + liveShowdowns;
      } catch {
        return 0;
      }
    },
    {
      enabled: !publicPresentation && !standalonePage && !isAuthPath && !coldLanding,
      maxAge: 60_000
    }
  );
  const liveCount = typeof liveSummary.data === "number" ? liveSummary.data : 0;

  const publicSample =
    publicPresentation && /^\/learning\/courses\/[^/]+\/lessons\/[^/]+\/?$/.test(location.pathname);
  const initializing = appLoading && protectedEntry(location.pathname) && !publicSample;
  const pageLabel = foundryPageLabel(location.pathname, location.search);
  // WorkspaceLayout applies the route-data gate inside its own frame.
  const workspaceRoute = /^\/workspace(?:\/|$)/.test(location.pathname);
  const isFullBleed = isEmbeddedSurfaceRoute || isLiveRoute || unifiedShell.fullBleed;
  const activeApplication = isAlloyRoute ? "alloy" : isGlintRoute ? "glint" : application;

  const main = useRef<HTMLElement>(null);
  useRetainedHeight(
    main,
    !isEmbeddedSurfaceRoute && routeData.loading && !routeData.hasData && !routeData.error,
    location.pathname
  );

  useLayoutEffect(() => {
    // Embedded Alloy and Glint surfaces manage their own document branding and titles.
    if (isEmbeddedSurfaceRoute) return;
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
  }, [
    location.pathname,
    location.search,
    pageLabel,
    initializing,
    application,
    isEmbeddedSurfaceRoute
  ]);

  useEffect(() => {
    if (isEmbeddedSurfaceRoute) return;
    const cancelMetadata = updatePublicMetadata(location.pathname, location.search);
    return cancelMetadata;
  }, [location.pathname, location.search, location.hash, isEmbeddedSurfaceRoute]);

  useEffect(() => {
    return main.current ? followPageFragment(main.current, location.hash) : undefined;
  }, [location.key, location.hash]);

  // Alloy's sign-in pages, where Foundry serves Alloy under /alloy: Alloy's bar, no rail.
  if (application === "alloy" && isAuthPath)
    return (
      <>
        <FamilyBar app="alloy" home={alloyPath("/alloy")} actions={<HeaderAccount />} />
        <main id="main">
          <Outlet />
        </main>
      </>
    );

  const contentArea = (
    <div
      className={`app-content${isHomeCanvas ? " foundry-home-content" : ""}${isFullBleed ? " app-content-full-bleed" : ""}`}
      data-application={activeApplication}
      data-layout={layoutFamily(location.pathname, location.search)}
      data-workspace={workspaceRoute || undefined}
      data-full-bleed={isFullBleed ? "true" : undefined}
    >
      <main id="main" ref={main}>
        {!isEmbeddedSurfaceRoute && <PolicyNotices />}
        {/* One persistent boundary: a router transition into a lazily loaded tool keeps the current page visible until it is ready. */}
        <PageLoadingScope resetKey={location.pathname} label={`Loading ${pageLabel}…`}>
          <Suspense fallback={<ContentLoading variant="page" label={`Loading ${pageLabel}…`} />}>
            {isEmbeddedSurfaceRoute ? (
              <Outlet />
            ) : isHomeCanvas || isAuthPath ? (
              <Outlet />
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
      {!isHomeCanvas && !standalonePage && !isEmbeddedSurfaceRoute && (
        <FoundryFooter compact={workspaceRoute} />
      )}
    </div>
  );

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <MaintenanceNotice />
      {application === "foundry" && !isEmbeddedSurfaceRoute && <MessagesHost />}
      {application === "foundry" &&
        !isEmbeddedSurfaceRoute &&
        signedIn &&
        !standalonePage &&
        !isAuthPath && <AmityWidgetHost surface="foundry" />}
      {application === "foundry" &&
        signedIn &&
        !standalonePage &&
        !isAuthPath &&
        !coldLanding && <GuidedTourHost />}
      {!standalonePage && (
        <FoundryHeader
          pathname={location.pathname}
          signedIn={signedIn}
          coldLanding={coldLanding}
          home="/"
          alloy={alloyEntry}
          unread={alloyUnread}
          unreadError={alloyUnreadError}
          liveCount={liveCount}
          account={coldLanding && !signedIn ? undefined : <HeaderAccount />}
          drawerAccount={<HeaderDrawerAccount />}
          notificationCount={notificationSummary?.unread}
          workspace={workspace}
          desktopRail={!isAuthPath && !coldLanding}
          phoneNav={!isAuthPath && !coldLanding}
        />
      )}
      {contentArea}
    </>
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
        <WorkspaceSectionNav />
        <RouteContent>
          <Outlet />
          <RoutePages />
        </RouteContent>
      </PageFrame>
    </RequireSession>
  );
}
