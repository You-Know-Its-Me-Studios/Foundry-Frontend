import React from "react";
import { useLocation, useRouteError } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "./state";
import { installAutocompletePolicy } from "./autocomplete";
import { installKeyboardFocus } from "./keyboardFocus";
import { startTheme } from "./theme";

const browserSignals = import("./browserSignals").catch(() => null);

export function reportBrowserEvent(
  event: "view" | "page-error" | "script-error" | "unhandled-rejection"
) {
  void browserSignals.then(module => {
    try {
      module?.reportBrowserEvent(event);
    } catch {
      /* Optional diagnostics cannot interrupt a page. */
    }
  });
}

export function installBrowserDiagnostics() {
  void browserSignals.then(module => {
    try {
      module?.installErrorReporting();
    } catch {
      /* Optional diagnostics cannot interrupt startup. */
    }
  });
}

const CHUNK_LOAD_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading (?:CSS )?chunk/i;
const CHUNK_RELOAD_WINDOW_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return CHUNK_LOAD_ERROR.test(message);
}

/** Reloads once when a newly deployed build invalidates an open tab's cached chunk hashes. */
export function recoverFromStaleChunk(): boolean {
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

/** React.lazy with a `preload()` that shares its loader and auto-recovers stale post-deploy chunks. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) {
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

export function RouteError() {
  const error = useRouteError();
  const [reloading] = React.useState(() => isChunkLoadError(error) && recoverFromStaleChunk());
  React.useEffect(() => {
    if (!reloading) reportBrowserEvent("page-error");
  }, [reloading]);
  if (reloading) return null;
  return (
    <div style={{ maxWidth: 560, margin: "64px auto", padding: "0 20px", display: "grid", gap: 16 }}>
      <h1>This Page Couldn&apos;t Load</h1>
      <p role="alert">
        Something interrupted this page. Changes already saved will remain available. Reload to try
        again, or return home.
      </p>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => window.location.reload()}>
          Reload This Page
        </button>
        <Link to="/">Return Home</Link>
      </div>
    </div>
  );
}

export function NavigationTelemetry() {
  const location = useLocation(),
    { data, appLoading } = useApp();
  React.useEffect(() => {
    if (!appLoading) reportBrowserEvent("view");
  }, [location.pathname, data.session.profileId, appLoading]);
  return null;
}

export function installSharedRuntimeHooks() {
  installBrowserDiagnostics();
  installKeyboardFocus();
  startTheme();
  installAutocompletePolicy();
  try {
    sessionStorage.removeItem("email-sign-in-offer:foundry");
    sessionStorage.removeItem("email-sign-in-offer:alloy");
  } catch {
    /* Optional browser storage is not required. */
  }
}
