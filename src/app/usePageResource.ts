import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type SetStateAction
} from "react";
import { useApp } from "./state";
import { connectionRecovery } from "../services/connection";
import { dispatchAccountEvent } from "../services/application";
import { editorResource, type PageResource, type ResourceOptions } from "./resources";

export function usePageResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  options: ResourceOptions = {}
) {
  const {
    resources,
    application,
    data,
    appLoading,
    loadError,
    refresh: refreshApplication
  } = useApp();
  const requested = options.enabled !== false;
  const enabled = requested && !appLoading;
  const entry = resources.get(key);
  if (options.maxAge !== undefined) entry.freshFor = options.maxAge;
  if (options.hubId) entry.scopes.add(`hub:${options.hubId}`);
  if (options.roomId) entry.scopes.add(`room:${options.roomId}`);
  // A loader belongs to this key and session, never to a ref reused for a later route.
  const owners = useRef(new WeakMap<typeof entry, { load: typeof load }>());
  let owner = owners.current.get(entry);
  if (!owner) {
    owner = { load };
    owners.current.set(entry, owner);
  }
  owner.load = load;
  const profileId = data.session.profileId;
  const read = useCallback(
    async (signal: AbortSignal) => {
      const next = await owner.load(signal);
      if (
        /^notifications:/.test(key) &&
        next &&
        typeof next === "object" &&
        "profileId" in next &&
        next.profileId !== profileId
      ) {
        dispatchAccountEvent("foundry-account-changed", application);
        throw new DOMException("The account changed.", "AbortError");
      }
      if (next && typeof next === "object" && "session" in next) {
        const session = next.session;
        if (
          session &&
          typeof session === "object" &&
          "profileId" in session &&
          session.profileId !== profileId
        ) {
          dispatchAccountEvent("foundry-account-changed", application);
          throw new DOMException("The account changed.", "AbortError");
        }
      }
      return next;
    },
    [owner, profileId, application, key]
  );
  const snapshot = useSyncExternalStore(entry.subscribe, entry.snapshot, entry.snapshot);
  const publicOrientation =
    requested && appLoading && resources.hasPublicSeed(key) && snapshot.loaded;
  const automatic = options.automatic ?? !editorResource(key);
  const previousSearch = useRef<PageResource | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const detach = entry.attach(owner, read, automatic);
    const previous = previousSearch.current;
    previousSearch.current = options.searchOnly ? entry : undefined;
    if (options.searchOnly && previous && previous !== entry) previous.supersedeSearch();
    if (entry.stale(options.maxAge)) void entry.refresh(read);
    return detach;
  }, [entry, owner, read, enabled, automatic, options.maxAge, options.searchOnly]);
  const refresh = useCallback(
    async (options?: { background?: boolean; reportError?: boolean; automatic?: boolean }) => {
      if (requested && appLoading) {
        await refreshApplication();
        return;
      }
      if (!enabled) return;
      if (!options?.background && !options?.automatic) connectionRecovery.retry();
      await entry.refresh(read);
    },
    [entry, read, enabled, requested, appLoading, refreshApplication]
  );
  const setData = useCallback(
    (next: SetStateAction<T | undefined>, expectedRevision?: number) => {
      entry.set(
        previous =>
          typeof next === "function"
            ? (next as (previous: T | undefined) => T | undefined)(previous as T | undefined)
            : next,
        expectedRevision
      );
    },
    [entry]
  );
  const invalidate = useCallback(
    (message = "") => entry.invalidate(!!message, message ? new Error(message) : undefined),
    [entry]
  );
  const requestGeneration = useCallback(() => entry.revision, [entry]);
  const loadMore = useCallback(
    <P>(
      load: (signal: AbortSignal) => Promise<P>,
      merge: (previous: T | undefined, page: P) => T
    ) => entry.append(load, (previous, page) => merge(previous as T | undefined, page as P)),
    [entry]
  );
  const initializationError = useMemo(
    () => (appLoading && loadError ? new Error(loadError) : undefined),
    [appLoading, loadError]
  );
  const status = !requested
    ? "disabled"
    : appLoading
      ? initializationError
        ? "error"
        : "initializing"
      : snapshot.error
        ? "error"
        : !snapshot.loaded
          ? "loading"
          : "success";
  return {
    data: enabled || publicOrientation ? (snapshot.data as T | undefined) : undefined,
    error: requested ? initializationError || (enabled ? snapshot.error : undefined) : undefined,
    status,
    loaded: enabled && snapshot.loaded,
    loading: !publicOrientation && (status === "initializing" || status === "loading"),
    refreshing: enabled && snapshot.fetching,
    refresh,
    setData,
    invalidate,
    requestGeneration,
    loadMore
  };
}
