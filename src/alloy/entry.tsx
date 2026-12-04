import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, Outlet, RouterProvider, useLocation } from "react-router-dom";
import { Navigate } from "../components/ApplicationNavigation";
import "../fonts.css";
import "../styles/tokens.css";
import "../styles/family.css";
import "./theme.css";
import "./shell-frame.css";
import { AppProvider } from "../app/state";
import { OnboardingGate, OnboardingShell } from "../onboarding/Gate";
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
const RequiredOnboarding = lazyPage(() =>
  import("../onboarding/Onboarding").then(module => ({ default: module.RequiredOnboarding }))
);
const IdentityComplete = lazyPage(() =>
  import("../pages/IdentityComplete").then(module => ({ default: module.IdentityComplete }))
);

function SignUpRedirect() {
  const location = useLocation();
  return <Navigate replace to={`/register${location.search}${location.hash}`} />;
}

function AlloyAuthFrame() {
  return (
    <main id="main">
      <React.Suspense fallback={<ShellPending label="Opening Alloy…" />}>
        <Outlet />
      </React.Suspense>
    </main>
  );
}

function AlloyOnboardingFrame() {
  return (
    <OnboardingShell>
      <React.Suspense fallback={<ShellPending label="Opening setup…" />}>
        <Outlet />
      </React.Suspense>
    </OnboardingShell>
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
  const onboarding = /^\/(?:alloy\/)?onboarding(?:\/|$)/.test(location.pathname);
  const authRoute = /^\/(?:sign-in|register|sign-up|verify-email|forgot-password|reset-password)(?:\/|$)/.test(
    location.pathname
  );
  const alloyWorkspace = !onboarding && !authRoute;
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
      {
        path: "onboarding",
        element: (
          <OnboardingGate>
            <AlloyOnboardingFrame />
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
