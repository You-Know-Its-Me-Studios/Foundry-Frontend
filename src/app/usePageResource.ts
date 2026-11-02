import { useCallback, useEffect, useMemo, useSyncExternalStore, type SetStateAction } from "react";
import { useApp } from "./state";
import { connectionRecovery } from "../services/connection";
import { dispatchAccountEvent } from "../services/application";
import { editorResource, type ResourceOptions } from "./resources";

export function usePageResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>, options: ResourceOptions = {}) {
  const { resources, application, data, appLoading } = useApp();
  const enabled = options.enabled !== false && !appLoading;
  const entry = resources.get(key);
  if (options.maxAge !== undefined) entry.freshFor = options.maxAge;
  if (options.hubId) entry.scopes.add(`hub:${options.hubId}`);
  if (options.roomId) entry.scopes.add(`room:${options.roomId}`);
  // A loader belongs to this key and session, never to a ref reused for a later route.
  const owner = useMemo(() => ({ load }), [entry]); owner.load = load;
  const profileId = data.session.profileId;
  const read = useCallback(async (signal: AbortSignal) => {
    const next = await owner.load(signal);
    if (/^notifications:/.test(key) && next && typeof next === "object" && "profileId" in next && next.profileId !== profileId) {
      dispatchAccountEvent("foundry-account-changed", application);
      throw new DOMException("The account changed.", "AbortError");
    }
    if (next && typeof next === "object" && "session" in next) {
      const session = next.session;
      if (session && typeof session === "object" && "profileId" in session && session.profileId !== profileId) {
        dispatchAccountEvent("foundry-account-changed", application);
        throw new DOMException("The account changed.", "AbortError");
      }
    }
    return next;
  }, [owner, profileId, application, key]);
  const snapshot = useSyncExternalStore(entry.subscribe, entry.snapshot, entry.snapshot);
  const automatic = options.automatic ?? !editorResource(key);
  useEffect(() => {
    if (!enabled) return;
    const detach = entry.attach(owner, read, automatic);
    if (entry.stale(options.maxAge)) void entry.refresh(read);
    return detach;
  }, [entry, owner, read, enabled, automatic, options.maxAge]);
  const refresh = useCallback(async (options?: { background?: boolean; reportError?: boolean; automatic?: boolean }) => {
    if (!enabled) return;
    if (!options?.background && !options?.automatic) connectionRecovery.retry();
    await entry.refresh(read);
  }, [entry, read, enabled]);
  const setData = useCallback((next: SetStateAction<T | undefined>, expectedRevision?: number) => {
    entry.set(previous => typeof next === "function" ? (next as (previous: T | undefined) => T | undefined)(previous as T | undefined) : next, expectedRevision);
  }, [entry]);
  const invalidate = useCallback((message = "") => entry.invalidate(!!message, message ? new Error(message) : undefined), [entry]);
  const requestGeneration = useCallback(() => entry.revision, [entry]);
  const loadMore = useCallback(<P,>(load: (signal: AbortSignal) => Promise<P>, merge: (previous: T | undefined, page: P) => T) =>
    entry.append(load, (previous, page) => merge(previous as T | undefined, page as P)), [entry]);
  return { data: enabled ? snapshot.data as T | undefined : undefined, error: enabled ? snapshot.error : undefined, loading: enabled && !snapshot.loaded && !snapshot.error,
    refreshing: snapshot.fetching, refresh, setData, invalidate, requestGeneration, loadMore };
}
