import { legacyAlloyPath } from "../domain/origins";
import { alloyPath } from "../domain/origins";
import { reconcilePageResources } from "./pageResources";
import { applyNavigationConversation, isDirectConversation } from "./conversations";
import { accessFailure, type ResourceOptions } from "../app/resources";
import { usePageResource } from "../app/usePageResource";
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
import { useApp } from "../app/state";
import { isDemoMode } from "../services/api";
import { currentApplication, dispatchAccountEvent } from "../services/application";
import { useLocation } from "react-router-dom";
import { alloyApi, type Bootstrap, type Community, type Conversation, type Home } from "./api";
import { connectAlloyLive, type LiveBatch } from "./live";
import {
  ALLOY_ACCESS_KEY,
  hasAlloyLive,
  hasAlloyWorkspace,
  useAlloyAccess,
  type AlloyAccess
} from "./access";
import { MessagingSession } from "./delivery";
import {
  redactConversationPreview,
  type RetainedData,
  type RetainedResource,
  type HistoryData,
  type HistoryKey
} from "./retained";

function latestConversation(
  row: import("./api").Conversation,
  started: Map<string, import("./api").Conversation>,
  current: Map<string, import("./api").Conversation>
) {
  const event = current.get(row.id);
  return event && event !== started.get(row.id) ? event : row;
}

function useRetainedResource<T extends RetainedData>(
  resource: RetainedResource<T>,
  load: (signal: AbortSignal) => Promise<T>
) {
  const loaders = useRef(new WeakMap<typeof resource, { current: typeof load }>());
  let loader = loaders.current.get(resource);
  if (!loader) {
    loader = { current: load };
    loaders.current.set(resource, loader);
  }
  loader.current = load;
  const snapshot = useSyncExternalStore(resource.subscribe, resource.snapshot, resource.snapshot);
  const refresh = useCallback(() => resource.refresh(loader.current, true), [resource, loader]);
  useEffect(() => {
    void resource.refresh(loader.current);
  }, [resource, loader]);
  return { ...snapshot, refresh, setData: resource.setData, invalidate: resource.invalidate };
}
export function useConversationDetail(id: string) {
  const { messaging } = useAlloy();
  return useRetainedResource(messaging.conversations.main(id), signal =>
    alloyApi.conversation(id, signal)
  );
}
export function useConversationHistory(
  id: string,
  key: HistoryKey,
  load: (signal: AbortSignal) => Promise<HistoryData>
) {
  const { messaging } = useAlloy();
  return useRetainedResource(messaging.conversations.history(id, key), load);
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "This could not be completed. Please retry.";
}
/** Async completions may update navigation only while their original task is current. */
export function useTaskScope(identity = "") {
  const location = useLocation(),
    actorId = useApp().data.session.profileId,
    key = `${actorId || "guest"}:${location.key}:${identity}`;
  const scope = useRef({ key, generation: 0, mounted: true });
  if (scope.current.key !== key) {
    scope.current.key = key;
    scope.current.generation++;
  }
  const generation = scope.current.generation;
  useEffect(() => {
    const lifecycle = scope.current;
    lifecycle.mounted = true;
    return () => {
      lifecycle.mounted = false;
    };
  }, []);
  return () => scope.current.mounted && scope.current.generation === generation;
}
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string,
  options: ResourceOptions = {}
) {
  const state = usePageResource(key, load, options);
  const refreshResource = state.refresh;
  const refresh = useCallback(
    () => refreshResource({ background: true, reportError: true }),
    [refreshResource]
  );
  return { ...state, error: state.error?.message || "", refresh };
}
export function useAction(after?: () => void | Promise<void>) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const locked = useRef(false);
  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      const result = await action();
      await after?.();
      return result;
    } catch (e) {
      setError(errorText(e));
      return undefined;
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return { run, pending, error, clearError: () => setError("") };
}

let unread = 0;
let unreadError = "";
const listeners = new Set<() => void>();
export function publishAlloyUnread(value: number) {
  if (unread !== value) {
    unread = value;
    listeners.forEach(listener => listener());
  }
}
export function useAlloyUnread() {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => unread,
    () => 0
  );
}
export function useAlloyUnreadError() {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => unreadError,
    () => ""
  );
}
export const notificationPreferenceKey = (profileId: string) =>
  `foundry:alloy:notifications:${profileId}`;
