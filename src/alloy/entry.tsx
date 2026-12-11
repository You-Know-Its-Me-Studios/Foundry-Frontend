import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, Outlet, RouterProvider, useLocation } from "react-router-dom";
import { Navigate } from "../components/ApplicationNavigation";
import "../fonts.css";
import "../styles/tokens.css";
import "../styles/family.css";
import "./theme.css";
import "./shell-frame.css";
import { AppProvider, useApp, usePerson } from "../app/state";
import { isRealDebugCapable, subscribeDebugCapable } from "../services/api";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { PageLoader } from "../components/loading/Loaders";
import { authenticationPath } from "../domain/application";
import { alloyPath } from "../domain/origins";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "../uploads/UploadManager";
import { ShellPending } from "./ShellPending";
import {
  installSharedRuntimeHooks,
  lazyPage,
  NavigationTelemetry,
  RouteError
} from "../app/surfaceBoot";

const AlloyApp = lazyPage(() => import("./AlloyApp").then(module => ({ default: module.AlloyApp })));
const Authentication = lazyPage(() =>
  import("../pages/Authentication").then(module => ({ default: module.Authentication }))
);
const EmailVerification = lazyPage(() =>
  import("../pages/Authentication").then(module => ({ default: module.EmailVerification }))
);
const PasswordRecovery = lazyPage(() =>
  import("../pages/Authentication").then(module => ({ default: module.PasswordRecovery }))
);
const MfaChallenge = lazyPage(() =>
  import("../pages/Security").then(module => ({ default: module.MfaChallenge }))
);
const IdentityComplete = lazyPage(() =>
  import("../pages/IdentityComplete").then(module => ({ default: module.IdentityComplete }))
);
const DebugPanelHost = React.lazy(() => import("../debug/DebugPanelHost"));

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

function SignUpRedirect() {
  const location = useLocation();
  return <Navigate replace to={`/register${location.search}${location.hash}`} />;
}

/** Sign-in pages keep the family bar (spec 11): the apps, the theme and, for a visitor, Sign In and
 * Sign Up. The page itself is the shared sign-in form. */
function AlloyAuthFrame() {
  return (
    <>
      <FamilyBar app="alloy" home={alloyPath("/alloy")} actions={<AlloyAuthBarActions />} />
      <main id="main">
        <React.Suspense fallback={<PageLoader label="Opening Alloy…" />}>
          <Outlet />
        </React.Suspense>
      </main>
    </>
  );
}

function AlloyAuthBarActions() {
  const { appLoading } = useApp();
  const person = usePerson();
  const location = useLocation();
  if (appLoading || person) return null;
  const next = new URLSearchParams(location.search).get("next") || undefined;
  return (
    <FamilyBarSignedOut
      signIn={authenticationPath("/sign-in", "alloy", next)}
      signUp={authenticationPath("/register", "alloy", next)}
    />
  );
}

function AlloyRoute() {
  return (
    <React.Suspense fallback={<ShellPending label="Opening Alloy…" />}>
      <AlloyApp />
    </React.Suspense>
  );
}

function AlloyRoot() {
  const location = useLocation();
  const authRoute = /^\/(?:sign-in|register|sign-up|verify-email|forgot-password|reset-password)(?:\/|$)/.test(
    location.pathname
  );
  const alloyWorkspace = !authRoute;
  return (
    <AppProvider key="alloy" application="alloy">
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

const router = createBrowserRouter([
  {
    path: "/identity/complete",
    element: (
      <React.Suspense fallback={<ShellPending label="Opening identity…" />}>
        <IdentityComplete />
      </React.Suspense>
    ),
    errorElement: <RouteError />
  },
  {
    element: <AlloyRoot />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AlloyAuthFrame />,
        children: [
          { path: "sign-in", element: <Authentication /> },
          { path: "sign-in/mfa", element: <MfaChallenge /> },
          { path: "register", element: <Authentication register /> },
          { path: "sign-up", element: <SignUpRedirect /> },
          { path: "verify-email", element: <EmailVerification /> },
          { path: "forgot-password", element: <PasswordRecovery /> },
          { path: "reset-password", element: <PasswordRecovery reset /> }
        ]
      },
      { path: "alloy/*", element: <AlloyRoute /> },
      { path: "*", element: <AlloyRoute /> }
    ]
  }
]);

const applyBranding = (pathname: string) => {
  (
    window as Window & {
      applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
    }
  ).applyApplicationBranding?.("/alloy/messages", document, pathname ? undefined : "Alloy");
};
applyBranding(router.state.location.pathname);
router.subscribe(state => applyBranding(state.location.pathname));

installSharedRuntimeHooks();

const root = document.getElementById("root");
if (!root) throw new Error("Alloy could not find its application root.");
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
