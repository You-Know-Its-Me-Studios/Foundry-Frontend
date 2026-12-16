import { installAutocompletePolicy } from "./app/autocomplete";
import { glintUrl, isAlloyHostname, isGlintHostname, servesGlintUnderPath } from "./domain/origins";
import type { RouteObject } from "react-router-dom";
import { resolveApplication } from "./domain/application";
import { UsageLimitNotice } from "./usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "./uploads/UploadManager";
import React from "react";
import { brandedTitle, foundryPageLabel } from "./domain/page-title";
import { publicIndexCandidate } from "./domain/public-routes";
import { BUILD_TOGETHER_ENABLED } from "./creator-platform/featureFlags";
import { FoundryAlloyUnread } from "./alloy/unread";
// These keep the cascade position they had when Alloy's provider was imported here.
import "./components/ConsentText.module.css";
import "./components/membership-tools.css";
import { ShellPending } from "./alloy/ShellPending";

import { isFoundryHost } from "./domain/site-hosts";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useRouteError,
  Outlet,
  useParams,
  useLocation
} from "react-router-dom";
import { Link, Navigate } from "./components/ApplicationNavigation";
import "./fonts.css";
import "./styles/tokens.css";
import "./styles/family.css";
import "./styles/ui-primitives.css";
import "./styles.css";
import "./account-refinements.css";
import "./expansion.css";
import "./live.css";
import "./app/publicPageStyles";
import { AppProvider, useApp } from "./app/state";
import { readPublicSnapshot } from "./app/publicSnapshot";
import type { PublicSnapshot } from "./app/publicSnapshot";
import { API_ROOT } from "./services/connection";
import { isRealDebugCapable, subscribeDebugCapable } from "./services/api";
import { HELP_MOVES } from "./domain/help";
import { installHeaderSwitchState } from "./app/headerSwitch";
import { installKeyboardFocus } from "./app/keyboardFocus";
import { startTheme } from "./app/theme";
import { Layout, WorkspaceLayout } from "./app/Layout";
import { AccountLayout } from "./app/AccountLayout";
import { setSharedDestinationPreload } from "./app/sharedElements";
import { registerPrefetchRoutes } from "./app/routePrefetch";
import { ContentLoading, RequireSession } from "./components/ui";
import { PageNotFound } from "./components/PageNotFound";

