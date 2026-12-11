import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, Outlet, RouterProvider } from "react-router-dom";
import "../fonts.css";
import "../styles/tokens.css";
import "../styles/family.css";
import "./brand.css";
import { AppProvider } from "../app/state";
import { isRealDebugCapable, subscribeDebugCapable } from "../services/api";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { UploadManagerHost, UploadSessionGuard } from "../uploads/UploadManager";
import { GlintLoader } from "./brand";
import {
  installSharedRuntimeHooks,
  lazyPage,
  NavigationTelemetry,
  RouteError
} from "../app/surfaceBoot";

const GlintApp = lazyPage(() => import("./GlintApp").then(module => ({ default: module.GlintApp })));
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

function GlintRoot() {
  return (
    <AppProvider key="foundry" application="foundry">
      <NavigationTelemetry />
      <UploadSessionGuard />
      <Outlet />
      <UsageLimitNotice />
      <UploadManagerHost />
      <DebugPanelMount />
    </AppProvider>
  );
}

const router = createBrowserRouter([
  {
    path: "/identity/complete",
    element: (
      <React.Suspense fallback={<GlintLoader page label="Finishing verification…" />}>
        <IdentityComplete />
      </React.Suspense>
    ),
    errorElement: <RouteError />
  },
  {
    element: <GlintRoot />,
    errorElement: <RouteError />,
    children: [
      {
        path: "*",
        element: (
          <React.Suspense fallback={<GlintLoader page label="Loading Glint…" />}>
            <GlintApp />
          </React.Suspense>
        )
      }
    ]
  }
]);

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
  ).applyApplicationBranding?.(pathname, document, initial ? undefined : undefined);
};
applyBranding(router.state.location.pathname, router.state.location.search);
router.subscribe(state => applyBranding(state.location.pathname, state.location.search));

installSharedRuntimeHooks();

const root = document.getElementById("root");
if (!root) throw new Error("Glint could not find its application root.");
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
