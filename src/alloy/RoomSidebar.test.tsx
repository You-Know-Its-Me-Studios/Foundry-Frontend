// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  detail: undefined as any,
  messaging: undefined as any,
  refresh: vi.fn(async () => {}),
  sections: vi.fn(),
  deletePin: vi.fn(async () => ({ deleted: true })),
  pin: vi.fn(async () => ({})),
  wide: true,
  services: { media: { url: vi.fn(), upload: vi.fn() } },
  location: { search: "", hash: "" }
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    services: mocks.services,
    data: { session: { profileId: "me" } },
    account: { id: "account", profileId: "me", emailVerified: true, onboardingRequired: false }
  }),
  usePerson: () => ({ id: "me", name: "Current Member" })
}));
vi.mock("../services/api", async original => ({
  ...(await original<object>()),
  request: vi.fn(),
  isDemoMode: false,
  isLocalMockMode: false
}));
vi.mock("../app/useSessionSelection", () => ({
  useSessionSelection: (_key: string, initial: unknown) => useState(initial)
}));
vi.mock("../uploads/hooks", () => ({
  useUploadDestination: () => vi.fn(),
  useUploadPicker: () => vi.fn(),
  selectUploadFiles: vi.fn()
}));
vi.mock("../files/MyFiles", () => ({ ExistingFilePicker: () => null }));
vi.mock("./useComposer", () => ({
  useComposer: () => ({
    draft: { body: "", mediaIds: [] },
    snapshot: () => ({ body: "", mediaIds: [] }),
    change: vi.fn(),
    clearIfMatches: vi.fn()
  })
}));
vi.mock("./SlashCommands", () => ({
  useSlashCommands: () => ({ popup: null, inputProps: {}, onKeyDown: () => false }),
  parseSlashCommand: () => null,
  validateSlashCommand: vi.fn(),
  isIncompleteSlashCommand: () => false
}));
vi.mock("./Worktable", () => ({ Worktable: () => null, ArtifactCreator: () => null }));
vi.mock("./api", async original => ({
  ...(await original<object>()),
  alloyApi: {
    conversationAction: vi.fn(async () => ({})),
    conversationSection: mocks.sections,
    deletePin: mocks.deletePin,
    pin: mocks.pin,
    messageAction: vi.fn(async () => ({}))
  }
}));
vi.mock("./state", async original => ({
  ...(await original<object>()),
  useAlloy: () => ({
    home: {
      profileId: "me",
      conversations: [mocks.detail.conversation],
      communities: [{ id: "hub", name: "Authorized Hub" }],
      requests: []
    },
    messaging: mocks.messaging,
    refresh: mocks.refresh,
    loadPage: vi.fn()
  }),
  useConversationDetail: () => ({
    data: mocks.detail,
    loading: false,
    refresh: mocks.refresh,
    setData: vi.fn()
  }),
  useConversationHistory: () => ({
    data: { messages: [] },
    loading: false,
    refresh: mocks.refresh
  }),
  // Section reads go through the real endpoint mock so the test sees which section is requested.
  useResource: (
    load: (signal: AbortSignal) => Promise<unknown>,
    key: string,
    options: { enabled?: boolean } = {}
  ) => {
    const [state, setState] = useState<{ key?: string; data?: unknown }>({});
    if (options.enabled !== false && state.key !== key) {
      setState({ key });
      void Promise.resolve()
        .then(() => load(new AbortController().signal))
        .then(
          data => setState({ key, data }),
          () => setState({ key, data: {} })
        );
    }
    return {
      data: state.key === key ? state.data : undefined,
      loaded: !!state.data,
      loading: !state.data,
      refresh: mocks.refresh,
      setData: vi.fn(),
      invalidate: vi.fn(),
      loadMore: vi.fn()
    };
  }
}));
import { MessagingSession } from "./delivery";
import { ConversationScreen } from "./Conversation";

