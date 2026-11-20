import { installAutocompletePolicy } from "./app/autocomplete";
import { isAlloyHostname, isAdminHostname } from "./domain/origins";
import { AdminShell, AdminAuthShell } from "./prelaunch/AdminShell";
import type { RouteObject } from "react-router-dom";
import { resolveApplication } from "./domain/application";
import { UsageLimitNotice } from "./usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "./uploads/UploadManager";
import React from "react";
import { brandedTitle, foundryPageLabel } from "./domain/page-title";
import { AlloyUnreadBridge } from "./alloy/state";
import { ShellPending } from "./alloy/ShellPending";

import { isFoundryHost } from "./domain/site-hosts";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useRouteError,
  Outlet,
  useParams,
  useLocation,
  useMatch
} from "react-router-dom";
import { Link, Navigate } from "./components/ApplicationNavigation";
import "./fonts.css";
import "./styles/ui-primitives.css";
import "./styles.css";
import "./account-refinements.css";
import "./expansion.css";
import "./live.css";
import { AppProvider, useApp } from "./app/state";
import { readPublicSnapshot } from "./app/publicSnapshot";
import type { PublicSnapshot } from "./app/publicSnapshot";
import { PublicPageDocument } from "../worker/PublicDocument";
import { API_ROOT } from "./services/connection";
import { editorialGuides } from "./content/editorial-guides";
import { installInputModality } from "./app/inputModality";
import { installLineBoil } from "./app/lineBoil";
import { startTheme } from "./app/theme";
import { Layout, WorkspaceLayout } from "./app/Layout";
import { AccountLayout } from "./app/AccountLayout";
import { setSharedDestinationPreload } from "./app/sharedElements";
import { registerPrefetchRoutes } from "./app/routePrefetch";
import { Home } from "./pages/Home";
import { ContentLoading, Unavailable, RequireSession } from "./components/ui";

import { OnboardingGate } from "./onboarding/Gate";

