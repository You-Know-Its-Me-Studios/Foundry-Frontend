import { API_BASE } from "../services/api";
import { applicationHeaders, applicationRequestScope } from "../services/application";
import type { Message } from "./api";

export type AmityActivity = "starting" | "thinking" | "alloy" | "foundry" | "writing" | "finishing";
/** One Amity AI request as its live stream reports it. `ended` means the stream has said all it
 * will: the request finished, or it can no longer be followed. */
export type AmityProgress = {
  state: string;
  activity?: AmityActivity;
  text: string;
  error?: string;
  responseMessageId?: string;
  /** The delivered answer as the conversation shows it, sent with the stream's last frame. */
  message?: Message;
  ended: boolean;
};

/** Follows one Amity AI request as it runs. `receive` gets the whole view each time it changes:
 * what Amity AI is doing and the answer as it is written. A dropped connection is reopened, and
 * the view on screen stays until the new connection sends its own. */
export function watchAmityRequest(id: string, receive: (progress: AmityProgress) => void) {
  const scope = applicationRequestScope("alloy");
  let current: AmityProgress | undefined,
    stopped = false,
    attempt = 0,
    controller: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined,
    flush: ReturnType<typeof setTimeout> | undefined;
  const emit = () => {
    clearTimeout(flush);
    flush = undefined;
    if (!stopped && current) receive(current);
  };
  function finish(progress?: AmityProgress) {
    if (stopped) return;
    if (progress) current = progress;
    else if (current) current = { ...current, ended: true };
    emit();
    stop();
  }
  function stop() {
    stopped = true;
    clearTimeout(retry);
    clearTimeout(flush);
    controller?.abort();
    scope.dispose();
  }
  function later() {
    if (stopped || retry) return;
    // About a minute of attempts; after that the request's saved state is what the page shows.
    if (attempt >= 12) return finish();
    retry = setTimeout(
      () => {
        retry = undefined;
        void open();
      },
      Math.min(8000, 300 * 2 ** attempt++)
    );
  }
  async function open() {
    if (stopped || scope.signal.aborted) return;
    const connection = new AbortController();
    controller = connection;
    const abort = () => connection.abort();
    scope.signal.addEventListener("abort", abort, { once: true });
    let ended = false;
    try {
      const response = await fetch(
        `${API_BASE}/alloy/amity/requests/${encodeURIComponent(id)}/stream`,
        {
          credentials: "include",
          headers: { ...applicationHeaders("alloy"), Accept: "text/event-stream" },
          signal: connection.signal,
          cache: "no-store"
        }
      );
      // Signed out, no access or no such request: nothing more to follow.
      if ([401, 403, 404].includes(response.status))
        return finish({ state: "unavailable", text: "", ended: true });
      if (
        !response.ok ||
        !response.headers.get("Content-Type")?.includes("text/event-stream") ||
        !response.body
      )
        throw new Error("Amity AI stream unavailable");
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let buffer = "";
      while (!stopped && !connection.signal.aborted) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) >= 0) {
          const lines = buffer.slice(0, boundary).split("\n");
          buffer = buffer.slice(boundary + 2);
          const name = lines
            .find(line => line.startsWith("event:"))
            ?.slice(6)
            .trim();
          if (!name) continue;
          const data = JSON.parse(
            lines
              .filter(line => line.startsWith("data:"))
              .map(line => line.slice(5).trimStart())
              .join("\n") || "{}"
          );
          attempt = 0;
          if (name === "progress") {
            // A frame without text (the delivered answer's last frame) leaves the text on the page
            // as it is; the saved message it carries takes its place.
            current = {
              ...data,
              text: typeof data.text === "string" ? data.text : current?.text || "",
              ended: false
            };
            emit();
          } else if (name === "delta" && current) {
            current = { ...current, text: current.text + String(data.text || "") };
            // Fragments arrive many times a second; the page is told once per frame.
            flush ??= setTimeout(emit, 30);
          } else if (name === "end") {
            ended = true;
            return finish();
          }
        }
      }
    } catch {
      // A dropped or refused connection is reopened below.
    } finally {
      scope.signal.removeEventListener("abort", abort);
      if (controller === connection) controller = undefined;
      if (!ended && !stopped && !scope.signal.aborted && !controller) later();
    }
  }
  void open();
  return {
    stop,
    /** Opens a new connection now, so the server checks again what this member may be shown.
     * False when the stream is already over and there is nothing to ask again. */
    restart() {
      if (stopped) return false;
      clearTimeout(retry);
      retry = undefined;
      const previous = controller;
      controller = undefined;
      previous?.abort();
      void open();
      return true;
    }
  };
}