let root: Root, container: HTMLDivElement;
function LocationProbe() {
  const location = useLocation();
  mocks.location = { search: location.search, hash: location.hash };
  return null;
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.wide = true;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("1600") ? false : mocks.wide,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  mocks.messaging = new MessagingSession("me");
  mocks.detail = {
    conversation: {
      id: "room",
      kind: "room",
      subject: "review-room",
      communityId: "hub",
      participantIds: ["me"],
      readAt: {},
      unread: 0,
      permissions: { read: true, send: true, owner: true, pinMessages: true, manageMessages: true }
    },
    messages: [
      {
        id: "decision-message",
        conversationId: "room",
        senderId: "me",
        body: "We will ship the smaller prototype first.",
        mediaIds: [],
        reactions: {},
        createdAt: "2026-11-03T15:00:00Z"
      }
    ],
    members: [{ id: "me", name: "Current Member" }],
    artifacts: [],
    requests: [],
    pins: [],
    presence: []
  };
  mocks.sections.mockReset().mockImplementation(async (_id: string, section: string) =>
    section === "members"
      ? {
          members: [
            { id: "me", name: "Current Member", handle: "current" },
            { id: "author-only", name: "Reader Member", handle: "reader" }
          ]
        }
      : { pins: [] }
  );
  mocks.deletePin.mockClear();
  mocks.pin.mockClear();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (
    this: HTMLElement
  ) {
    return (this.classList.contains("alloy-history")
      ? [new DOMRect(0, 0, 800, 400)]
      : []) as unknown as DOMRectList;
  });
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  container.className = "alloy-app";
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  mocks.messaging.dispose();
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const render = (query = "") =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={[`/alloy/messages/room${query}`]}>
        <LocationProbe />
        <Routes>
          <Route path="/alloy/messages/:conversationId" element={<ConversationScreen />} />
        </Routes>
      </MemoryRouter>
    )
  );
const sidebar = () => container.querySelector<HTMLElement>(".alloy-room-sidebar");
const anchorsButton = () =>
  container.querySelector<HTMLButtonElement>(".alloy-room-anchors-toggle")!;
const settle = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

it("shows the room's authorized members beside a mounted conversation by default", async () => {
  await render();
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("column");
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Members");
  expect(mocks.sections).toHaveBeenCalledWith("room", "members", undefined, expect.anything());
  expect(
    [...sidebar()!.querySelectorAll(".alloy-room-members li strong")].map(node => node.textContent)
  ).toEqual(["Current Member", "Reader Member"]);
  expect(sidebar()!.querySelector('a[href="/people/author-only"]')).not.toBeNull();
  // The persistent column replaces every Members control.
  expect(
    container.querySelector(".alloy-room-members-toggle, .alloy-chat-members-button")
  ).toBeNull();
  expect(container.querySelector(".alloy-history")).not.toBeNull();
  expect(container.querySelector(".alloy-composer")).not.toBeNull();
  expect(container.textContent).not.toMatch(/Online|Offline/);
});

it("toggles Anchors in place without unmounting the conversation or composer", async () => {
  await render();
  await settle();
  const history = container.querySelector(".alloy-history"),
    composer = container.querySelector(".alloy-composer");
  expect(anchorsButton().getAttribute("aria-pressed")).toBe("false");
  await act(async () => anchorsButton().click());
  await settle();
  expect(anchorsButton().getAttribute("aria-pressed")).toBe("true");
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Anchors");
  expect(sidebar()?.textContent).toContain(
    "Anchor important messages and content from this room to find them here."
  );
  expect(sidebar()?.textContent).not.toContain("Add Anchor");
  expect(container.querySelector(".alloy-history")).toBe(history);
  expect(container.querySelector(".alloy-composer")).toBe(composer);
  expect(mocks.location.search).toBe("");
  await act(async () => anchorsButton().click());
  await settle();
  expect(anchorsButton().getAttribute("aria-pressed")).toBe("false");
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Members");
});

