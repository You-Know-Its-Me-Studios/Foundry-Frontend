import React from "react";
import {
  DiscordModeration,
  DemoDiscordPost,
  DemoDiscordPolicy,
} from "./pages/Discord";
import ReactDOM from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  useRouteError,
  Link,
} from "react-router-dom";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/anton/latin-400.css";
import "./styles.css";
import "./expansion.css";
import "./live.css";
import { AppProvider } from "./app/state";
import { Layout, WorkspaceLayout } from "./app/Layout";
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
  Messages,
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
document.documentElement.dataset.experience = isDemoMode ? "demo" : "live";
const SignIn = isDemoMode ? DemoSignIn : Authentication;
function RouteError() {
  const error = useRouteError();
  return (
    <div className="container narrow section">
      <h1>This view couldn’t open</h1>
      <p role="alert">
        {error instanceof Error
          ? error.message
          : "An unexpected error interrupted the page."}
      </p>
      <button className="button" onClick={() => window.location.reload()}>
        Reload This Page
      </button>
      <Link className="text-link" to="/">
        Return Home
      </Link>
    </div>
  );
}
const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "projects", element: <Discovery /> },
      { path: "people", element: <Discovery people /> },
      { path: "projects/new", element: <ProjectEditor /> },
      { path: "projects/:projectId/edit", element: <ProjectEditor /> },
      { path: "projects/:projectId", element: <ProjectDetail /> },
      { path: "projects/:projectId/roles/:roleId", element: <RoleDetail /> },
      { path: "people/:personId", element: <PersonDetail /> },
      { path: "learning", element: <Learning /> },
      { path: "learning/sessions", element: <Learning kind="sessions" /> },
      {
        path: "learning/sessions/:id",
        element: <CommunityDetail kind="sessions" />,
      },
      { path: "learning/reviews", element: <Learning kind="reviews" /> },
      { path: "learning/tools", element: <Learning kind="partners" /> },
      { path: "learning/:id", element: <CommunityDetail kind="resources" /> },
      { path: "products/:id", element: <CommunityDetail kind="products" /> },
      { path: "crews", element: <Learning kind="crews" /> },
      { path: "crews/:id", element: <CommunityDetail kind="crews" /> },
      { path: "community/:kind/:id", element: <CommunityDetail /> },
      { path: "portfolio/:personId", element: <PublicPortfolio /> },
      { path: "pricing", element: <Pricing /> },
      {
        path: "moderation/discord",
        element: (
          <RequireSession>
            <DiscordModeration />
          </RequireSession>
        ),
      },
      {
        path: "administration",
        element: (
          <RequireSession>
            <Administration />
          </RequireSession>
        ),
      },
      ...(isDemoSite
        ? [
            {
              path: "demo/discord-post/:reference",
              element: <DemoDiscordPost />,
            },
            { path: "demo/discord-policy", element: <DemoDiscordPolicy /> },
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
      { path: "register", element: <SignIn register /> },
      { path: "onboarding", element: <Onboarding /> },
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
          { path: "messages", element: <Messages /> },
          { path: "messages/:conversationId", element: <Messages /> },
          { path: "saved", element: <Saved /> },
          { path: "updates", element: <Following /> },
          { path: "notifications", element: <Notifications /> },
          { path: "settings", element: <Settings /> },
          { path: "account", element: <AccountSettings /> },
          { path: "learning", element: <WorkHub /> },
          { path: "creator", element: <WorkHub creator /> },
          { path: "editor/:kind/:id", element: <CommunityEditor /> },
          { path: "publishing", element: <Publishing /> },
          { path: "billing", element: <Billing /> },
          { path: "compare", element: <OpportunityComparison /> },
          { path: "analytics", element: <EngagementAnalytics /> },
        ],
      },
      { path: "manage/:projectId/:tab?", element: <Manage /> },
      { path: "moderation", element: <Moderation /> },
      { path: "*", element: <Unavailable /> },
    ],
  },
]);
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {![
      "localhost",
      "127.0.0.1",
      "[::1]",
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
      "demo.joinfoundry.xyz",
    ].includes(window.location.hostname) &&
    !window.location.hostname.endsWith(".netlify.app") ? (
      <CustomPortfolio />
    ) : (
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    )}
  </React.StrictMode>,
);