import "./marketplace.css";
import "./journeys.css";
import "./shell.css";
import "./home.css";
import "./collections.css";
import "./components/notifications.css";
import "./mobile.css";
import "./operational.css";
import "./foundry-theme.css";
import "./foundry-layout.css";
// Browser diagnostics are optional. A blocked collector must not block React's module graph.
const browserSignals = import("./app/browserSignals").catch(() => null);
function reportBrowserEvent(event: "view" | "page-error" | "script-error" | "unhandled-rejection") {
  void browserSignals.then(module => {
    try {
      module?.reportBrowserEvent(event);
    } catch {
      /* Optional diagnostics cannot interrupt a page. */
    }
  });
}
void browserSignals.then(module => {
  try {
    module?.installErrorReporting();
  } catch {
    /* Optional diagnostics cannot interrupt startup. */
  }
});
function SignUpRedirect() {
  const location = useLocation();
  return <Navigate replace to={`/register${location.search}${location.hash}`} />;
}
function GlintJamsRedirect() {
  const { slug } = useParams();
  const location = useLocation();
  const targetPath = slug ? `/jams/${encodeURIComponent(slug)}` : "/jams";
  const underPath = servesGlintUnderPath();
  React.useEffect(() => {
    if (!underPath) {
      window.location.replace(`${glintUrl(targetPath)}${location.search}${location.hash}`);
    }
  }, [underPath, targetPath, location.search, location.hash]);
  return underPath ? (
    <Navigate replace to={`/glint${targetPath}${location.search}${location.hash}`} />
  ) : null;
}
function AlloyRoute({ embedded = false }: { embedded?: boolean }) {
  return (
    <React.Suspense
      fallback={
        embedded ? (
          <ContentLoading variant="page" label="Opening Alloy…" />
        ) : (
          <ShellPending label="Opening Alloy…" />
        )
      }
    >
      <AlloyApp embedded={embedded} />
    </React.Suspense>
  );
}
const Authentication = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.Authentication }))
);
const UnifiedSettingsPage = lazyPage(() =>
  import("./pages/UnifiedSettingsPage").then(module => ({ default: module.UnifiedSettingsPage }))
);
const CommercialOnboardingPage = lazyPage(() =>
  import("./pages/CommercialOnboarding").then(module => ({ default: module.CommercialOnboardingPage }))
);
const TestingDirectory = lazyPage(() =>
  import("./testing/TestingDirectory").then(module => ({ default: module.TestingDirectory }))
);
const TestingCreate = lazyPage(() =>
  import("./testing/TestingCreate").then(module => ({ default: module.TestingCreate }))
);
const TestingDetail = lazyPage(() =>
  import("./testing/TestingDetail").then(module => ({ default: module.TestingDetail }))
);
const TestingClaimWorkbench = lazyPage(() =>
  import("./testing/TestingClaimWorkbench").then(module => ({
    default: module.TestingClaimWorkbench
  }))
);
const TestingManage = lazyPage(() =>
  import("./testing/TestingManage").then(module => ({ default: module.TestingManage }))
);
const PlaytestReportPage = lazyPage(() =>
  import("./playtests/PlaytestReportPage").then(module => ({ default: module.PlaytestReportPage }))
);
const PlaytestComparePage = lazyPage(() =>
  import("./playtests/PlaytestComparePage").then(module => ({ default: module.PlaytestComparePage }))
);
const CreatorHubPage = lazyPage(() =>
  import("./creator-platform/CreatorHubPage").then(module => ({ default: module.CreatorHubPage }))
);
const WatchVideoPage = lazyPage(() =>
  import("./video/WatchVideoPage").then(module => ({ default: module.WatchVideoPage }))
);
const CreatorChannelPage = lazyPage(() =>
  import("./video/CreatorChannelPage").then(module => ({ default: module.CreatorChannelPage }))
);
const WorkspaceChannelPage = lazyPage(() =>
  import("./video/WorkspaceChannelPage").then(module => ({ default: module.WorkspaceChannelPage }))
);
const CreatorStreamDirectoryPage = lazyPage(() =>
  import("./creator-platform/CreatorStreamPage").then(module => ({ default: module.CreatorStreamDirectoryPage }))
);
const CreatorStreamDetailPage = lazyPage(() =>
  import("./creator-platform/CreatorStreamPage").then(module => ({ default: module.CreatorStreamDetailPage }))
);
const BuildTogetherDirectoryPage = lazyPage(() =>
  import("./creator-platform/BuildTogetherPage").then(module => ({ default: module.BuildTogetherDirectoryPage }))
);
const BuildTogetherDetailPage = lazyPage(() =>
  import("./creator-platform/BuildTogetherPage").then(module => ({ default: module.BuildTogetherDetailPage }))
);
const ShowdownDirectoryPage = lazyPage(() =>
  import("./creator-platform/ShowdownArenaPage").then(module => ({ default: module.ShowdownDirectoryPage }))
);
const ShowdownArenaDetailPage = lazyPage(() =>
  import("./creator-platform/ShowdownArenaPage").then(module => ({ default: module.ShowdownArenaDetailPage }))
);
const EpisodicSeriesDirectoryPage = lazyPage(() =>
  import("./creator-platform/EpisodicSeriesPage").then(module => ({ default: module.EpisodicSeriesDirectoryPage }))
);
const EpisodicSeriesDetailPage = lazyPage(() =>
  import("./creator-platform/EpisodicSeriesPage").then(module => ({ default: module.EpisodicSeriesDetailPage }))
);
const MicroSprintDirectoryPage = lazyPage(() =>
  import("./creator-platform/MicroSprintPage").then(module => ({ default: module.MicroSprintDirectoryPage }))
);
const MicroSprintDetailPage = lazyPage(() =>
  import("./creator-platform/MicroSprintPage").then(module => ({ default: module.MicroSprintDetailPage }))
);
const WorkspaceTesting = lazyPage(() =>
  import("./testing/WorkspaceTesting").then(module => ({ default: module.WorkspaceTesting }))
);
const IdentityComplete = lazyPage(() =>
  import("./pages/IdentityComplete").then(module => ({ default: module.IdentityComplete }))
);
const MfaChallenge = lazyPage(() =>
  import("./pages/Security").then(module => ({ default: module.MfaChallenge }))
);
const LearningStart = lazyPage(() =>
  import("./pages/BeginLearning").then(module => ({ default: module.LearningStart }))
);
const StartSelling = lazyPage(() =>
  import("./pages/StartSelling").then(module => ({ default: module.StartSelling }))
);
const Information = lazyPage(() =>
  import("./pages/Information").then(module => ({ default: module.Information }))
);
const HelpHome = lazyPage(() => import("./pages/HelpCenter").then(module => ({ default: module.HelpHome })));
const HelpSectionPage = lazyPage(() => import("./pages/HelpCenter").then(module => ({ default: module.HelpSectionPage })));
const HelpArticlePage = lazyPage(() => import("./pages/HelpCenter").then(module => ({ default: module.HelpArticlePage })));
const CustomPortfolio = lazyPage(() =>
  import("./pages/CustomPortfolio").then(module => ({ default: module.CustomPortfolio }))
);
const EmailVerification = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.EmailVerification }))
);
const PasswordRecovery = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.PasswordRecovery }))
);
const BusinessCardStudio = lazyPage(() =>
  import("./businessCard/BusinessCardStudio").then(module => ({ default: module.BusinessCardStudio }))
);
const GuestPackageXRay = lazyPage(() =>
  import("./pages/GuestPackageXRay").then(module => ({ default: module.GuestPackageXRay }))
);
const McpQuickstart = lazyPage(() =>
  import("./pages/McpQuickstart").then(module => ({ default: module.McpQuickstart }))
);
const GuestGithubImport = lazyPage(() =>
  import("./pages/GuestGithubImport").then(module => ({ default: module.GuestGithubImport }))
);
const GuestResumeBuilder = lazyPage(() =>
  import("./pages/GuestResumeBuilder").then(module => ({ default: module.GuestResumeBuilder }))
);
const ComparePage = lazyPage(() =>
  import("./pages/ComparePage").then(module => ({ default: module.ComparePage }))
);
const BusinessCardPage = lazyPage(() =>
  import("./businessCard/BusinessCardPage").then(module => ({ default: module.BusinessCardPage }))
);
const PresenceLinkHub = lazyPage(() =>
  import("./pages/PresenceLinkHub").then(module => ({ default: module.PresenceLinkHub }))
);
const PublicLinkHub = lazyPage(() =>
  import("./pages/PublicLinkHub").then(module => ({ default: module.PublicLinkHub }))
);
const PublicReviewPortal = lazyPage(() =>
  import("./pages/PublicReviewPortal").then(module => ({ default: module.PublicReviewPortal }))
);
const OAuthConsent = lazyPage(() => import("./pages/OAuthConsent").then(module => ({ default: module.OAuthConsent })));
const SellerAgreement = lazyPage(() =>
  import("./pages/SellerAgreement").then(module => ({ default: module.SellerAgreement }))
);
const CHUNK_LOAD_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading (?:CSS )?chunk/i;
const CHUNK_RELOAD_WINDOW_MS = 15_000;