it("lists source-linked anchors with navigation and Unanchor, and offers no free-standing creation", async () => {
  mocks.sections.mockImplementation(async (_id: string, section: string) =>
    section === "members"
      ? { members: [] }
      : {
          pins: [
            {
              id: "pin-1",
              conversationId: "room",
              authorId: "me",
              kind: "decision",
              title: "Ship the smaller prototype",
              body: "",
              messageId: "decision-message",
              messagePin: true,
              createdAt: "2026-11-03T15:01:00Z"
            },
            {
              id: "pin-2",
              conversationId: "room",
              authorId: "me",
              kind: "handoff",
              title: "Handover notes",
              body: "",
              artifactId: "contribution-1",
              createdAt: "2026-11-03T15:02:00Z"
            }
          ]
        }
  );
  await render();
  await act(async () => anchorsButton().click());
  await settle();
  const rows = sidebar()!.querySelectorAll(".alloy-anchor-row");
  expect([...rows].map(row => row.querySelector(".alloy-anchor-kind")?.textContent)).toEqual([
    "Decision",
    "Handoff"
  ]);
  expect(
    rows[0].querySelector('a[href="/alloy/messages/room?message=decision-message"]')?.textContent
  ).toContain("Go to Message");
  expect(
    rows[1].querySelector('a[href="/alloy/messages/room?artifact=contribution-1"]')?.textContent
  ).toContain("Open Contribution");
  await act(async () =>
    rows[0]
      .querySelector<HTMLButtonElement>('[aria-label="Actions for Ship the smaller prototype"]')!
      .click()
  );
  const unanchor = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    item => item.textContent === "Unanchor"
  )!;
  expect(unanchor).toBeTruthy();
  await act(async () => unanchor.click());
  expect(mocks.deletePin).toHaveBeenCalledWith("pin-1");
  expect(container.textContent).not.toMatch(/\bPin\b|\bUnpin\b|Add Anchor/);
});

it("anchors a message as a Decision from its own action menu, always with the message as source", async () => {
  await render();
  await settle();
  expect(container.querySelector('[aria-label="Anchor Message"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="Pin Message"]')).toBeNull();
  await act(async () =>
    container.querySelector<HTMLButtonElement>('.alloy-message [aria-label="More"]')!.click()
  );
  const item = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(node =>
    node.textContent?.includes("Anchor as Decision")
  )!;
  await act(async () => item.click());
  expect(mocks.pin).toHaveBeenCalledWith("room", {
    kind: "decision",
    title: "We will ship the smaller prototype first.",
    body: "",
    messageId: "decision-message"
  });
});

it("keeps the tools menu free of a Members entry and separates its navigation actions", async () => {
  await render();
  await settle();
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Conversation Tools"]')!.click()
  );
  const menu = document.querySelector('[role="menu"][aria-label="Conversation Tools"]')!;
  const labels = [...menu.querySelectorAll('[role="menuitem"]')].map(item => item.textContent);
  expect(labels).not.toContain("Members");
  expect(labels[0]).toBe("Anchors");
  expect(menu.querySelector('[role="separator"]')).not.toBeNull();
  await act(async () => menu.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click());
  await settle();
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Anchors");
});

it("uses a closable drawer instead of a third column on narrow screens", async () => {
  mocks.wide = false;
  await render();
  await settle();
  expect(sidebar()).toBeNull();
  const members = container.querySelector<HTMLButtonElement>(".alloy-room-members-toggle")!;
  expect(members.getAttribute("aria-pressed")).toBe("false");
  members.focus();
  await act(async () => members.click());
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("drawer");
  expect(members.getAttribute("aria-pressed")).toBe("true");
  expect(document.activeElement).toBe(sidebar()!.querySelector("h2"));
  expect(container.querySelector(".alloy-history")).not.toBeNull();
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(sidebar()).toBeNull();
  expect(document.activeElement).toBe(members);
  await act(async () => anchorsButton().click());
  await settle();
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Anchors");
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Close Anchors"]')!.click()
  );
  expect(sidebar()).toBeNull();
});

it("opens an older ?panel=pins link as the Anchors sidebar and keeps the anchor target", async () => {
  await render("?panel=pins#alloy-anchor-pin-9");
  await settle();
  expect(sidebar()?.querySelector("h2")?.textContent).toBe("Anchors");
  expect(mocks.location.search).toBe("");
  expect(mocks.location.hash).toBe("#alloy-anchor-pin-9");
  expect(mocks.sections).toHaveBeenCalledWith(
    "room",
    "pins",
    undefined,
    expect.anything(),
    "pin-9"
  );
  expect(container.querySelector(".alloy-history")).not.toBeNull();
});
