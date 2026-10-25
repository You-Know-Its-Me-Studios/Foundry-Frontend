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
import { isDemoMode } from "../services/api";
import type { FoundryServices } from "../services/contracts";
interface AppState {
  data: ViewData;
  services: FoundryServices;
  refresh: () => Promise<void>;
  act: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
  toast: (message: string) => void;
}
const Context = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ViewData>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState("");
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshGeneration = useRef(0);
  const refresh = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    try {
      const next = await services.view();
      if (generation !== refreshGeneration.current) return;
      setData(next);
      setError(undefined);
    } catch (e) {
      if (generation !== refreshGeneration.current) return;
      setError(
        e instanceof Error
          ? e.message
          : "Foundry could not load. Please retry.",
      );
    }
  }, []);
  useEffect(() => {
    void refresh();
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    window.addEventListener("foundry-session-expired", focus);
    return () => {
      window.removeEventListener("focus", focus);
      window.removeEventListener("foundry-session-expired", focus);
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
  if (!data)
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
            <p>Opening the project workspace…</p>
          </>
        )}
      </div>
    );
  return (
    <Context.Provider value={{ data, services, refresh, act, toast }}>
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