function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return CHUNK_LOAD_ERROR.test(message);
}

/** Reloads once when a newly deployed build invalidates an open tab's cached chunk hashes. */
function recoverFromStaleChunk(): boolean {
  try {
    const key = `foundry:chunk-reload:${window.location.pathname}${window.location.search}`;
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(key) || 0);
    if (last && now - last < CHUNK_RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(key, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

/** React.lazy with a `preload()` that shares its loader, so intent prefetching
 * (src/app/routePrefetch.ts) and the page's own render download the code once. */
// The constraint mirrors React.lazy's own signature so each page keeps its prop types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyPage<T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) {
  let pending: Promise<{ default: T }> | undefined;
  const once = () =>
    (pending ??= load().catch(error => {
      pending = undefined;
      throw error;
    }));
  const loadForRender = () =>
    once().catch(error => {
      if (isChunkLoadError(error) && recoverFromStaleChunk()) {
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    });
  return Object.assign(React.lazy(loadForRender), { preload: once });
}
const AlloyApp = lazyPage(() =>
  import("./alloy/AlloyApp").then(module => ({ default: module.AlloyApp }))
);
const GlintApp = lazyPage(() => import("./glint/GlintApp").then(module => ({ default: module.GlintApp })));
/** Glint surface: renders inside Foundry's unified Layout when embedded, or standalone on legacy host. */
function GlintRoute({ embedded = false }: { embedded?: boolean }) {
  return (
    <React.Suspense
      fallback={
        embedded ? (
          <ContentLoading variant="page" label="Loading Glint…" />
        ) : (
          <div
            style={{
              display: "grid",
              placeItems: "center",
              minHeight: "100dvh",
              background: "var(--ground, #141818)",
              color: "var(--ink-2, #b2b6bc)",
              fontFamily: "var(--font-sans)",
              fontWeight: 600
            }}
          >
            Loading Glint…
          </div>
        )
      }
    >
      <GlintApp embedded={embedded} />
    </React.Suspense>
  );
}
const onPlay = (pathname: string) =>
  isGlintHostname(window.location.hostname) || (servesGlintUnderPath() && /^\/glint(?:\/|$)/.test(pathname));
const BlogIndex = lazyPage(() => import("./pages/BlogIndex").then(module => ({ default: module.BlogIndex })));
const BlogPost = lazyPage(() => import("./pages/BlogPost").then(module => ({ default: module.BlogPost })));
const Discovery = lazyPage(() =>
  import("./pages/Discovery").then(module => ({ default: module.Discovery }))
);
/** A lazily loaded page that renders directly once preloaded. React.lazy suspends for a tick on
 * its first render even when the code is already here, and a shared-element transition would
 * capture that loading state instead of the page. */
function preloadable<P extends object>(load: () => Promise<React.ComponentType<P>>) {
  let ready: React.ComponentType<P> | undefined;
  const Lazy = lazyPage(() => load().then(component => ({ default: component })));
  const preload = () => load().then(component => void (ready = component));
  const Component = (props: P) => {
    const Ready = ready;
    return Ready ? <Ready {...props} /> : <Lazy {...props} />;
  };
  return { Component: Object.assign(Component, { preload }), preload };
}
// The server-rendered home page hands over to this one; it is loaded before that handover.
const home = preloadable(() => import("./pages/Home").then(module => module.Home));
const Home = home.Component;
const discoverPage = preloadable(() => import("./pages/Home").then(module => module.DiscoverPage));
const DiscoverPage = discoverPage.Component;
// Result cards load the detail pages ahead of a click so their shared-element transition has a
// rendered page to morph into (src/app/sharedElements.ts).
const projectDetail = preloadable(() => import("./pages/ProjectDetail").then(module => module.ProjectDetail));
const personDetail = preloadable(() => import("./pages/PersonDetail").then(module => module.PersonDetail));
setSharedDestinationPreload(() => Promise.all([projectDetail.preload(), personDetail.preload()]));
const ProjectDetail = projectDetail.Component;
const RoleDetail = lazyPage(() =>
  import("./pages/RoleDetail").then(module => ({ default: module.RoleDetail }))
);
const PersonDetail = personDetail.Component;
const Roadmap = lazyPage(() =>
  import("./pages/Roadmap").then(module => ({ default: module.Roadmap }))
);
const ReceiptVerification = lazyPage(() =>
  import("./pages/ReceiptVerification").then(module => ({ default: module.ReceiptVerification }))
);
const Pricing = lazyPage(() =>
  import("./pages/Pricing").then(module => ({ default: module.Pricing }))
);
/** A page that moved into the Help Center keeps working at its old address, query and heading included. */
function MovedToHelp({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate replace to={`${to}${location.search}${location.hash}`} />;
}
function LegacyProduct() {
  const { id } = useParams();
  return <Navigate replace to={`/marketplace/products/${id}`} />;
}
/** Learning records moved from /community/:kind/:id and /learning/:id to /learning/:kind/:id. */
const LEARNING_KINDS: Record<string, string> = { resources: "resources", submissions: "submissions" };
function LegacyLearningRecord({ kind = "resources" }: { kind?: string }) {
  const { id = "" } = useParams(),
    location = useLocation();
  return <Navigate replace to={`/learning/${kind}/${encodeURIComponent(id)}${location.search}${location.hash}`} />;
}
function ExistingCommunityRoute() {
  const { kind, id } = useParams();
  if (kind === "sessions") return <Navigate replace to="/learning/courses" />;
  if (kind && LEARNING_KINDS[kind]) return <LegacyLearningRecord kind={LEARNING_KINDS[kind]} />;
  if (kind === "products") return <Navigate replace to={`/marketplace/products/${id}`} />;
  if (kind === "partners") return <Navigate replace to="/learning/courses" />;
  return <RecordDetail />;
}
function ExistingEditorRoute() {
  const { kind, id } = useParams();
  if (kind === "portfolios") return <Navigate replace to={`/workspace/portfolio/${id}`} />;
  if (kind === "products") return <Navigate replace to={`/workspace/marketplace/products/${id}`} />;
  if (kind === "partners" || kind === "sessions") return <Navigate replace to="/learning/courses" />;
  return <CommunityEditor />;
}
// Independently entered working tools retain the shared shell and resource owner.
// Layout owns the persistent Suspense boundary for these.
const WorkspaceOverview = lazyPage(() =>
  import("./pages/WorkspaceOverview").then(module => ({ default: module.WorkspaceOverview }))
);
const WelcomeRoute = lazyPage(() =>
  import("./onboarding/WelcomeRoute").then(module => ({ default: module.WelcomeRoute }))
);
const ProfileSettings = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.ProfileSettings }))
);
const DebugPanelHost = React.lazy(() => import("./debug/DebugPanelHost"));
function DebugPanelMount() {
  const capable = React.useSyncExternalStore(
    subscribeDebugCapable,
    isRealDebugCapable,
    () => false
  );
  if (!capable) return null;
  return (
    <React.Suspense fallback={null}>
      <DebugPanelHost />
    </React.Suspense>
  );
}
const WorkspaceProjects = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.WorkspaceProjects }))
);
const Saved = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.Saved }))
);
const Following = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.Following }))
);
const Notifications = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.Notifications }))
);
const Recruitment = lazyPage(() =>
  import("./pages/Recruitment").then(module => ({ default: module.Recruitment }))
);
const ApplicationDetail = lazyPage(() =>
  import("./pages/Recruitment").then(module => ({ default: module.ApplicationDetail }))
);
const InvitationDetail = lazyPage(() =>
  import("./pages/Recruitment").then(module => ({ default: module.InvitationDetail }))
);
const OfferDetail = lazyPage(() =>
  import("./pages/Recruitment").then(module => ({ default: module.OfferDetail }))
);
const Manage = lazyPage(() =>
  import("./pages/Manage").then(module => ({ default: module.Manage }))
);
const ProjectPresskit = lazyPage(() =>
  import("./pages/ProjectPresskit").then(module => ({ default: module.ProjectPresskit }))
);
const WorkHub = lazyPage(() =>
  import("./pages/WorkHub").then(module => ({ default: module.WorkHub }))
);
const ProjectEditor = lazyPage(() =>
  import("./pages/ProjectEditor").then(module => ({ default: module.ProjectEditor }))
);
const CourseEditor = lazyPage(() =>
  import("./courses/CourseEditor").then(module => ({ default: module.CourseEditor }))
);
const CourseDashboard = lazyPage(() =>
  import("./courses/CourseDashboard").then(module => ({ default: module.CourseDashboard }))
);
const MarketplaceStudio = lazyPage(() =>
  import("./pages/MarketplaceStudio").then(module => ({ default: module.MarketplaceStudio }))
);
const MarketplaceEditor = lazyPage(() =>
  import("./pages/MarketplaceEditor").then(module => ({ default: module.MarketplaceEditor }))
);
const MarketplaceLibrary = lazyPage(() =>
  import("./pages/MarketplaceLibrary").then(module => ({ default: module.MarketplaceLibrary }))
);
const MarketplaceSupport = lazyPage(() =>
  import("./pages/MarketplaceSupport").then(module => ({ default: module.MarketplaceSupport }))
);
const MembershipAnalytics = lazyPage(() =>
  import("./pages/MembershipWorkspace").then(module => ({ default: module.MembershipAnalytics }))
);
const MyFiles = lazyPage(() =>
  import("./files/MyFiles").then(module => ({ default: module.MyFiles }))
);
const PortfolioWizard = lazyPage(() =>
  import("./pages/PortfolioWizard").then(module => ({ default: module.PortfolioWizard }))
);
const CourseCatalog = lazyPage(() =>
  import("./courses/CourseCatalog").then(module => ({ default: module.CourseCatalog }))
);
const CourseLibrary = lazyPage(() =>
  import("./courses/CourseCatalog").then(module => ({ default: module.CourseLibrary }))
);
const LearningHome = lazyPage(() =>
  import("./courses/CourseCatalog").then(module => ({ default: module.LearningHome }))
);
const CourseOverview = lazyPage(() =>
  import("./courses/CourseOverview").then(module => ({ default: module.CourseOverview }))
);
const CourseReader = lazyPage(() =>
  import("./courses/CourseReader").then(module => ({ default: module.CourseReader }))
);
const FoundryConversation = lazyPage(() =>
  import("./pages/FoundryConversation").then(module => ({ default: module.FoundryConversation }))
);
const CollaborationHistory = lazyPage(() =>
  import("./pages/FoundryConversation").then(module => ({ default: module.CollaborationHistory }))
);
const CommunityEditor = lazyPage(() =>
  import("./pages/CommunityEditor").then(module => ({ default: module.CommunityEditor }))
);
const RecordDetail = lazyPage(() =>
  import("./pages/RecordDetail").then(module => ({ default: module.RecordDetail }))
);
const PublicPortfolio = lazyPage(() =>
  import("./pages/Portfolio").then(module => ({ default: module.PublicPortfolio }))
);
const Publishing = lazyPage(() =>
  import("./pages/Portfolio").then(module => ({ default: module.Publishing }))
);
const Marketplace = lazyPage(() =>
  import("./pages/Marketplace").then(module => ({ default: module.Marketplace }))
);
const MarketplaceProduct = lazyPage(() =>
  import("./pages/MarketplaceProduct").then(module => ({ default: module.MarketplaceProduct }))
);
const MarketplaceStore = lazyPage(() =>
  import("./pages/MarketplaceStoreCart").then(module => ({ default: module.MarketplaceStore }))
);
const MarketplaceCart = lazyPage(() =>
  import("./pages/MarketplaceStoreCart").then(module => ({ default: module.MarketplaceCart }))
);
function RouteError() {
  const error = useRouteError();
  const [reloading] = React.useState(() => isChunkLoadError(error) && recoverFromStaleChunk());
  React.useEffect(() => {
    if (!reloading) reportBrowserEvent("page-error");
  }, [reloading]);
  if (reloading) return null;
  return (
    <div className="container narrow section content-stack">
      <h1>This Page Couldn't Load</h1>
      <p role="alert">
        Something interrupted this page. Changes already saved will remain available. Reload to try
        again, or return home.
      </p>
      <div className="actions">
        <button className="button" onClick={() => window.location.reload()}>
          Reload This Page
        </button>
        <Link className="text-link" to="/">
          Return Home
        </Link>
      </div>
    </div>
  );
}
let initialPublicSnapshot = readPublicSnapshot();
function NavigationTelemetry() {
  const location = useLocation(),
    { data, appLoading } = useApp();
  React.useEffect(() => {
    if (!appLoading) reportBrowserEvent("view");
  }, [location.pathname, data.session.profileId, appLoading]);
  return null;
}
function ApplicationRoot() {
  const location = useLocation();
  const application = resolveApplication(location.pathname, location.search);
  // Workspace overlays inherit Alloy appearance from its persistent shell.
  // Authentication keeps its application-level host.
  const alloyWorkspace =
    application === "alloy" &&
    !/^\/(?:sign-in|register|verify-email|forgot-password|reset-password)(?:\/|$)/.test(
      location.pathname
    );
  const presentation = React.useRef(initialPublicSnapshot),
    initialApplication = React.useRef(application);
  if (application !== initialApplication.current) presentation.current = undefined;
  React.useEffect(() => {
    initialPublicSnapshot = undefined;
  }, []);
  return (
    <AppProvider application={application} publicSnapshot={presentation.current}>
      {/* Alloy publishes its own count while it is open (AlloyApp's provider). */}
      {application === "foundry" && <FoundryAlloyUnread />}
      <NavigationTelemetry />
      <UploadSessionGuard />
      <Outlet />
      {!alloyWorkspace && (
        <>
          <UsageLimitNotice />
          <UploadManagerHost />
        </>
      )}
      <DebugPanelMount />
    </AppProvider>
  );
}
const routes: RouteObject[] = [
  {
    element: <ApplicationRoot />,
    errorElement: <RouteError />,
    children: [
      // Foundry Live surfaces (Watch, Video, Creator Channels, Code with Me, Showdowns, Build Together, Series, Sprints).
      { path: "creator", element: <CreatorHubPage />, errorElement: <RouteError /> },
      { path: "watch", element: <CreatorHubPage />, errorElement: <RouteError /> },
      { path: "watch/:id", element: <WatchVideoPage />, errorElement: <RouteError /> },
      { path: "channel/:handle", element: <CreatorChannelPage />, errorElement: <RouteError /> },
      { path: "live", element: <CreatorStreamDirectoryPage />, errorElement: <RouteError /> },
      { path: "live/:slug", element: <CreatorStreamDetailPage />, errorElement: <RouteError /> },
      {
        path: "build-together",
        element: BUILD_TOGETHER_ENABLED ? <BuildTogetherDirectoryPage /> : <Navigate to="/creator" replace />,
        errorElement: <RouteError />
      },
      {
        path: "build-together/:slug",
        element: BUILD_TOGETHER_ENABLED ? <BuildTogetherDetailPage /> : <Navigate to="/creator" replace />,
        errorElement: <RouteError />
      },
      { path: "showdowns", element: <ShowdownDirectoryPage />, errorElement: <RouteError /> },
      { path: "showdowns/:slug", element: <ShowdownArenaDetailPage />, errorElement: <RouteError /> },
      { path: "series", element: <EpisodicSeriesDirectoryPage />, errorElement: <RouteError /> },
      { path: "series/:slug", element: <EpisodicSeriesDetailPage />, errorElement: <RouteError /> },
      { path: "sprints", element: <MicroSprintDirectoryPage />, errorElement: <RouteError /> },
      { path: "sprints/:slug", element: <MicroSprintDetailPage />, errorElement: <RouteError /> },
      {
        element: <Layout />,
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Home /> },
          { path: "discover", element: <DiscoverPage /> },
          { path: "alloy/*", element: <AlloyRoute embedded />, errorElement: <RouteError /> },
          { path: "glint/*", element: <GlintRoute embedded />, errorElement: <RouteError /> },
          { path: "news", element: <Navigate replace to="/blog" /> },
          { path: "blog", element: <BlogIndex /> },
          { path: "blog/:slug", element: <BlogPost /> },
          { path: "projects", element: <Discovery /> },
          { path: "testing", element: <TestingDirectory /> },
          {
            path: "testing/new",
            element: (
              <RequireSession>
                <TestingCreate />
              </RequireSession>
            )
          },
          { path: "testing/me", element: <Navigate replace to="/workspace/testing" /> },
          {
            path: "testing/claims/:claimId",
            element: (
              <RequireSession>
                <TestingClaimWorkbench />
              </RequireSession>
            )
          },
          {
            path: "testing/manage/:id",
            element: (
              <RequireSession>
                <TestingManage />
              </RequireSession>
            )
          },
          { path: "testing/:id", element: <TestingDetail /> },
          { path: "playtest/compare/:idA/:idB", element: <PlaytestComparePage /> },
          { path: "playtest/:id", element: <PlaytestReportPage /> },
          { path: "people", element: <Discovery people /> },
          { path: "marketplace/seller-agreement", element: <SellerAgreement /> },
          { path: "oauth/consent/:uid", element: <OAuthConsent /> },
          { path: "projects/new", errorElement: <RouteError />, element: <ProjectEditor /> },
          {
            path: "projects/:projectId/edit",
            errorElement: <RouteError />,
            element: <ProjectEditor />
          },
          { path: "projects/:projectId", element: <ProjectDetail /> },
          { path: "projects/:projectId/presskit", element: <ProjectPresskit /> },
          { path: "projects/:projectId/roles/:roleId", element: <RoleDetail /> },
          { path: "people/:personId", element: <PersonDetail /> },
          { path: "learning", element: <LearningHome /> },
          { path: "learning/courses", element: <CourseCatalog /> },
          { path: "learning/courses/:courseId", element: <CourseOverview /> },
          { path: "learning/courses/:courseId/lessons/:lessonId", element: <CourseReader /> },
          { path: "learning/courses/:courseId/tests/:testId", element: <CourseReader test /> },
          { path: "learning/resources", element: <Navigate replace to="/marketplace" /> },
          { path: "learning/sessions", element: <Navigate replace to="/learning/courses" /> },
          { path: "learning/sessions/*", element: <Navigate replace to="/learning/courses" /> },
          { path: "learning/challenges", element: <Navigate replace to="/learning/courses" /> },
          { path: "learning/challenges/*", element: <Navigate replace to="/learning/courses" /> },
          { path: "learning/solutions/*", element: <Navigate replace to="/learning/courses" /> },
          { path: "learning/sprints", element: <GlintJamsRedirect /> },
          { path: "learning/sprints/*", element: <GlintJamsRedirect /> },
          { path: "learning/resources/:id", element: <RecordDetail kind="resources" /> },
          { path: "learning/submissions/:id", element: <RecordDetail kind="submissions" /> },
          { path: "learning/tools", element: <Navigate replace to="/learning/courses" /> },
          { path: "marketplace", element: <Marketplace /> },
          { path: "marketplace/sell", element: <StartSelling /> },
          {
            path: "marketplace/products/:id",
            errorElement: <RouteError />,
            element: <MarketplaceProduct />
          },
          { path: "stores/:id", element: <MarketplaceStore /> },
          {
            path: "marketplace/cart",
            element: (
              <RequireSession>
                <MarketplaceCart />
              </RequireSession>
            )
          },
          {
            path: "workspace/marketplace/products/:id/preview",
            element: (
              <RequireSession>
                <MarketplaceProduct preview />
              </RequireSession>
            )
          },
          { path: "learning/start/:path", element: <LearningStart /> },
          ...Object.entries(HELP_MOVES).map(([from, to]) => ({ path: from.slice(1), element: <MovedToHelp to={to} /> })),
          { path: "learning/:id", element: <LegacyLearningRecord /> },
          { path: "products/:id", element: <LegacyProduct /> },
          { path: "community/:kind/:id", element: <ExistingCommunityRoute /> },
          { path: "portfolio/:personId", element: <PublicPortfolio /> },
          { path: "card/:token", element: <BusinessCardPage /> },
          { path: "business-card", element: <BusinessCardStudio /> },
          { path: "try/business-card", element: <Navigate replace to="/business-card" /> },
          { path: "try/package-xray", element: <GuestPackageXRay /> },
          { path: "try/github-import", element: <GuestGithubImport /> },
          { path: "try/resume", element: <GuestResumeBuilder /> },
          { path: "mcp", element: <McpQuickstart /> },
          { path: "compare", element: <ComparePage /> },
          { path: "compare/:slug", element: <ComparePage /> },
          { path: "links/:slug", element: <PublicLinkHub /> },
          { path: "review/:token", element: <PublicReviewPortal /> },
          { path: "jams", element: <GlintJamsRedirect /> },
          { path: "jams/:slug", element: <GlintJamsRedirect /> },
          { path: "pricing", element: <Pricing /> },
          { path: "roadmap", element: <Roadmap /> },
          { path: "receipts/:receiptId", element: <ReceiptVerification /> },
          ...[
            "about",
            "biometric-data-policy",
            "guidelines",
            "terms",
            "privacy",
            "commercial-access-agreement"
          ].map(page => ({ path: page, element: <Information page={page} /> })),
          { path: "help", element: <HelpHome /> },
          { path: "help/:section", element: <HelpSectionPage /> },
          { path: "help/:section/:slug", element: <HelpArticlePage /> },
          { path: "sign-in", element: <Authentication /> },
          { path: "sign-in/mfa", element: <MfaChallenge /> },
          { path: "register", element: <Authentication register /> },
          { path: "sign-up", element: <SignUpRedirect /> },
          { path: "verify-email", element: <EmailVerification /> },
          { path: "forgot-password", element: <PasswordRecovery /> },
          { path: "reset-password", element: <PasswordRecovery reset /> },
          { path: "welcome", element: <WelcomeRoute /> },
          {
            path: "workspace",
            element: <WorkspaceLayout />,
            children: [
              { index: true, element: <WorkspaceOverview /> },
              { path: "channel", element: <WorkspaceChannelPage /> },
              { path: "commercial-onboarding", element: <CommercialOnboardingPage /> },
              { path: "projects", element: <WorkspaceProjects /> },
              { path: "testing", element: <WorkspaceTesting /> },
              { path: "recruitment", element: <Recruitment /> },
              { path: "shortlists", element: <Navigate replace to="/workspace/saved" /> },
              { path: "recruitment/conversations/:id", element: <FoundryConversation /> },
              { path: "collaboration-history", element: <CollaborationHistory /> },
              {
                path: "applications/:applicationId",
                element: <ApplicationDetail />
              },
              { path: "invitations/:invitationId", element: <InvitationDetail /> },
              { path: "offers/:offerId", element: <OfferDetail /> },
              { path: "saved", element: <Saved /> },
              {
                path: "following",
                element: <Navigate replace to="/workspace/saved?tab=following" />
              },
              {
                path: "searches",
                element: <Navigate replace to="/workspace/saved?tab=searches" />
              },
              { path: "updates", element: <Following /> },
              { path: "notifications", element: <Notifications /> },
              { path: "files", element: <MyFiles /> },
              {
                element: <AccountLayout />,
                children: [
                  { path: "profile", element: <ProfileSettings /> },
                  { path: "settings", element: <UnifiedSettingsPage /> },
                  { path: "business-card", element: <Navigate replace to="/business-card" /> },
                  { path: "account", element: <UnifiedSettingsPage initialSection="account" /> },
                  { path: "agreements", element: <UnifiedSettingsPage initialSection="privacy" /> },
                  { path: "privacy", element: <UnifiedSettingsPage initialSection="privacy" /> },
                  { path: "security", element: <UnifiedSettingsPage initialSection="security" /> },
                  {
                    path: "notifications/preferences",
                    element: <UnifiedSettingsPage initialSection="notifications" />
                  },
                  { path: "billing", element: <UnifiedSettingsPage initialSection="billing" /> },
                  { path: "agents", element: <UnifiedSettingsPage initialSection="agents" /> },
                  { path: "publishing", element: <Publishing /> },
                  { path: "link-hub", element: <PresenceLinkHub /> },
                  { path: "proposals", element: <Navigate replace to="/workspace/publishing" /> },
                  { path: "portfolio/:id", element: <PortfolioWizard /> }
                ]
              },
              { path: "learning", element: <WorkHub /> },
              { path: "learning/courses", element: <CourseLibrary /> },
              { path: "courses", element: <Navigate replace to="/workspace/store?tab=courses" /> },
              {
                path: "courses/:courseId/dashboard",
                errorElement: <RouteError />,
                element: <CourseDashboard />
              },
              {
                path: "courses/:courseId/edit",
                errorElement: <RouteError />,
                element: <CourseEditor />
              },
              { path: "courses/:courseId/preview", element: <CourseOverview preview /> },
              {
                path: "courses/:courseId/preview/lessons/:lessonId",
                element: <CourseReader preview />
              },
              {
                path: "courses/:courseId/preview/tests/:testId",
                element: <CourseReader preview test />
              },
              { path: "creator", element: <WorkHub creator /> },
              { path: "store", errorElement: <RouteError />, element: <MarketplaceStudio /> },
              { path: "storefront", errorElement: <RouteError />, element: <MarketplaceStudio /> },
              {
                path: "marketplace/products/:id",
                errorElement: <RouteError />,
                element: <MarketplaceEditor />
              },
              { path: "library", errorElement: <RouteError />, element: <MarketplaceLibrary /> },
              {
                path: "marketplace-support",
                errorElement: <RouteError />,
                element: <MarketplaceSupport />
              },
              { path: "editor/:kind/:id", element: <ExistingEditorRoute /> },
              { path: "compare", element: <Navigate replace to="/workspace/saved" /> },
              { path: "analytics", element: <MembershipAnalytics /> }
            ]
          },
          { path: "manage/:projectId/:tab?", element: <Manage /> },
          { path: "*", element: <PageNotFound /> }
        ]
      }
    ]
  }
];
const accountRoutes: RouteObject[] = [
  { path: "sign-in", element: <Authentication /> },
  { path: "sign-in/mfa", element: <MfaChallenge /> },
  { path: "register", element: <Authentication register /> },
  { path: "sign-up", element: <SignUpRedirect /> },
  { path: "verify-email", element: <EmailVerification /> },
  { path: "forgot-password", element: <PasswordRecovery /> },
  { path: "reset-password", element: <PasswordRecovery reset /> }
];
const hostRoutes: RouteObject[] = isGlintHostname(window.location.hostname)
  ? [{ element: <ApplicationRoot />, errorElement: <RouteError />, children: [{ path: "*", element: <GlintRoute /> }] }]
  : isAlloyHostname(window.location.hostname)
  ? [
      {
        element: <ApplicationRoot />,
        errorElement: <RouteError />,
        children: [
          { element: <Layout />, children: accountRoutes },
          { path: "*", element: <AlloyRoute /> }
        ]
      }
    ]
    : routes;