import "./marketplace.css";
import "./journeys.css";
import "./news.css";
import "./shell.css";
import "./home.css";
import "./collections.css";
import "./components/notifications.css";
import "./mobile.css";
import "./operational.css";
import "./foundry-theme.css";
import "./alloy/theme.css";
import "./foundry-layout.css";
import "./theme-dark.css";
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
function LegacyAlloyRoute() {
  const { "*": section } = useParams();
  if (!section) return <Unavailable />;
  return (
    <OnboardingGate>
      <AlloyRoute />
    </OnboardingGate>
  );
}
function AlloyRoute() {
  return (
    <React.Suspense fallback={<ShellPending label="Opening Alloy…" />}>
      <AlloyApp />
    </React.Suspense>
  );
}
const Authentication = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.Authentication }))
);
const Agreements = lazyPage(() =>
  import("./pages/Agreements").then(module => ({ default: module.Agreements }))
);
const CommercialOnboardingPage = lazyPage(() =>
  import("./pages/CommercialOnboarding").then(module => ({ default: module.CommercialOnboardingPage }))
);
const EditorialGuide = lazyPage(() =>
  import("./pages/EditorialGuide").then(module => ({ default: module.EditorialGuide }))
);
const IdentityComplete = lazyPage(() =>
  import("./pages/IdentityComplete").then(module => ({ default: module.IdentityComplete }))
);
const Security = lazyPage(() =>
  import("./pages/Security").then(module => ({ default: module.Security }))
);
const MfaChallenge = lazyPage(() =>
  import("./pages/Security").then(module => ({ default: module.MfaChallenge }))
);
const LearningStart = lazyPage(() =>
  import("./pages/BeginLearning").then(module => ({ default: module.LearningStart }))
);
const NotificationPreferences = lazyPage(() =>
  import("./pages/NotificationPreferences").then(module => ({
    default: module.NotificationPreferences
  }))
);
const StartSelling = lazyPage(() =>
  import("./pages/StartSelling").then(module => ({ default: module.StartSelling }))
);
const CreatorInvitation = lazyPage(() =>
  import("./pages/CreatorInvitation").then(module => ({ default: module.CreatorInvitation }))
);
const Information = lazyPage(() =>
  import("./pages/Information").then(module => ({ default: module.Information }))
);
const Help = lazyPage(() =>
  import("./pages/Information").then(module => ({ default: module.Help }))
);
const RequiredOnboarding = lazyPage(() =>
  import("./onboarding/Onboarding").then(module => ({ default: module.RequiredOnboarding }))
);
const CustomPortfolio = lazyPage(() =>
  import("./pages/CustomPortfolio").then(module => ({ default: module.CustomPortfolio }))
);
const EmailVerification = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.EmailVerification }))
);
const PasswordRecovery = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.PasswordRecovery }))
);
const AccountSettings = lazyPage(() =>
  import("./pages/Authentication").then(module => ({ default: module.AccountSettings }))
);
const BusinessCardSettings = lazyPage(() =>
  import("./businessCard/BusinessCardSettings").then(module => ({ default: module.BusinessCardSettings }))
);
const BusinessCardPage = lazyPage(() =>
  import("./businessCard/BusinessCardPage").then(module => ({ default: module.BusinessCardPage }))
);
const SellerAgreement = lazyPage(() =>
  import("./pages/SellerAgreement").then(module => ({ default: module.SellerAgreement }))
);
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
  return Object.assign(React.lazy(once), { preload: once });
}
const AlloyApp = lazyPage(() =>
  import("./alloy/AlloyApp").then(module => ({ default: module.AlloyApp }))
);
const News = lazyPage(() => import("./pages/News").then(module => ({ default: module.News })));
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
// Result cards load the detail pages ahead of a click so their shared-element transition has a
// rendered page to morph into (src/app/sharedElements.ts).
const projectDetail = preloadable(() => import("./pages/Details").then(module => module.ProjectDetail));
const personDetail = preloadable(() => import("./pages/Details").then(module => module.PersonDetail));
setSharedDestinationPreload(() => Promise.all([projectDetail.preload(), personDetail.preload()]));
const ProjectDetail = projectDetail.Component;
const RoleDetail = lazyPage(() =>
  import("./pages/Details").then(module => ({ default: module.RoleDetail }))
);
const PersonDetail = personDetail.Component;
const Pricing = lazyPage(() =>
  import("./pages/Pricing").then(module => ({ default: module.Pricing }))
);
const OpportunityComparison = lazyPage(() =>
  import("./pages/OpportunityComparison").then(module => ({
    default: module.OpportunityComparison
  }))
);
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
  if (kind === "portfolios") return <Navigate replace to={`/workspace/portfolio/${id}`} />;
  return kind === "products" ? (
    <Navigate replace to={`/workspace/marketplace/products/${id}`} />
  ) : kind === "partners" ? (
    <Navigate replace to="/marketplace" />
  ) : (
    <CommunityEditor />
  );
}
// Independently entered working tools retain the shared shell and resource owner.
// Layout and AdminShell own the persistent Suspense boundary for these.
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
const Settings = lazyPage(() =>
  import("./pages/Workspace").then(module => ({ default: module.Settings }))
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
const Moderation = lazyPage(() =>
  import("./pages/Manage").then(module => ({ default: module.Moderation }))
);
const Billing = lazyPage(() =>
  import("./pages/Billing").then(module => ({ default: module.Billing }))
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
const CourseManage = lazyPage(() =>
  import("./courses/CourseManage").then(module => ({ default: module.CourseManage }))
);
const CourseDashboard = lazyPage(() =>
  import("./courses/CourseDashboard").then(module => ({ default: module.CourseDashboard }))
);
const CourseModeration = lazyPage(() =>
  import("./courses/CourseModeration").then(module => ({ default: module.CourseModeration }))
);
const Administration = lazyPage(() =>
  import("./pages/Administration").then(module => ({ default: module.Administration }))
);
const MyStore = lazyPage(() =>
  import("./pages/MyStore").then(module => ({ default: module.MyStore }))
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
const MarketplaceAdministration = lazyPage(() =>
  import("./pages/MarketplaceAdministration").then(module => ({
    default: module.MarketplaceAdministration
  }))
);
const Shortlists = lazyPage(() =>
  import("./pages/MembershipWorkspace").then(module => ({ default: module.Shortlists }))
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
const Learning = lazyPage(() =>
  import("./pages/Learning").then(module => ({ default: module.Learning }))
);
const CommunityEditor = lazyPage(() =>
  import("./pages/CommunityEditor").then(module => ({ default: module.CommunityEditor }))
);
const CommunityDetail = lazyPage(() =>
  import("./pages/CommunityDetail").then(module => ({ default: module.CommunityDetail }))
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
  import("./pages/Marketplace").then(module => ({ default: module.MarketplaceProduct }))
);
const MarketplaceStore = lazyPage(() =>
  import("./pages/Marketplace").then(module => ({ default: module.MarketplaceStore }))
);
const MarketplaceCart = lazyPage(() =>
  import("./pages/Marketplace").then(module => ({ default: module.MarketplaceCart }))
);
function RouteError() {
  useRouteError();
  React.useEffect(() => reportBrowserEvent("page-error"), []);
  return (
    <div className="container narrow section content-stack">
      <h1>This View Couldn't Open</h1>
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
  // Authentication and onboarding keep their application-level hosts.
  const alloyOnboarding = useMatch("/alloy/onboarding");
  const alloyWorkspace =
    application === "alloy" &&
    !alloyOnboarding &&
    location.pathname !== "/onboarding" &&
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
    <AppProvider key={application} application={application} publicSnapshot={presentation.current}>
      <AlloyUnreadBridge>
        <NavigationTelemetry />
        <UploadSessionGuard />
        <Outlet />
        {!alloyWorkspace && (
          <>
            <UsageLimitNotice />
            <UploadManagerHost />
          </>
        )}
      </AlloyUnreadBridge>
    </AppProvider>
  );
}
const routes: RouteObject[] = [
  {
    element: <ApplicationRoot />,
    errorElement: <RouteError />,
    children: [
      {
        path: "alloy/onboarding",
        element: (
          <OnboardingGate>
            <Layout />
          </OnboardingGate>
        ),
        children: [{ index: true, element: <RequiredOnboarding /> }]
      },
      {
        path: "alloy/*",
        element: <LegacyAlloyRoute />,
        errorElement: <RouteError />
      },
      {
        element: (
          <OnboardingGate>
            <Layout />
          </OnboardingGate>
        ),
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Home /> },
          { path: "news", element: <News /> },
          { path: "projects", element: <Discovery /> },
          { path: "people", element: <Discovery people /> },
          { path: "marketplace/seller-agreement", element: <SellerAgreement /> },
          { path: "projects/new", errorElement: <RouteError />, element: <ProjectEditor /> },
          {
            path: "projects/:projectId/edit",
            errorElement: <RouteError />,
            element: <ProjectEditor />
          },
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
            element: <CommunityDetail kind="sessions" />
          },
          {
            path: "learning/tools",
            element: <Navigate replace to="/marketplace?categories=tools-utilities" />
          },
          { path: "marketplace", element: <Marketplace /> },
          { path: "marketplace/sell", element: <StartSelling /> },
          { path: "creators/invitation", element: <CreatorInvitation /> },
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
          ...Object.keys(editorialGuides).map(path => ({ path: path.slice(1), element: <EditorialGuide /> })),
          { path: "learning/:id", element: <CommunityDetail kind="resources" /> },
          { path: "products/:id", element: <LegacyProduct /> },
          { path: "crews", element: <Learning kind="crews" /> },
          { path: "crews/:id", element: <CommunityDetail kind="crews" /> },
          { path: "community/:kind/:id", element: <ExistingCommunityRoute /> },
          { path: "portfolio/:personId", element: <PublicPortfolio /> },
          { path: "card/:token", element: <BusinessCardPage /> },
          { path: "pricing", element: <Pricing /> },
          {
            path: "administration",
            errorElement: <RouteError />,
            element: (
              <RequireSession>
                <Administration />
              </RequireSession>
            )
          },
          {
            path: "administration/marketplace",
            errorElement: <RouteError />,
            element: (
              <RequireSession>
                <MarketplaceAdministration />
              </RequireSession>
            )
          },
          ...[
            "how-it-works",
            "about",
            "guidelines",
            "terms",
            "privacy",
            "commercial-access-agreement"
          ].map(page => ({ path: page, element: <Information page={page} /> })),
          { path: "help", element: <Help /> },
          { path: "sign-in", element: <Authentication /> },
          { path: "sign-in/mfa", element: <MfaChallenge /> },
          { path: "register", element: <Authentication register /> },
          { path: "onboarding", element: <RequiredOnboarding /> },
          { path: "verify-email", element: <EmailVerification /> },
          { path: "forgot-password", element: <PasswordRecovery /> },
          { path: "reset-password", element: <PasswordRecovery reset /> },
          {
            path: "workspace",
            element: <WorkspaceLayout />,
            children: [
              { index: true, element: <Navigate replace to="/workspace/notifications" /> },
              { path: "commercial-onboarding", element: <CommercialOnboardingPage /> },
              { path: "projects", element: <WorkspaceProjects /> },
              { path: "recruitment", element: <Recruitment /> },
              { path: "shortlists", element: <Shortlists /> },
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
                  { path: "settings", element: <Settings /> },
                  { path: "business-card", element: <BusinessCardSettings /> },
                  { path: "account", element: <AccountSettings /> },
                  { path: "agreements", element: <Agreements /> },
                  { path: "security", element: <Security /> },
                  {
                    path: "notifications/preferences",
                    element: <NotificationPreferences />
                  },
                  { path: "billing", element: <Billing /> },
                  { path: "publishing", element: <Publishing /> },
                  { path: "portfolio/:id", element: <PortfolioWizard /> }
                ]
              },
              { path: "learning", element: <WorkHub /> },
              { path: "learning/courses", element: <CourseLibrary /> },
              { path: "courses", element: <CourseCatalog mine /> },
              {
                path: "courses/:courseId",
                errorElement: <RouteError />,
                element: <CourseManage />
              },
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
              { path: "teams", element: <WorkHub section="teams" /> },
              { path: "store", element: <MyStore /> },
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
              { path: "compare", element: <OpportunityComparison /> },
              { path: "analytics", element: <MembershipAnalytics /> }
            ]
          },
          { path: "manage/:projectId/:tab?", element: <Manage /> },
          { path: "moderation", element: <Moderation /> },
          {
            path: "moderation/courses",
            errorElement: <RouteError />,
            element: (
              <RequireSession>
                <CourseModeration />
              </RequireSession>
            )
          },
          {
            path: "moderation/courses/:courseId",
            errorElement: <RouteError />,
            element: (
              <RequireSession>
                <CourseModeration />
              </RequireSession>
            )
          },
          { path: "*", element: <Unavailable /> }
        ]
      }
    ]
  }
];
const accountRoutes: RouteObject[] = [
  { path: "sign-in", element: <Authentication /> },
  { path: "sign-in/mfa", element: <MfaChallenge /> },
  { path: "register", element: <Authentication register /> },
  { path: "verify-email", element: <EmailVerification /> },
  { path: "forgot-password", element: <PasswordRecovery /> },
  { path: "reset-password", element: <PasswordRecovery reset /> }
];
const hostRoutes: RouteObject[] = isAlloyHostname(window.location.hostname)
  ? [
      {
        element: <ApplicationRoot />,
        errorElement: <RouteError />,
        children: [
          { element: <Layout />, children: accountRoutes },
          {
            path: "onboarding",
            element: (
              <OnboardingGate>
                <Layout />
              </OnboardingGate>
            ),
            children: [{ index: true, element: <RequiredOnboarding /> }]
          },
          {
            path: "*",
            element: (
              <OnboardingGate>
                <AlloyRoute />
              </OnboardingGate>
            )
          }
        ]
      }
    ]
  : isAdminHostname(window.location.hostname)
    ? [
        {
          element: <ApplicationRoot />,
          errorElement: <RouteError />,
          children: [
            { element: <AdminAuthShell />, children: accountRoutes },
            {
              element: <AdminShell />,
              children: [
                { index: true, element: <Administration /> },
                { path: "marketplace", element: <MarketplaceAdministration /> },
                { path: "moderation", element: <Moderation /> },
                { path: "moderation/courses", element: <CourseModeration /> },
                { path: "moderation/courses/:courseId", element: <CourseModeration /> },
                { path: "*", element: <Unavailable /> }
              ]
            }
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
  const identity = pathname + search;
  if (brandedLocation === identity) return;
  const initial =
    brandedLocation === undefined &&
    document.querySelector("title")?.getAttribute("data-foundry-path") === pathname;
  brandedLocation = identity;
  (
    window as Window & {
      applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
    }
  ).applyApplicationBranding?.(
    resolveApplication(pathname, search) === "alloy" ? "/alloy/messages" : pathname,
    document,
    initial ? undefined : brandedTitle(foundryPageLabel(pathname, search))
  );
};
applyBranding(router.state.location.pathname, router.state.location.search);
router.subscribe(state => applyBranding(state.location.pathname, state.location.search));

installInputModality();
installLineBoil();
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

function InitialPublicPresentation({ snapshot }: { snapshot: PublicSnapshot }) {
  const [interactive, setInteractive] = React.useState(false);
  React.useEffect(() => {
    installAutocompletePolicy();
    setInteractive(true);
  }, []);
  return interactive ? applicationTree : <PublicPageDocument snapshot={snapshot} apiBase={snapshot.apiBase || API_ROOT} />;
}
if (initialPublicSnapshot && isFoundryHost(window.location.hostname))
  ReactDOM.hydrateRoot(root, <InitialPublicPresentation snapshot={initialPublicSnapshot} />);
else {
  installAutocompletePolicy();
  ReactDOM.createRoot(root).render(applicationTree);
}
