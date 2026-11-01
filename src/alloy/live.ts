import { API_BASE } from "../services/api";
import { applicationHeaders, applicationRequestScope } from "../services/application";
import type { Conversation, Message, Person } from "./api";

export type LiveEvent = {
  seq: number;
  type: string;
  recovery?: boolean;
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

/** One cookie-authenticated stream per app session. The cursor is not a credential. */
export function connectAlloyLive(
  after: number,
  receive: (batch: LiveBatch) => void,
  expired: () => void,
) {
  const scope = applicationRequestScope("alloy"), headers = applicationHeaders("alloy");
  let cursor = after,
    stopped = false,
    attempt = 0,
    controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    if (stopped || scope.signal.aborted) return;
    timer = setTimeout(
      () => void open(),
      Math.min(15000, 500 * 2 ** Math.min(attempt++, 5)),
    );
  }
  async function open() {
    clearTimeout(timer);
    if (stopped || scope.signal.aborted) return;
    if (navigator.onLine === false) {
      schedule();
      return;
    }
    const current = new AbortController();
    controller = current;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const response = await fetch(`${API_BASE}/alloy/events?after=${cursor}`, {
        credentials: "include",
        headers: { ...headers, Accept: "text/event-stream" },
        signal: current.signal,
        cache: "no-store",
      });
      if (stopped || current.signal.aborted) return;
      if ([401, 403].includes(response.status)) {
        stopped = true;
        expired();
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
        buffer += decoder.decode(chunk.value, { stream: true });
        if (buffer.length > 2_000_000)
          throw new Error("Live event exceeds the delivery limit");
        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const name = frame
            .split("\n")
            .find((line) => line.startsWith("event:"))
            ?.slice(6)
            .trim();
          if (stopped || current.signal.aborted) return;
          if (name === "invalidate") {
            const access = frame.includes('"access":true');
            receive({
              cursor,
              hasMore: false,
              events: [
                {
                  seq: cursor,
                  type: access ? "access.changed" : "sources.changed",
                  recovery: true,
                },
              ],
            });
            continue;
          }
          if (name === "expired") {
            stopped = true;
            expired();
            return;
          }
          if (name === "reconnect")
            throw new Error("Live connection restarting");
          if (name !== "changes") continue;
          const data = frame
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          const batch: LiveBatch = JSON.parse(data);
          if (stopped || current.signal.aborted) return;
          receive(batch);
          cursor = batch.cursor;
          attempt = 0;
        }
      }
    } catch (error) {
      if (!stopped && !current.signal.aborted)
        console.warn(
          "Alloy live connection interrupted",
          error instanceof Error ? error.name : "network",
        );
    } finally {
      await reader?.cancel().catch(() => undefined);
      if (controller === current) {
        controller = undefined;
        schedule();
      }
    }
  }
  function foreground() {
    if (
      document.visibilityState !== "visible" ||
      navigator.onLine === false ||
      stopped
    )
      return;
    controller?.abort();
    controller = undefined;
    attempt = 0;
    void open();
  }
  window.addEventListener("online", foreground);
  document.addEventListener("visibilitychange", foreground);
  const disconnect = () => {
    stopped = true;
    clearTimeout(timer);
    controller?.abort();
    window.removeEventListener("online", foreground);
    document.removeEventListener("visibilitychange", foreground);
    scope.signal.removeEventListener("abort", disconnect);
    scope.dispose();
  };
  scope.signal.addEventListener("abort", disconnect, { once: true });
  if (!scope.signal.aborted) void open();
  else disconnect();
  return disconnect;
}