const router = createBrowserRouter([
  {
    path: "/identity/complete",
    element: (
      <React.Suspense fallback={<ContentLoading variant="page" label="Opening identity…" />}>
        <IdentityComplete />
      </React.Suspense>
    ),
    errorElement: <RouteError />
  },
  ...hostRoutes
]);
registerPrefetchRoutes(router.routes);
let brandedLocation: string | undefined;
const applyBranding = (pathname: string, search: string) => {
  const application = resolveApplication(pathname, search);
  const pageTitle = onPlay(pathname) ? "Glint" : brandedTitle(foundryPageLabel(pathname, search));
  const identity = `${application}:${pathname}:${pageTitle}`;
  if (brandedLocation === identity) return;
  const initial =
    brandedLocation === undefined &&
    document.querySelector("title")?.getAttribute("data-foundry-path") === pathname &&
    !document.title.startsWith("Page Not Found");
  brandedLocation = identity;
  (
    window as Window & {
      applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
    }
  ).applyApplicationBranding?.(
    application === "alloy" ? "/alloy/messages" : pathname,
    document,
    initial ? undefined : pageTitle
  );
};
applyBranding(router.state.location.pathname, router.state.location.search);
// Clarity records only pages on the public list: it stops before any other page renders and resumes on the next public one.
const reportAnalyticsPage = (pathname: string) => window.foundryAnalytics?.route(publicIndexCandidate(pathname));
reportAnalyticsPage(router.state.location.pathname);
router.subscribe(state => {
  applyBranding(state.location.pathname, state.location.search);
  reportAnalyticsPage(state.location.pathname);
});

