import { PageResourceCache, resourceEntity, resourceReferences } from "./resources";
import { writeMemberHint } from "./sessionHint";
import { clearAccountRefundIntents } from "../services/refundIntent";
import type { PublicSnapshot } from "./publicSnapshot";
import { useFleetingBoil } from "./fleetingBoil";
import {
  cancelApplicationRequests,
  currentApplication,
  dispatchAccountEvent,
  eventForApplication,
  type Application
} from "../services/application";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode
} from "react";
import { ServiceError, type ViewData } from "../domain/models";
import { services } from "../services";
import {
  notificationServices,
  resourceAffected,
  subscribeMutations,
  type NotificationPage,
  type NotificationSummary
} from "../services/data";
import { authClient, type AuthSession } from "../services/api";
import {
  getClientPreviewOverrides,
  isPreviewModeActive,
  isRealDebugCapable,
  resetCachedSession,
  subscribeClientPreviewOverrides,
  subscribeDebugCapable,
  type ClientPreviewOverrides
} from "../debug/bridge";
import { refreshPlatformState } from "../platform/state";
import { newestIdentity } from "../domain/identity";
import { type WorkspaceSummary } from "../services/workspace";
import type { FoundryServices } from "../services/contracts";
import { connectionRecovery, isRequestCancelled, withReadScope } from "../services/connection";

const EMPTY_CLIENT_PREVIEW: Readonly<ClientPreviewOverrides> = Object.freeze({});

export interface AppState {
  application: Application;
  resources: PageResourceCache;
  providers: AuthSession["providers"];
  data: ViewData;
  appLoading: boolean;
  publicPresentation?: boolean;
  loadError?: string;
  account: AuthSession["account"];
  mfaChallenge?: AuthSession["mfaChallenge"];
  /** Sign-up shows the Turnstile check when this is set. */
  turnstileSiteKey?: string | null;
  realDebugCapable?: boolean;
  previewActive?: boolean;
  refreshAccount: (reconcile?: boolean) => Promise<void>;
  services: FoundryServices;
  refresh: () => Promise<void>;
  refreshNotifications: (signal?: AbortSignal) => Promise<void>;
  act: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
  toast: (message: string) => void;
}
export const AppContext = createContext<AppState | null>(null);
/** Scoped route/related view data, provided without shadowing AppContext.Provider. */
export const ViewDataContext = createContext<ViewData | null>(null);
/** Route-scoped refresh/act overrides from ScopedData, keeping AppContext single-root. */
export const ScopedAppOverridesContext = createContext<{
  refresh?: () => Promise<void>;
  act?: AppState["act"];
} | null>(null);
/** The unread count changes often and only the notification menu shows it, so it has its own
 * context and an update never re-renders the rest of the app. */
