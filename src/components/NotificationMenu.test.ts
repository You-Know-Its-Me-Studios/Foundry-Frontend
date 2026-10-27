// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ refresh: vi.fn(), read: vi.fn() }));
vi.mock("../app/state", () => ({
  useApp: () => ({
    data: {
      notifications: [
        {
          id: "one",
          title: "New Update",
          body: "A stored update",
          href: "/projects/one",
          read: false,
          createdAt: "2026-10-27T10:00:00Z",
        },
      ],
    },
    services: { notifications: { read: mock.read } },
    refreshNotifications: mock.refresh,
  }),
  useTask: () => ({}),
  usePerson: () => undefined,
}));
import { NotificationMenu } from "./NotificationMenu";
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