installHeaderSwitchState();
installKeyboardFocus();
startTheme();
try {
  sessionStorage.removeItem("email-sign-in-offer:foundry");
  sessionStorage.removeItem("email-sign-in-offer:alloy");
} catch {
  /* Optional browser storage is not required. */
}
const root = document.getElementById("root");
if (!root) throw new Error("Foundry could not find its application root.");
const applicationTree = (
  <React.StrictMode>
    {!isFoundryHost(window.location.hostname) ? (
      <React.Suspense fallback={<ContentLoading variant="page" label="Opening portfolio…" />}>
        <CustomPortfolio />
      </React.Suspense>
    ) : (
      <RouterProvider router={router} />
    )}
  </React.StrictMode>
);

function InitialPublicPresentation({ snapshot, Document }: { snapshot: PublicSnapshot; Document: (props: { snapshot: PublicSnapshot; apiBase: string }) => React.ReactNode }) {
  const [interactive, setInteractive] = React.useState(false);
  React.useEffect(() => {
    installAutocompletePolicy();
    setInteractive(true);
  }, []);
  return interactive ? applicationTree : <Document snapshot={snapshot} apiBase={snapshot.apiBase || API_ROOT} />;
}
if (initialPublicSnapshot && isFoundryHost(window.location.hostname)) {
  const snapshot = initialPublicSnapshot;
  // The server HTML stays on screen while only the matched page's code loads for hydration.
  void Promise.all([
    import("../worker/PublicDocument"),
    import("./app/publicPages").then(pages => pages.loadPublicPage(snapshot.location)),
    snapshot.location.split("?")[0] === "/" ? home.preload() : undefined
  ]).then(
    ([{ PublicPageDocument }]) =>
      ReactDOM.hydrateRoot(root, <InitialPublicPresentation snapshot={snapshot} Document={PublicPageDocument} />),
    // A page file that cannot load (a dropped connection, a tab older than a deploy) must not
    // leave the server's page unresponsive: start the application normally instead.
    () => {
      installAutocompletePolicy();
      ReactDOM.createRoot(root).render(applicationTree);
    }
  );
} else {
  installAutocompletePolicy();
  ReactDOM.createRoot(root).render(applicationTree);
}
