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
interface AppState {
  data: ViewData;
  workspace?: WorkspaceSummary;
  mutationRevision: number;
  loadError?: string;
  account: AuthSession["account"];
  mfaChallenge?: AuthSession["mfaChallenge"];
  refreshAccount: (reconcile?: boolean) => Promise<void>;
  services: FoundryServices;
  refresh: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  act: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
  toast: (message: string) => void;
}
const Context = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ViewData>();
  const [workspace, setWorkspace] = useState<WorkspaceSummary>();
  const [mutationRevision, setMutationRevision] = useState(0);
  const [session, setSession] = useState<AuthSession>();
  const accountGeneration = useRef(0),
    currentProfile = useRef<string | null>(null);
  const installSession = useCallback((next: AuthSession) => {
    setSession((previous) => ({
      ...next,
      account:
        next.account && previous?.profileId === next.profileId
          ? newestIdentity(previous.account, next.account)
          : next.account,
    }));
  }, []);
  const refreshAccount = useCallback(
    async (reconcile = false) => {
      if (isLocalMockMode) return;
      const generation = ++accountGeneration.current,
        profileId = currentProfile.current;
      if (reconcile && profileId && !isDemoMode)
        await authClient.reconcileIdentity();
      const next = await authClient.session();
      if (
        generation !== accountGeneration.current ||
        currentProfile.current !== profileId
      )
        return;
      if (next.profileId !== profileId) {
        window.dispatchEvent(new Event("foundry-account-changed"));
        return;
      }
      installSession(next);
    },
    [installSession],
  );
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState("");
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshGeneration = useRef(0);
  const notificationGeneration = useRef(0);
  const refreshNotifications = useCallback(async () => {
    const generation = ++notificationGeneration.current;
    const profileId = currentProfile.current;
    const next = await services.view();
    if (
      generation !== notificationGeneration.current ||
      profileId !== currentProfile.current ||
      next.session.profileId !== profileId
    )
      return;
    setData((previous) =>
      previous && previous.session.profileId === profileId
        ? { ...previous, notifications: next.notifications }
        : previous,
    );
  }, []);
  const refresh = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    const notificationEpoch = ++notificationGeneration.current;
    try {
      const next = await services.view();
      if (generation !== refreshGeneration.current) return;
      currentProfile.current = next.session.profileId;
      setData((previous) =>
        notificationEpoch === notificationGeneration.current ||
        previous?.session.profileId !== next.session.profileId
          ? next
          : { ...next, notifications: previous.notifications },
      );
      if (!isLocalMockMode) {
        const accountEpoch = ++accountGeneration.current;
        const nextSession = await authClient.session();
        if (
          generation !== refreshGeneration.current ||
          accountEpoch !== accountGeneration.current
        )
          return;
        if (nextSession.profileId === next.session.profileId)
          installSession(nextSession);
      }
      if (next.session.profileId) {
        const summary = await workspaceServices.summary();
        if (generation !== refreshGeneration.current) return;
        setWorkspace(summary);
      } else setWorkspace(undefined);
      setError(undefined);
      setMutationRevision((n) => n + 1);
    } catch (e) {
      if (generation !== refreshGeneration.current) return;
      setError(
        e instanceof Error
          ? e.message
          : "Foundry could not load. Please retry.",
      );
    }
  }, [installSession]);
  useEffect(() => {
    void refresh();
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    const accountChanged = () => {
      accountGeneration.current++;
      setSession(undefined);
      void refresh();
    };
    window.addEventListener("foundry-session-expired", accountChanged);
    window.addEventListener("foundry-account-changed", accountChanged);
    return () => {
      window.removeEventListener("focus", focus);
      window.removeEventListener("foundry-session-expired", accountChanged);
      window.removeEventListener("foundry-account-changed", accountChanged);
    };
  }, [refresh]);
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
  if (
    !data ||
    (data.session.profileId && workspace?.profileId !== data.session.profileId)
  )
    return (
      <div className="startup">
        <span className="wordmark">foundry</span>
        {error ? (
          <>
            <h1>
              {isDemoMode
                ? "The Preview Couldn’t Load"
                : "Foundry Couldn’t Load"}
            </h1>
            <p role="alert">{error}</p>
            <button className="button" onClick={() => void refresh()}>
              Retry Loading
            </button>
            {isDemoMode && (
              <button
                className="button subtle"
                onClick={() => {
                  void services.preview
                    .reset()
                    .then(refresh)
                    .catch((e) => setError(e.message));
                }}
              >
                Reset Local Demo Data
              </button>
            )}
          </>
        ) : (
          <>
            <div className="loading-line" />
            <p>Loading Foundry…</p>
          </>
        )}
      </div>
    );
  return (
    <Context.Provider
      value={{
        data,
        workspace:
          workspace?.profileId === data.session.profileId
            ? workspace
            : undefined,
        mutationRevision,
        loadError: error,
        mfaChallenge: session?.mfaChallenge,
        account:
          session?.profileId === data.session.profileId
            ? session.account
            : null,
        refreshAccount,
        services,
        refresh,
        refreshNotifications,
        act,
        toast,
      }}
    >
      {error && (
        <div className="global-error" role="alert">
          {error} <button onClick={() => void refresh()}>Retry Loading</button>
        </div>
      )}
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
