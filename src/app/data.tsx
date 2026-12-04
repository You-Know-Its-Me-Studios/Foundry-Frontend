import { PageNavigation } from "../components/PageNavigation";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useNavigate } from "../components/ApplicationNavigation";
import type { ViewData } from "../domain/models";
import { readData, type DataPage, type DataQuery, type DataScope, type ScopedView } from "../services/data";
import { workspaceServices } from "../services/workspace";
import {
  ScopedAppOverridesContext,
  useApp,
  useViewData,
  ViewDataContext,
  WorkspaceSummaryContext
} from "./state";
import { useExpansion } from "./expansion";
import { PageLoader } from "../components/loading/Loaders";
import type { PageResourceCache } from "./resources";
import type { FoundryServices } from "../services/contracts";
import { setRouteDataPrefetch } from "./routePrefetch";

const arrays = [
  "profiles",
  "projects",
  "roles",
  "applications",
  "expressionsOfInterest",
  "savedSearches",
  "invitations",
  "offers",
  "memberships",
  "updates",
  "milestones",
  "saved",
  "notifications",
  "media",
  "reports",
  "blockedPeople"
] as const;
export function mergeView(base: ViewData, related?: Partial<ViewData>): ViewData {
  if (!related) return base;
  const next = { ...base };
  const shellIds = new Set(base.shellProjection?.profileIds || []);
  const summaryIds = {
    profiles: new Set(base.summaryProjection?.profiles?.ids || []),
    projects: new Set(base.summaryProjection?.projects?.ids || [])
  };
  for (const key of arrays) {
    const records = new Map<string, unknown>();
    for (const row of base[key]) records.set(row.id, row);
    for (const row of related[key] || []) {
      const previous = records.get(row.id) as Record<string, unknown> | undefined;
      const value = { ...row } as Record<string, unknown>;
      const collection = key === "profiles" || key === "projects" ? key : undefined;
      const incomingSummary = collection ? related.summaryProjection?.[collection] : undefined;
      const isSummary = !!incomingSummary?.ids.includes(row.id);
      const isShell = key === "profiles" && !!related.shellProjection?.profileIds.includes(row.id);
      if (key === "projects" && !Object.hasOwn(value, "coverMediaId"))
        value.coverMediaId = undefined;
      const fullExisting =
        !!previous &&
        !!collection &&
        !summaryIds[collection].has(row.id) &&
        (collection !== "profiles" || !shellIds.has(row.id)) &&
        Array.isArray(previous[collection === "profiles" ? "portfolio" : "evidence"]);
      if (fullExisting && isShell && related.shellProjection)
        for (const field of related.shellProjection.omittedFields) delete value[field];
      if (fullExisting && isSummary && incomingSummary)
        for (const field of incomingSummary.omittedFields) delete value[field];
      records.set(row.id, { ...previous, ...value });
      if (collection) {
        const fullIncoming =
          !isSummary &&
          !isShell &&
          Array.isArray(value[collection === "profiles" ? "portfolio" : "evidence"]);
        if (fullExisting || fullIncoming) {
          summaryIds[collection].delete(row.id);
          if (collection === "profiles") shellIds.delete(row.id);
        } else {
          if (isSummary) summaryIds[collection].add(row.id);
          if (isShell) shellIds.add(row.id);
        }
      }
    }
    (next[key] as unknown[]) = [...records.values()];
  }
  next.shellProjection = shellIds.size
    ? {
        profileIds: [...shellIds],
        omittedFields: [
          ...new Set([
            ...(base.shellProjection?.omittedFields || []),
            ...(related.shellProjection?.omittedFields || [])
          ])
        ]
      }
    : undefined;
  next.summaryProjection = {};
  for (const key of ["profiles", "projects"] as const)
    if (summaryIds[key].size)
      next.summaryProjection[key] = {
        ids: [...summaryIds[key]],
        omittedFields: [
          ...new Set([
            ...(base.summaryProjection?.[key]?.omittedFields || []),
            ...(related.summaryProjection?.[key]?.omittedFields || [])
          ])
        ]
      };
  return next;
}

interface DataState {
  loading: boolean;
  refreshing?: boolean;
  hasData?: boolean;
  error?: Error;
  refresh: () => Promise<void>;
  pages: Record<string, DataPage>;
  counts?: Record<string, number>;
  resolvedProfile?: ScopedView["resolvedProfile"];
}
const DataContext = createContext<DataState>({
  loading: false,
  refresh: async () => {},
  pages: {}
});
export { DataContext as RouteDataContext };
export const useRouteData = () => useContext(DataContext);

