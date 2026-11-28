import { useEffect, useSyncExternalStore } from "react";
import { useApp } from "../app/state";
import { request } from "../services/api";
import { hasAlloyWorkspace, useAlloyAccess } from "./access";

// The unread count shown on links to Alloy. While Alloy is open its provider publishes the
// count from live delivery; in Foundry, FoundryAlloyUnread reads it.
let unread = 0;
let unreadError = "";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export function publishAlloyUnread(value: number) {
  if (unread === value) return;
  unread = value;
  listeners.forEach(listener => listener());
}
export function publishAlloyUnreadError(message: string) {
  if (unreadError === message) return;
  unreadError = message;
  listeners.forEach(listener => listener());
}
export function useAlloyUnread() {
  return useSyncExternalStore(subscribe, () => unread, () => 0);
}
export function useAlloyUnreadError() {
  return useSyncExternalStore(subscribe, () => unreadError, () => "");
}

const countSummary = (signal: AbortSignal) =>
  request<{ profileId: string; unread: number; directUnread: number }>("/alloy/summary", "GET", undefined, { signal });

/** Foundry reads only Alloy's unread count for its link, once the server confirms the grant,
 * and again when the tab returns to view or the connection returns. */
export function FoundryAlloyUnread() {
  const { data, appLoading, account } = useApp();
  const profileId = account?.onboardingRequired ? null : data.session.profileId;
  const access = useAlloyAccess();
  const granted = access.data ? hasAlloyWorkspace(access.data) : undefined;
  useEffect(() => {
    publishAlloyUnreadError("");
    publishAlloyUnread(0);
    if (!profileId || appLoading || !granted) return;
    let cancelled = false,
      pending: Promise<void> | undefined,
      lastFetchedAt = 0;
    const controller = new AbortController();
    const load = (force = false) => {
      if (cancelled || pending || navigator.onLine === false || document.visibilityState !== "visible") return;
      if (!force && Date.now() - lastFetchedAt < 15_000) return;
      lastFetchedAt = Date.now();
      pending = countSummary(controller.signal)
        .then(summary => {
          if (cancelled) return;
          publishAlloyUnread(summary.unread);
          publishAlloyUnreadError("");
        })
        .catch(error => {
          if (!cancelled) publishAlloyUnreadError(error instanceof Error ? error.message : "This could not be completed. Please retry.");
        })
        .finally(() => {
          pending = undefined;
        });
    };
    const onFocusOrVisible = () => load(false);
    const onOnline = () => load(true);
    load(true);
    window.addEventListener("focus", onFocusOrVisible);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener("focus", onFocusOrVisible);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      publishAlloyUnread(0);
      publishAlloyUnreadError("");
    };
  }, [profileId, appLoading, granted]);
  return null;
}
