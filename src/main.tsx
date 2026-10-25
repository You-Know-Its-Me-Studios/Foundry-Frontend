import React from "react";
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
import { Unavailable } from "./components/ui";
import {Authentication,EmailVerification,PasswordRecovery,AccountSettings} from './pages/Authentication';
import {isDemoMode} from './services/api';
const SignIn=isDemoMode?DemoSignIn:Authentication;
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
      ...["how-it-works", "about", "guidelines", "terms", "privacy"].map(
        (page) => ({ path: page, element: <Information page={page} /> }),
      ),
      { path: "help", element: <Help /> },
      { path: "sign-in", element: <SignIn /> },
      { path: "register", element: <SignIn register /> },
      { path: "onboarding", element: <Onboarding /> },
      ...(isDemoMode?[{ path: "preview", element: <Preview /> }]:[]),
      {path:'verify-email',element:<EmailVerification/>},
      {path:'forgot-password',element:<PasswordRecovery/>},
      {path:'reset-password',element:<PasswordRecovery reset/>},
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
          {path:"account",element:<AccountSettings/>},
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
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  </React.StrictMode>,
);