export type DevicePreferences = {
  browserNotifications: boolean;
  sounds: boolean;
};
const soundPreferenceKey = (profileId: string) => `foundry:alloy:sounds:${profileId}`;
export function readDevicePreferences(profileId: string): DevicePreferences {
  try {
    return {
      browserNotifications:
        localStorage.getItem(notificationPreferenceKey(profileId)) === "enabled",
      sounds: localStorage.getItem(soundPreferenceKey(profileId)) === "enabled"
    };
  } catch {
    return { browserNotifications: false, sounds: false };
  }
}
export function writeDevicePreferences(profileId: string, patch: Partial<DevicePreferences>) {
  for (const [key, value] of Object.entries(patch))
    localStorage.setItem(
      key === "sounds" ? soundPreferenceKey(profileId) : notificationPreferenceKey(profileId),
      value ? "enabled" : "disabled"
    );
  window.dispatchEvent(new Event("alloy-device-preferences"));
}
let alertAudio: AudioContext | undefined;
export async function enableNotificationSound() {
  if (typeof AudioContext === "undefined")
    throw new Error("Notification sounds are unavailable in this browser.");
  alertAudio ||= new AudioContext();
  await alertAudio.resume();
  if (alertAudio.state !== "running")
    throw new Error("Interact with this tab to enable notification sounds.");
}
export function playNotificationSound() {
  if (!alertAudio || alertAudio.state !== "running") return false;
  const oscillator = alertAudio.createOscillator(),
    volume = alertAudio.createGain(),
    at = alertAudio.currentTime;
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(660, at);
  oscillator.frequency.setValueAtTime(880, at + 0.09);
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.08, at + 0.015);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
  oscillator.connect(volume);
  volume.connect(alertAudio.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.24);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
  return true;
}
export function AlloyUnreadBridge({ children }: { children: ReactNode }) {
  const { data, appLoading, account, resources } = useApp(),
    location = useLocation();
  const application = currentApplication(),
    alloySession = application === "alloy";
  const profileId = account?.onboardingRequired ? null : data.session.profileId;
  const active =
    alloySession &&
    (location.pathname === alloyPath("/alloy") ||
      location.pathname.startsWith(alloyPath("/alloy/")));
  // Nothing below contacts Alloy until the server confirms this account's grant.
  // Alloy itself needs live delivery; Foundry only reads an unread count for its link.
  const access = useAlloyAccess(),
    accessRefresh = useRef(access.refresh);
  accessRefresh.current = access.refresh;
  const granted = access.data
    ? alloySession
      ? hasAlloyLive(access.data)
      : hasAlloyWorkspace(access.data)
    : undefined;
  const accessSettled = !access.enabled || !!access.data || !!access.error;
  // The public session identifies the account by profileId; logout/session
  // changes clear that identity and dispose its scoped messaging state.
  const messaging = useMemo(
    () => new MessagingSession(alloySession ? profileId || "" : ""),
    [profileId, alloySession]
  );
  const [state, setState] = useState<{
    profileId?: string;
    home?: Home;
    loading: boolean;
    error: string;
  }>({ loading: true, error: "" });
  const [bootstrapState, setBootstrapState] = useState<{
    profileId: string;
    data?: Bootstrap;
    error: string;
  }>();
  const [routeContext, setRouteContext] = useState<RouteContext>();
  const homeRef = useRef(state.home);
  homeRef.current = state.home;
  const summaryReload = useRef<() => Promise<void>>(async () => {}),
    navigationReload = useRef<() => Promise<void>>(async () => {});
  const activeRef = useRef(active);
  activeRef.current = active;
  const routeRef = useRef(location.pathname);
  routeRef.current = location.pathname;
  const generation = useRef(0),
    liveChanges = useRef(new Map<string, import("./api").Conversation>()),
    revoked = useRef(new Set<string>()),
    revokedHubs = useRef(new Set<string>()),
    directUnread = useRef(0);
  const hubRevisions = useRef(new Map<string, number>());
  const selectedAttempt = useRef("");
  const pageRequests = useRef(
    new Map<string, { controller: AbortController; generation: number; promise: Promise<void> }>()
  );
  const abortPages = useCallback(() => {
    for (const request of pageRequests.current.values()) request.controller.abort();
    pageRequests.current.clear();
  }, []);
  const loadPage = useCallback(
    (
      scope: "direct" | "hubs" | "rooms" | "discover" | "invitations",
      communityId?: string,
      after?: string
    ): Promise<void> => {
      const run = generation.current,
        started = new Map(liveChanges.current);
      const requestKey = `${profileId || "guest"}:${scope}:${communityId || ""}:${after || ""}`;
      const existing = pageRequests.current.get(requestKey);
      if (existing?.generation === run && !existing.controller.signal.aborted)
        return existing.promise;
      existing?.controller.abort();
      const controller = new AbortController();
      const promise = alloyApi
        .navigation(scope, { communityId, after }, controller.signal)
        .then(page => {
          if (controller.signal.aborted || run !== generation.current) return;
          const key = scope === "rooms" ? `rooms:${communityId}` : scope;
          setState(previous =>
            previous.home && previous.home.profileId === profileId
              ? {
                  ...previous,
                  home: {
                    ...previous.home,
                    conversations: [
                      ...new Map(
                        [
                          ...previous.home.conversations,
                          ...page.conversations
                            .map(c => latestConversation(c, started, liveChanges.current))
                            .filter(c => scope !== "direct" || isDirectConversation(c))
                        ]
                          .filter(
                            c =>
                              !revoked.current.has(c.id) &&
                              !revokedHubs.current.has(c.communityId || "")
                          )
                          .map(c => [c.id, c])
                      ).values()
                    ],
                    communities: [
                      ...new Map(
                        [...previous.home.communities, ...page.communities]
                          .filter(c => !revokedHubs.current.has(c.id))
                          .map(c => [c.id, c])
                      ).values()
                    ],
                    conversationRequests: page.conversationRequests
                      ? [
                          ...new Map(
                            [
                              ...(previous.home.conversationRequests || []),
                              ...page.conversationRequests
                            ]
                              .filter(isDirectConversation)
                              .map(c => [c.id, c])
                          ).values()
                        ]
                      : previous.home.conversationRequests,
                    pages: { ...previous.home.pages, [key]: page.next }
                  }
                }
              : previous
          );
        })
        .catch(error => {
          if (controller.signal.aborted || run !== generation.current) return;
          if (
            scope === "rooms" &&
            communityId &&
            error &&
            typeof error === "object" &&
            "code" in error &&
            ["PERMISSION", "NOT_FOUND"].includes(String(error.code))
          )
            messaging.receive({ seq: 0, type: "community.revoked", communityId });
          throw error;
        })
        .finally(() => {
          if (pageRequests.current.get(requestKey)?.controller === controller)
            pageRequests.current.delete(requestKey);
        });
      pageRequests.current.set(requestKey, { controller, generation: run, promise });
      return promise;
    },
    [profileId, messaging]
  );
  const refresh = useCallback(async () => {
    await summaryReload.current();
    if (activeRef.current) await navigationReload.current();
  }, []);
  useEffect(() => {
    generation.current++;
    const resourceGeneration = generation;
    abortPages();
    selectedAttempt.current = "";
    liveChanges.current.clear();
    revoked.current.clear();
    revokedHubs.current.clear();
    hubRevisions.current.clear();
    directUnread.current = 0;
    setState({ profileId: profileId || undefined, loading: !!profileId && !isDemoMode, error: "" });
    setBootstrapState(undefined);
    setRouteContext(undefined);
    if (isDemoMode || !profileId || appLoading) {
      unreadError = "";
      publishAlloyUnread(0);
      return;
    }
    if (!granted) {
      unreadError = "";
      publishAlloyUnread(0);
      setState({ profileId, loading: !accessSettled, error: "" });
      return;
    }
    if (alloySession) messaging.resume();
    let cancelled = false,
      disconnect: (() => void) | undefined,
      pending: Promise<void> | undefined,
      again = false,
      initialized = false;
    const controller = new AbortController(),
      latest = new Map<string, string>();
    const allowed = () =>
      navigator.onLine !== false &&
      (document.visibilityState === "visible" ||
        (alloySession &&
          !!navigator.locks &&
          (readDevicePreferences(profileId).browserNotifications ||
            readDevicePreferences(profileId).sounds)));
    async function notices(summary: import("./api").AlloySummary, run: number) {
      for (const conversation of summary.alerts) {
        const stamp = conversation.alert?.id || "",
          changed = initialized && stamp && latest.get(conversation.id) !== stamp;
        latest.set(conversation.id, stamp);
        if (
          !changed ||
          !conversation.alert ||
          !summary.messageNotificationsEnabled ||
          !conversation.unread ||
          conversation.muted ||
          document.visibilityState === "visible" ||
          !navigator.locks
        )
          continue;
        const device = readDevicePreferences(profileId!);
        const show =
          device.browserNotifications &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted";
        if (!show && !device.sounds) continue;
        await navigator.locks.request(`alloy-notification:${profileId}:${conversation.id}`, () => {
          if (cancelled || run !== generation.current) return;
          const key = `foundry:alloy:noticed:${profileId}:${conversation.id}`;
          if (localStorage.getItem(key) === stamp) return;
          const sounded = device.sounds && playNotificationSound();
          if (!show && !sounded) return;
          localStorage.setItem(key, stamp);
          if (show) {
            const notice = new Notification(conversation.subject || "New Alloy message", {
              body: conversation.alert?.body || "There’s a new message in your conversation.",
              tag: `alloy:${conversation.id}`
            });
            notice.onclick = () => {
              window.open(
                alloyPath(`/alloy/messages/${encodeURIComponent(conversation.id)}`),
                "_blank",
                "noopener,noreferrer"
              );
              notice.close();
            };
          }
        });
      }
      initialized = true;
    }
    const removeRevoked = messaging.onEvent(event => {
      const communityId =
        event.communityId ||
        event.conversation?.communityId ||
        homeRef.current?.conversations.find(row => row.id === event.conversationId)?.communityId;
      reconcilePageResources(resources, communityId ? { ...event, communityId } : event);
      if (
        event.type === "conversation.authorized" &&
        event.conversationId &&
        revoked.current.delete(event.conversationId)
      ) {
        selectedAttempt.current = "";
        setRouteContext(previous =>
          previous?.route === alloyPath(`/alloy/messages/${event.conversationId}`)
            ? undefined
            : previous
        );
        setState(previous => ({ ...previous }));
      }
      if (event.type === "community.revoked" && event.communityId) {
        setRouteContext(previous =>
          previous &&
          (previous.community?.id === event.communityId ||
            previous.conversation?.communityId === event.communityId)
            ? { ...previous, conversation: undefined, community: undefined, resolved: true }
            : previous
        );
        revokedHubs.current.add(event.communityId);
        hubRevisions.current.set(
          event.communityId,
          (hubRevisions.current.get(event.communityId) || 0) + 1
        );
        const ids = new Set([
          ...(homeRef.current?.conversations || [])
            .filter(row => row.communityId === event.communityId)
            .map(row => row.id),
          ...messaging.conversations.ids(event.communityId)
        ]);
        for (const id of ids)
          messaging.receive({ seq: event.seq, type: "conversation.revoked", conversationId: id });
        setState(previous =>
          previous.home
            ? {
                ...previous,
                home: {
                  ...previous.home,
                  communities: previous.home.communities.filter(row => row.id !== event.communityId)
                }
              }
            : previous
        );
      }
      if (event.type !== "conversation.revoked" || !event.conversationId) return;
      revoked.current.add(event.conversationId);
      liveChanges.current.delete(event.conversationId);
      setRouteContext(previous =>
        previous && previous.conversation?.id === event.conversationId
          ? { ...previous, conversation: undefined, community: undefined, resolved: true }
          : previous
      );
      setState(previous =>
        previous.home
          ? {
              ...previous,
              home: {
                ...previous.home,
                conversations: previous.home.conversations.filter(
                  row => row.id !== event.conversationId
                )
              }
            }
          : previous
      );
    });
    async function reconcile(event: import("./live").LiveEvent) {
      const run = generation.current,
        home = homeRef.current?.profileId === profileId ? homeRef.current : undefined;
      const heldIds = new Set([
        ...(home?.conversations || [])
          .filter(row => !event.communityId || row.communityId === event.communityId)
          .map(row => row.id),
        ...messaging.conversations.ids(event.communityId)
      ]);
      const deliveryIds = messaging
        .snapshot()
        .map(row => row.conversationId)
        .filter(id => !event.communityId || heldIds.has(id));
      const selectedIds = [
        ...new Set([
          ...(event.conversationId ? [event.conversationId] : []),
          ...heldIds,
          ...deliveryIds
        ])
      ].filter(id => !event.conversationId || id === event.conversationId);
      const hubIds = event.communityId
        ? [event.communityId]
        : event.conversationId
          ? []
          : (home?.communities || []).filter(hub => hub.joined).map(hub => hub.id);
      const messages = new Map(
        [
          ...messaging.conversations.messages(selectedIds),
          ...messaging
            .snapshot()
            .filter(row => !row.delivery && selectedIds.includes(row.conversationId))
        ].map(message => [message.id, message])
      );
      if (!selectedIds.length && !hubIds.length) return;
      const fences = new Map(selectedIds.map(id => [id, messaging.conversations.revision(id)]));
      const hubFences = new Map(hubIds.map(id => [id, hubRevisions.current.get(id) || 0]));
      for (let offset = 0; offset < Math.max(selectedIds.length, hubIds.length, 1); offset += 50) {
        const ids = selectedIds.slice(offset, offset + 50),
          communities = hubIds.slice(offset, offset + 50);
        const messageIds = [...messages.values()]
          .filter(message => ids.includes(message.conversationId))
          .map(message => message.id);
        for (let page = 0; page < Math.max(messageIds.length, 1); page += 500) {
          const result = await alloyApi.reconcile(
            {
              conversationIds: ids,
              communityIds: page ? [] : communities,
              messageIds: messageIds.slice(page, page + 500)
            },
            controller.signal
          );
          if (cancelled || run !== generation.current) return;
          const current = (id: string) => fences.get(id) === messaging.conversations.revision(id);
          const currentHub = (id: string) =>
            hubFences.get(id) === (hubRevisions.current.get(id) || 0);
          for (const id of result.revokedCommunityIds)
            if (currentHub(id)) {
              messaging.receive({ seq: event.seq, type: "community.revoked", communityId: id });
              hubFences.set(id, hubRevisions.current.get(id) || 0);
            }
          const acceptedCommunities = result.communities.filter(hub => currentHub(hub.id));
          for (const hub of acceptedCommunities) revokedHubs.current.delete(hub.id);
          for (const id of result.revokedConversationIds)
            if (current(id)) {
              messaging.receive({
                seq: event.seq,
                type: "conversation.revoked",
                conversationId: id
              });
              fences.set(id, messaging.conversations.revision(id));
            }
          const acceptedConversations = result.conversations.filter(
            row => current(row.id) && !revokedHubs.current.has(row.communityId || "")
          );
          for (const row of acceptedConversations) {
            liveChanges.current.set(row.id, row);
            revoked.current.delete(row.id);
            messaging.receive({
              seq: event.seq,
              type: "conversation.reconciled",
              conversationId: row.id,
              conversation: row
            });
          }
          for (const message of result.messages)
            if (current(message.conversationId) && !revoked.current.has(message.conversationId))
              messaging.receive({
                seq: event.seq,
                type: "message.reconciled",
                conversationId: message.conversationId,
                message
              });
          for (const id of result.missingMessageIds) {
            const message = messages.get(id);
            if (message && current(message.conversationId))
              messaging.receive({
                seq: event.seq,
                type: "message.removed",
                conversationId: message.conversationId,
                targetId: id
              });
          }
          setState(previous =>
            previous.home
              ? {
                  ...previous,
                  home: {
                    ...previous.home,
                    conversations: acceptedConversations
                      .reduce(
                        (rows, conversation) =>
                          applyNavigationConversation(
                            rows,
                            liveChanges.current.get(conversation.id) || conversation,
                            /^\/alloy\/messages\/([^/]+)/.exec(
                              legacyAlloyPath(routeRef.current)
                            )?.[1]
                          ),
                        previous.home.conversations
                      )
                      .filter(
                        row =>
                          !revoked.current.has(row.id) &&
                          !revokedHubs.current.has(row.communityId || "")
                      ),
                    communities: previous.home.communities
                      .filter(hub => !revokedHubs.current.has(hub.id))
                      .map(hub => acceptedCommunities.find(current => current.id === hub.id) || hub)
                  }
                }
              : previous
          );
        }
      }
    }
    async function receive(batch: LiveBatch) {
      if (cancelled) return;
      let invalid = false;
      for (const event of batch.events) {
        // A frame buffered before a confirmed revocation cannot restore its
        // payload. Only a fresh authorized read may establish a new grant.
        if (
          event.conversation &&
          (revoked.current.has(event.conversation.id) ||
            revokedHubs.current.has(event.conversation.communityId || ""))
        ) {
          await reconcile({
            seq: event.seq,
            type: "access.recheck",
            conversationId: event.conversation.id,
            communityId: event.conversation.communityId
          });
          if (cancelled) return;
          continue;
        }
        if (["sources.changed", "access.changed", "access.recheck"].includes(event.type)) {
          const affected = (row: import("./api").Conversation) =>
            (!event.conversationId || event.conversationId === row.id) &&
            (!event.communityId || event.communityId === row.communityId);
          for (const row of homeRef.current?.conversations || [])
            if (affected(row)) liveChanges.current.set(row.id, redactConversationPreview(row));
          for (const [id, row] of liveChanges.current)
            if (affected(row)) liveChanges.current.set(id, redactConversationPreview(row));
          setState(previous =>
            previous.home
              ? {
                  ...previous,
                  home: {
                    ...previous.home,
                    conversations: previous.home.conversations.map(row =>
                      affected(row) ? redactConversationPreview(row) : row
                    )
                  }
                }
              : previous
          );
        }
        messaging.receive(event);
        if (event.conversation) {
          liveChanges.current.set(event.conversation.id, event.conversation);
          if (liveChanges.current.size > 500) {
            const oldest = liveChanges.current.keys().next().value;
            if (oldest !== undefined) liveChanges.current.delete(oldest);
          }
          revoked.current.delete(event.conversation.id);
        }
        if (event.type === "conversation.revoked" && event.conversationId) {
          revoked.current.add(event.conversationId);
          if (revoked.current.size > 500) {
            const oldest = revoked.current.values().next().value;
            if (oldest !== undefined) revoked.current.delete(oldest);
          }
          liveChanges.current.delete(event.conversationId);
        }
        if (
          ["connection.reconcile", "reset", "sources.changed"].includes(event.type) ||
          /^(community|membership|access)\./.test(event.type)
        ) {
          if (event.type !== "connection.reconcile") {
            generation.current++;
            abortPages();
          }
          await reconcile(event);
          if (cancelled) return;
          if (event.type === "reset")
            await messaging.conversations.revalidate(
              event.conversationId
                ? [event.conversationId]
                : messaging.conversations.ids(event.communityId)
            );
          invalid = /^(community|membership)\./.test(event.type);
        }
        if (
          activeRef.current &&
          event.conversation?.communityId &&
          !/^(presence|typing)\./.test(event.type)
        ) {
          const run = generation.current,
            hubId = event.conversation.communityId,
            revision = hubRevisions.current.get(hubId) || 0;
          void alloyApi
            .community(hubId, undefined, true)
            .then(result => {
              if (
                !cancelled &&
                run === generation.current &&
                revision === (hubRevisions.current.get(hubId) || 0) &&
                !revokedHubs.current.has(hubId)
              )
                setState(previous =>
                  previous.home
                    ? {
                        ...previous,
                        home: {
                          ...previous.home,
                          communities: previous.home.communities.map(hub =>
                            hub.id === hubId ? result.community : hub
                          )
                        }
                      }
                    : previous
                );
            })
            .catch(error => {
              if (!cancelled && run === generation.current)
                setState(previous => ({ ...previous, error: errorText(error) }));
            });
        }
        setState(previous => {
          if (!previous.home) return previous;
          let home = previous.home;
          if (event.type === "conversation.revoked")
            home = {
              ...home,
              conversations: home.conversations.filter(c => c.id !== event.conversationId)
            };
          else if (
            event.conversation &&
            !revoked.current.has(event.conversation.id) &&
            !revokedHubs.current.has(event.conversation.communityId || "")
          ) {
            home = {
              ...home,
              conversations: applyNavigationConversation(
                home.conversations,
                event.conversation,
                /^\/alloy\/messages\/([^/]+)/.exec(legacyAlloyPath(routeRef.current))?.[1]
              )
            };
          }
          return { ...previous, home: { ...home, cursor: batch.cursor } };
        });
      }
      if (
        batch.events.some(
          event =>
            event.type === "message.created" &&
            event.message &&
            event.message.senderId !== profileId
        )
      )
        window.dispatchEvent(
          new CustomEvent("foundry-data-mutated", { detail: { path: "/notifications/live" } })
        );
      if (batch.events.some(event => !/^(presence|typing|task)\./.test(event.type)))
        void summaryReload.current();
      if (
        activeRef.current &&
        (invalid ||
          batch.events.some(event =>
            /^(invite|preferences|community|membership)\./.test(event.type)
          ))
      )
        void navigationReload.current();
    }
    async function load() {
      if (cancelled || !allowed()) return;
      if (pending) {
        again = true;
        return pending;
      }
      pending = (async () => {
        const run = generation.current;
        try {
          if (!alloySession) {
            const summary = await alloyApi.countSummary(controller.signal);
            if (cancelled || run !== generation.current) return;
            publishAlloyUnread(summary.unread);
            unreadError = "";
            listeners.forEach(listener => listener());
            setState({ profileId: profileId || undefined, loading: false, error: "" });
            return;
          }
          const summary = await alloyApi.summary(controller.signal);
          if (cancelled) return;
          if (run !== generation.current) {
            again = true;
            return;
          }
          directUnread.current = summary.directUnread;
          publishAlloyUnread(summary.unread);
          unreadError = "";
          listeners.forEach(listener => listener());
          setState(previous => ({
            ...previous,
            error: "",
            loading: activeRef.current ? previous.loading : false,
            home: previous.home
              ? {
                  ...previous.home,
                  directUnread: summary.directUnread,
                  messageNotificationsEnabled: summary.messageNotificationsEnabled
                }
              : undefined
          }));
          await notices(summary, run);
          if (run !== generation.current) {
            again = true;
            return;
          }
          if (!disconnect)
            disconnect = connectAlloyLive(
              summary.cursor,
              receive,
              () => {
                cancelled = true;
                generation.current++;
                abortPages();
                controller.abort();
                disconnect?.();
                messaging.dispose();
                publishAlloyUnread(0);
                setBootstrapState(undefined);
                setState({
                  profileId: profileId || undefined,
                  loading: false,
                  error: "Sign in to reconnect."
                });
                dispatchAccountEvent("foundry-session-expired", application);
              },
              // The member is still signed in. Re-read the grant; the session and this page stay as they are.
              // The stopped connection stays assigned, so focus and retries cannot repeat a rejected request.
              () => {
                if (cancelled) return;
                void accessRefresh.current({ background: true }).then(() => {
                  if (
                    !cancelled &&
                    hasAlloyLive(
                      resources.get(ALLOY_ACCESS_KEY).snapshot().data as AlloyAccess | undefined
                    )
                  )
                    setState(previous => ({
                      ...previous,
                      error:
                        "Live updates stopped because your Alloy access changed. Reload Alloy to reconnect."
                    }));
                });
              }
            );
        } catch (error) {
          if (!cancelled && run === generation.current) {
            const denied = accessFailure(error);
            if (denied) {
              generation.current++;
              abortPages();
              setBootstrapState({ profileId: profileId!, error: errorText(error) });
              setRouteContext(undefined);
            }
            unreadError = errorText(error);
            listeners.forEach(listener => listener());
            setState(previous => ({
              ...previous,
              home: denied ? undefined : previous.home,
              loading: false,
              error: unreadError
            }));
          }
        } finally {
          pending = undefined;
          if (again && !cancelled) {
            again = false;
            void load();
          }
        }
      })();
      return pending;
    }
    summaryReload.current = load;
    const focus = () => {
      if (!pending && (!alloySession || !disconnect)) void load();
    };
    focus();
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      cancelled = true;
      resourceGeneration.current++;
      abortPages();
      controller.abort();
      disconnect?.();
      removeRevoked();
      messaging.dispose();
      summaryReload.current = async () => {};
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      publishAlloyUnread(0);
      unreadError = "";
    };
  }, [
    profileId,
    appLoading,
    messaging,
    abortPages,
    application,
    alloySession,
    resources,
    granted,
    accessSettled
  ]);
  useEffect(() => {
    if (!active || !profileId || appLoading || isDemoMode || !granted) {
      navigationReload.current = async () => {};
      return;
    }
    setState(previous => ({ ...previous, loading: !previous.home }));
    let cancelled = false,
      running: Promise<void> | undefined,
      again = false;
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      if (running) {
        again = true;
        return running;
      }
      const run = generation.current,
        route = routeRef.current,
        started = new Map(liveChanges.current);
      selectedAttempt.current = `${profileId}:${route}:${run}`;
      running = (async () => {
        let actorDenied = false;
        try {
          const conversationId = /^\/alloy\/messages\/([^/]+)/.exec(legacyAlloyPath(route))?.[1];
          const retainedBase =
            homeRef.current?.profileId === profileId ? homeRef.current : undefined;
          // Preferences belong to the authenticated actor, not to completion of
          // unrelated navigation populations. Publish this existing read early.
          const baseRequest = (
            retainedBase
              ? alloyApi
                  .preferences(controller.signal)
                  .then(preferences => ({ ...retainedBase, preferences }))
              : alloyApi.bootstrap(controller.signal)
          )
            .then(base => {
              if (cancelled || run !== generation.current || actorDenied) return base;
              if (base.profileId !== profileId)
                throw new Error("Your Alloy account changed. Reload Alloy to continue.");
              setBootstrapState(previous => ({
                profileId,
                error: "",
                data:
                  previous?.profileId === profileId &&
                  previous.data &&
                  previous.data.preferences.revision > base.preferences.revision
                    ? { ...base, preferences: previous.data.preferences }
                    : base
              }));
              return base;
            })
            .catch(error => {
              if (!cancelled && run === generation.current) {
                actorDenied ||= accessFailure(error);
                setBootstrapState(previous => ({
                  profileId,
                  error: errorText(error),
                  data: actorDenied
                    ? undefined
                    : previous?.profileId === profileId
                      ? previous.data
                      : undefined
                }));
                if (actorDenied)
                  setRouteContext({ profileId, route, resolved: true, error: errorText(error) });
              }
              throw error;
            });
          const selectedRequest =
            conversationId && conversationId !== "new"
              ? alloyApi.conversationSummary(conversationId, controller.signal).catch(error => {
                  if (cancelled || run !== generation.current) return undefined;
                  if (
                    error &&
                    typeof error === "object" &&
                    "code" in error &&
                    ["PERMISSION", "NOT_FOUND"].includes(String(error.code))
                  ) {
                    messaging.receive({ seq: 0, type: "conversation.revoked", conversationId });
                    return undefined;
                  }
                  throw error;
                })
              : Promise.resolve(undefined);
          const contextRequest = selectedRequest
            .then(async selected => {
              const hubId =
                /^\/alloy\/communities\/([^/]+)/.exec(legacyAlloyPath(route))?.[1] ||
                selected?.communityId;
              const rooms =
                hubId && hubId !== "new"
                  ? await alloyApi
                      .navigation("rooms", { communityId: hubId }, controller.signal)
                      .catch(error => {
                        if (cancelled || run !== generation.current) return undefined;
                        if (
                          error &&
                          typeof error === "object" &&
                          "code" in error &&
                          ["PERMISSION", "NOT_FOUND"].includes(String(error.code))
                        ) {
                          messaging.receive({
                            seq: 0,
                            type: "community.revoked",
                            communityId: hubId
                          });
                          return undefined;
                        }
                        throw error;
                      })
                  : undefined;
              if (
                !cancelled &&
                run === generation.current &&
                !actorDenied &&
                route === routeRef.current
              )
                setRouteContext({
                  profileId,
                  route,
                  conversation:
                    selected &&
                    !revoked.current.has(selected.id) &&
                    !revokedHubs.current.has(selected.communityId || "")
                      ? selected
                      : undefined,
                  community: rooms?.communities.find(
                    hub => hub.id === hubId && !revokedHubs.current.has(hub.id)
                  ),
                  resolved: true,
                  error: ""
                });
              return { selected, rooms, hubId };
            })
            .catch(error => {
              if (!cancelled && run === generation.current && route === routeRef.current)
                setRouteContext({ profileId, route, resolved: true, error: errorText(error) });
              throw error;
            });
          const [base, direct, hubs, invitations, { selected, rooms, hubId }] = await Promise.all([
            baseRequest,
            alloyApi.navigation(
              "direct",
              { ...(conversationId && conversationId !== "new" ? { conversationId } : {}) },
              controller.signal
            ),
            alloyApi.navigation("hubs", {}, controller.signal),
            alloyApi.navigation("invitations", {}, controller.signal),
            contextRequest
          ]);
          if (cancelled || run !== generation.current || route !== routeRef.current) {
            again = !cancelled;
            return;
          }
          setState(previous => {
            const retained = previous.home?.profileId === profileId ? previous.home : undefined;
            return {
              profileId,
              loading: false,
              error: "",
              home: {
                ...base,
                directUnread: directUnread.current,
                conversationRequests:
                  invitations.conversationRequests?.filter(isDirectConversation),
                communities: [
                  ...new Map(
                    [
                      ...(retained?.communities || []),
                      ...hubs.communities,
                      ...(rooms?.communities || [])
                    ]
                      .filter(c => !revokedHubs.current.has(c.id))
                      .map(c => [c.id, c])
                  ).values()
                ],
                conversations: [
                  ...new Map(
                    [
                      ...(retained?.conversations || []),
                      ...direct.conversations
                        .map(c => latestConversation(c, started, liveChanges.current))
                        .filter(isDirectConversation),
                      ...[...(rooms?.conversations || []), ...(selected ? [selected] : [])].map(c =>
                        latestConversation(c, started, liveChanges.current)
                      )
                    ]
                      .filter(
                        c =>
                          !revoked.current.has(c.id) &&
                          !revokedHubs.current.has(c.communityId || "")
                      )
                      .map(c => [c.id, c])
                  ).values()
                ],
                requests: [],
                pages: {
                  ...retained?.pages,
                  direct: direct.next,
                  hubs: hubs.next,
                  invitations: invitations.next,
                  ...(hubId ? { [`rooms:${hubId}`]: rooms?.next } : {})
                }
              }
            };
          });
        } catch (error) {
          if (!cancelled && run === generation.current) {
            const expired = accessFailure(error);
            if (expired) {
              actorDenied = true;
              setBootstrapState({ profileId, error: errorText(error) });
              setRouteContext({ profileId, route, resolved: true, error: errorText(error) });
            }
            setState(previous => ({
              ...previous,
              home: expired ? undefined : previous.home,
              loading: false,
              error: errorText(error)
            }));
          }
        } finally {
          running = undefined;
          if (again && !cancelled) {
            again = false;
            void load();
          }
        }
      })();
      return running;
    };
    navigationReload.current = load;
    void load();
    return () => {
      cancelled = true;
      abortPages();
      controller.abort();
      navigationReload.current = async () => {};
    };
  }, [active, profileId, appLoading, abortPages, messaging, granted]);
  useEffect(() => {
    if (!active || !state.home) return;
    const conversationId = /^\/alloy\/messages\/([^/]+)/.exec(
      legacyAlloyPath(location.pathname)
    )?.[1];
    const hubId = /^\/alloy\/communities\/([^/]+)/.exec(legacyAlloyPath(location.pathname))?.[1];
    const selectedKey = `${profileId}:${location.pathname}:${generation.current}`;
    if (
      conversationId &&
      conversationId !== "new" &&
      !state.home.conversations.some(c => c.id === conversationId) &&
      selectedAttempt.current !== selectedKey
    ) {
      selectedAttempt.current = selectedKey;
      const run = generation.current,
        controller = new AbortController(),
        key = `selected:${conversationId}`,
        started = new Map(liveChanges.current);
      const promise = alloyApi
        .conversationSummary(conversationId, controller.signal)
        .then(async conversation => {
          if (
            controller.signal.aborted ||
            run !== generation.current ||
            revoked.current.has(conversation.id)
          )
            return;
          setState(previous =>
            previous.home && !revoked.current.has(conversation.id)
              ? {
                  ...previous,
                  home: {
                    ...previous.home,
                    conversations: applyNavigationConversation(
                      previous.home.conversations,
                      latestConversation(conversation, started, liveChanges.current),
                      /^\/alloy\/messages\/([^/]+)/.exec(legacyAlloyPath(routeRef.current))?.[1]
                    )
                  }
                }
              : previous
          );
          if (conversation.communityId) await loadPage("rooms", conversation.communityId);
        })
        .catch(error => {
          if (controller.signal.aborted || run !== generation.current) return;
          if (routeRef.current === location.pathname)
            setRouteContext({
              profileId: profileId!,
              route: location.pathname,
              resolved: true,
              error:
                error &&
                typeof error === "object" &&
                "code" in error &&
                ["PERMISSION", "NOT_FOUND"].includes(String(error.code))
                  ? ""
                  : errorText(error)
            });
          if (
            error &&
            typeof error === "object" &&
            "code" in error &&
            ["PERMISSION", "NOT_FOUND"].includes(String(error.code))
          )
            messaging.receive({ seq: 0, type: "conversation.revoked", conversationId });
          else setState(previous => ({ ...previous, error: errorText(error) }));
        })
        .finally(() => {
          if (pageRequests.current.get(key)?.controller === controller)
            pageRequests.current.delete(key);
        });
      pageRequests.current.set(key, { controller, generation: run, promise });
    }
    if (hubId && hubId !== "new" && !Object.hasOwn(state.home.pages || {}, `rooms:${hubId}`))
      void loadPage("rooms", hubId).catch(error => {
        if (routeRef.current === location.pathname)
          setRouteContext({
            profileId: profileId!,
            route: location.pathname,
            resolved: true,
            error: errorText(error)
          });
        setState(previous => ({ ...previous, error: errorText(error) }));
      });
  }, [location.pathname, state.home, active, profileId, loadPage, messaging]);
  const currentActor = state.profileId === (profileId || undefined);
  const bootstrap = bootstrapState?.profileId === profileId ? bootstrapState.data : undefined;
  const bootstrapError = bootstrapState?.profileId === profileId ? bootstrapState.error : "";
  const home = currentActor && state.home?.profileId === profileId ? state.home : undefined,
    loading = !!profileId && (!currentActor || state.loading),
    error = currentActor ? state.error : "";
  const currentRoute =
    routeContext?.profileId === profileId && routeContext.route === location.pathname
      ? routeContext
      : undefined;
  const bootstrapLoading =
    !!profileId && !bootstrap && !bootstrapError && (granted === true || !accessSettled);
  // Shared by every Alloy screen and the Foundry unread link; rerender them only on actual changes.
  const value = useMemo(
    () => ({
      home,
      loading,
      error,
      routeContext: currentRoute,
      bootstrap,
      bootstrapLoading,
      bootstrapError,
      messaging,
      refresh,
      loadPage
    }),
    [
      home,
      loading,
      error,
      currentRoute,
      bootstrap,
      bootstrapLoading,
      bootstrapError,
      messaging,
      refresh,
      loadPage
    ]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
type RouteContext = {
  profileId: string;
  route: string;
  conversation?: Conversation;
  community?: Community;
  resolved: boolean;
  error: string;
};
const Context = createContext<{
  messaging: MessagingSession;
  home?: Home;
  loading: boolean;
  error: string;
  routeContext?: RouteContext;
  bootstrap?: Bootstrap;
  bootstrapLoading: boolean;
  bootstrapError: string;
  refresh: () => Promise<void>;
  loadPage: (
    scope: "direct" | "hubs" | "rooms" | "discover" | "invitations",
    communityId?: string,
    after?: string
  ) => Promise<void>;
} | null>(null);
export function useAlloy() {
  const state = useContext(Context);
  if (!state) throw new Error("AlloyUnreadBridge is missing");
  return state;
}

export function humanDate(date?: string) {
  if (!date || !Number.isFinite(Date.parse(date))) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(date));
}
export function formatBytes(size?: number) {
  if (size == null) return "";
  return size >= 1048576
    ? `${(size / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}
