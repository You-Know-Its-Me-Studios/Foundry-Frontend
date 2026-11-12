// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../services/api", () => ({ API_BASE: "https://api.example.test/api" }));
vi.mock("../services/application", () => ({
  applicationHeaders: () => ({ "X-Foundry-App": "alloy" }),
  applicationRequestScope: () => ({ signal: new AbortController().signal, dispose() {} })
}));
import { connectAlloyLive, type LiveBatch } from "./live";

const stream = (frames: string[]) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const frame of frames) controller.enqueue(new TextEncoder().encode(frame));
        controller.close();
      }
    }),
    { status: 200, headers: { "Content-Type": "text/event-stream" } }
  );
const json = (status: number, code: string) =>
  new Response(JSON.stringify({ error: { code, message: code } }), {
    status,
    headers: { "Content-Type": "application/json" }
  });
let fetchMock: ReturnType<typeof vi.fn>, disconnect: (() => void) | undefined;
const expired = vi.fn<() => void>(),
  denied = vi.fn<() => void>(),
  receive = vi.fn<(batch: LiveBatch) => void>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  expired.mockReset();
  denied.mockReset();
  receive.mockReset();
});
afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const connect = () => {
  disconnect = connectAlloyLive(7, receive, expired, denied);
};
/** Long enough for every backoff and watchdog timer to have fired. */
const settle = async () => {
  await vi.advanceTimersByTimeAsync(120_000);
};

it("reports HTTP 401 as an expired session and stops", async () => {
  fetchMock.mockResolvedValue(json(401, "UNAUTHENTICATED"));
  connect();
  await settle();
  expect(expired).toHaveBeenCalledTimes(1);
  expect(denied).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("reports HTTP 403 as denied access, keeps the session and never retries", async () => {
  fetchMock.mockResolvedValue(json(403, "PERMISSION"));
  connect();
  await settle();
  window.dispatchEvent(new Event("focus"));
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(denied).toHaveBeenCalledTimes(1);
  expect(expired).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.test/api/alloy/events?after=7");
});

it("separates a mid-stream access revocation from a mid-stream expiry", async () => {
  fetchMock.mockResolvedValue(stream(["event: forbidden\ndata: {}\n\n"]));
  connect();
  await settle();
  expect(denied).toHaveBeenCalledTimes(1);
  expect(expired).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  disconnect?.();
  fetchMock.mockResolvedValue(stream(["event: expired\ndata: {}\n\n"]));
  connect();
  await settle();
  expect(expired).toHaveBeenCalledTimes(1);
  expect(denied).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("still recovers from an ordinary interruption with backoff", async () => {
  fetchMock
    .mockResolvedValueOnce(json(503, "STORAGE"))
    .mockResolvedValue(
      stream(['event: changes\ndata: {"cursor":9,"hasMore":false,"events":[]}\n\n'])
    );
  connect();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(receive).toHaveBeenCalledWith({ cursor: 9, hasMore: false, events: [] });
  expect(expired).not.toHaveBeenCalled();
  expect(denied).not.toHaveBeenCalled();
});
