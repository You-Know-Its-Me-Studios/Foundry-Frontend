import { installAutocompletePolicy } from "./app/autocomplete";
import { reportBrowserEvent, installErrorReporting } from "./app/launchTelemetry";
import { Agreements } from "./pages/Agreements";
import { IdentityComplete } from "./pages/IdentityComplete";
import { isAlloyHostname, isAdminHostname, alloyPath } from "./domain/origins";
import { AdminShell, AdminAuthShell } from "./prelaunch/AdminShell";
import type { RouteObject } from "react-router-dom";
import { Shortlists, Templates, MembershipAnalytics } from "./pages/MembershipWorkspace";
import { FoundryConversation, CollaborationHistory } from "./pages/FoundryConversation";
import { resolveApplication } from "./domain/application";
import { UsageLimitNotice } from "./usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "./uploads/UploadManager";
import { MyFiles } from "./files/MyFiles";
import { News } from "./pages/News";
import { Security, MfaChallenge } from "./pages/Security";
import { PortfolioWizard } from "./pages/PortfolioWizard";
import { ManageFollowing } from "./pages/Following";
import { SavedSearchList } from "./components/SavedSearches";
import { LearningStart } from "./pages/BeginLearning";
import { NotificationPreferences } from "./pages/NotificationPreferences";
import { StartSelling } from "./pages/StartSelling";
import React from "react";
import { brandedTitle, foundryPageLabel } from "./domain/page-title";
import { AlloyApp, AlloyUnreadBridge } from "./alloy/AlloyApp";
import { ALLOY_PRODUCTION_URL } from "./alloy/navigation";
import { isFoundryHost } from "./domain/site-hosts";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, useRouteError, Outlet, useParams, useLocation, useMatch } from "react-router-dom";
import { Link, Navigate } from "./components/ApplicationNavigation";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-500.css";
import "./fonts.css";
import "./styles/tailwind.css";
import "./styles.css";
import "./account-refinements.css";
import "./expansion.css";
import "./live.css";
import { AppProvider, useApp } from "./app/state";
import { readPublicSnapshot } from "./app/publicSnapshot";
import { installInputModality } from "./app/inputModality";
import { Layout, WorkspaceLayout } from "./app/Layout";
import { AccountLayout } from "./app/AccountLayout";
import { Home } from "./pages/Home";
import { Discovery } from "./pages/Discovery";
import { ProjectDetail, RoleDetail, PersonDetail } from "./pages/Details";
import { Information, Help } from "./pages/Information";
import { SignIn as DemoSignIn, Onboarding, Preview } from "./pages/Account";
import {
  Dashboard,
  WorkspaceProjects,
  Saved,
  Following,
  Notifications,
  Settings,
} from "./pages/Workspace";
import {
  Recruitment,
  ApplicationDetail,
  InvitationDetail,
  OfferDetail,
} from "./pages/Recruitment";

import { Manage, Moderation } from "./pages/Manage";
import { Unavailable, RequireSession } from "./components/ui";
import { Learning } from "./pages/Learning";
import { CourseCatalog, CourseLibrary, LearningHome } from "./courses/CourseCatalog";
import { CourseOverview } from "./courses/CourseOverview";
import { CourseReader } from "./courses/CourseReader";




import { OnboardingGate } from "./onboarding/Gate";
import { RequiredOnboarding } from "./onboarding/Onboarding";
import { Pricing } from "./pages/Pricing";
import { Billing } from "./pages/Billing";
import { WorkHub } from "./pages/WorkHub";
import { CommunityEditor } from "./pages/CommunityEditor";
import { CommunityDetail } from "./pages/CommunityDetail";
import { PublicPortfolio, Publishing } from "./pages/Portfolio";
import { CustomPortfolio } from "./pages/CustomPortfolio";

