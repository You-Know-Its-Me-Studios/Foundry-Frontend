// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
import type { Notification } from "../domain/models";

const mock = vi.hoisted(() => ({
  list: vi.fn(),
  read: vi.fn(),
  readAll: vi.fn(),
  summary: vi.fn(),
  refresh: vi.fn(),
  refreshSummary: vi.fn(),
  cache: undefined as unknown as PageResourceCache,
  unread: 3,
  countError: undefined as Error | undefined,
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: { profileId: "member" } },
    appLoading: false,
    resources: mock.cache,
    services: { notifications: { read: mock.read } },
    refreshNotifications: mock.refresh,
    refreshNotificationSummary: mock.refreshSummary,
    notificationSummary: {
      profileId: "member",
      unread: mock.unread,
      total: 8,
      cutoff: "boundary",
    },
    notificationSummaryError: mock.countError,
  }),
}));
vi.mock("../services/data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/data")>()),
  notificationServices: {
    list: mock.list,
    summary: mock.summary,
    readAll: mock.readAll,
  },
}));
import { NotificationMenu, notificationAge } from "./NotificationMenu";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const notices = [
  {
    id: "one",
    recipientId: "member",
    title: "Application received",
    body: "A member applied to your project.",
    href: "/projects/one",
    read: false,
    kind: "recruitment",
    createdAt: "2026-11-02T10:00:00Z",
  },
  {
    id: "two",
    recipientId: "member",
    title: "Project updated",
    body: "A project you follow has changed.",
    href: "/projects/two",
    read: true,
    kind: "updates",
    createdAt: "2026-11-02T09:00:00Z",
  },
] satisfies Notification[];
function Location() {
  return createElement("output", {}, useLocation().pathname);
}
async function render() {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/workspace/settings"] },
        createElement(NotificationMenu),
        createElement(Location),
      ),
    ),
  );
}
const bell = () => host.querySelector<HTMLButtonElement>(".notification-link")!;
const byText = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    (button) => button.textContent === text,
  )!;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mock.cache = new PageResourceCache();
  mock.unread = 3;
  mock.countError = undefined;
  mock.list
    .mockReset()
    .mockImplementation(async (query: { unread?: boolean }) => ({
      profileId: "member",
      items: query.unread ? [notices[0]] : notices,
      total: query.unread ? 1 : 8,
      unread: mock.unread,
      cutoff: "boundary",
      page: 1,
      pageSize: 6,
    }));
  mock.read.mockReset().mockResolvedValue(undefined);
  mock.readAll.mockReset().mockResolvedValue(undefined);
  mock.summary
    .mockReset()
    .mockResolvedValue({ unread: 3, cutoff: "original-boundary" });
  mock.refresh.mockReset().mockResolvedValue(undefined);
  mock.refreshSummary.mockReset().mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  mock.cache.clear();
  host.remove();
});