export function ScopedData({
  scope,
  query = {},
  enabled = true,
  children,
  wait = false,
  refreshBootstrap = false
}: {
  scope?: DataScope;
  query?: DataQuery;
  enabled?: boolean;
  children: ReactNode;
  wait?: boolean;
  refreshBootstrap?: boolean;
}) {
  const app = useApp();
  const active = enabled && !!scope;
  const key = scope ? `data:${scope}:${JSON.stringify(query)}` : "data:unused-route";
  const state = useExpansion(
    key,
    () => {
      if (!scope) throw new Error("No route data is requested.");
      return readData(scope, query);
    },
    { enabled: active }
  );
  const scoped = active ? state.data : undefined;
  const data = useMemo(() => mergeView(app.data, scoped), [app.data, scoped]);
  const { refresh: refreshApplication, appLoading, loadError, toast } = app,
    refreshScoped = state.refresh;
  const refresh = useCallback(async () => {
    if (!active || appLoading) {
      // Bootstrap completion enables the scoped hook's own read. Calling that
      // stale hook here would invoke bootstrap a second time.
      await refreshApplication();
      return;
    }
    if (refreshBootstrap || loadError) await refreshApplication();
    await refreshScoped({ background: true, reportError: true });
  }, [active, refreshBootstrap, appLoading, loadError, refreshApplication, refreshScoped]);
  const act = useCallback(
    async <T,>(task: () => Promise<T>, message?: string) => {
      const result = await task();

      if (message) toast(message);
      return result;
    },
    [toast]
  );
  const overrides = useMemo(() => ({ refresh, act }), [refresh, act]);
  const loading = active && !scoped && (appLoading || state.loading),
    refreshing = active && scoped !== undefined && state.refreshing;
  const error = active ? state.error : undefined,
    pages = scoped?.pages,
    counts = scoped?.counts,
    resolvedProfile = scoped?.resolvedProfile;
  const route = useMemo(
    () => ({
      loading,
      refreshing,
      hasData: scoped !== undefined,
      error,
      refresh,
      pages: pages || {},
      counts,
      resolvedProfile
    }),
    [loading, refreshing, scoped, error, refresh, pages, counts, resolvedProfile]
  );
  return (
    <ViewDataContext.Provider value={data}>
      <ScopedAppOverridesContext.Provider value={overrides}>
        <DataContext.Provider value={route}>
          {wait && active && !scoped ? (
            <div className="container section" aria-busy={state.loading}>
              {state.error ? (
                <p role="alert">{state.error.message}</p>
              ) : (
                <PageLoader label="Loading page…" />
              )}
              {state.error && (
                <button className="button subtle" onClick={() => void state.refresh()}>
                  Retry
                </button>
              )}
            </div>
          ) : (
            children
          )}
        </DataContext.Provider>
      </ScopedAppOverridesContext.Provider>
    </ViewDataContext.Provider>
  );
}

/** List responses already contain only the current page's related display records. */
export function RelatedData({
  related,
  children
}: {
  related?: Partial<ViewData>;
  children: ReactNode;
}) {
  const base = useViewData(),
    data = useMemo(() => mergeView(base, related), [base, related]);
  if (!related) return <>{children}</>;
  return <ViewDataContext.Provider value={data}>{children}</ViewDataContext.Provider>;
}

