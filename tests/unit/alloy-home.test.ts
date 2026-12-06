// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../../src/app/resources";
let resources: PageResourceCache;
const mocked = vi.hoisted(() => ({
  home: vi.fn(),
  summary: vi.fn(),
  app: { data: { session: { profileId: "person" } }, appLoading: false },
}));
vi.mock("../../src/app/state", () => ({ useApp: () => ({ ...mocked.app, resources, application: "alloy", account: null, refresh: vi.fn() }) }));
vi.mock("../../src/services/api", async importOriginal => ({ ...await importOriginal<typeof import("../../src/services/api")>(),   request: vi.fn(async () => ({ full: true, active: false })) }));
vi.mock("../../src/services/application", async importOriginal => ({ ...await importOriginal<typeof import("../../src/services/application")>(), currentApplication: () => "alloy" }));
vi.mock("../../src/alloy/live", () => ({ connectAlloyLive: vi.fn(() => vi.fn()) }));
vi.mock("../../src/alloy/api", () => ({ alloyApi: {
  bootstrap: vi.fn(async () => ({ profileId: "person", preferences: { revision: 1, appearance: { textSize: "standard", density: "comfortable" }, notifications: { messages: true, mentions: true, communities: {} } }, messageNotificationsEnabled: true, departedOverrideIds: [] })),
  preferences: vi.fn(async () => ({ revision: 1, appearance: { textSize: "standard", density: "comfortable" }, notifications: { messages: true, mentions: true, communities: {} } })),
  navigation: vi.fn(async (scope: string) => scope === "direct" ? { conversations: (await mocked.home()).conversations, communities: [] } : { conversations: [], communities: [], conversationRequests: [] }),
  summary: mocked.summary,
} }));
import {
  AlloyProvider,
  useAlloy,
  notificationPreferenceKey,
  readDevicePreferences,
  writeDevicePreferences,
  enableNotificationSound,
  playNotificationSound,
} from "../../src/alloy/state";
import { useAlloyUnread, useAlloyUnreadError } from "../../src/alloy/unread";
import { plainMessagePreview } from "../../src/alloy/ui";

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
    createElement(MemoryRouter, { initialEntries: ["/alloy/home"], children: createElement(AlloyProvider, {
      children: [createElement(Consumer, { key: "one" }), createElement(Consumer, { key: "two" })],
    }) }),
  );
}
beforeEach(() => {
  resources = new PageResourceCache();
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  localStorage.clear();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  mocked.home.mockReset().mockResolvedValue({
    profileId: "person",
    conversations: [{ id: "room", unread: 4, updatedAt: "first" }],
  });
  mocked.summary.mockReset().mockResolvedValue({ profileId: "person", unread: 4, directUnread: 4, cursor: 0, messageNotificationsEnabled: true, alerts: [] });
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
  mocked.summary.mockRejectedValueOnce(new Error("Temporarily offline"));
  await act(async () => current!.refresh());
  expect(error).toBe("Temporarily offline");
  expect(unread).toBe(4);
  expect(current!.home?.profileId).toBe("person");
});
it("does not poll or repeat snapshots on focus while live updates are connected", async () => {
  await act(async () => render());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(async () => vi.advanceTimersByTimeAsync(24000));
  expect(mocked.home).toHaveBeenCalledTimes(1);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(mocked.summary).toHaveBeenCalledTimes(1);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  await act(async () => vi.advanceTimersByTimeAsync(24000));
  expect(mocked.summary).toHaveBeenCalledTimes(1);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await act(async () => window.dispatchEvent(new Event("online")));
  expect(mocked.summary).toHaveBeenCalledTimes(1);
});
it("requires device opt-in for explicit hidden alert refreshes without periodic polling", async () => {
  await act(async () => render());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  vi.stubGlobal("Notification", { permission: "granted" });
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: vi.fn() },
  });
  await act(async () => current!.refresh());
  expect(mocked.summary).toHaveBeenCalledTimes(1);
  localStorage.setItem(notificationPreferenceKey("person"), "enabled");
  await act(async () => current!.refresh());
  expect(mocked.summary).toHaveBeenCalledTimes(2);
});
it("keeps device choices isolated by account and sends each eligible alert only once", async () => {
  writeDevicePreferences("person", {
    browserNotifications: true,
    sounds: false,
  });
  expect(readDevicePreferences("another")).toEqual({
    browserNotifications: false,
    sounds: false,
  });
  const notices = vi.fn();
  class Notice {
    static permission = "granted";
    onclick?: () => void;
    close = vi.fn();
    constructor(title: string, options: unknown) {
      notices(title, options);
    }
  }
  vi.stubGlobal("Notification", Notice);
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: vi.fn(async (_: string, action: () => void) => action()),
    },
  });
  const home = (alertId: string, stamp = alertId) => ({
    profileId: "person",
    messageNotificationsEnabled: true,
    conversations: [
      {
        id: "room",
        subject: "A conversation",
        unread: 1,
        updatedAt: stamp,
        alert: { id: alertId, body: "An eligible message", createdAt: stamp },
      },
    ],
  });
  mocked.home.mockResolvedValue(home("old"));
  const summary = (alertId: string, stamp = alertId, messageNotificationsEnabled = true) => ({
    profileId: "person", unread: 1, directUnread: 1, cursor: 0,
    messageNotificationsEnabled, alerts: home(alertId, stamp).conversations,
  });
  mocked.summary.mockResolvedValue(summary("old"));
  await act(async () => render());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  mocked.home.mockResolvedValue(home("new"));
  mocked.summary.mockResolvedValue(summary("new"));
  await act(async () => current!.refresh());
  expect(notices).toHaveBeenCalledTimes(1);
  mocked.home.mockResolvedValue(home("new", "changed-by-unrelated-message"));
  mocked.summary.mockResolvedValue(summary("new", "changed-by-unrelated-message"));
  await act(async () => current!.refresh());
  expect(notices).toHaveBeenCalledTimes(1);
  mocked.home.mockResolvedValue({
    ...home("disabled"),
    messageNotificationsEnabled: false,
  });
  mocked.summary.mockResolvedValue(summary("disabled", "disabled", false));
  await act(async () => current!.refresh());
  expect(notices).toHaveBeenCalledTimes(1);
  expect(unread).toBe(1);
  writeDevicePreferences("person", { browserNotifications: false });
  await act(async () => current!.refresh());
  expect(mocked.home).toHaveBeenCalledTimes(5);
});
it("does not create or play audio until explicitly enabled, then plays a bounded notification tone", async () => {
  const start = vi.fn(),
    stop = vi.fn(),
    disconnect = vi.fn();
  const oscillator = {
    type: "",
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    start,
    stop,
    disconnect,
    onended: undefined,
  };
  const gain = {
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect,
  };
  const constructed = vi.fn();
  class Audio {
    state = "suspended";
    currentTime = 10;
    destination = {};
    constructor() {
      constructed();
    }
    async resume() {
      this.state = "running";
    }
    createOscillator() {
      return oscillator;
    }
    createGain() {
      return gain;
    }
  }
  vi.stubGlobal("AudioContext", Audio);
  writeDevicePreferences("person", { sounds: true });
  expect(constructed).not.toHaveBeenCalled();
  expect(playNotificationSound()).toBe(false);
  await enableNotificationSound();
  expect(playNotificationSound()).toBe(true);
  expect(constructed).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledWith(10);
  expect(stop).toHaveBeenCalledWith(10.24);
});
it("strips inline markdown syntax from Alloy message previews while keeping identifiers intact", () => {
  expect(plainMessagePreview("Pi has an **infinite** number of digits.")).toBe(
    "Pi has an infinite number of digits.",
  );
  expect(plainMessagePreview("See [build notes](https://example.com) for `foo_bar_baz` and *italic* text.")).toBe(
    "See build notes for foo_bar_baz and italic text.",
  );
  expect(plainMessagePreview("> ## Heading\nLine two")).toBe("Heading Line two");
  expect(plainMessagePreview(null)).toBe("");
});
