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
  const location = useLocation(),
    key = `${location.key}:${identity}`;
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
  }, [key, refresh, interval]);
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
  const { data, appLoading, account } = useApp(),
    profileId = account?.onboardingRequired ? null : data.session.profileId;
  const messaging = useMemo(() => new MessagingSession(profileId || ""), [profileId]);
  const [state, setState] = useState<{
    home?: Home;
    loading: boolean;
    error: string;
  }>({ loading: true, error: "" });
  const reload = useRef<() => Promise<void>>(async () => {});
  const refresh = useCallback(() => reload.current(), []);
  useEffect(() => {
    setState({ loading: !!profileId && !isDemoMode, error: "" });
    if (isDemoMode || !profileId || appLoading) {
      unreadError = "";
      publishAlloyUnread(0);
      listeners.forEach((listener) => listener());
      return;
    }
    messaging.resume();
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(`foundry:alloy:outbox:${profileId}:`)) localStorage.removeItem(key);
    } catch { /* Storage may be unavailable; no message content is persisted. */ }
    let disconnect: (() => void) | undefined;
    let currentHome: Home | undefined;
    let homeGeneration = 0, homeSuperseded = false;
    const snapshotUpdates = new Map<string, import("./api").Conversation>();
    let cancelled = false,
      initialized = false,
      busy = false;
    let pending: Promise<void> | undefined;
    const latest = new Map<string, string>();
    const controller = new AbortController();
    const backgroundAllowed = () => {
      if (navigator.onLine === false) return false;
      if (document.visibilityState === "visible") return true;
      try {
        const device = readDevicePreferences(profileId!);
        return (
          !!navigator.locks &&
          ((typeof Notification !== "undefined" &&
            Notification.permission === "granted" &&
            device.browserNotifications) ||
            (device.sounds && alertAudio?.state === "running"))
        );
      } catch {
        return false;
      }
    };
    async function applyHome(home: Home) {
      if (cancelled) return;
      currentHome = home;
        setState({ home, loading: false, error: "" });
        if (unreadError) {
          unreadError = "";
          listeners.forEach((listener) => listener());
        }
        publishAlloyUnread(
          home.conversations.reduce((sum, c) => sum + (c.unread || 0), 0),
        );
        for (const conversation of home.conversations) {
          const stamp = conversation.alert?.id || "";
          const changed =
            initialized && stamp && latest.get(conversation.id) !== stamp;
          latest.set(conversation.id, stamp);
          if (
            !changed ||
            !conversation.alert ||
            !home.messageNotificationsEnabled ||
            !conversation.unread ||
            conversation.muted ||
            document.visibilityState === "visible" ||
            !navigator.locks
          )
            continue;
          const device = readDevicePreferences(profileId!);
          const showNotice =
            device.browserNotifications &&
            typeof Notification !== "undefined" &&
            Notification.permission === "granted";
          if (!showNotice && !device.sounds) continue;
          await navigator.locks.request(
            `alloy-notification:${profileId}:${conversation.id}`,
            () => {
              if (cancelled) return;
              const key = `foundry:alloy:noticed:${profileId}:${conversation.id}`;
              if (localStorage.getItem(key) === stamp) return;
              const sounded = device.sounds && playNotificationSound();
              if (!showNotice && !sounded) return;
              localStorage.setItem(key, stamp);
              if (!showNotice) return;
              const notice = new Notification(
                conversation.subject || "New Alloy message",
                {
                  body:
                    conversation.alert?.body ||
                    "There’s a new message in your conversation.",
                  tag: `alloy:${conversation.id}`,
                },
              );
              notice.onclick = () => {
                window.open(
                  `/alloy/messages/${encodeURIComponent(conversation.id)}`,
                  "_blank",
                  "noopener,noreferrer",
                );
                notice.close();
              };
            },
          );
        }
        initialized = true;
    }
    function receive(batch: LiveBatch) {
      if (cancelled) return;
      if (batch.events.some(event => event.type === "reset" || event.type === "sources.changed" || event.type === "conversation.revoked" || /^(community|membership|access)\./.test(event.type))) homeGeneration++;
      let home = currentHome, refreshNeeded = false;
      for (const event of batch.events) {
        messaging.receive(event);
        if (busy && event.conversation) snapshotUpdates.set(event.conversation.id, event.conversation);
        if (home && event.type === "sources.changed") { home = { ...home, conversations: home.conversations.map(c => ({ ...c, lastMessage: "", alert: undefined })) }; refreshNeeded = true; }
        if (home && (event.type === "reset" || /^(access|membership|community)\./.test(event.type))) { home = { ...home, conversations: [], communities: [] }; refreshNeeded = true; }
        if (home && event.type === "conversation.revoked") home = { ...home, conversations: home.conversations.filter(c => c.id !== event.conversationId) };
        else if (home && event.conversation) home = { ...home, conversations: [...home.conversations.filter(c => c.id !== event.conversation!.id), event.conversation] };
        if (event.type === "reset" || /^(community|membership|invite|access|preferences)\./.test(event.type) || (event.type === "conversation.created" && !event.conversation)) refreshNeeded = true;
      }
      if (home) void applyHome({ ...home, cursor: batch.cursor }).catch(error => { unreadError = errorText(error); listeners.forEach(listener => listener()); });
      if (refreshNeeded) void refresh();
    }
    const poll = async () => {
      if (cancelled || busy || !backgroundAllowed()) return;
      busy = true;
      const run = ++homeGeneration;
      snapshotUpdates.clear();
      try {
        const home = await alloyApi.home(controller.signal);
        if (cancelled) return;
        if (run !== homeGeneration) { homeSuperseded = true; return; }
        await applyHome({ ...home, cursor: Math.max(home.cursor || 0, currentHome?.cursor || 0), conversations: [...home.conversations.filter(c => !snapshotUpdates.has(c.id)), ...snapshotUpdates.values()] });
        if (!disconnect) disconnect = connectAlloyLive(home.cursor || 0, receive, () => {
          cancelled = true; homeGeneration++; controller.abort(); disconnect?.();
          reload.current = async () => {}; messaging.dispose(); publishAlloyUnread(0);
          setState({ loading: false, error: "Sign in to reconnect.", home: undefined });
          window.dispatchEvent(new Event("foundry-session-expired"));
        });
      } catch (e) {
        if (!cancelled) {
          unreadError = errorText(e);
          setState((previous) => ({
            home:
              e &&
              typeof e === "object" &&
              "code" in e &&
              ["PERMISSION", "NOT_FOUND", "AUTH"].includes(String(e.code))
                ? undefined
                : previous.home,
            loading: false,
            error: unreadError,
          }));
          listeners.forEach((listener) => listener());
        }
      } finally {
        busy = false;
        if (homeSuperseded && !cancelled) { homeSuperseded = false; pending = poll(); }
      }
    };
    const focus = () => {
      if (!busy) pending = poll();
    };
    reload.current = async () => {
      await pending;
      if (!cancelled) {
        pending = poll();
        await pending;
      }
    };
    focus();

    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      cancelled = true;
      controller.abort();
      disconnect?.();
      messaging.dispose();
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      reload.current = async () => {};
      publishAlloyUnread(0);
      unreadError = "";
    };
  }, [profileId, appLoading, messaging]);
  return (
    <Context.Provider
      value={{
        ...state,
        messaging,
        home: state.home?.profileId === profileId ? state.home : undefined,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
const Context = createContext<{
  messaging: MessagingSession;
  home?: Home;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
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
    minute: "2-digit",
  }).format(new Date(date));
}
export function formatBytes(size?: number) {
  if (size == null) return "";
  return size >= 1048576
    ? `${(size / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}
