import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "./state";
import { expansionServices } from "../services";
import {
  connectionRecovery,
  isRequestCancelled,
  subscribeRecoveryRetry,
  withReadScope,
} from "../services/connection";
export { expansionServices };
export function useExpansion<T>(key: string, loader: () => Promise<T>) {
  const { data: app, account, mutationRevision } = useApp(),
    load = useRef(loader);
  load.current = loader;
  const [data, setData] = useState<T>(),
    [error, setError] = useState<Error>(),
    [loading, setLoading] = useState(true),
    generation = useRef(0),
    dataRef = useRef<T | undefined>(undefined),
    failedRead = useRef(false),
    controller = useRef<AbortController | undefined>(undefined),
    flight = useRef<Promise<void> | undefined>(undefined);
  const refresh = useCallback(
    async (options?: {
      background?: boolean;
      reportError?: boolean;
      automatic?: boolean;
    }) => {
      // Only an explicit Retry may reopen an exhausted recovery cycle. Focus,
      // identity updates, and rerenders retain the shared deadline/latch.
      if (
        !options?.background &&
        !options?.automatic &&
        connectionRecovery.retry()
      )
        return;
      if (flight.current) return flight.current;
      const g = ++generation.current;
      const abort = new AbortController();
      controller.current = abort;
      if (!options?.background && dataRef.current === undefined)
        setLoading(true);
      setError(undefined);
      const work = (async () => {
        try {
          const next = await withReadScope(abort.signal, load.current);
          if (g === generation.current) {
            failedRead.current = false;
            dataRef.current = next;
            setData(next);
            setError(undefined);
          }
        } catch (e) {
          if (g === generation.current && !isRequestCancelled(e))
            failedRead.current =
              e instanceof Error && "code" in e && e.code === "STORAGE";
          const accessChanged =
            e instanceof Error &&
            "code" in e &&
            [
              "UNAUTHENTICATED",
              "PERMISSION",
              "MFA_REQUIRED",
              "NOT_FOUND",
            ].includes(String(e.code));
          if (g === generation.current && accessChanged) {
            dataRef.current = undefined;
            setData(undefined);
          }
          if (
            g === generation.current &&
            !isRequestCancelled(e) &&
            (!options?.background || options.reportError || accessChanged)
          )
            setError(
              e instanceof Error
                ? e
                : new Error("This view could not load. Retry."),
            );
        } finally {
          if (g === generation.current) {
            setLoading(false);
            flight.current = undefined;
          }
        }
      })();
      flight.current = work;
      return work;
    },
    [],
  );
  useEffect(() => {
    dataRef.current = undefined;
    failedRead.current = false;
    setData(undefined);
    void refresh({ automatic: true });
    return () => {
      generation.current++;
      controller.current?.abort();
      flight.current = undefined;
    };
  }, [key, app.session.profileId, refresh]);
  useEffect(
    () =>
      subscribeRecoveryRetry(() => {
        if (failedRead.current || dataRef.current === undefined)
          void refresh({ automatic: true });
      }),
    [refresh],
  );
  const invalidate = useCallback(() => {
    generation.current++;
    controller.current?.abort();
    flight.current = undefined;
    void refresh({ background: true });
  }, [refresh]);
  const identityRevision = useRef(account?.identityRevision);
  useEffect(() => {
    if (identityRevision.current !== account?.identityRevision) {
      identityRevision.current = account?.identityRevision;
      invalidate();
    }
  }, [account?.identityRevision, invalidate]);
  const previousMutation = useRef(mutationRevision);
  useEffect(() => {
    if (previousMutation.current !== mutationRevision) {
      previousMutation.current = mutationRevision;
      if (!/^(editor:|market-editor:)/.test(key)) invalidate();
    }
  }, [mutationRevision, invalidate, key]);
  const scope = useRef(key);
  scope.current = key;
  const update = useCallback(
    (next: T, expectedGeneration?: number) => {
      if (
        scope.current !== key ||
        (expectedGeneration !== undefined &&
          expectedGeneration !== generation.current)
      )
        return;
      generation.current++;
      controller.current?.abort();
      flight.current = undefined;
      dataRef.current = next;
      failedRead.current = false;
      setData(next);
      setError(undefined);
      setLoading(false);
    },
    [key],
  );
  const requestGeneration = useCallback(() => generation.current, []);
  return { data, error, loading, refresh, update, requestGeneration };
}
