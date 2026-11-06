import React from "react";
import { WorkReportsPage } from "./work/Reports";
import { ActivityPage } from "./work/Activity";
import { resolveApplication } from "./domain/application";
import { UsageLimitNotice } from "./usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "./uploads/UploadManager";
const MyFiles = React.lazy(() => import("./files/MyFiles").then(module => ({ default: module.MyFiles })));
import { News } from "./pages/News";
import { Security, MfaChallenge } from "./pages/Security";
const PortfolioWizard = React.lazy(() => import("./pages/PortfolioWizard").then(module => ({ default: module.PortfolioWizard })));
import { ManageFollowing } from "./pages/Following";
import { SavedSearchList } from "./components/SavedSearches";
import { LearningStart } from "./pages/BeginLearning";
import { NotificationPreferences } from "./pages/NotificationPreferences";
import { StartSelling } from "./pages/StartSelling";
import { brandedTitle, foundryPageLabel } from "./domain/page-title";
import { AlloyUnreadBridge } from "./alloy/state";
const AlloyApp = React.lazy(() => import("./alloy/AlloyApp").then(module => ({ default: module.AlloyApp })));
import { ALLOY_PRODUCTION_URL } from "./alloy/navigation";
import { isFoundryHost } from "./domain/site-hosts";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useRouteError,
  Link,
  Navigate,
  Outlet,
  useParams,
  useLocation,
  useMatch,
} from "react-router-dom";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-500.css";
import "./fonts.css";
import "./styles/tailwind.css";
import "./styles.css";
import "./expansion.css";
import "./live.css";
import { AppProvider } from "./app/state";
import { readPublicSnapshot } from "./app/publicSnapshot";
import { installInputModality } from "./app/inputModality";
import { Layout, WorkspaceLayout } from "./app/Layout";
import { AccountLayout } from "./app/AccountLayout";
import { Home } from "./pages/Home";
import { Discovery } from "./pages/Discovery";
import { ProjectDetail, RoleDetail, PersonDetail } from "./pages/Details";
import { Information, Help } from "./pages/Information";
import { SignIn as DemoSignIn, Onboarding, Preview } from "./pages/Account";
const Dashboard = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.Dashboard })));
const WorkspaceProjects = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.WorkspaceProjects })));
const Saved = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.Saved })));
const Following = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.Following })));
const Notifications = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.Notifications })));
const Settings = React.lazy(() => import("./pages/Workspace").then(module => ({ default: module.Settings })));
const Recruitment = React.lazy(() => import("./pages/Recruitment").then(module => ({ default: module.Recruitment })));
const ApplicationDetail = React.lazy(() => import("./pages/Recruitment").then(module => ({ default: module.ApplicationDetail })));
const InvitationDetail = React.lazy(() => import("./pages/Recruitment").then(module => ({ default: module.InvitationDetail })));
const OfferDetail = React.lazy(() => import("./pages/Recruitment").then(module => ({ default: module.OfferDetail })));

const Manage = React.lazy(() => import("./pages/Manage").then(module => ({ default: module.Manage })));
const Moderation = React.lazy(() => import("./pages/Manage").then(module => ({ default: module.Moderation })));
import { Unavailable, RequireSession } from "./components/ui";
import { Learning } from "./pages/Learning";
import { CourseCatalog, CourseLibrary, LearningHome } from "./courses/CourseCatalog";
import { CourseOverview } from "./courses/CourseOverview";
import { CourseReader } from "./courses/CourseReader";




import { OnboardingGate } from "./onboarding/Gate";
import { RequiredOnboarding } from "./onboarding/Onboarding";
import { Pricing } from "./pages/Pricing";
const Billing = React.lazy(() => import("./pages/Billing").then(module => ({ default: module.Billing })));
import { WorkHub } from "./pages/WorkHub";
import { ExploreWork, WorkPage } from "./work/Work";
import { ShareWork } from "./work/ShareWork";
import { MyWork } from "./work/MyWork";
import { WorkExamplePage } from "./work/Example";
const CommunityEditor = React.lazy(() => import("./pages/CommunityEditor").then(module => ({ default: module.CommunityEditor })));
import { CommunityDetail } from "./pages/CommunityDetail";
import { PublicPortfolio, Publishing } from "./pages/Portfolio";
import { CustomPortfolio } from "./pages/CustomPortfolio";
import { CommercialDemo } from "./pages/CommercialDemo";

