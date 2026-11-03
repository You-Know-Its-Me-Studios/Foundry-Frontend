import { resolveApplication } from "./domain/application";
import { UsageLimitNotice } from "./usage/UsageLimitNotice";
import { UploadManagerHost } from "./uploads/UploadManager";
import { MyFiles } from "./files/MyFiles";
import { News } from "./pages/News";
import { Security, MfaChallenge } from "./pages/Security";
import { PortfolioWizard } from "./pages/PortfolioWizard";
import { ManageFollowing } from "./pages/Following";
import { SavedSearchList } from "./components/SavedSearches";
import { LearningStart } from "./pages/BeginLearning";
import { NotificationPreferences } from "./pages/NotificationPreferences";
import { StartSelling } from "./pages/MarketplaceStudio";
import React from "react";
import { AlloyApp, AlloyUnreadBridge } from "./alloy/AlloyApp";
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
} from "react-router-dom";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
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
import { ProjectEditor } from "./pages/ProjectEditor";
import { Manage, Moderation } from "./pages/Manage";
import { Unavailable, RequireSession } from "./components/ui";
import { Learning } from "./pages/Learning";
import { CourseCatalog, CourseLibrary, LearningHome } from "./courses/CourseCatalog";
import { CourseOverview } from "./courses/CourseOverview";
import { CourseReader } from "./courses/CourseReader";
import { CourseEditor } from "./courses/CourseEditor";
import { CourseManage } from "./courses/CourseManage";
import { CourseDashboard } from "./courses/CourseDashboard";
import { CourseModeration } from "./courses/CourseModeration";
import { OnboardingGate } from "./onboarding/Gate";
import { RequiredOnboarding } from "./onboarding/Onboarding";
import { Pricing } from "./pages/Pricing";
import { Billing } from "./pages/Billing";
import { WorkHub } from "./pages/WorkHub";
import { CommunityEditor } from "./pages/CommunityEditor";
import { CommunityDetail } from "./pages/CommunityDetail";
import { PublicPortfolio, Publishing } from "./pages/Portfolio";
import { CustomPortfolio } from "./pages/CustomPortfolio";
import { CommercialDemo } from "./pages/CommercialDemo";
import { Administration } from "./pages/Administration";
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
import {
  MarketplaceStudio,
  MarketplaceEditor,
} from "./pages/MarketplaceStudio";
import {
  MarketplaceLibrary,
  MarketplaceSupport,
  MarketplaceAdministration,
} from "./pages/MarketplaceWorkspace";
import "./marketplace.css";
import "./journeys.css";
import "./news.css";
import "./shell.css";
import "./home.css";
import "./collections.css";
import "./components/notifications.css";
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
  const presentation = React.useRef(initialPublicSnapshot), initialApplication = React.useRef(application);
  if (application !== initialApplication.current) presentation.current = undefined;
  React.useEffect(() => { initialPublicSnapshot = undefined; }, []);
  return <AppProvider key={application} application={application} publicSnapshot={presentation.current}><AlloyUnreadBridge><Outlet /><UsageLimitNotice /><UploadManagerHost /></AlloyUnreadBridge></AppProvider>;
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
      { path: "people", element: <Discovery people /> },
      { path: "marketplace/seller-agreement", element: <SellerAgreement /> },
      { path: "projects/new", element: <ProjectEditor /> },
      { path: "projects/:projectId/edit", element: <ProjectEditor /> },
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
      { path: "marketplace/products/:id", element: <MarketplaceProduct /> },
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
        element: (
          <RequireSession>
            <Administration />
          </RequireSession>
        ),
      },
      {
        path: "administration/marketplace",
        element: (
          <RequireSession>
            <MarketplaceAdministration />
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
          { index: true, element: <Dashboard /> },
          { path: "projects", element: <WorkspaceProjects /> },
          { path: "recruitment", element: <Recruitment /> },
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
          { path: "courses/:courseId", element: <CourseManage /> },
          { path: "courses/:courseId/dashboard", element: <CourseDashboard /> },
          { path: "courses/:courseId/edit", element: <CourseEditor /> },
          { path: "courses/:courseId/preview", element: <CourseOverview preview /> },
          { path: "courses/:courseId/preview/lessons/:lessonId", element: <CourseReader preview /> },
          { path: "courses/:courseId/preview/tests/:testId", element: <CourseReader preview test /> },
          { path: "creator", element: <WorkHub creator /> },
          { path: "teams", element: <WorkHub section="teams" /> },
          { path: "storefront", element: <MarketplaceStudio /> },
          { path: "marketplace/products/:id", element: <MarketplaceEditor /> },
          { path: "library", element: <MarketplaceLibrary /> },
          { path: "marketplace-support", element: <MarketplaceSupport /> },
          { path: "editor/:kind/:id", element: <ExistingEditorRoute /> },
          { path: "compare", element: <OpportunityComparison /> },
          { path: "analytics", element: <EngagementAnalytics /> },
        ],
      },
      { path: "manage/:projectId/:tab?", element: <Manage /> },
      { path: "moderation", element: <Moderation /> },
      { path: "moderation/courses", element: <RequireSession><CourseModeration /></RequireSession> },
      { path: "moderation/courses/:courseId", element: <RequireSession><CourseModeration /></RequireSession> },
      { path: "*", element: <Unavailable /> },
    ],
  },
]}]);
const applyBranding = (pathname: string, search: string) => (window as Window & { applyApplicationBranding?: (path: string) => void }).applyApplicationBranding?.(resolveApplication(pathname, search) === "alloy" ? "/alloy" : pathname);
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