export interface NotificationSummaryState {
  notificationSummary?: NotificationSummary;
  notificationSummaryError?: Error;
  refreshNotificationSummary: (fresh?: boolean) => Promise<void>;
}
export const NotificationSummaryContext = createContext<NotificationSummaryState | null>(null);
export function useNotificationSummary() {
  const c = useContext(NotificationSummaryContext);
  if (!c) throw new Error("AppProvider is missing");
  return c;
}
/** The workspace navigation summary, which only the workspace layout reads. */
export const WorkspaceSummaryContext = createContext<{ workspace?: WorkspaceSummary; workspaceLoading: boolean }>({ workspaceLoading: false });
export const useWorkspaceSummary = () => useContext(WorkspaceSummaryContext);
// Shape only: consumers must use appLoading until session bootstrap completes.
const unloadedView: ViewData = {
  schemaVersion: 6,
  revision: 0,
  profiles: [],
  projects: [],
  roles: [],
  applications: [],
  expressionsOfInterest: [],
  savedSearches: [],
  invitations: [],
  offers: [],
  memberships: [],
  updates: [],
  milestones: [],
  saved: [],
  notifications: [],
  media: [],
  reports: [],
  blockedPeople: [],
  session: { profileId: null }
};
type BootstrapState = {
  data: ViewData;
  session: AuthSession;
};
type RefreshRun = {
  controller: AbortController;
  promise: Promise<void>;
  again: boolean;
};
export function AppProvider({
  children,
  application = currentApplication(),
  publicSnapshot
}: {
  children: ReactNode;
  application?: Application;
  publicSnapshot?: PublicSnapshot;
}) {
  const [presentation] = useState(() =>
    application === "foundry" &&
    publicSnapshot?.location === window.location.pathname + window.location.search
      ? publicSnapshot
      : undefined
  );
  const [resources] = useState(() => {
    const cache = new PageResourceCache();
    if (presentation) cache.seedPublic(presentation.resources);
    return cache;
  });
  const initialPresentation = useRef(!!presentation);
  const [bootstrap, setBootstrap] = useState<BootstrapState>();
  const installed = useRef<BootstrapState>(undefined);
  const [error, setError] = useState<string>();
  const errorRef = useRef<string>(undefined);
  const scope = useRef(0),
    accountGeneration = useRef(0),
    notificationGeneration = useRef(0),
    notificationSummaryGeneration = useRef(0),
    summaryRun = useRef<{
      profileId: string;
      controller: AbortController;
      promise: Promise<void>;
      again: boolean;
    }>(undefined),
    activeRun = useRef<RefreshRun>(undefined),
    auxiliary = useRef(new Set<AbortController>());
  const install = useCallback(
    (next: BootstrapState | undefined) => {
      const previousProfile = installed.current?.data.session.profileId;
      if (previousProfile && (!next || previousProfile !== next.data.session.profileId))
        clearAccountRefundIntents(application, previousProfile);
      if (
        !next ||
        (!initialPresentation.current &&
          installed.current?.data.session.profileId !== next.data.session.profileId)
      )
        resources.clear();
      else if (
        installed.current &&
        installed.current.session.account?.identityRevision !==
          next.session.account?.identityRevision
      )
        void resources.invalidate(() => true, false, true, undefined, true);
      // The server rendered public data for an anonymous visitor; a signed-in member re-reads it.
      if (initialPresentation.current && next?.data.session.profileId)
        void resources.invalidate(key => resources.hasPublicSeed(key));
      installed.current = next;
      initialPresentation.current = false;
      if (next) {
        const isMember = Boolean(
          (next.session.account || next.data.session.profileId) && !next.session.mfaChallenge
        );
        writeMemberHint(isMember);
      }
      setBootstrap(next);
    },
    [resources, application]
  );
  const reportError = useCallback((value?: string) => {
    errorRef.current = value;
    setError(value);
  }, []);
  const requestRefresh = useCallback(
    (fresh = false): Promise<void> => {
      if (activeRun.current) {
        if (fresh) activeRun.current.again = true;
        return activeRun.current.promise;
      }
      if (connectionRecovery.getSnapshot().status !== "failed") reportError();
      const epoch = scope.current;
      const run: RefreshRun = {
        controller: new AbortController(),
        promise: Promise.resolve(),
        again: false
      };
      activeRun.current = run;
      const valid = () => epoch === scope.current && !run.controller.signal.aborted;
      run.promise = (async () => {
        do {
          run.again = false;
          try {
            await withReadScope(run.controller.signal, async () => {
              // Both answer for the same cookie; the checks below run on them in the same order.
              const [nextSession, loaded] = await Promise.all([
                authClient.session(run.controller.signal, application),
                services.view(run.controller.signal)
              ]);
              if (!valid()) return;
              if (nextSession?.mfaChallenge && (nextSession.profileId || nextSession.account)) {
                install(undefined);
                throw new Error("Your sign-in could not be confirmed. Please retry.");
              }
              if (
                nextSession &&
                installed.current &&
                installed.current.data.session.profileId !== nextSession.profileId
              ) {
                accountGeneration.current++;
                notificationGeneration.current++;
                setNotificationSummary(undefined);
                install(undefined);
              }
              let next = loaded;
              // When /auth/session just adopted a cross-app sign-in (sharedSignIn) or received a
              // brand-new login cookie, the parallel /view request can return anonymous (null).
              // Re-read /view once with the established cookie before treating it as a mismatch.
              if (nextSession?.profileId && next.session.profileId === null) {
                next = await services.view(run.controller.signal);
                if (!valid()) return;
              }
              if (nextSession && nextSession.profileId !== next.session.profileId) {
                accountGeneration.current++;
                notificationGeneration.current++;
                setNotificationSummary(undefined);
                install(undefined);
                throw new Error("Your session changed. Please retry.");
              }
              const previous = installed.current;
              const sameAccount = previous?.data.session.profileId === next.session.profileId;
              const session: AuthSession = nextSession || {
                application,
                providers: [],
                profileId: next.session.profileId,
                account: null,
                csrfToken: ""
              };
              const bypassIdentityLatch =
                session.previewActive === true || isPreviewModeActive();
              install({
                data: sameAccount ? { ...next, notifications: previous!.data.notifications } : next,
                session: {
                  ...session,
                  account:
                    session.account && sameAccount && !bypassIdentityLatch
                      ? newestIdentity(previous!.session.account, session.account)
                      : session.account
                }
              });
              if (valid()) reportError();
            });
          } catch (e) {
            if (!valid() || isRequestCancelled(e)) return;
            reportError(
              e instanceof Error
                ? e.message
                : `${application === "alloy" ? "Alloy" : "Foundry"} could not load. Please retry.`
            );
          }
        } while (valid() && run.again && connectionRecovery.getSnapshot().status !== "failed");
      })().finally(() => {
        if (activeRun.current === run) activeRun.current = undefined;
      });
      return run.promise;
    },
    [application, install, reportError]
  );
  // Explicit refreshes following a mutation must run after any older read completes.
  const refresh = useCallback(async () => {
    // Reset an exhausted recovery cycle before retrying a page load. The recovery
    // listener may already have started that refresh.
    const restarted = connectionRecovery.retry();
    await requestRefresh(!restarted);
  }, [requestRefresh]);
  const refreshAccount = useCallback(
    async (reconcile = false) => {
      if (!installed.current) return;
      const generation = ++accountGeneration.current,
        profileId = installed.current.data.session.profileId,
        controller = new AbortController();
      auxiliary.current.add(controller);
      try {
        if (reconcile && profileId) await authClient.reconcileIdentity();
        if (controller.signal.aborted) return;
        const next = await authClient.session(controller.signal, application);
        const current = installed.current;
        if (
          generation !== accountGeneration.current ||
          !current ||
          current.data.session.profileId !== profileId
        )
          return;
        if (next.profileId !== profileId) {
          dispatchAccountEvent("foundry-account-changed", application);
          return;
        }
        const bypassIdentityLatch = next.previewActive === true || isPreviewModeActive();
        install({
          ...current,
          session: {
            ...next,
            account: next.account
              ? bypassIdentityLatch
                ? next.account
                : newestIdentity(current.session.account, next.account)
              : null
          }
        });
      } finally {
        auxiliary.current.delete(controller);
      }
    },
    [application, install]
  );
  const [notificationSummary, setNotificationSummary] = useState<NotificationSummary>();
  const [notificationSummaryError, setNotificationSummaryError] = useState<Error>();
  const refreshNotificationSummary = useCallback(
    (fresh = false): Promise<void> => {
      const profileId = installed.current?.data.session.profileId;
      // Every app's family bar shows the shared notifications; Alloy's session may read them too.
      if (!profileId) return Promise.resolve();
      const previous = summaryRun.current;
      if (previous?.profileId === profileId) {
        if (fresh) previous.again = true;
        return previous.promise;
      }
      const epoch = scope.current,
        run = {
          profileId,
          controller: new AbortController(),
          promise: Promise.resolve(),
          again: false
        };
      summaryRun.current = run;
      auxiliary.current.add(run.controller);
      const valid = () =>
        !run.controller.signal.aborted &&
        epoch === scope.current &&
        installed.current?.data.session.profileId === profileId;
      run.promise = (async () => {
        do {
          run.again = false;
          const generation = ++notificationSummaryGeneration.current;
          try {
            const next = await notificationServices.summary(run.controller.signal);
            if (!valid()) return;
            if (generation !== notificationSummaryGeneration.current) continue;
            if (next.profileId !== profileId) {
              dispatchAccountEvent("foundry-account-changed", application);
              return;
            }
            setNotificationSummary(next);
            setNotificationSummaryError(undefined);
          } catch (error) {
            if (
              valid() &&
              generation === notificationSummaryGeneration.current &&
              !isRequestCancelled(error)
            )
              setNotificationSummaryError(
                error instanceof Error
                  ? error
                  : new Error("Notification count could not load. Retry.")
              );
          }
        } while (valid() && run.again);
      })().finally(() => {
        auxiliary.current.delete(run.controller);
        if (summaryRun.current === run) summaryRun.current = undefined;
      });
      return run.promise;
    },
    [application]
  );
  const [notice, setNotice] = useState("");
  // A visible toast is one of the brief brand moments whose ink boils.
  useFleetingBoil(!!notice);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshNotifications = useCallback(
    async (signal?: AbortSignal) => {
      if (!installed.current || signal?.aborted) return;
      const generation = ++notificationGeneration.current;
      notificationSummaryGeneration.current++;
      const profileId = installed.current.data.session.profileId;
      const controller = new AbortController();
      const cancel = () => controller.abort(signal?.reason);
      signal?.addEventListener("abort", cancel, { once: true });
      auxiliary.current.add(controller);
      try {
        const resource = resources.get("notifications:recent");
        if (resource.stale())
          await resource.refresh(signal =>
            notificationServices.list({ page: 1, pageSize: 6 }, signal)
          );
        const snapshot = resource.snapshot();
        if (snapshot.error) throw snapshot.error;
        const next = snapshot.data as NotificationPage | undefined;
        if (!next) return;
        const current = installed.current;
        if (
          controller.signal.aborted ||
          generation !== notificationGeneration.current ||
          !current ||
          profileId !== current.data.session.profileId
        )
          return;
        if (next.profileId !== profileId) {
          dispatchAccountEvent("foundry-account-changed", application);
          return;
        }
        setNotificationSummaryError(undefined);
        install({
          ...current,
          data: { ...current.data, notifications: next.items }
        });
        setNotificationSummary({
          profileId: next.profileId,
          unread: next.unread,
          total: next.total,
          cutoff: next.cutoff
        });
      } catch (e) {
        if (!isRequestCancelled(e)) throw e;
      } finally {
        signal?.removeEventListener("abort", cancel);
        auxiliary.current.delete(controller);
      }
    },
    [application, install, resources]
  );
  useEffect(() => {
    void requestRefresh();
    const sessionScope = scope;
    const accountSequence = accountGeneration;
    const notificationSequence = notificationGeneration;
    const auxiliaryRequests = auxiliary.current;
    let focusing = false,
      lastFocus = 0;
    const focus = async (event?: Event) => {
      if (document.visibilityState === "hidden" || navigator.onLine === false || focusing) return;
      // Returning to the tab refreshes at most every 20 seconds; reconnecting always does.
      if (event?.type !== "online" && Date.now() - lastFocus < 20_000) return;
      lastFocus = Date.now();
      focusing = true;
      const epoch = scope.current;
      try {
        // Retained page resources reconcile changes after session assurance.
        // Returning to a tab does not rebuild application bootstrap.
        if (installed.current) {
          await refreshAccount();
          if (epoch === scope.current) reportError();
        } else await requestRefresh();
        if (epoch !== scope.current) return;
        const current = installed.current;
        if (!current || errorRef.current) return;
        resources.refreshActive();
        window.dispatchEvent(
          new CustomEvent("foundry-focused", {
            detail: { application, profileId: current.data.session.profileId }
          })
        );
        void refreshNotificationSummary();
      } catch (error) {
        if (epoch === scope.current && !isRequestCancelled(error))
          reportError(
            error instanceof Error ? error.message : "Couldn't refresh your account. Please try again."
          );
      } finally {
        focusing = false;
      }
    };
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    let expiryCycles = 0,
      lastExpiryAt = 0;
    const accountChanged = (event: Event) => {
      if (!eventForApplication(event, application)) return;
      const wasSignedIn = !!installed.current?.data.session.profileId;
      cancelApplicationRequests(application);
      resources.clear();
      sessionScope.current++;
      accountSequence.current++;
      notificationSequence.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliaryRequests.forEach(controller => controller.abort());
      auxiliaryRequests.clear();
      install(undefined);
      setNotificationSummary(undefined);
      setNotificationSummaryError(undefined);
      summaryRun.current = undefined;
      if (event.type === "foundry-session-expired") {
        writeMemberHint(false);
        const now = Date.now();
        if (now - lastExpiryAt > 15_000) expiryCycles = 0;
        if (wasSignedIn) {
          expiryCycles++;
          lastExpiryAt = now;
        }
        if (expiryCycles >= 3) {
          expiryCycles = 0;
          reportError("Your session could not be confirmed. Please retry.");
          return;
        }
      } else {
        expiryCycles = 0;
      }
      reportError();
      void requestRefresh();
    };
    window.addEventListener("foundry-session-expired", accountChanged);
    window.addEventListener("foundry-account-changed", accountChanged);
    const previewChanged = () => {
      resetCachedSession(application);
      cancelApplicationRequests(application);
      resources.clear();
      sessionScope.current++;
      accountSequence.current++;
      notificationSequence.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliaryRequests.forEach(controller => controller.abort());
      auxiliaryRequests.clear();
      install(undefined);
      setNotificationSummary(undefined);
      setNotificationSummaryError(undefined);
      summaryRun.current = undefined;
      reportError();
      void refreshPlatformState(true);
      void requestRefresh(true);
    };
    window.addEventListener("foundry:preview-changed", previewChanged);
    resources.onDenied = (entry, error) => {
      if ("code" in error && ["AUTH", "UNAUTHENTICATED"].includes(String(error.code)))
        dispatchAccountEvent("foundry-session-expired", application);
      else {
        const id = [...entry.paths].map(resourceEntity).find(Boolean);
        if (id)
          void resources.invalidate(
            (key, data, other) =>
              other !== entry &&
              (key.split(":").includes(id) ||
                resourceReferences(data, new Set([id])) ||
                [...other.paths].some(path => resourceEntity(path) === id)),
            true,
            false,
            error
          );
      }
    };
    const unsubscribeMutations = subscribeMutations(({ path, method, waitUntil }) => {
      const id = resourceEntity(path);
      if (method === "DELETE" && id)
        void resources.invalidate(
          (key, data) => key.split(":").includes(id) || resourceReferences(data, new Set([id])),
          true,
          false
        );
      waitUntil?.(
        resources.invalidate((key, data, entry) => {
          if (!resourceAffected(key, path)) return false;
          if (!path.startsWith("/alloy/") || !id || /^(?:alloy-search:|alloy-activity:)/.test(key))
            return true;
          return (
            key.split(":").includes(id) ||
            entry.scopes.has(`hub:${id}`) ||
            entry.scopes.has(`room:${id}`) ||
            resourceReferences(data, new Set([id])) ||
            [...entry.paths].some(read => resourceEntity(read) === id)
          );
        })
      );
      if (
        /^\/(?:profiles|availability|agreements)(?:\/|$)|^\/auth\/(?:identity|mfa)(?:\/|$)/.test(
          path
        )
      ) {
        const read = requestRefresh(true);
        waitUntil?.(read);
      }
    });
    const filesChanged = (event: Event) => {
      if (
        !eventForApplication(event, application) ||
        (event as CustomEvent<{ profileId?: string }>).detail?.profileId !==
          installed.current?.data.session.profileId
      )
        return;
      void resources.invalidate(key =>
        /^(?:my-files:|file-folder-picker:|existing-files:|uploads:|course-files:)/.test(key)
      );
    };
    window.addEventListener("foundry-files-changed", filesChanged);
    const unsubscribeRetry = connectionRecovery.subscribeRetry(() => {
      resources.refreshActive(true);
      if (activeRun.current || !installed.current || errorRef.current) void requestRefresh(true);
    });
    return () => {
      cancelApplicationRequests(application);
      resources.clear();
      sessionScope.current++;
      accountSequence.current++;
      notificationSequence.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliaryRequests.forEach(controller => controller.abort());
      auxiliaryRequests.clear();
      clearTimeout(timeout.current);
      unsubscribeRetry();
      unsubscribeMutations();
      window.removeEventListener("foundry-files-changed", filesChanged);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      window.removeEventListener("foundry-session-expired", accountChanged);
      window.removeEventListener("foundry-account-changed", accountChanged);
      window.removeEventListener("foundry:preview-changed", previewChanged);
    };
  }, [
    application,
    resources,
    install,
    reportError,
    requestRefresh,
    refreshAccount,
    refreshNotificationSummary
  ]);
  const toast = useCallback((message: string) => {
    setNotice(message);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(""), 5000);
  }, []);
  const act = useCallback(
    async <T,>(task: () => Promise<T>, message?: string) => {
      const result = await task();
      if (message) toast(message);
      return result;
    },
    [toast]
  );
  const realDebugCapable = useSyncExternalStore(
    subscribeDebugCapable,
    isRealDebugCapable,
    () => false
  );
  const clientPreview = useSyncExternalStore(
    subscribeClientPreviewOverrides,
    getClientPreviewOverrides,
    () => EMPTY_CLIENT_PREVIEW
  );
  const previewActive =
    Boolean(bootstrap?.session.previewActive) ||
    isPreviewModeActive() ||
    (realDebugCapable && Object.keys(clientPreview).length > 0);
  const publicPresentation =
    initialPresentation.current &&
    presentation?.location === window.location.pathname + window.location.search;
  // Every routed consumer reads this context; recreate it only when application state changes.
  const value = useMemo<AppState>(() => {
    const previewMfaChallenge =
      realDebugCapable && clientPreview.mfaPending
        ? {
            expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
            next:
              typeof window !== "undefined"
                ? window.location.pathname + window.location.search
                : "/workspace"
          }
        : undefined;
    return {
      application,
      resources,
      providers: bootstrap?.session.providers || [],
      data: bootstrap?.data || (publicPresentation ? presentation!.data : unloadedView),
      appLoading: !bootstrap,
      publicPresentation,
      loadError: error,
      mfaChallenge: previewMfaChallenge ?? bootstrap?.session.mfaChallenge,
      turnstileSiteKey: bootstrap?.session.turnstileSiteKey || null,
      account: bootstrap?.session.account || null,
      realDebugCapable,
      previewActive,
      refreshAccount,
      services,
      refresh,
      refreshNotifications,
      act,
      toast
    };
  }, [
    application,
    resources,
    bootstrap,
    publicPresentation,
    presentation,
    error,
    realDebugCapable,
    previewActive,
    clientPreview.mfaPending,
    refreshAccount,
    refresh,
    refreshNotifications,
    act,
    toast
  ]);
  const summary = useMemo<NotificationSummaryState>(
    () => ({ notificationSummary, notificationSummaryError, refreshNotificationSummary }),
    [notificationSummary, notificationSummaryError, refreshNotificationSummary]
  );
  return (
    <AppContext.Provider value={value}>
      <ViewDataContext.Provider value={value.data}>
        <NotificationSummaryContext.Provider value={summary}>
          {children}
          <div className={`toast ${notice ? "visible" : ""}`} role="status">
            {notice}
          </div>
        </NotificationSummaryContext.Provider>
      </ViewDataContext.Provider>
    </AppContext.Provider>
  );
}
export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error("AppProvider is missing");
  const scopedData = useContext(ViewDataContext);
  const overrides = useContext(ScopedAppOverridesContext);
  const data = scopedData ?? c.data;
  const refresh = overrides?.refresh ?? c.refresh;
  const act = overrides?.act ?? c.act;
  return useMemo(
    () => (data === c.data && refresh === c.refresh && act === c.act ? c : { ...c, data, refresh, act }),
    [c, data, refresh, act]
  );
}
/** Explicit typed hook for reading the current route/merged ViewData without subscribing to unrelated shell actions. */
export function useViewData(): ViewData {
  const scoped = useContext(ViewDataContext);
  const app = useContext(AppContext);
  if (scoped) return scoped;
  if (!app) throw new Error("AppProvider is missing");
  return app.data;
}
/** Explicit typed hook for reading only the authenticated account/loading state without re-rendering on route data updates. */
export function useSessionAccount() {
  const app = useContext(AppContext);
  if (!app) throw new Error("AppProvider is missing");
  return { account: app.account, appLoading: app.appLoading, application: app.application };
}
export function useProfile(profileId?: string | null) {
  const data = useViewData();
  return profileId ? data.profiles.find(p => p.id === profileId) : undefined;
}
export function useProject(projectId?: string | null) {
  const data = useViewData();
  return projectId ? data.projects.find(p => p.id === projectId) : undefined;
}
export function usePerson() {
  const data = useViewData();
  return data.profiles.find(p => p.id === data.session.profileId);
}
export function useTask() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ServiceError>();
  const lock = useRef(false);
  const { act } = useApp();
  async function run<T>(task: () => Promise<T>, message?: string): Promise<T | undefined> {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    try {
      return await act(task, message);
    } catch (e) {
      setError(
        e instanceof ServiceError
          ? e
          : new ServiceError(
              "UNEXPECTED",
              e instanceof Error ? e.message : "The action failed. Please retry."
            )
      );
      return undefined;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const clearError = useCallback(() => setError(undefined), []);
  return { pending, error, run, clearError };
}
