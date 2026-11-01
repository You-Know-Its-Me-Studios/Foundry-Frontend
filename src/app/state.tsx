import { cancelApplicationRequests, currentApplication, dispatchAccountEvent, eventForApplication, type Application } from "../services/application";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ServiceError, type ViewData } from "../domain/models";
import { services } from "../services";
import { notificationServices, subscribeMutations, type NotificationSummary } from "../services/data";
import {
  authClient,
  isDemoMode,
  isLocalMockMode,
  type AuthSession,
} from "../services/api";
import { newestIdentity } from "../domain/identity";
import {
  type WorkspaceSummary,
} from "../services/workspace";
import type { FoundryServices } from "../services/contracts";
import {
  connectionRecovery,
  isRequestCancelled,
  withReadScope,
} from "../services/connection";
export interface AppState {
  application: Application;
  providers: AuthSession["providers"];
  data: ViewData;
  appLoading: boolean;
  workspace?: WorkspaceSummary;
  loadError?: string;
  account: AuthSession["account"];
  mfaChallenge?: AuthSession["mfaChallenge"];
  refreshAccount: (reconcile?: boolean) => Promise<void>;
  services: FoundryServices;
  refresh: () => Promise<void>;
  refreshNotifications: (signal?: AbortSignal) => Promise<void>;
  notificationSummary?: NotificationSummary;
  refreshNotificationSummary: (fresh?: boolean) => Promise<void>;
  notificationSummaryError?: Error;
  act: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
  toast: (message: string) => void;
}
export const AppContext = createContext<AppState | null>(null);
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
  follows: [],
  notifications: [],
  media: [],
  reports: [],
  blockedPeople: [],
  session: { profileId: null },
  config: { latency: 0, failNext: null },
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
export function AppProvider({ children, application = currentApplication() }: { children: ReactNode; application?: Application }) {
  const [bootstrap, setBootstrap] = useState<BootstrapState>();
  const installed = useRef<BootstrapState>(undefined);
  const [error, setError] = useState<string>();
  const errorRef = useRef<string>(undefined);
  const scope = useRef(0),
    accountGeneration = useRef(0),
    notificationGeneration = useRef(0),
    notificationSummaryGeneration = useRef(0),
    summaryRun = useRef<{ profileId: string; controller: AbortController; promise: Promise<void>; again: boolean }>(undefined),
    activeRun = useRef<RefreshRun>(undefined),
    auxiliary = useRef(new Set<AbortController>());
  const install = useCallback((next: BootstrapState | undefined) => {
    installed.current = next;
    setBootstrap(next);
  }, []);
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
        again: false,
      };
      activeRun.current = run;
      const valid = () =>
        epoch === scope.current && !run.controller.signal.aborted;
      run.promise = (async () => {
        do {
          run.again = false;
          try {
            await withReadScope(run.controller.signal, async () => {
              const nextSession = isLocalMockMode
                ? undefined
                : await authClient.session(run.controller.signal, application);
              if (!valid()) return;
              if (
                nextSession?.mfaChallenge &&
                (nextSession.profileId || nextSession.account)
              ) {
                install(undefined);
                throw new Error(
                  "Your sign-in could not be confirmed. Please retry.",
                );
              }
              if (
                nextSession &&
                installed.current &&
                installed.current.data.session.profileId !==
                  nextSession.profileId
              ) {
                accountGeneration.current++;
                notificationGeneration.current++;
                setNotificationSummary(undefined);
                install(undefined);
              }
              const loaded = await services.view(run.controller.signal);
              const next = isLocalMockMode ? { ...unloadedView, revision: loaded.revision, config: loaded.config, session: loaded.session, profiles: loaded.profiles.filter(person => person.id === loaded.session.profileId) } : loaded;
              if (!valid()) return;
              if (
                nextSession &&
                nextSession.profileId !== next.session.profileId
              ) {
                accountGeneration.current++;
                notificationGeneration.current++;
                setNotificationSummary(undefined);
                install(undefined);
                throw new Error("Your session changed. Please retry.");
              }
              const previous = installed.current;
              const sameAccount =
                previous?.data.session.profileId === next.session.profileId;
              const session: AuthSession = nextSession || {
                application, providers: [],
                profileId: next.session.profileId,
                account: null,
                csrfToken: "",
              };
              install({
                data: sameAccount
                  ? { ...next, notifications: previous!.data.notifications }
                  : next,
                session: {
                  ...session,
                  account:
                    session.account && sameAccount
                      ? newestIdentity(
                          previous!.session.account,
                          session.account,
                        )
                      : session.account,
                },
              });
              if (valid()) reportError();
            });
          } catch (e) {
            if (!valid() || isRequestCancelled(e)) return;
            reportError(
              e instanceof Error
                ? e.message
                : `${application === "alloy" ? "Alloy" : "Foundry"} could not load. Please retry.`,
            );
          }
        } while (
          valid() &&
          run.again &&
          connectionRecovery.getSnapshot().status !== "failed"
        );
      })().finally(() => {
        if (activeRun.current === run) activeRun.current = undefined;
      });
      return run.promise;
    },
    [application, install, reportError],
  );
  // Explicit refreshes following a mutation must run after any older read completes.
  const refresh = useCallback(async () => {
    await requestRefresh(true);
  }, [requestRefresh]);
  const refreshAccount = useCallback(
    async (reconcile = false) => {
      if (isLocalMockMode || !installed.current) return;
      const generation = ++accountGeneration.current,
        profileId = installed.current.data.session.profileId,
        controller = new AbortController();
      auxiliary.current.add(controller);
      try {
        if (reconcile && profileId && !isDemoMode)
          await authClient.reconcileIdentity();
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
        install({
          ...current,
          session: {
            ...next,
            account: next.account
              ? newestIdentity(current.session.account, next.account)
              : null,
          },
        });
      } finally {
        auxiliary.current.delete(controller);
      }
    },
    [application, install],
  );
  const [notificationSummary, setNotificationSummary] = useState<NotificationSummary>();
  const [notificationSummaryError, setNotificationSummaryError] = useState<Error>();
  const refreshNotificationSummary = useCallback((fresh = false): Promise<void> => {
    const profileId = installed.current?.data.session.profileId;
    if (!profileId || application !== "foundry") return Promise.resolve();
    const previous = summaryRun.current;
    if (previous?.profileId === profileId) { if (fresh) previous.again = true; return previous.promise; }
    const epoch = scope.current, run = { profileId, controller: new AbortController(), promise: Promise.resolve(), again: false };
    summaryRun.current = run;
    auxiliary.current.add(run.controller);
    const valid = () => !run.controller.signal.aborted && epoch === scope.current && installed.current?.data.session.profileId === profileId;
    run.promise = (async () => {
      do {
        run.again = false;
        const generation = ++notificationSummaryGeneration.current;
        try {
          const next = await notificationServices.summary(run.controller.signal);
          if (!valid()) return;
          if (generation !== notificationSummaryGeneration.current) continue;
          if (next.profileId !== profileId) { dispatchAccountEvent("foundry-account-changed", application); return; }
          setNotificationSummary(next); setNotificationSummaryError(undefined);
        } catch (error) {
          if (valid() && generation === notificationSummaryGeneration.current && !isRequestCancelled(error)) setNotificationSummaryError(error instanceof Error ? error : new Error("Notification count could not load. Retry."));
        }
      } while (valid() && run.again);
    })().finally(() => { auxiliary.current.delete(run.controller); if (summaryRun.current === run) summaryRun.current = undefined; });
    return run.promise;
  }, [application]);
  const [notice, setNotice] = useState("");
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshNotifications = useCallback(
    async (signal?: AbortSignal) => {
      if (application !== "foundry" || !installed.current || signal?.aborted) return;
      const generation = ++notificationGeneration.current;
      notificationSummaryGeneration.current++;
      const profileId = installed.current.data.session.profileId;
      const controller = new AbortController();
      const cancel = () => controller.abort(signal?.reason);
      signal?.addEventListener("abort", cancel, { once: true });
      auxiliary.current.add(controller);
      try {
        const next = await notificationServices.list({ page: 1, pageSize: 6 }, controller.signal);
        const current = installed.current;
        if (
          controller.signal.aborted ||
          generation !== notificationGeneration.current ||
          !current ||
          profileId !== current.data.session.profileId
        )
          return;
        if (next.profileId !== profileId) { dispatchAccountEvent("foundry-account-changed", application); return; }
        setNotificationSummaryError(undefined);
        install({
          ...current,
          data: { ...current.data, notifications: next.items },
        });
        setNotificationSummary({ profileId: next.profileId, unread: next.unread, total: next.total, cutoff: next.cutoff });
      } catch (e) {
        if (!isRequestCancelled(e)) throw e;
      } finally {
        signal?.removeEventListener("abort", cancel);
        auxiliary.current.delete(controller);
      }
    },
    [application, install],
  );
  useEffect(() => {
    void requestRefresh();
    let focusing = false;
    const focus = async () => {
      if (document.visibilityState === "hidden" || navigator.onLine === false || focusing) return;
      focusing = true;
      const epoch = scope.current;
      try {
        // Alloy's stream and retained resources reconcile workspace changes. A
        // tab return needs current session assurance, not another app bootstrap.
        if (application === "alloy" && installed.current) {
          await refreshAccount();
          if (epoch === scope.current) reportError();
        }
        else await requestRefresh();
        if (epoch !== scope.current) return;
        const current = installed.current;
        if (!current || errorRef.current) return;
        window.dispatchEvent(new CustomEvent("foundry-focused", { detail: { application, profileId: current.data.session.profileId } }));
        void refreshNotificationSummary();
      } catch (error) {
        if (epoch === scope.current && !isRequestCancelled(error)) reportError(error instanceof Error ? error.message : "Your account could not refresh. Please retry.");
      } finally { focusing = false; }
    };
    window.addEventListener("focus", focus);
    const accountChanged = (event: Event) => {
      if (!eventForApplication(event, application)) return;
      cancelApplicationRequests(application);
      scope.current++;
      accountGeneration.current++;
      notificationGeneration.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliary.current.forEach((controller) => controller.abort());
      auxiliary.current.clear();
      install(undefined);
      setNotificationSummary(undefined);
      setNotificationSummaryError(undefined);
      summaryRun.current = undefined;
      reportError();
      void requestRefresh();
    };
    window.addEventListener("foundry-session-expired", accountChanged);
    window.addEventListener("foundry-account-changed", accountChanged);
    const unsubscribeMutations = subscribeMutations(({ path, waitUntil }) => {
      if (/^\/(?:profiles|availability|agreements)(?:\/|$)|^\/auth\/(?:identity|mfa)(?:\/|$)/.test(path)) { const read = requestRefresh(true); waitUntil?.(read); }
    });
    const unsubscribeRetry = connectionRecovery.subscribeRetry(() => {
      if (activeRun.current || !installed.current || errorRef.current)
        void requestRefresh(true);
    });
    return () => {
      cancelApplicationRequests(application);
      scope.current++;
      accountGeneration.current++;
      notificationGeneration.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliary.current.forEach((controller) => controller.abort());
      auxiliary.current.clear();
      clearTimeout(timeout.current);
      unsubscribeRetry();
      unsubscribeMutations();
      window.removeEventListener("focus", focus);
      window.removeEventListener("foundry-session-expired", accountChanged);
      window.removeEventListener("foundry-account-changed", accountChanged);
    };
  }, [application, install, reportError, requestRefresh, refreshAccount, refreshNotificationSummary]);
  const toast = useCallback((message: string) => {
    setNotice(message);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(""), 5000);
  }, []);
  const act = useCallback(
    async <T,>(task: () => Promise<T>, message?: string) => {
      const result = await task();
      if (isLocalMockMode) {
        await refresh();
        window.dispatchEvent(new CustomEvent("foundry-data-mutated", { detail: { application, path: "*" } }));
      }
      if (message) toast(message);
      return result;
    },
    [application, refresh, toast],
  );
  return (
    <AppContext.Provider
      value={{
        application,
        providers: bootstrap?.session.providers || [],
        data: bootstrap?.data || unloadedView,
        appLoading: !bootstrap,
        loadError: error,
        mfaChallenge: bootstrap?.session.mfaChallenge,
        account: bootstrap?.session.account || null,
        refreshAccount,
        services,
        refresh,
        refreshNotifications,
        notificationSummary,
        notificationSummaryError,
        refreshNotificationSummary,
        act,
        toast,
      }}
    >
      {children}
      <div className={`toast ${notice ? "visible" : ""}`} role="status">
        {notice}
      </div>
    </AppContext.Provider>
  );
}
export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error("AppProvider is missing");
  return c;
}
export function usePerson() {
  const { data } = useApp();
  return data.profiles.find((p) => p.id === data.session.profileId);
}
export function useTask() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ServiceError>();
  const lock = useRef(false);
  const { act } = useApp();
  async function run<T>(
    task: () => Promise<T>,
    message?: string,
  ): Promise<T | undefined> {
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
              "SIMULATED",
              e instanceof Error
                ? e.message
                : "The action failed. Please retry.",
            ),
      );
      return undefined;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return { pending, error, run, clearError: () => setError(undefined) };
}
