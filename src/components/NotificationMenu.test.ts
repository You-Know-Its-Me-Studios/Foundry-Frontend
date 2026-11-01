// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ refresh: vi.fn(), read: vi.fn(), refreshSummary: vi.fn().mockResolvedValue(undefined), href: "/projects/one" }));
vi.mock("../app/state", () => ({
  useApp: () => ({
    data: {
      session: { profileId: "member" },
      notifications: [
        {
          id: "one",
          title: "New Update",
          body: "A stored update",
          href: mock.href,
          read: false,
          createdAt: "2026-10-27T10:00:00Z",
        },
      ],
    },
    services: { notifications: { read: mock.read } },
    refreshNotifications: mock.refresh,
    refreshNotificationSummary: mock.refreshSummary,
    notificationSummary: { profileId: "member", unread: 1, total: 1, cutoff: "boundary" },
    account: null,
  }),
  useTask: () => ({}),
  usePerson: () => undefined,
}));
vi.mock("../services/data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/data")>()),
  notificationServices: { list: async () => ({ profileId: "member", items: [{ id: "one", title: "New Update", body: "A stored update", href: mock.href, read: false, createdAt: "2026-10-27T10:00:00Z" }], total: 1, unread: 1, cutoff: "boundary", page: 1, pageSize: 20 }) },
}));
import { NotificationMenu } from "./NotificationMenu";
import { Notifications } from "../pages/Workspace";
import { alloyDestination } from "../alloy/navigation";
function Location() {
  return createElement("output", {}, useLocation().pathname);
}
it("cancels a dismissed notification load and does not navigate after a pending action completes", async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  let signal: AbortSignal | undefined;
  let finish!: () => void;
  mock.refresh.mockImplementation(async (value: AbortSignal) => {
    signal = value;
  });
  mock.read.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  try {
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
    const bell = container.querySelector<HTMLButtonElement>(
      "button[aria-controls]",
    )!;
    await act(async () => bell.click());
    expect(container.textContent).toContain("New Update");
    await act(async () =>
      container
        .querySelector<HTMLButtonElement>(".notification-preview")!
        .click(),
    );
    await act(async () => bell.click());
    expect(signal?.aborted).toBe(true);
    await act(async () => finish());
    expect(container.querySelector("output")?.textContent).toBe(
      "/workspace/settings",
    );
    expect(container.querySelector(".notification-popover")).toBeNull();
    await act(async () => bell.click());
    expect(
      container.querySelector<HTMLButtonElement>(".notification-preview")!
        .disabled,
    ).toBe(false);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  }
});


it.each(["popover", "page"])("uses direct Alloy links independently of delayed and failed read updates in the %s", async (entry) => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container), open = vi.spyOn(window, "open");
  mock.href = "/alloy/messages/room?message=message-1&thread=thread-2#alloy-message-message-1";
  mock.refresh.mockReset().mockResolvedValue(undefined);
  let finish!: () => void;
  mock.read.mockReset().mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
  try {
    await act(async () => root.render(createElement(MemoryRouter, { initialEntries: ["/workspace/notifications"] }, createElement(entry === "popover" ? NotificationMenu : Notifications), createElement(Location))));
    const show = async () => {
      if (entry === "popover") await act(async () => container.querySelector<HTMLButtonElement>("button[aria-controls]")!.click());
    };
    await show();
    const selector = entry === "popover" ? ".notification-preview" : ".notification-row";
    const link = container.querySelector<HTMLAnchorElement>(selector)!;
    expect(link.tagName).toBe("A");
    expect(link.href).toBe(`${window.location.origin}${mock.href}`);
    expect(link.target).toBe("_blank"); expect(link.rel).toBe("noopener noreferrer");
    let prevented = true;
    await act(async () => { const click = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0 }); link.dispatchEvent(click); prevented = click.defaultPrevented; });
    expect(prevented).toBe(false);
    expect(mock.read).toHaveBeenCalledWith("one");
    expect(open).not.toHaveBeenCalled();
    expect(container.querySelector("output")?.textContent).toBe("/workspace/notifications");
    await act(async () => finish());
    expect(mock.refresh).toHaveBeenLastCalledWith();
    if (entry === "popover") expect(container.querySelector(".notification-popover")).toBeNull();
    await show();
    mock.read.mockRejectedValueOnce(new Error("Mark read unavailable"));
    await act(async () => container.querySelector<HTMLAnchorElement>(selector)!.click());
    await show();
    expect(container.textContent).toContain("Mark read unavailable");
    expect(container.querySelector<HTMLAnchorElement>(selector)!.href).toBe(`${window.location.origin}${mock.href}`);
    mock.read.mockResolvedValueOnce(undefined);
    mock.refresh.mockRejectedValueOnce(new Error("Unread refresh unavailable"));
    await act(async () => container.querySelector<HTMLAnchorElement>(selector)!.dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true })));
    await show();
    expect(container.textContent).toContain("Unread refresh unavailable");
    expect(open).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount()); container.remove(); mock.href = "/projects/one"; vi.restoreAllMocks();
  }
});
it("validates known Alloy URLs without dropping queries or fragments", () => {
  expect(alloyDestination("/alloy?from=notification#latest")).toBe(`${window.location.origin}/alloy?from=notification#latest`);
  for (const href of ["https://unrelated.example/alloy/messages/id", "//unrelated.example/alloy", "/alloy/../workspace", "javascript:alert(1)", "/alloy-copy"]) expect(alloyDestination(href)).toBeNull();
});