import {
  OpportunityComparison,
} from "./pages/OpportunityComparison";
import {
  Authentication,
  EmailVerification,
  PasswordRecovery,
  AccountSettings,
} from "./pages/Authentication";
import { isDemoMode } from "./services/api";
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
import { SellerAgreement } from "./pages/SellerAgreement";
import "./mobile.css";
import "./operational.css";
import "./foundry-theme.css";
import "./alloy/theme.css";
import "./foundry-layout.css";
installErrorReporting();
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
  return <AlloyApp />;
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
    <CommunityEditor />
  );
}
// Independently entered working tools retain the shared shell and resource owner.
const ProjectEditor = React.lazy(() => import("./pages/ProjectEditor").then(module => ({ default: module.ProjectEditor })));
const CourseEditor = React.lazy(() => import("./courses/CourseEditor").then(module => ({ default: module.CourseEditor })));
const CourseManage = React.lazy(() => import("./courses/CourseManage").then(module => ({ default: module.CourseManage })));
const CourseDashboard = React.lazy(() => import("./courses/CourseDashboard").then(module => ({ default: module.CourseDashboard })));
const CourseModeration = React.lazy(() => import("./courses/CourseModeration").then(module => ({ default: module.CourseModeration })));
const StatusAdministration = React.lazy(() => import("./prelaunch/StatusAdministration").then(module => ({ default: module.StatusAdministration })));
const Administration = React.lazy(() => import("./pages/Administration").then(module => ({ default: module.Administration })));
const MarketplaceStudio = React.lazy(() => import("./pages/MarketplaceStudio").then(module => ({ default: module.MarketplaceStudio })));
const MarketplaceEditor = React.lazy(() => import("./pages/MarketplaceStudio").then(module => ({ default: module.MarketplaceEditor })));
const MarketplaceLibrary = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceLibrary })));
const MarketplaceSupport = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceSupport })));
const MarketplaceAdministration = React.lazy(() => import("./pages/MarketplaceWorkspace").then(module => ({ default: module.MarketplaceAdministration })));
function DeferredView({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={<div className="data-state data-state-section" role="status">Loading page controls�</div>}>{children}</React.Suspense>;
}

function RouteError() {
  useRouteError();
  React.useEffect(() => reportBrowserEvent("page-error"), []);
  return (
    <div className="container narrow section content-stack">
      <h1>This View Couldn't Open</h1>
      <p role="alert">
        Something interrupted this page. Changes already saved will remain available. Reload to try again, or return home.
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
  const location = useLocation(), { data, appLoading } = useApp();
  React.useEffect(() => { if (!appLoading) reportBrowserEvent("view"); }, [location.pathname, data.session.profileId, appLoading]);
  return null;
}
function ApplicationRoot() {
  const location = useLocation();
  const application = resolveApplication(location.pathname, location.search);
  // Workspace overlays inherit Alloy appearance from its persistent shell.
  // Authentication and onboarding keep their application-level hosts.
  const alloyRoute = useMatch("/alloy/*"), alloyOnboarding = useMatch("/alloy/onboarding");
  const alloyWorkspace = application === "alloy" && !alloyOnboarding && location.pathname !== "/onboarding" && !/^\/(?:sign-in|register|verify-email|forgot-password|reset-password)(?:\/|$)/.test(location.pathname);
  const presentation = React.useRef(initialPublicSnapshot), initialApplication = React.useRef(application);
  if (application !== initialApplication.current) presentation.current = undefined;
  React.useEffect(() => { initialPublicSnapshot = undefined; }, []);
  return <AppProvider key={application} application={application} publicSnapshot={presentation.current}><AlloyUnreadBridge><NavigationTelemetry /><UploadSessionGuard /><Outlet />{!alloyWorkspace && <><UsageLimitNotice /><UploadManagerHost /></>}</AlloyUnreadBridge></AppProvider>;
}
const routes: RouteObject[] = [{ element: <ApplicationRoot />, errorElement: <RouteError />, children: [
  { path: "alloy/onboarding", element: <OnboardingGate><Layout /></OnboardingGate>, children: [{ index: true, element: <RequiredOnboarding /> }] },
  { path: "alloy/*", element: <OnboardingGate><AlloyRoute /></OnboardingGate>, errorElement: <RouteError /> },
  {
    element: <OnboardingGate><Layout /></OnboardingGate>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "news", element: <News /> },
      { path: "projects", element: <Discovery /> },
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
          { index: true, element: <Dashboard /> },
          { path: "projects", element: <WorkspaceProjects /> },
          { path: "recruitment", element: <Recruitment /> },
          { path: "shortlists", element: <Shortlists /> },
          { path: "templates", element: <Templates /> },
          { path: "recruitment/conversations/:id", element: <FoundryConversation /> },
          { path: "collaboration-history", element: <CollaborationHistory /> },
          {
            path: "applications/:applicationId",
            element: <ApplicationDetail />,
          },
          { path: "invitations/:invitationId", element: <InvitationDetail /> },
          { path: "offers/:offerId", element: <OfferDetail /> },
          { path: "saved", element: <Saved /> },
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
          { path: "updates", element: <Following /> },
          { path: "notifications", element: <Notifications /> },
          { path: "files", element: <MyFiles /> },
          {
            element: <AccountLayout />,
            children: [
              { path: "settings", element: <Settings /> },
              { path: "account", element: <AccountSettings /> },
              { path: "agreements", element: <Agreements /> },
              { path: "security", element: <Security /> },
              {
                path: "notifications/preferences",
                element: <NotificationPreferences />,
              },
              { path: "billing", element: <Billing /> },
              { path: "publishing", element: <Publishing /> },
              { path: "portfolio/:id", element: <PortfolioWizard /> },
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
          { path: "analytics", element: <MembershipAnalytics /> },
        ],
      },
      { path: "manage/:projectId/:tab?", element: <Manage /> },
      { path: "moderation", element: <Moderation /> },
      { path: "moderation/courses", errorElement: <RouteError />, element: <RequireSession><DeferredView><CourseModeration /></DeferredView></RequireSession> },
      { path: "moderation/courses/:courseId", errorElement: <RouteError />, element: <RequireSession><DeferredView><CourseModeration /></DeferredView></RequireSession> },
      { path: "*", element: <Unavailable /> },
    ],
  },
]}];
const accountRoutes: RouteObject[] = [
  { path: "sign-in", element: <SignIn /> }, { path: "sign-in/mfa", element: <MfaChallenge /> },
  { path: "register", element: <SignIn register /> }, { path: "verify-email", element: <EmailVerification /> },
  { path: "forgot-password", element: <PasswordRecovery /> }, { path: "reset-password", element: <PasswordRecovery reset /> },
];
const hostRoutes: RouteObject[] = isAlloyHostname(window.location.hostname) ? [{ element: <ApplicationRoot />, errorElement: <RouteError />, children: [
  { element: <Layout />, children: accountRoutes },
  { path: "onboarding", element: <OnboardingGate><Layout /></OnboardingGate>, children: [{ index: true, element: <RequiredOnboarding /> }] },
  { path: "*", element: <OnboardingGate><AlloyRoute /></OnboardingGate> },
] }] : isAdminHostname(window.location.hostname) ? [{ element: <ApplicationRoot />, errorElement: <RouteError />, children: [
  { element: <AdminAuthShell />, children: accountRoutes },
  { element: <AdminShell />, children: [
    { index: true, element: <DeferredView><Administration /></DeferredView> },
    { path: "marketplace", element: <DeferredView><MarketplaceAdministration /></DeferredView> },
    { path: "moderation", element: <Moderation /> },
    { path: "moderation/courses", element: <DeferredView><CourseModeration /></DeferredView> },
    { path: "moderation/courses/:courseId", element: <DeferredView><CourseModeration /></DeferredView> },
    { path: "status", element: <DeferredView><StatusAdministration /></DeferredView> },
    { path: "*", element: <Unavailable /> },
  ] },
] }] : routes;
const router = createBrowserRouter([{ path: "/identity/complete", element: <IdentityComplete />, errorElement: <RouteError /> }, ...hostRoutes]);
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
installAutocompletePolicy();
try { sessionStorage.removeItem("email-sign-in-offer:foundry"); sessionStorage.removeItem("email-sign-in-offer:alloy"); } catch { /* Optional browser storage is not required. */ }
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {!isFoundryHost(window.location.hostname) ? (
      <CustomPortfolio />
    ) : (
      <RouterProvider router={router} />
    )}
  </React.StrictMode>,
);
