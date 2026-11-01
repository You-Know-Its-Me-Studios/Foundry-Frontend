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
  const resource = JSON.stringify([key, app.session.profileId]), currentResource = useRef(resource);
  currentResource.current = resource;
  const [result, setResult] = useState<{ resource: string; value: T }>(),
    [failure, setFailure] = useState<{ resource: string; value: Error }>(),
    [activity, setActivity] = useState({ resource, loading: true }),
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
      const owner = currentResource.current;
      const g = ++generation.current;
      const abort = new AbortController();
      controller.current = abort;
      if (!options?.background && dataRef.current === undefined)
        setActivity({ resource: owner, loading: true });
      setFailure(undefined);
      const work = (async () => {
        try {
          const next = await withReadScope(abort.signal, load.current);
          if (g === generation.current) {
            failedRead.current = false;
            dataRef.current = next;
            setResult({ resource: owner, value: next });
            setFailure(undefined);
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
            setResult(undefined);
          }
          if (
            g === generation.current &&
            !isRequestCancelled(e) &&
            (!options?.background || options.reportError || accessChanged)
          )
            setFailure({ resource: owner, value: e instanceof Error
                ? e
                : new Error("This view could not load. Retry.") });
        } finally {
          if (g === generation.current) {
            setActivity({ resource: owner, loading: false });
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
    setResult(undefined);
    setFailure(undefined);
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
  const update = useCallback(
    (next: T, expectedGeneration?: number) => {
      if (
        currentResource.current !== resource ||
        (expectedGeneration !== undefined &&
          expectedGeneration !== generation.current)
      )
        return;
      generation.current++;
      controller.current?.abort();
      flight.current = undefined;
      dataRef.current = next;
      failedRead.current = false;
      setResult({ resource, value: next });
      setFailure(undefined);
      setActivity({ resource, loading: false });
    },
    [resource],
  );
  const requestGeneration = useCallback(() => generation.current, []);
  // A route can reuse this component before its key-change effect runs. Never
  // expose another resource's rows (or another account's records) in that render.
  return { data: result?.resource === resource ? result.value : undefined, error: failure?.resource === resource ? failure.value : undefined, loading: activity.resource !== resource || activity.loading, refresh, update, requestGeneration };
}
