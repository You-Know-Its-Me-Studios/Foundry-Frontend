import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useApp } from "../app/state";
import { isDemoMode } from "../services/api";
import { currentApplication, dispatchAccountEvent } from "../services/application";
import { useLocation } from "react-router-dom";
import { alloyApi, type Home } from "./api";
import { connectAlloyLive, type LiveBatch } from "./live";
import { MessagingSession } from "./delivery";

export function errorText(error: unknown) {
  return error instanceof Error
    ? error.message
    : "This could not be completed. Please retry.";
}
/** Async completions may update navigation only while their original task is current. */
export function useTaskScope(identity = "") {
  const location = useLocation(), actorId = useApp().data.session.profileId,
    key = `${actorId || "guest"}:${location.key}:${identity}`;
  const scope = useRef({ key, generation: 0, mounted: true });
  if (scope.current.key !== key) {
    scope.current.key = key;
    scope.current.generation++;
  }
  const generation = scope.current.generation;
  useEffect(() => {
    scope.current.mounted = true;
    return () => {
      scope.current.mounted = false;
    };
  }, []);
  return () => scope.current.mounted && scope.current.generation === generation;
}
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string,
  interval = 0,
) {
  const actorId = useApp().data.session.profileId;
  const resourceKey = `${actorId || "guest"}:${key}`;
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loader = useRef(load);
  loader.current = load;
  const generation = useRef(0);
  const busy = useRef(false);
  const abort = useRef<AbortController | undefined>(undefined);
  const refresh = useCallback(async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const run = ++generation.current;
    busy.current = true;
    try {
      const next = await loader.current(controller.signal);
      if (run === generation.current && !controller.signal.aborted) {
        setData(next);
        setError("");
      }
    } catch (e) {
      if (!controller.signal.aborted && run === generation.current) {
        setError(errorText(e));
        if (
          e &&
          typeof e === "object" &&
          "code" in e &&
          ["PERMISSION", "NOT_FOUND", "AUTH"].includes(String(e.code))
        )
          setData(undefined);
      }
    } finally {
      if (run === generation.current) busy.current = false;
      if (!controller.signal.aborted && run === generation.current)
        setLoading(false);
    }
  }, []);
  useEffect(() => {
    setData(undefined);
    setError("");
    setLoading(true);
    void refresh();
    const focus = () => {
      if (
        !busy.current &&
        navigator.onLine !== false &&
        document.visibilityState === "visible"
      )
        void refresh();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    const timer = interval ? setInterval(focus, interval) : undefined;
    return () => {
      generation.current++;
      abort.current?.abort();
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      clearInterval(timer);
    };
  }, [resourceKey, refresh, interval]);
  const invalidate = useCallback((message = "") => { generation.current++; abort.current?.abort(); busy.current = false; setData(undefined); setError(message); setLoading(!message); }, []);
  return { data, setData, error, loading, refresh, invalidate };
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
    listeners.forEach((listener) => listener());
  }
}
export function useAlloyUnread() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => unread,
    () => 0,
  );
}
export function useAlloyUnreadError() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => unreadError,
    () => "",
  );
}
export const notificationPreferenceKey = (profileId: string) =>
  `foundry:alloy:notifications:${profileId}`;
export type DevicePreferences = {
  browserNotifications: boolean;
  sounds: boolean;
};
const soundPreferenceKey = (profileId: string) =>
  `foundry:alloy:sounds:${profileId}`;
