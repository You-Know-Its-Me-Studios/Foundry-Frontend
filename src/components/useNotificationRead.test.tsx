// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  notifications: [] as { id: string; read: boolean }[],
  read: vi.fn(),
  readAll: vi.fn(),
  refresh: vi.fn(),
  summary: vi.fn()
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    data: { notifications: mock.notifications },
    services: { notifications: { read: mock.read, readAll: mock.readAll } },
    refreshNotifications: mock.refresh,
    refreshNotificationSummary: async () => {}
  })
}));
vi.mock("../services/data", () => ({
  notificationServices: { summary: mock.summary, readAll: mock.readAll }
}));
import { useNotificationRead } from "./useNotificationRead";
let latest: ReturnType<typeof useNotificationRead>;
function Probe() {
  latest = useNotificationRead();
  return createElement("output", {}, latest.error?.message);
}
let element: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mock.notifications = [
    { id: "one", read: false },
    { id: "already-read", read: true }
  ];
  mock.read.mockReset();
  mock.readAll.mockReset().mockResolvedValue(undefined);
  mock.refresh.mockReset().mockResolvedValue(undefined);
  mock.summary.mockReset().mockImplementation(async () => ({
    profileId: "member",
    unread: mock.notifications.filter(notice => !notice.read).length,
    total: mock.notifications.length,
    cutoff: JSON.stringify(
      mock.notifications.filter(notice => !notice.read).map(notice => notice.id)
    )
  }));
  element = document.createElement("div");
  document.body.append(element);
  root = createRoot(element);
  await act(async () => root.render(createElement(Probe)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  element.remove();
});
it("retains a failed operation boundary without swallowing later notifications on retry", async () => {
  mock.readAll.mockRejectedValueOnce(new Error("Read update unavailable"));
  await act(async () => latest.markAllRead());
  expect(element.textContent).toContain("Read update unavailable");
  mock.notifications = [...mock.notifications, { id: "new-arrival", read: false }];
  await act(async () => root.render(createElement(Probe)));
  await act(async () => latest.markAllRead());
  expect(mock.readAll.mock.calls).toEqual([[JSON.stringify(["one"])], [JSON.stringify(["one"])]]);
  expect(element.textContent).not.toContain("Read update unavailable");
  await act(async () => latest.markAllRead());
  expect(mock.readAll).toHaveBeenLastCalledWith(JSON.stringify(["one", "new-arrival"]));
});
it("uses one server boundary, prevents duplicate activation, and completes after its UI unmounts", async () => {
  mock.notifications = Array.from({ length: 1201 }, (_, index) => ({
    id: `notification-${index}`,
    read: false
  }));
  let finish!: () => void;
  mock.readAll.mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      })
  );
  await act(async () => root.render(createElement(Probe)));
  let operation!: Promise<void>;
  await act(async () => {
    operation = latest.markAllRead();
    void latest.markAllRead();
  });
  expect(mock.readAll).toHaveBeenCalledTimes(1);
  await act(async () => root.render(null));
  mock.notifications.push({ id: "arrived-after-click", read: false });
  await act(async () => {
    finish();
    await operation;
  });
  expect(mock.summary).toHaveBeenCalledOnce();
  expect(mock.readAll).toHaveBeenCalledOnce();
  expect(JSON.parse(mock.readAll.mock.calls[0][0])).toHaveLength(1201);
  expect(JSON.parse(mock.readAll.mock.calls[0][0])).not.toContain("arrived-after-click");
  expect(mock.refresh).toHaveBeenCalledOnce();
});
it("refreshes an empty inbox without creating a read mutation", async () => {
  mock.notifications = [];
  await act(async () => root.render(createElement(Probe)));
  await act(async () => latest.markAllRead());
  expect(mock.readAll).not.toHaveBeenCalled();
  expect(mock.refresh).toHaveBeenCalledOnce();
});