it("opens in place, loads recent data only on open, and exposes the exact unread count", async () => {
  await render();
  expect(mock.list).not.toHaveBeenCalled();
  expect(host.querySelector(".notification-count")?.textContent).toBe("3");
  await act(async () => bell().click());
  expect(host.querySelector("[role=dialog]")).not.toBeNull();
  expect(host.textContent).toContain("Application received");
  expect(host.querySelector("output")?.textContent).toBe("/workspace/settings");
  await act(async () =>
    host.querySelector<HTMLAnchorElement>(".notification-center-link")!.click(),
  );
  expect(host.querySelector("output")?.textContent).toBe(
    "/workspace/notifications",
  );
  expect(host.querySelector("[role=dialog]")).toBeNull();
});
it("requests the server's unread page, supports tab keys and Escape focus return, and dismisses outside", async () => {
  await render();
  await act(async () => bell().click());
  const all = host.querySelector<HTMLButtonElement>("[role=tab]")!;
  await act(async () =>
    all.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    ),
  );
  expect(mock.list).toHaveBeenLastCalledWith({
    page: 1,
    pageSize: 6,
    unread: true,
  });
  expect(
    host.querySelector('[role=tab][aria-selected="true"]')?.textContent,
  ).toBe("Unread");
  expect(host.textContent).not.toContain("Project updated");
  expect(document.activeElement?.textContent).toBe("Unread");
  await act(async () =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(host.querySelector("[role=dialog]")).toBeNull();
  expect(document.activeElement).toBe(bell());
  await act(async () => bell().click());
  await act(async () =>
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })),
  );
  expect(host.querySelector("[role=dialog]")).toBeNull();
});
it("navigates immediately while the independent read write is pending and exposes its failed retry", async () => {
  let reject!: (error: Error) => void;
  mock.read.mockImplementationOnce(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
  );
  await render();
  await act(async () => bell().click());
  await act(async () =>
    host.querySelector<HTMLAnchorElement>(".notification-preview")!.click(),
  );
  expect(host.querySelector("output")?.textContent).toBe("/projects/one");
  expect(mock.read).toHaveBeenCalledWith("one");
  await act(async () => reject(new Error("Read update unavailable")));
  await act(async () => bell().click());
  expect(host.textContent).toContain("Read update unavailable");
  await act(async () => byText("Retry read update").click());
  expect(mock.read).toHaveBeenCalledTimes(2);
  expect(host.textContent).not.toContain("Read update unavailable");
});
it("keeps a real Alloy destination as a native new-tab link without waiting for read bookkeeping", async () => {
  const href = "/alloy/messages/room?message=message-1#alloy-message-message-1";
  mock.list.mockResolvedValue({
    profileId: "member",
    items: [{ ...notices[0], href }],
    total: 1,
  });
  mock.read.mockReturnValue(new Promise(() => {}));
  await render();
  await act(async () => bell().click());
  const link = host.querySelector<HTMLAnchorElement>(".notification-preview")!;
  expect(link.target).toBe("_blank");
  expect(link.rel).toBe("noopener noreferrer");
  expect(link.getAttribute("href")).toContain(href);
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  await act(async () => link.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(false);
  expect(mock.read).toHaveBeenCalledWith("one");
});
it("marks all read once, exposes pending state and updates the unread count after confirmation", async () => {
  let finish!: () => void;
  mock.readAll.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  mock.refresh.mockImplementation(async () => {
    mock.unread = 0;
    mock.cache
      .get("notifications:recent")
      .set(() => ({
        profileId: "member",
        items: notices.map((n) => ({ ...n, read: true })),
        total: 8,
      }));
  });
  await render();
  await act(async () => bell().click());
  await act(async () => byText("Mark all read").click());
  expect(byText("Marking read…").disabled).toBe(true);
  expect(mock.readAll).toHaveBeenCalledWith("original-boundary");
  await act(async () => finish());
  expect(host.querySelector(".notification-count")).toBeNull();
  expect(byText("Mark all read").disabled).toBe(true);
});
it("distinguishes failed reads and confirmed empty data and retains usable content on refresh failure", async () => {
  mock.list.mockRejectedValueOnce(new Error("Cannot load notifications"));
  await render();
  await act(async () => bell().click());
  expect(host.textContent).toContain("Cannot load notifications");
  expect(host.textContent).not.toContain("No notifications yet.");
  mock.list.mockResolvedValueOnce({ profileId: "member", items: [], total: 0 });
  await act(async () => byText("Retry notifications").click());
  expect(host.textContent).toContain("No notifications yet.");
  mock.cache
    .get("notifications:recent")
    .set(() => ({ profileId: "member", items: notices, total: 8 }));
  mock.list.mockRejectedValueOnce(new Error("Refresh unavailable"));
  await act(async () => mock.cache.get("notifications:recent").refresh());
  expect(host.textContent).toContain("Application received");
  expect(host.textContent).toContain("Refresh unavailable");
});
it("formats relative time without inventing a timestamp for an invalid date", () => {
  const now = Date.parse("2026-11-02T10:12:00Z");
  expect(notificationAge("2026-11-02T10:00:00Z", now)).toBe("12m");
  expect(notificationAge("2026-11-02T07:00:00Z", now)).toBe("3h");
  expect(notificationAge("invalid", now)).toBe("");
});