const SAFE_ROUTE_ID = /^[a-zA-Z0-9_-]{1,100}$/;
function routeQuery(
  path: string,
  params: URLSearchParams
): { scope: DataScope; query: DataQuery } | undefined {
  const query: DataQuery = { page: Math.max(1, Number(params.get("page")) || 1), pageSize: 20 };
  const parts = path.split("/").filter(Boolean);

  if (path === "/alloy/onboarding")
    return { scope: "profile-edit", query: { collection: "profile" } };
  if (path === "/") return { scope: "home", query: { pageSize: 1 } };
  if (parts[0] === "projects" && parts[1] && parts[1] !== "new") {
    if (!SAFE_ROUTE_ID.test(parts[1])) return undefined;
    return {
      scope: "project",
      query: {
        ...query,
        targetId: parts[1],
        collection: parts[2] === "edit" ? "edit" : params.get("collection") || undefined
      }
    };
  }
  if (["people", "portfolio"].includes(parts[0]) && parts[1]) {
    if (!SAFE_ROUTE_ID.test(parts[1])) return undefined;
    return {
      scope: "person",
      query: { ...query, targetId: parts[1], collection: params.get("collection") || undefined }
    };
  }
  if (parts[0] === "manage" && parts[1]) {
    if (!SAFE_ROUTE_ID.test(parts[1])) return undefined;
    return {
      scope: "project",
      query: {
        ...query,
        targetId: parts[1],
        purpose: "manage",
        collection:
          params.get("collection") ||
          (
            {
              recruitment: "applications",
              team: "memberships",
              updates: "updates",
              milestones: "milestones"
            } as Record<string, string>
          )[parts[2] || ""] ||
          "overview"
      }
    };
  }
  if (parts[0] !== "workspace") return undefined;
  if (parts.length === 1) return undefined;
  if (parts[1] === "analytics")
    return { scope: "workspace-projects", query: { ...query, collection: "owned" } };
  if (parts[1] === "projects")
    return {
      scope: "workspace-projects",
      query: { ...query, collection: params.get("tab") || "all" }
    };
  if (parts[1] === "recruitment")
    return {
      scope: "recruitment",
      query: {
        ...query,
        collection:
          params.get("tab") === "interest"
            ? "expressionsOfInterest"
            : params.get("tab") === "incoming"
              ? "applications"
              : params.get("tab") || "applications",
        direction:
          params.get("direction") || (params.get("tab") === "incoming" ? "incoming" : "all"),
        projectId: params.get("project") || undefined
      }
    };
  if (["applications", "invitations", "offers"].includes(parts[1]) && parts[2])
    return SAFE_ROUTE_ID.test(parts[2])
      ? { scope: "recruitment", query: { ...query, targetId: parts[2], collection: parts[1] } }
      : undefined;
  if (["saved", "updates", "searches", "compare", "analytics"].includes(parts[1])) {
    const collection =
      parts[1] === "saved"
        ? params.get("tab") || "projects"
        : parts[1] === "updates"
          ? "activity"
          : parts[1] === "searches"
            ? "searches"
            : parts[1];
    if (
      !["resources", "products", "courses", "following", "organizer", "searches"].includes(
        collection
      )
    )
      return { scope: "library", query: { ...query, collection } };
  }
  if (["settings", "publishing", "portfolio", "editor"].includes(parts[1]))
    return {
      scope: "profile-edit",
      query: {
        ...query,
        collection:
          parts[1] === "settings" && params.get("tab") === "privacy" ? "blockedPeople" : "profile"
      }
    };
  return undefined;
}

/** Loads a page's route data into the shared cache ahead of navigating to it, under the key its
 * route will read, so the page opens rendered. `fresh` is true when nothing needed loading. */
/** Who is signed in, for the page resources warming reads; RouteDataProvider keeps it current. */
let warmContext: { profileId: string | undefined; services: FoundryServices } | undefined;
/** Browse and detail pages read through `useExpansion` (src/app/pageResources.ts); their loader
 * code loads with the first link that needs it. */
const pageResourcePath = (path: string) =>
  /^\/(?:projects|people|marketplace|learning\/courses|news)$/.test(path) ||
  /^\/(?:marketplace\/products|learning\/courses)\/[^/]+$/.test(path);
export function warmRouteData(resources: PageResourceCache, href: string) {
  const url = new URL(href, window.location.origin);
  const route = routeQuery(url.pathname, url.searchParams);
  if (!route && warmContext && pageResourcePath(url.pathname)) {
    const { profileId, services } = warmContext;
    // Warming only helps; if its code or data cannot load, the page loads them itself.
    return { fresh: false, ready: import("./pageResources").then(module => module.warmPageResource(resources, url, profileId, services)).catch(() => undefined) };
  }
  if (!route) return { fresh: true, ready: Promise.resolve() };
  const entry = resources.get(`data:${route.scope}:${JSON.stringify(route.query)}`);
  if (!entry.stale()) return { fresh: true, ready: Promise.resolve() };
  return { fresh: false, ready: entry.refresh(signal => readData(route.scope, route.query, signal)) };
}

