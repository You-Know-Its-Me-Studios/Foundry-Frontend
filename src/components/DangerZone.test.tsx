// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ data: undefined as unknown, refresh: vi.fn() }));
const client = vi.hoisted(() => ({ status: vi.fn(), request: vi.fn(async () => ({})), stop: vi.fn(async () => ({})) }));
vi.mock("../app/expansion", () => ({ useExpansion: () => ({ data: state.data, loading: false, error: undefined, refresh: state.refresh }) }));
vi.mock("../app/state", () => ({ useTask: () => ({ pending: false, error: undefined, run: (work: () => Promise<unknown>) => work() }) }));
vi.mock("../services/api", () => ({ accountDeletionClient: client }));
vi.mock("./ui", () => ({
  ErrorBox: () => null,
  Modal: ({ title, children }: { title: string; children: import("react").ReactNode }) => createElement("div", { role: "dialog", "aria-label": title }, children)
}));

import { DangerZone } from "./DangerZone";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  client.request.mockClear();
  client.stop.mockClear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const show = () => act(async () => root.render(createElement(MemoryRouter, null, createElement(DangerZone))));
const button = (name: string) => [...host.querySelectorAll("button")].find(item => item.textContent === name);

it("keeps deletion unavailable until Hubs, projects and money matters are settled, with a link to each", async () => {
  state.data = {
    scheduled: null, lastBlocked: null, membership: null,
    blockers: [
      { kind: "project", id: "p1", title: "Driftline: other members have joined", href: "/manage/p1" },
      { kind: "money", id: "o1", title: "Sound Pack: a refund is in progress", href: "/workspace/billing?tab=orders" }
    ]
  };
  await show();
  expect(button("Delete Account")!.disabled).toBe(true);
  expect(host.querySelector('a[href="/manage/p1"]')?.textContent).toBe("Manage this project");
  expect(host.textContent).toContain("Sound Pack: a refund is in progress");
});

it("confirms plainly what is deleted and kept, then schedules deletion in the member's time zone", async () => {
  state.data = { scheduled: null, lastBlocked: null, membership: null, blockers: [] };
  await show();
  await act(async () => button("Delete Account")!.click());
  const dialog = host.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute("aria-label")).toBe("Delete Your Account?");
  expect(dialog.textContent).toContain("Your account will be deleted at 11:59 pm on");
  expect(dialog.textContent).toContain("Orders, receipts, tax records and signed agreements");
  expect(button("Cancel")).toBeTruthy();
  await act(async () => button("Delete My Account")!.click());
  expect(client.request).toHaveBeenCalledWith(Intl.DateTimeFormat().resolvedOptions().timeZone);
  expect(state.refresh).toHaveBeenCalled();
});

it("shows a scheduled deletion and lets the member stop it, with or without keeping their membership", async () => {
  state.data = {
    scheduled: { deleteAt: "2026-12-02T05:59:00.000Z", timeZone: "America/Chicago", lastDay: "2026-12-01", requestedAt: "2026-11-21T00:00:00.000Z", membershipEndsAt: "2026-12-01T18:00:00.000Z", canKeepMembership: true },
    lastBlocked: null, blockers: [], membership: { paidThrough: "2026-12-01T18:00:00.000Z", renews: false }
  };
  await show();
  expect(host.textContent).toContain("Your account will be deleted at 11:59 pm on Tuesday, December 1, 2026 (America/Chicago).");
  expect(host.textContent).toContain("You can stop the deletion here at any time before then.");
  await act(async () => button("Stop Deletion and Keep My Membership")!.click());
  expect(client.stop).toHaveBeenCalledWith(true);
  await act(async () => button("Stop Deletion")!.click());
  expect(client.stop).toHaveBeenCalledWith(false);
});
