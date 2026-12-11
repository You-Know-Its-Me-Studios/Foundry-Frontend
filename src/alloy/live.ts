import { API_BASE } from "../services/api";
import { isPreviewModeActive } from "../debug/bridge";
import { applicationHeaders, applicationRequestScope } from "../services/application";
import type { Conversation, Message, Person } from "./api";

const previewPaused = () => isPreviewModeActive();

export type LiveEvent = {
  seq: number;
  type: string;
  recovery?: boolean;
  contentOnly?: boolean;
  reason?: string;
  conversationId?: string;
  communityId?: string;
  targetId?: string;
  conversation?: Conversation;
  message?: Message;
  author?: Person;
};
export type LiveBatch = {
  cursor: number;
  hasMore: boolean;
  events: LiveEvent[];
};

/** One cookie-authenticated stream per app session. The cursor is not a credential.
 * `expired` means the session can no longer authenticate (HTTP 401). `denied`
 * means the signed-in member is not authorized for live delivery (HTTP 403).
 * Either ends this connection for good; neither is retried here. */
export function connectAlloyLive(
  after: number,
  receive: (batch: LiveBatch) => void | Promise<void>,
  expired: () => void,
  denied: () => void
) {
  const scope = applicationRequestScope("alloy"),
    headers = applicationHeaders("alloy");
  let cursor = after,
    stopped = false,
    attempt = 0,
    lastActivity = 0,
    foregroundQueued = false,
    processing = false,
    recoverNow = false,
    controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const healthyFor = 45000; // The server already sends a heartbeat every 15 seconds.
  function schedule() {
    if (stopped || scope.signal.aborted || timer || controller || previewPaused()) return;
    timer = setTimeout(
      () => {
        timer = undefined;
        void open();
      },
      recoverNow ? 0 : Math.min(15000, 500 * 2 ** Math.min(attempt++, 5))
    );
    recoverNow = false;
  }
  async function open() {
    clearTimeout(timer);
    timer = undefined;
    if (stopped || scope.signal.aborted || controller || previewPaused()) return;
    if (navigator.onLine === false) {
      schedule();
      return;
    }
    const current = new AbortController();
    controller = current;
    lastActivity = Date.now();
    const currentConnection = () =>
      !stopped && !scope.signal.aborted && controller === current && !current.signal.aborted;
    function activity() {
      lastActivity = Date.now();
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (currentConnection() && !processing && document.visibilityState === "visible")
          current.abort();
      }, healthyFor);
    }
    activity();
    async function dispatch(batch: LiveBatch) {
      processing = true;
      try {
        await receive(batch);
      } finally {
        processing = false;
        if (currentConnection()) activity();
      }
    }
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const response = await fetch(`${API_BASE}/alloy/events?after=${cursor}`, {
        credentials: "include",
        headers: { ...headers, Accept: "text/event-stream" },
        signal: current.signal,
        cache: "no-store"
      });
      if (!currentConnection()) return;
      if (response.status === 401 || response.status === 403) {
        stopped = true;
        if (response.status === 401) expired();
        else denied();
        return;
      }
      if (
        !response.ok ||
        !response.headers.get("Content-Type")?.includes("text/event-stream") ||
        !response.body
      )
        throw new Error("Live connection unavailable");
      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!stopped && !current.signal.aborted) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (!currentConnection()) return;
        activity();
        buffer += decoder.decode(chunk.value, { stream: true });
        if (buffer.length > 2_000_000) throw new Error("Live event exceeds the delivery limit");
        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const name = frame
            .split("\n")
            .find(line => line.startsWith("event:"))
            ?.slice(6)
            .trim();
          if (stopped || current.signal.aborted) return;
          const data = frame
            .split("\n")
            .filter(line => line.startsWith("data:"))
            .map(line => line.slice(5).trimStart())
            .join("\n");
          if (name === "reconcile") {
            const value = JSON.parse(data);
            await dispatch({
              cursor,
              hasMore: false,
              events: [
                {
                  seq: cursor,
                  type: "connection.reconcile",
                  recovery: true,
                  reason: value.reason
                }
              ]
            });
            if (!currentConnection()) return;
            continue;
          }
          if (name === "invalidate") {
            const invalidation = JSON.parse(data),
              access = invalidation.access === true;
            await dispatch({
              cursor,
              hasMore: false,
              events: [
                {
                  seq: cursor,
                  type: access ? "access.recheck" : "sources.changed",
                  recovery: true,
                  ...(invalidation.contentOnly === true && !access ? { contentOnly: true } : {})
                }
              ]
            });
            if (!currentConnection()) return;
            continue;
          }
          if (name === "expired" || name === "forbidden") {
            stopped = true;
            if (name === "expired") expired();
            else denied();
            return;
          }
          if (name === "reconnect") throw new Error("Live connection restarting");
          if (name !== "changes") continue;
          const batch: LiveBatch = JSON.parse(data);
          if (
            !Number.isSafeInteger(batch.cursor) ||
            batch.cursor < 0 ||
            !Array.isArray(batch.events)
          )
            throw new Error("Invalid live cursor");
          if (stopped || current.signal.aborted) return;
          await dispatch(batch);
          if (!currentConnection()) return;
          cursor = batch.cursor;
          attempt = 0;
        }
      }
    } catch (error) {
      if (!stopped && !current.signal.aborted)
        console.warn(
          "Alloy live connection interrupted",
          error instanceof Error ? error.name : "network"
        );
    } finally {
      void reader?.cancel().catch(() => undefined);
      if (controller === current) {
        clearTimeout(watchdog);
        controller = undefined;
        schedule();
      }
    }
  }
  function foreground() {
    if (
      document.visibilityState !== "visible" ||
      navigator.onLine === false ||
      stopped ||
      scope.signal.aborted ||
      foregroundQueued ||
      previewPaused()
    )
      return;
    foregroundQueued = true;
    queueMicrotask(() => {
      foregroundQueued = false;
      if (stopped || scope.signal.aborted) return;
      if (controller && (processing || Date.now() - lastActivity < healthyFor)) return;
      recoverNow = true;
      if (controller) controller.abort();
      else {
        clearTimeout(timer);
        timer = undefined;
        schedule();
      }
    });
  }
  function onPreviewChanged() {
    if (stopped || scope.signal.aborted) return;
    if (previewPaused()) {
      clearTimeout(timer);
      timer = undefined;
      clearTimeout(watchdog);
      controller?.abort();
      return;
    }
    if (!controller) {
      recoverNow = true;
      schedule();
    }
  }
  window.addEventListener("online", foreground);
  window.addEventListener("focus", foreground);
  document.addEventListener("visibilitychange", foreground);
  window.addEventListener("foundry:preview-changed", onPreviewChanged);
  const disconnect = () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(watchdog);
    controller?.abort();
    window.removeEventListener("online", foreground);
    window.removeEventListener("focus", foreground);
    document.removeEventListener("visibilitychange", foreground);
    window.removeEventListener("foundry:preview-changed", onPreviewChanged);
    scope.signal.removeEventListener("abort", disconnect);
    scope.dispose();
  };
  scope.signal.addEventListener("abort", disconnect, { once: true });
  if (!scope.signal.aborted) {
    if (!previewPaused()) void open();
  } else disconnect();
  return disconnect;
}