export function readDevicePreferences(profileId: string): DevicePreferences {
  try {
    return {
      browserNotifications:
        localStorage.getItem(notificationPreferenceKey(profileId)) ===
        "enabled",
      sounds: localStorage.getItem(soundPreferenceKey(profileId)) === "enabled",
    };
  } catch {
    return { browserNotifications: false, sounds: false };
  }
}
export function writeDevicePreferences(
  profileId: string,
  patch: Partial<DevicePreferences>,
) {
  for (const [key, value] of Object.entries(patch))
    localStorage.setItem(
      key === "sounds"
        ? soundPreferenceKey(profileId)
        : notificationPreferenceKey(profileId),
      value ? "enabled" : "disabled",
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
  const { data, appLoading, account } = useApp(), location = useLocation();
  const application = currentApplication(), alloySession = application === "alloy";
  const profileId = account?.onboardingRequired ? null : data.session.profileId;
  const active = alloySession && (location.pathname === "/alloy" || location.pathname.startsWith("/alloy/"));
  const messaging = useMemo(() => new MessagingSession(alloySession ? profileId || "" : ""), [profileId, alloySession]);
  const [state, setState] = useState<{ home?: Home; loading: boolean; error: string }>({ loading: true, error: "" });
  const summaryReload = useRef<() => Promise<void>>(async () => {}), navigationReload = useRef<() => Promise<void>>(async () => {});
  const activeRef = useRef(active); activeRef.current = active;
  const routeRef = useRef(location.pathname); routeRef.current = location.pathname;
  const generation = useRef(0), liveChanges = useRef(new Map<string, import("./api").Conversation>()), revoked = useRef(new Set<string>()), directUnread = useRef(0);
  const selectedAttempt = useRef("");
  const pageRequests = useRef(new Map<string, { controller: AbortController; generation: number; promise: Promise<void> }>());
  const abortPages = useCallback(() => {
    for (const request of pageRequests.current.values()) request.controller.abort();
    pageRequests.current.clear();
  }, []);
  const loadPage = useCallback((scope: "direct" | "hubs" | "rooms" | "discover" | "invitations", communityId?: string, after?: string): Promise<void> => {
    const run = generation.current;
    const requestKey = `${profileId || "guest"}:${scope}:${communityId || ""}:${after || ""}`;
    const existing = pageRequests.current.get(requestKey);
    if (existing?.generation === run && !existing.controller.signal.aborted) return existing.promise;
    existing?.controller.abort();
    const controller = new AbortController();
    const promise = alloyApi.navigation(scope, { communityId, after }, controller.signal).then(page => {
      if (controller.signal.aborted || run !== generation.current) return;
      const key = scope === "rooms" ? `rooms:${communityId}` : scope;
      setState(previous => previous.home && previous.home.profileId === profileId ? { ...previous, home: { ...previous.home,
        conversations: [...new Map([...previous.home.conversations, ...page.conversations.map(c => liveChanges.current.get(c.id) || c)].filter(c => !revoked.current.has(c.id)).map(c => [c.id, c])).values()],
        communities: [...new Map([...previous.home.communities, ...page.communities].map(c => [c.id, c])).values()],
        conversationRequests: page.conversationRequests ? [...new Map([...(previous.home.conversationRequests || []), ...page.conversationRequests].map(c => [c.id, c])).values()] : previous.home.conversationRequests,
        pages: { ...previous.home.pages, [key]: page.next },
      } } : previous);
    }).catch(error => { if (!controller.signal.aborted) throw error; }).finally(() => {
      if (pageRequests.current.get(requestKey)?.controller === controller) pageRequests.current.delete(requestKey);
    });
    pageRequests.current.set(requestKey, { controller, generation: run, promise });
    return promise;
  }, [profileId]);
  const refresh = useCallback(async () => { await summaryReload.current(); if (activeRef.current) await navigationReload.current(); }, []);
  useEffect(() => {
    generation.current++; abortPages(); selectedAttempt.current = ""; liveChanges.current.clear(); revoked.current.clear(); directUnread.current = 0;
    setState({ loading: !!profileId && !isDemoMode, error: "" });
    if (isDemoMode || !profileId || appLoading) { unreadError = ""; publishAlloyUnread(0); return; }
    if (alloySession) messaging.resume();
    let cancelled = false, disconnect: (() => void) | undefined, pending: Promise<void> | undefined, again = false, initialized = false;
    const controller = new AbortController(), latest = new Map<string, string>();
    const allowed = () => navigator.onLine !== false && (document.visibilityState === "visible" || alloySession && !!navigator.locks && (readDevicePreferences(profileId).browserNotifications || readDevicePreferences(profileId).sounds));
    async function notices(summary: import("./api").AlloySummary, run: number) {
      for (const conversation of summary.alerts) {
        const stamp = conversation.alert?.id || "", changed = initialized && stamp && latest.get(conversation.id) !== stamp;
        latest.set(conversation.id, stamp);
        if (!changed || !conversation.alert || !summary.messageNotificationsEnabled || !conversation.unread || conversation.muted || document.visibilityState === "visible" || !navigator.locks) continue;
        const device = readDevicePreferences(profileId!);
        const show = device.browserNotifications && typeof Notification !== "undefined" && Notification.permission === "granted";
        if (!show && !device.sounds) continue;
        await navigator.locks.request(`alloy-notification:${profileId}:${conversation.id}`, () => {
          if (cancelled || run !== generation.current) return;
          const key = `foundry:alloy:noticed:${profileId}:${conversation.id}`;
          if (localStorage.getItem(key) === stamp) return;
          const sounded = device.sounds && playNotificationSound();
          if (!show && !sounded) return;
          localStorage.setItem(key, stamp);
          if (show) { const notice = new Notification(conversation.subject || "New Alloy message", { body: conversation.alert?.body || "There’s a new message in your conversation.", tag: `alloy:${conversation.id}` }); notice.onclick = () => { window.open(`/alloy/messages/${encodeURIComponent(conversation.id)}`, "_blank", "noopener,noreferrer"); notice.close(); }; }
        });
      }
      initialized = true;
    }
    function receive(batch: LiveBatch) {
      if (cancelled) return;
      let invalid = false;
      for (const event of batch.events) {
        messaging.receive(event);
        if (event.conversation) { liveChanges.current.set(event.conversation.id, event.conversation); if (liveChanges.current.size > 500) liveChanges.current.delete(liveChanges.current.keys().next().value!); revoked.current.delete(event.conversation.id); }
        if (event.type === "conversation.revoked" && event.conversationId) { revoked.current.add(event.conversationId); if (revoked.current.size > 500) revoked.current.delete(revoked.current.values().next().value!); liveChanges.current.delete(event.conversationId); }
        if (event.type === "sources.changed") { generation.current++; abortPages(); liveChanges.current.clear(); invalid = true; }
        if (event.type === "reset" || /^(community|membership|access)\./.test(event.type)) { generation.current++; abortPages(); liveChanges.current.clear(); revoked.current.clear(); invalid = true; }
        if (activeRef.current && event.conversation?.communityId && !/^(presence|typing)\./.test(event.type)) {
          const run = generation.current, hubId = event.conversation.communityId;
          void alloyApi.community(hubId, undefined, true).then(result => { if (!cancelled && run === generation.current) setState(previous => previous.home ? { ...previous, home: { ...previous.home, communities: previous.home.communities.map(hub => hub.id === hubId ? result.community : hub) } } : previous); }).catch(error => { if (!cancelled) setState(previous => ({ ...previous, error: errorText(error) })); });
        }
        setState(previous => {
          if (!previous.home) return previous;
          let home = previous.home;
          if (event.type === "reset" || /^(community|membership|access)\./.test(event.type)) home = { ...home, conversations: [], communities: [], pages: {} };
          else if (event.type === "sources.changed") home = { ...home, conversations: home.conversations.map(c => ({ ...c, lastMessage: "", alert: undefined })) };
          else if (event.type === "conversation.revoked") home = { ...home, conversations: home.conversations.filter(c => c.id !== event.conversationId) };
          else if (event.conversation) {
            const current = event.conversation;
            if (home.conversations.some(c => c.id === current.id) || current.kind !== "room" || routeRef.current === `/alloy/messages/${current.id}`) {
              const rows = [...home.conversations.filter(c => c.id !== current.id), current];
              const roomRows = rows.filter(c => c.kind === "room"), direct = rows.filter(c => c.kind !== "room");
              const maximum = Math.max(50, home.conversations.filter(c => c.kind !== "room").length);
              home = { ...home, conversations: [...roomRows, ...direct.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "") || a.id.localeCompare(b.id)).slice(0, maximum)] };
            }
          }
          return { ...previous, home: { ...home, cursor: batch.cursor } };
        });
      }
      if (batch.events.some(event => event.type === "message.created" && event.message && event.message.senderId !== profileId)) window.dispatchEvent(new CustomEvent("foundry-data-mutated", { detail: { path: "/notifications/live" } }));
      if (batch.events.some(event => !/^(presence|typing|task)\./.test(event.type))) void summaryReload.current();
      if (activeRef.current && (invalid || batch.events.some(event => /^(invite|preferences|community|membership)\./.test(event.type)))) void navigationReload.current();
    }
    async function load() {
      if (cancelled || !allowed()) return;
      if (pending) { again = true; return pending; }
      pending = (async () => {
        try {
          const run = generation.current;
          if (!alloySession) {
            const summary = await alloyApi.countSummary(controller.signal);
            if (cancelled || run !== generation.current) return;
            publishAlloyUnread(summary.unread); unreadError = ""; listeners.forEach(listener => listener());
            setState({ loading: false, error: "" });
            return;
          }
          const summary = await alloyApi.summary(controller.signal);
          if (cancelled) return;
          if (run !== generation.current) { again = true; return; }
          directUnread.current = summary.directUnread;
          publishAlloyUnread(summary.unread);
          unreadError = ""; listeners.forEach(listener => listener());
          setState(previous => ({ ...previous, error: "", loading: activeRef.current ? previous.loading : false, home: previous.home ? { ...previous.home, directUnread: summary.directUnread, messageNotificationsEnabled: summary.messageNotificationsEnabled } : undefined }));
          await notices(summary, run);
          if (run !== generation.current) { again = true; return; }
          if (!disconnect) disconnect = connectAlloyLive(summary.cursor, receive, () => { cancelled = true; generation.current++; abortPages(); controller.abort(); disconnect?.(); messaging.dispose(); publishAlloyUnread(0); setState({ loading: false, error: "Sign in to reconnect." }); dispatchAccountEvent("foundry-session-expired", application); });
        } catch (error) {
          if (!cancelled) { unreadError = errorText(error); listeners.forEach(listener => listener()); setState(previous => ({ ...previous, home: error && typeof error === "object" && "code" in error && ["AUTH", "PERMISSION", "NOT_FOUND"].includes(String(error.code)) ? undefined : previous.home, loading: false, error: unreadError })); }
        } finally { pending = undefined; if (again && !cancelled) { again = false; void load(); } }
      })();
      return pending;
    }
    summaryReload.current = load;
    const focus = () => { if (!pending) void load(); };
    focus(); window.addEventListener("focus", focus); window.addEventListener("online", focus); document.addEventListener("visibilitychange", focus);
    return () => { cancelled = true; generation.current++; abortPages(); controller.abort(); disconnect?.(); messaging.dispose(); summaryReload.current = async () => {}; window.removeEventListener("focus", focus); window.removeEventListener("online", focus); document.removeEventListener("visibilitychange", focus); publishAlloyUnread(0); unreadError = ""; };
  }, [profileId, appLoading, messaging, abortPages, application, alloySession]);
  useEffect(() => {
    if (!active || !profileId || appLoading || isDemoMode) { navigationReload.current = async () => {}; return; }
    setState(previous => ({ ...previous, loading: !previous.home }));
    let cancelled = false, running: Promise<void> | undefined, again = false;
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      if (running) { again = true; return running; }
      const run = generation.current, route = routeRef.current;
      selectedAttempt.current = `${profileId}:${route}:${run}`;
      running = (async () => {
        try {
          const conversationId = /^\/alloy\/messages\/([^/]+)/.exec(route)?.[1];
          const [base, direct, hubs, invitations, selected] = await Promise.all([alloyApi.bootstrap(controller.signal), alloyApi.navigation("direct", { ...(conversationId && conversationId !== "new" ? { conversationId } : {}) }, controller.signal), alloyApi.navigation("hubs", {}, controller.signal), alloyApi.navigation("invitations", {}, controller.signal), conversationId && conversationId !== "new" ? alloyApi.conversationSummary(conversationId, controller.signal).catch(error => { if (error && typeof error === "object" && "code" in error && ["PERMISSION", "NOT_FOUND"].includes(String(error.code))) return undefined; throw error; }) : Promise.resolve(undefined)]);
          if (cancelled || run !== generation.current || route !== routeRef.current) { again = !cancelled; return; }
          const hubId = /^\/alloy\/communities\/([^/]+)/.exec(route)?.[1] || selected?.communityId;
          const rooms = hubId && hubId !== "new" ? await alloyApi.navigation("rooms", { communityId: hubId }, controller.signal) : undefined;
          if (cancelled || run !== generation.current || route !== routeRef.current) { again = !cancelled; return; }
          setState({ loading: false, error: "", home: { ...base, directUnread: directUnread.current, conversationRequests: invitations.conversationRequests, communities: [...new Map([...hubs.communities, ...(rooms?.communities || [])].map(c => [c.id, c])).values()], conversations: [...new Map([...direct.conversations, ...(rooms?.conversations || []), ...(selected ? [selected] : [])].filter(c => !revoked.current.has(c.id)).map(c => [c.id, liveChanges.current.get(c.id) || c])).values()], requests: [], pages: { direct: direct.next, hubs: hubs.next, invitations: invitations.next, ...(hubId ? { [`rooms:${hubId}`]: rooms?.next } : {}) } } });
        } catch (error) { if (!cancelled) setState(previous => ({ ...previous, home: error && typeof error === "object" && "code" in error && ["AUTH", "PERMISSION", "NOT_FOUND"].includes(String(error.code)) ? undefined : previous.home, loading: false, error: errorText(error) })); }
        finally { running = undefined; if (again && !cancelled) { again = false; void load(); } }
      })(); return running;
    };
    navigationReload.current = load; void load();
    return () => { cancelled = true; abortPages(); controller.abort(); navigationReload.current = async () => {}; };
  }, [active, profileId, appLoading, abortPages]);
  useEffect(() => {
    if (!active || !state.home) return;
    const conversationId = /^\/alloy\/messages\/([^/]+)/.exec(location.pathname)?.[1];
    const hubId = /^\/alloy\/communities\/([^/]+)/.exec(location.pathname)?.[1];
    const selectedKey = `${profileId}:${location.pathname}:${generation.current}`;
    if (conversationId && conversationId !== "new" && !state.home.conversations.some(c => c.id === conversationId) && selectedAttempt.current !== selectedKey) {
      selectedAttempt.current = selectedKey;
      void navigationReload.current();
    }
    if (hubId && hubId !== "new" && !Object.hasOwn(state.home.pages || {}, `rooms:${hubId}`)) void loadPage("rooms", hubId).catch(error => setState(previous => ({ ...previous, error: errorText(error) })));
  }, [location.pathname, state.home, active, profileId, loadPage]);
  return <Context.Provider value={{ ...state, home: state.home?.profileId === profileId ? state.home : undefined, messaging, refresh, loadPage }}>{children}</Context.Provider>;
}
const Context = createContext<{ messaging: MessagingSession; home?: Home; loading: boolean; error: string; refresh: () => Promise<void>; loadPage: (scope: "direct" | "hubs" | "rooms" | "discover" | "invitations", communityId?: string, after?: string) => Promise<void> } | null>(null);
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
    minute: "2-digit",
  }).format(new Date(date));
}
export function formatBytes(size?: number) {
  if (size == null) return "";
  return size >= 1048576
    ? `${(size / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}
