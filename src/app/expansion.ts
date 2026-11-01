import { dispatchAccountEvent, eventForApplication } from "../services/application";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "./state";
import { expansionServices } from "../services";
import { resourceAffected, subscribeMutations } from "../services/data";
import {
  connectionRecovery,
  isRequestCancelled,
  subscribeRecoveryRetry,
  withReadScope,
} from "../services/connection";
export { expansionServices };
export function useExpansion<T>(key: string, loader: () => Promise<T>, options: { enabled?: boolean } = {}) {
  const enabled = options.enabled !== false, enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const { data: app, account, application } = useApp(),
    load = useRef(loader);
  load.current = loader;
  const resource = JSON.stringify([application, key, app.session.profileId]), currentResource = useRef(resource);
  currentResource.current = resource;
  const currentProfile = useRef(app.session.profileId);
  currentProfile.current = app.session.profileId;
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
      if (!enabledRef.current) return;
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
          if (g === generation.current && next && typeof next === "object" && "session" in next) {
            const session = next.session;
            if (session && typeof session === "object" && "profileId" in session && session.profileId !== currentProfile.current) {
              dispatchAccountEvent("foundry-account-changed", application);
              throw new Error("Your account changed. Retry this view.");
            }
          }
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
    if (enabled) void refresh({ automatic: true });
    else setActivity({ resource, loading: false });
    return () => {
      generation.current++;
      controller.current?.abort();
      flight.current = undefined;
    };
  }, [application, key, app.session.profileId, enabled, refresh]);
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
    return refresh({ background: true, reportError: true });
  }, [refresh]);
  useEffect(() => {
    const focus = (event: Event) => {
      if (!eventForApplication(event, application)) return;
      if ((event as CustomEvent<{ profileId: string | null }>).detail.profileId !== currentProfile.current) return;
      if (enabledRef.current && !flight.current && document.visibilityState !== "hidden") void refresh({ background: true, automatic: true, reportError: true });
    };
    window.addEventListener("foundry-focused", focus);
    return () => window.removeEventListener("foundry-focused", focus);
  }, [application, refresh]);
  const identityRevision = useRef(account?.identityRevision);
  useEffect(() => {
    if (identityRevision.current !== account?.identityRevision) {
      identityRevision.current = account?.identityRevision;
      invalidate();
    }
  }, [account?.identityRevision, invalidate]);
  useEffect(() => subscribeMutations(({ path, waitUntil }) => {
    if (enabledRef.current && resourceAffected(key, path)) { const read = invalidate(); if (read) waitUntil?.(read); }
  }), [key, invalidate]);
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
  return { data: result?.resource === resource ? result.value : undefined, error: failure?.resource === resource ? failure.value : undefined, loading: enabled && (activity.resource !== resource || activity.loading), refresh, update, requestGeneration };
}
