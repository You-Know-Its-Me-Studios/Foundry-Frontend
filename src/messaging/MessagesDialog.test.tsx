// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  conversations: [] as unknown[],
  mobile: false,
  closeMessages: vi.fn()
}));

vi.mock("../alloy/access", () => ({
  hasAlloyWorkspace: () => true,
  useAlloyAccess: () => ({ data: { full: true, active: true } })
}));
vi.mock("../app/state", () => ({
  useApp: () => ({ data: { session: { profileId: "u1" }, profiles: [] } })
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<object>()),
  request: vi.fn(async () => ({
    conversation: { id: "c1", subject: "Dan", peer: { id: "u2", name: "Dan", handle: "dan" } },
    messages: [],
    nextBefore: null
  }))
}));
vi.mock("./Messages", () => ({
  closeMessages: () => state.closeMessages(),
  loadInbox: vi.fn(async () => ({ conversations: state.conversations }))
}));

import { MessagesDialog } from "./MessagesDialog";

let root: Root, host: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  state.conversations = [];
  state.mobile = false;
  state.closeMessages.mockClear();
  document.body.style.overflow = "";
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: state.mobile && query.includes("max-width: 719px"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  document.body.style.overflow = "";
});

const renderDialog = async (initial: "inbox" | { conversationId: string }) => {
  await act(async () => {
    root.render(
      createElement(MemoryRouter, {}, createElement(MessagesDialog, { initial }))
    );
  });
  await act(async () => {
    await Promise.resolve();
  });
};

it("locks body scroll and closes on Browse People tap on mobile viewports only", async () => {
  state.mobile = true;
  await renderDialog("inbox");
  expect(document.body.style.overflow).toBe("hidden");
  const browseLink = document.body.querySelector<HTMLAnchorElement>(".messages-empty a")!;
  expect(browseLink).not.toBeNull();
  await act(async () => browseLink.click());
  expect(state.closeMessages).toHaveBeenCalledTimes(1);
});

it("does not lock body scroll or close on Browse People click on desktop viewports", async () => {
  state.mobile = false;
  await renderDialog("inbox");
  expect(document.body.style.overflow).toBe("");
  const browseLink = document.body.querySelector<HTMLAnchorElement>(".messages-empty a")!;
  await act(async () => browseLink.click());
  expect(state.closeMessages).not.toHaveBeenCalled();
});

it("renders the mobile close control in thread view and wires it to closeMessages", async () => {
  state.mobile = true;
  await renderDialog({ conversationId: "c1" });
  const closeBtn = document.body.querySelector<HTMLButtonElement>(".messages-mobile-close")!;
  expect(closeBtn).not.toBeNull();
  await act(async () => closeBtn.click());
  expect(state.closeMessages).toHaveBeenCalledTimes(1);
});