import {
  OpportunityComparison,
  EngagementAnalytics,
} from "./pages/OpportunityComparison";
import { DemoIdentity } from "./pages/DemoIdentity";
import {
  Authentication,
  EmailVerification,
  PasswordRecovery,
  AccountSettings,
} from "./pages/Authentication";
import { isDemoMode, isDemoSite } from "./services/api";
import {
  Marketplace,
  MarketplaceProduct,
  MarketplaceStore,
  MarketplaceCart,
} from "./pages/Marketplace";


import "./marketplace.css";
import "./journeys.css";
import "./news.css";
import "./shell.css";
import "./home.css";
import "./collections.css";
import "./components/notifications.css";
import "./appearance.css";
import { MarketplaceDemo } from "./pages/MarketplaceDemo";
import { SellerAgreement } from "./pages/SellerAgreement";
import "./mobile.css";
import "./operational.css";
document.documentElement.dataset.experience = isDemoMode ? "demo" : "live";
function AlloyRoute() {
  React.useEffect(() => {
    if (isDemoMode) window.location.replace(ALLOY_PRODUCTION_URL);
  }, []);
  if (isDemoMode)
    return (
      <div className="alloy-app alloy-gate">
        <a href={ALLOY_PRODUCTION_URL}>Open Alloy on Foundry</a>
      </div>
    );
  return <React.Suspense fallback={<div className="work-page" role="status">Opening Alloy workspace…</div>}><AlloyApp /></React.Suspense>;
}
const SignIn = isDemoMode ? DemoSignIn : Authentication;
function LegacyProduct() {
  const { id } = useParams();
  return <Navigate replace to={`/marketplace/products/${id}`} />;
}
function ExistingCommunityRoute() {
  const { kind, id } = useParams();
  return kind === "products" ? (
    <Navigate replace to={`/marketplace/products/${id}`} />
  ) : kind === "partners" ? (
    <Navigate replace to="/marketplace?categories=tools-utilities" />
  ) : (
    <CommunityDetail />
  );
}
function ExistingEditorRoute() {
  const { kind, id } = useParams();
  if (kind === "reviews" && id === "new") return <Navigate replace to="/alloy/messages" />;
  if (kind === "portfolios")
    return <Navigate replace to={`/workspace/portfolio/${id}`} />;
  return kind === "products" ? (
    <Navigate replace to={`/workspace/marketplace/products/${id}`} />
  ) : kind === "partners" ? (
    <Navigate replace to="/marketplace" />
  ) : (
    <DeferredView><CommunityEditor /></DeferredView>
  );
}
// Independently entered working tools retain the shared shell and resource owner.
const ProjectEditor = React.lazy(() => import("./pages/ProjectEditor").then(module => ({ default: module.ProjectEditor })));
const CourseEditor = React.lazy(() => import("./courses/CourseEditor").then(module => ({ default: module.CourseEditor })));
const CourseManage = React.lazy(() => import("./courses/CourseManage").then(module => ({ default: module.CourseManage })));
const CourseDashboard = React.lazy(() => import("./courses/CourseDashboard").then(module => ({ default: module.CourseDashboard })));
const CourseModeration = React.lazy(() => import("./courses/CourseModeration").then(module => ({ default: module.CourseModeration })));
const Administration = React.lazy(() => import("./pages/Administration").then(module => ({ default: module.Administration })));
const MarketplaceStudio = React.lazy(() => import("./pages/MarketplaceStudio").then(module => ({ default: module.MarketplaceStudio })));
const MarketplaceEditor = React.lazy(() => import("./pages/MarketplaceStudio").then(module => ({ default: module.MarketplaceEditor })));
const MarketplaceLibrary = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceLibrary })));
const MarketplaceSupport = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceSupport })));
const MarketplaceAdministration = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceAdministration })));
function DeferredView({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={<div className="data-state data-state-section" role="status">Loading page controls…</div>}>{children}</React.Suspense>;
}

function RouteError() {
  const error = useRouteError();
  return (
    <div className="container narrow section content-stack">
      <h1>This View Couldn't Open</h1>
      <p role="alert">
        {error instanceof Error
          ? error.message
          : "An unexpected error interrupted the page."}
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
function ApplicationRoot() {
  const location = useLocation();
  const application = resolveApplication(location.pathname, location.search);
  // Workspace overlays inherit Alloy appearance from its persistent shell.
  // Authentication and onboarding keep their application-level hosts.
  const alloyRoute = useMatch("/alloy/*"), alloyOnboarding = useMatch("/alloy/onboarding");
  const alloyWorkspace = !!alloyRoute && !alloyOnboarding;
  const presentation = React.useRef(initialPublicSnapshot), initialApplication = React.useRef(application);
  if (application !== initialApplication.current) presentation.current = undefined;
  React.useEffect(() => { initialPublicSnapshot = undefined; }, []);
  return <AppProvider key={application} application={application} publicSnapshot={presentation.current}><AlloyUnreadBridge><UploadSessionGuard /><Outlet />{!alloyWorkspace && <><UsageLimitNotice /><UploadManagerHost /></>}</AlloyUnreadBridge></AppProvider>;
}
const router = createBrowserRouter([{ element: <ApplicationRoot />, errorElement: <RouteError />, children: [
  { path: "alloy/onboarding", element: <OnboardingGate><Layout /></OnboardingGate>, children: [{ index: true, element: <RequiredOnboarding /> }] },
  { path: "alloy/*", element: <OnboardingGate><AlloyRoute /></OnboardingGate>, errorElement: <RouteError /> },
  {
    element: <OnboardingGate><Layout /></OnboardingGate>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "news", element: <News /> },
      { path: "projects", element: <Discovery /> },
      { path: "explore", element: <ExploreWork /> },
      { path: "feedback", element: <ExploreWork feedback /> },
      { path: "share", element: <ShareWork /> },
      { path: "my-work", element: <MyWork /> },
      { path: "activity", element: <ActivityPage /> },
      { path: "work-reports", element: <WorkReportsPage /> },
      { path: "work-example", element: <WorkExamplePage /> },
      { path: "work/:workId", element: <WorkPage /> },
      { path: "opportunities", element: <Discovery /> },
      { path: "learn", element: <LearningHome /> },
      { path: "people", element: <Discovery people /> },
      { path: "marketplace/seller-agreement", element: <SellerAgreement /> },
      { path: "projects/new", errorElement: <RouteError />, element: <DeferredView><ProjectEditor /></DeferredView> },
      { path: "projects/:projectId/edit", errorElement: <RouteError />, element: <DeferredView><ProjectEditor /></DeferredView> },
      { path: "projects/:projectId", element: <ProjectDetail /> },
      { path: "projects/:projectId/roles/:roleId", element: <RoleDetail /> },
      { path: "people/:personId", element: <PersonDetail /> },
      { path: "learning", element: <LearningHome /> },
      { path: "learning/courses", element: <CourseCatalog /> },
      { path: "learning/courses/:courseId", element: <CourseOverview /> },
      { path: "learning/courses/:courseId/lessons/:lessonId", element: <CourseReader /> },
      { path: "learning/courses/:courseId/tests/:testId", element: <CourseReader test /> },
      { path: "learning/resources", element: <Learning /> },
      { path: "learning/sessions", element: <Learning kind="sessions" /> },
      { path: "learning/challenges", element: <Learning kind="sessions" challenges /> },
      {
        path: "learning/sessions/:id",
        element: <CommunityDetail kind="sessions" />,
      },
      { path: "learning/reviews", element: <Learning kind="reviews" /> },
      {
        path: "learning/tools",
        element: (
          <Navigate replace to="/marketplace?categories=tools-utilities" />
        ),
      },
      { path: "marketplace", element: <Marketplace /> },
      { path: "marketplace/sell", element: <StartSelling /> },
      { path: "marketplace/products/:id", errorElement: <RouteError />, element: <MarketplaceProduct /> },
      { path: "stores/:id", element: <MarketplaceStore /> },
      {
        path: "marketplace/cart",
        element: (
          <RequireSession>
            <MarketplaceCart />
          </RequireSession>
        ),
      },
      {
        path: "workspace/marketplace/products/:id/preview",
        element: (
          <RequireSession>
            <MarketplaceProduct preview />
          </RequireSession>
        ),
      },
      { path: "learning/start/:path", element: <LearningStart /> },
      { path: "learning/:id", element: <CommunityDetail kind="resources" /> },
      { path: "products/:id", element: <LegacyProduct /> },
      { path: "crews", element: <Learning kind="crews" /> },
      { path: "crews/:id", element: <CommunityDetail kind="crews" /> },
      { path: "community/:kind/:id", element: <ExistingCommunityRoute /> },
      { path: "portfolio/:personId", element: <PublicPortfolio /> },
      { path: "pricing", element: <Pricing /> },
      {
        path: "administration",
        errorElement: <RouteError />,
        element: (
          <RequireSession>
            <DeferredView><Administration /></DeferredView>
          </RequireSession>
        ),
      },
      {
        path: "administration/marketplace",
        errorElement: <RouteError />,
        element: (
          <RequireSession>
            <DeferredView><MarketplaceAdministration /></DeferredView>
          </RequireSession>
        ),
      },
      ...(isDemoSite
        ? [
            {
              path: "demo/marketplace-checkout/:id",
              element: (
                <RequireSession>
                  <MarketplaceDemo />
                </RequireSession>
              ),
            },
            {
              path: "demo/checkout/:id",
              element: <CommercialDemo page="checkout" />,
            },
            {
              path: "demo/billing-portal",
              element: <CommercialDemo page="portal" />,
            },
            {
              path: "demo/seller-onboarding",
              element: <CommercialDemo page="onboarding" />,
            },
            {
              path: "demo/seller-dashboard",
              element: <CommercialDemo page="seller" />,
            },
            {
              path: "demo/controls",
              element: <CommercialDemo page="controls" />,
            },
            {
              path: "demo/session-room/:id",
              element: <CommercialDemo page="meeting" />,
            },
            { path: "demo/identity/:provider", element: <DemoIdentity /> },
            { path: "demo/inbox", element: <DemoIdentity inbox /> },
          ]
        : []),
      ...[
        "how-it-works",
        "about",
        "guidelines",
        "terms",
        "privacy",
        "commercial-access-agreement",
      ].map((page) => ({ path: page, element: <Information page={page} /> })),
      { path: "help", element: <Help /> },
      { path: "sign-in", element: <SignIn /> },
      { path: "sign-in/mfa", element: <MfaChallenge /> },
      { path: "register", element: <SignIn register /> },
      { path: "onboarding", element: isDemoMode ? <Onboarding /> : <RequiredOnboarding /> },
      ...(isDemoMode ? [{ path: "preview", element: <Preview /> }] : []),
      { path: "verify-email", element: <EmailVerification /> },
      { path: "forgot-password", element: <PasswordRecovery /> },
      { path: "reset-password", element: <PasswordRecovery reset /> },
      {
        path: "workspace",
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <DeferredView><Dashboard /></DeferredView> },
          { path: "projects", element: <DeferredView><WorkspaceProjects /></DeferredView> },
          { path: "recruitment", element: <DeferredView><Recruitment /></DeferredView> },
          {
            path: "applications/:applicationId",
            element: <DeferredView><ApplicationDetail /></DeferredView>,
          },
          { path: "invitations/:invitationId", element: <DeferredView><InvitationDetail /></DeferredView> },
          { path: "offers/:offerId", element: <DeferredView><OfferDetail /></DeferredView> },
          { path: "saved", element: <DeferredView><Saved /></DeferredView> },
          { path: "following", element: <ManageFollowing /> },
          {
            path: "searches",
            element: (
              <div className="content-stack">
                <h1>Saved Searches & Alerts</h1>
                <SavedSearchList />
              </div>
            ),
          },
          { path: "updates", element: <DeferredView><Following /></DeferredView> },
          { path: "notifications", element: <DeferredView><Notifications /></DeferredView> },
          { path: "files", element: <DeferredView><MyFiles /></DeferredView> },
          {
            element: <AccountLayout />,
            children: [
              { path: "settings", element: <DeferredView><Settings /></DeferredView> },
              { path: "account", element: <AccountSettings /> },
              { path: "security", element: <Security /> },
              {
                path: "notifications/preferences",
                element: <NotificationPreferences />,
              },
              { path: "billing", element: <DeferredView><Billing /></DeferredView> },
              { path: "publishing", element: <Publishing /> },
              { path: "portfolio/:id", element: <DeferredView><PortfolioWizard /></DeferredView> },
            ],
          },
          { path: "learning", element: <WorkHub /> },
          { path: "learning/courses", element: <CourseLibrary /> },
          { path: "courses", element: <CourseCatalog mine /> },
          { path: "courses/:courseId", errorElement: <RouteError />, element: <DeferredView><CourseManage /></DeferredView> },
          { path: "courses/:courseId/dashboard", errorElement: <RouteError />, element: <DeferredView><CourseDashboard /></DeferredView> },
          { path: "courses/:courseId/edit", errorElement: <RouteError />, element: <DeferredView><CourseEditor /></DeferredView> },
          { path: "courses/:courseId/preview", element: <CourseOverview preview /> },
          { path: "courses/:courseId/preview/lessons/:lessonId", element: <CourseReader preview /> },
          { path: "courses/:courseId/preview/tests/:testId", element: <CourseReader preview test /> },
          { path: "creator", element: <WorkHub creator /> },
          { path: "teams", element: <WorkHub section="teams" /> },
          { path: "storefront", errorElement: <RouteError />, element: <DeferredView><MarketplaceStudio /></DeferredView> },
          { path: "marketplace/products/:id", errorElement: <RouteError />, element: <DeferredView><MarketplaceEditor /></DeferredView> },
          { path: "library", errorElement: <RouteError />, element: <DeferredView><MarketplaceLibrary /></DeferredView> },
          { path: "marketplace-support", errorElement: <RouteError />, element: <DeferredView><MarketplaceSupport /></DeferredView> },
          { path: "editor/:kind/:id", element: <ExistingEditorRoute /> },
          { path: "compare", element: <OpportunityComparison /> },
          { path: "analytics", element: <EngagementAnalytics /> },
        ],
      },
      { path: "manage/:projectId/:tab?", element: <DeferredView><Manage /></DeferredView> },
      { path: "moderation", element: <DeferredView><Moderation /></DeferredView> },
      { path: "moderation/courses", errorElement: <RouteError />, element: <RequireSession><DeferredView><CourseModeration /></DeferredView></RequireSession> },
      { path: "moderation/courses/:courseId", errorElement: <RouteError />, element: <RequireSession><DeferredView><CourseModeration /></DeferredView></RequireSession> },
      { path: "*", element: <Unavailable /> },
    ],
  },
]}]);
let brandedLocation: string | undefined;
const applyBranding = (pathname: string, search: string) => {
  const identity = pathname + search;
  if (brandedLocation === identity) return;
  const initial = brandedLocation === undefined && document.querySelector("title")?.getAttribute("data-foundry-path") === pathname;
  brandedLocation = identity;
  (window as Window & { applyApplicationBranding?: (path: string, target: Document, title?: string) => void }).applyApplicationBranding?.(resolveApplication(pathname, search) === "alloy" ? "/alloy" : pathname, document, initial ? undefined : brandedTitle(foundryPageLabel(pathname, search)));
};
applyBranding(router.state.location.pathname, router.state.location.search);
router.subscribe((state) => applyBranding(state.location.pathname, state.location.search));

installInputModality();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {!isFoundryHost(window.location.hostname) ? (
      <CustomPortfolio />
    ) : (
      <RouterProvider router={router} />
    )}
  </React.StrictMode>,
);
