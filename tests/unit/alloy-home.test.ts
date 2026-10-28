// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocked = vi.hoisted(() => ({
  home: vi.fn(),
  app: { data: { session: { profileId: "person" } }, appLoading: false },
}));
vi.mock("../../src/app/state", () => ({ useApp: () => mocked.app }));
vi.mock("../../src/services/api", () => ({ isDemoMode: false }));
vi.mock("../../src/alloy/api", () => ({ alloyApi: { home: mocked.home } }));
import {
  AlloyUnreadBridge,
  useAlloy,
  useAlloyUnread,
  useAlloyUnreadError,
  notificationPreferenceKey,
} from "../../src/alloy/state";

let root: Root, container: HTMLDivElement;
let current: ReturnType<typeof useAlloy>, unread: number, error: string;
function Consumer() {
  current = useAlloy();
  unread = useAlloyUnread();
  error = useAlloyUnreadError();
  return null;
}
function render() {
  root.render(
    createElement(AlloyUnreadBridge, {
      children: [
        createElement(Consumer, { key: "one" }),
        createElement(Consumer, { key: "two" }),
      ],
    }),
  );
}
beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  localStorage.clear();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  mocked.home
    .mockReset()
    .mockResolvedValue({
      profileId: "person",
      conversations: [{ id: "room", unread: 4, updatedAt: "first" }],
    });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("shares one home request across consumers, refreshes mutations, and retains unread on failure", async () => {
  await act(async () => render());
  expect(mocked.home).toHaveBeenCalledTimes(1);
  expect(unread).toBe(4);
  expect(current!.home?.profileId).toBe("person");
  await act(async () => current!.refresh());
  expect(mocked.home).toHaveBeenCalledTimes(2);
  mocked.home.mockRejectedValueOnce(new Error("Temporarily offline"));
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(error).toBe("Temporarily offline");
  expect(unread).toBe(4);
  expect(current!.home?.profileId).toBe("person");
});
it("pauses hidden or offline polling and resumes on visibility or online events", async () => {
  await act(async () => render());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(async () => vi.advanceTimersByTimeAsync(24000));
  expect(mocked.home).toHaveBeenCalledTimes(1);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(mocked.home).toHaveBeenCalledTimes(2);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await act(async () => vi.advanceTimersByTimeAsync(24000));
  expect(mocked.home).toHaveBeenCalledTimes(2);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await act(async () => window.dispatchEvent(new Event("online")));
  expect(mocked.home).toHaveBeenCalledTimes(3);
});
it("permits hidden polling only with explicit notification opt-in and granted permission", async () => {
  await act(async () => render());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  vi.stubGlobal("Notification", { permission: "granted" });
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: vi.fn() },
  });
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(mocked.home).toHaveBeenCalledTimes(1);
  localStorage.setItem(notificationPreferenceKey("person"), "enabled");
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(mocked.home).toHaveBeenCalledTimes(2);
});
