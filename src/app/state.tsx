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
import {
  authClient,
  isDemoMode,
  isLocalMockMode,
  type AuthSession,
} from "../services/api";
import { newestIdentity } from "../domain/identity";
import {
  workspaceServices,
  type WorkspaceSummary,
} from "../services/workspace";
import type { FoundryServices } from "../services/contracts";
import {
  connectionRecovery,
  isRequestCancelled,
  withReadScope,
} from "../services/connection";
interface AppState {
  data: ViewData;
  appLoading: boolean;
  workspace?: WorkspaceSummary;
  mutationRevision: number;
  loadError?: string;
  account: AuthSession["account"];
  mfaChallenge?: AuthSession["mfaChallenge"];
  refreshAccount: (reconcile?: boolean) => Promise<void>;
  services: FoundryServices;
  refresh: () => Promise<void>;
  refreshNotifications: (signal?: AbortSignal) => Promise<void>;
  act: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
  toast: (message: string) => void;
}
const Context = createContext<AppState | null>(null);
// Shape only: consumers must use appLoading until a server snapshot is installed.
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
type AppSnapshot = {
  data: ViewData;
  session: AuthSession;
  workspace?: WorkspaceSummary;
};
type RefreshRun = {
  controller: AbortController;
  promise: Promise<void>;
  again: boolean;
};
export function AppProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AppSnapshot>();
  const installed = useRef<AppSnapshot>(undefined);
  const [mutationRevision, setMutationRevision] = useState(0);
  const [error, setError] = useState<string>();
  const errorRef = useRef<string>(undefined);
  const scope = useRef(0),
    accountGeneration = useRef(0),
    notificationGeneration = useRef(0),
    activeRun = useRef<RefreshRun>(undefined),
    auxiliary = useRef(new Set<AbortController>());
  const install = useCallback((next: AppSnapshot | undefined) => {
    installed.current = next;
    setSnapshot(next);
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
          const notificationEpoch = ++notificationGeneration.current;
          try {
            await withReadScope(run.controller.signal, async () => {
              const nextSession = isLocalMockMode
                ? undefined
                : await authClient.session(run.controller.signal);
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
                install(undefined);
              }
              const next = await services.view(run.controller.signal);
              if (!valid()) return;
              if (
                nextSession &&
                nextSession.profileId !== next.session.profileId
              ) {
                accountGeneration.current++;
                install(undefined);
                throw new Error("Your session changed. Please retry.");
              }
              const previous = installed.current;
              const sameAccount =
                previous?.data.session.profileId === next.session.profileId;
              const session: AuthSession = nextSession || {
                profileId: next.session.profileId,
                account: null,
                csrfToken: "",
              };
              install({
                data:
                  notificationEpoch === notificationGeneration.current ||
                  !sameAccount
                    ? next
                    : { ...next, notifications: previous!.data.notifications },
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
                workspace: sameAccount && !session.account?.onboardingRequired ? previous?.workspace : undefined,
              });
              if (next.session.profileId && !session.account?.onboardingRequired) {
                const workspace = await workspaceServices.summary(
                  run.controller.signal,
                );
                if (!valid()) return;
                if (workspace.profileId !== next.session.profileId) {
                  accountGeneration.current++;
                  install(undefined);
                  throw new Error("Your session changed. Please retry.");
                }
                const current = installed.current;
                if (current?.data.session.profileId === workspace.profileId)
                  install({ ...current, workspace });
              }
              if (valid()) reportError();
            });
          } catch (e) {
            if (!valid() || isRequestCancelled(e)) return;
            reportError(
              e instanceof Error
                ? e.message
                : "Foundry could not load. Please retry.",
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
    [install, reportError],
  );
  // Explicit refreshes following a mutation must run after any older read completes.
  const refresh = useCallback(async () => {
    const epoch = scope.current;
    await requestRefresh(true);
    if (epoch === scope.current && installed.current)
      setMutationRevision((n) => n + 1);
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
        const next = await authClient.session(controller.signal);
        const current = installed.current;
        if (
          generation !== accountGeneration.current ||
          !current ||
          current.data.session.profileId !== profileId
        )
          return;
        if (next.profileId !== profileId) {
          window.dispatchEvent(new Event("foundry-account-changed"));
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
    [install],
  );
  const [notice, setNotice] = useState("");
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshNotifications = useCallback(
    async (signal?: AbortSignal) => {
      if (!installed.current || signal?.aborted) return;
      const generation = ++notificationGeneration.current;
      const profileId = installed.current.data.session.profileId;
      const controller = new AbortController();
      const cancel = () => controller.abort(signal?.reason);
      signal?.addEventListener("abort", cancel, { once: true });
      auxiliary.current.add(controller);
      try {
        const next = await services.view(controller.signal);
        const current = installed.current;
        if (
          controller.signal.aborted ||
          generation !== notificationGeneration.current ||
          !current ||
          profileId !== current.data.session.profileId
        )
          return;
        if (next.session.profileId !== profileId) {
          window.dispatchEvent(new Event("foundry-account-changed"));
          return;
        }
        install({
          ...current,
          data: { ...current.data, notifications: next.notifications },
        });
      } catch (e) {
        if (!isRequestCancelled(e)) throw e;
      } finally {
        signal?.removeEventListener("abort", cancel);
        auxiliary.current.delete(controller);
      }
    },
    [install],
  );
  useEffect(() => {
    void requestRefresh();
    const focus = () => {
      if (document.visibilityState !== "hidden") void requestRefresh();
    };
    window.addEventListener("focus", focus);
    const accountChanged = () => {
      scope.current++;
      accountGeneration.current++;
      notificationGeneration.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliary.current.forEach((controller) => controller.abort());
      auxiliary.current.clear();
      install(undefined);
      reportError();
      void requestRefresh();
    };
    window.addEventListener("foundry-session-expired", accountChanged);
    window.addEventListener("foundry-account-changed", accountChanged);
    const unsubscribeRetry = connectionRecovery.subscribeRetry(() => {
      if (activeRun.current || !installed.current || errorRef.current)
        void requestRefresh(true);
    });
    return () => {
      scope.current++;
      accountGeneration.current++;
      notificationGeneration.current++;
      activeRun.current?.controller.abort();
      activeRun.current = undefined;
      auxiliary.current.forEach((controller) => controller.abort());
      auxiliary.current.clear();
      clearTimeout(timeout.current);
      unsubscribeRetry();
      window.removeEventListener("focus", focus);
      window.removeEventListener("foundry-session-expired", accountChanged);
      window.removeEventListener("foundry-account-changed", accountChanged);
    };
  }, [install, reportError, requestRefresh]);
  const toast = useCallback((message: string) => {
    setNotice(message);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(""), 5000);
  }, []);
  const act = useCallback(
    async <T,>(task: () => Promise<T>, message?: string) => {
      const result = await task();
      await refresh();
      if (message) toast(message);
      return result;
    },
    [refresh, toast],
  );
  return (
    <Context.Provider
      value={{
        data: snapshot?.data || unloadedView,
        appLoading: !snapshot,
        workspace: snapshot?.workspace,
        mutationRevision,
        loadError: error,
        mfaChallenge: snapshot?.session.mfaChallenge,
        account: snapshot?.session.account || null,
        refreshAccount,
        services,
        refresh,
        refreshNotifications,
        act,
        toast,
      }}
    >
      {children}
      <div className={`toast ${notice ? "visible" : ""}`} role="status">
        {notice}
      </div>
    </Context.Provider>
  );
}
export function useApp() {
  const c = useContext(Context);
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