export function RouteDataProvider({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation(),
    app = useApp();
  const { resources } = app,
    signedIn = !!app.data.session.profileId,
    profileId = app.data.session.profileId || undefined,
    services = app.services;
  useEffect(() => {
    warmContext = { profileId, services };
    return () => {
      warmContext = undefined;
    };
  }, [profileId, services]);
  // Links prefetched on intent (src/app/routePrefetch.ts) warm their data through this cache, which
  // skips entries that are still fresh. Signed-out visitors cannot read workspace data.
  useEffect(() => {
    setRouteDataPrefetch(href => {
      if (!signedIn && /^\/(?:workspace|manage)(?:\/|$)/.test(new URL(href, window.location.href).pathname))
        return;
      void warmRouteData(resources, href).ready.catch(() => undefined);
    });
    return () => setRouteDataPrefetch(undefined);
  }, [resources, signedIn]);
  const params = new URLSearchParams(search),
    route = routeQuery(pathname, params);
  const workspaceRoute =
    pathname === "/marketplace" ||
    pathname === "/marketplace/sell" ||
    /^\/(?:workspace|manage)(?:\/|$)/.test(pathname) ||
    pathname === "/projects/new" ||
    /^\/projects\/[^/]+\/edit$/.test(pathname);
  const workspace = useExpansion("workspace-navigation", () => workspaceServices.summary(), {
    enabled:
      workspaceRoute &&
      !!app.data.session.profileId &&
      !app.account?.onboardingRequired &&
      !app.appLoading
  });
  const summary = useMemo(
    () => ({ workspace: workspace.data, workspaceLoading: workspace.loading }),
    [workspace.data, workspace.loading]
  );
  // Keep the same provider ancestry across route families. Changing whether
  // ScopedData exists would remount the global header and every routed editor.
  return (
    <WorkspaceSummaryContext.Provider value={summary}>
      <ScopedData
        scope={route?.scope}
        query={route?.query}
        refreshBootstrap={pathname === "/onboarding" || pathname === "/alloy/onboarding"}
        enabled={
          !!route &&
          (![
            "workspace-projects",
            "recruitment",
            "library",
            "notifications",
            "profile-edit"
          ].includes(route.scope) ||
            !!app.data.session.profileId)
        }
      >
        {children}
      </ScopedData>
    </WorkspaceSummaryContext.Provider>
  );
}

export function DataPagination({
  collection,
  parameter = "page",
  selectCollection = false
}: {
  collection?: string;
  parameter?: string;
  selectCollection?: boolean;
}) {
  const { pages, loading } = useRouteData(),
    [params] = useSearchParams(),
    location = useLocation(),
    navigate = useNavigate();
  const page = collection ? pages[collection] : Object.values(pages)[0];
  if (!page || page.total <= page.pageSize) return null;
  const select = (value: number) => {
    const next = new URLSearchParams(params);
    if (selectCollection && collection) next.set("collection", collection);
    if (value > 1) next.set(parameter, String(value));
    else next.delete(parameter);
    navigate({
      pathname: location.pathname,
      search: next.size ? `?${next}` : "",
      hash: location.hash
    });
  };
  return <PageNavigation {...page} pending={loading} onPage={select} label="Results Pagination" />;
}

export function RoutePages() {
  const { pages } = useRouteData(),
    { pathname } = useLocation();
  if (
    pathname === "/" ||
    pathname === "/workspace" ||
    pathname === "/workspace/recruitment" ||
    /^\/projects\/[^/]+$/.test(pathname) ||
    /^\/manage\/[^/]+(?:\/(?:overview|terms|settings|work))?$/.test(pathname)
  )
    return null;
  return (
    <>
      {Object.entries(pages)
        .filter(([, value]) => value.total > value.pageSize)
        .map(([key]) => (
          <section key={key} className="content-stack">
            <span className="muted">
              {key.replace(/([A-Z])/g, " $1").replace(/^./, letter => letter.toUpperCase())}
            </span>
            <DataPagination collection={key} selectCollection />
          </section>
        ))}
    </>
  );
}

export function useRelatedData(query: DataQuery, enabled = true) {
  const active = enabled && Object.values(query).some(value => !!value);
  return useExpansion(
    `data:options:related:${JSON.stringify(query)}`,
    () => readData("options", { collection: "related", ...query }),
    { enabled: active }
  );
}
