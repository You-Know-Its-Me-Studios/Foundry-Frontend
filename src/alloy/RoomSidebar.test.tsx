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
const sidebars = () => container.querySelectorAll(".alloy-room-sidebar");
const heading = () => sidebar()?.querySelector("h2")?.textContent;
const anchorsButton = () =>
  container.querySelector<HTMLButtonElement>(".alloy-room-anchors-toggle")!;
const membersButton = () =>
  container.querySelector<HTMLButtonElement>(".alloy-room-members-toggle")!;
const workbenchButton = () =>
  container.querySelector<HTMLButtonElement>(".alloy-room-workbench-toggle")!;
const tab = (label: string) =>
  [...(sidebar()?.querySelectorAll<HTMLButtonElement>('[role="tab"]') || [])].find(
    item => item.textContent === label
  )!;
const settle = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

it("keeps the context rail closed by default on wide and narrow screens", async () => {
  await render();
  await settle();
  expect(sidebar()).toBeNull();
  expect(mocks.sections).not.toHaveBeenCalledWith("room", "members", undefined, expect.anything());
  await act(() => root.unmount());
  root = createRoot(container);
  mocks.wide = false;
  await render();
  await settle();
  expect(sidebar()).toBeNull();
  expect(container.querySelector(".alloy-history")).not.toBeNull();
  expect(container.textContent).not.toMatch(/Online|Offline/);
});

it("opens Members, Anchors and Workbench as one docked column without unmounting the chat", async () => {
  await render();
  await settle();
  const history = container.querySelector(".alloy-history"),
    composer = container.querySelector(".alloy-composer");
  await act(async () => membersButton().click());
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("column");
  expect(heading()).toBe("Members");
  expect(membersButton().getAttribute("aria-pressed")).toBe("true");
  expect(
    [...sidebar()!.querySelectorAll(".alloy-room-members li strong")].map(node => node.textContent)
  ).toEqual(["Current Member", "Reader Member"]);
  expect(sidebar()!.querySelector('a[href="/people/author-only"]')).not.toBeNull();
  await act(async () => anchorsButton().click());
  await settle();
  expect(heading()).toBe("Anchors");
  expect(sidebar()?.textContent).toContain(
    "Anchor important messages and content from this room to find them here."
  );
  expect(sidebar()?.textContent).not.toContain("Add Anchor");
  await act(async () => workbenchButton().click());
  await settle();
  expect(heading()).toBe("Workbench");
  expect(sidebar()?.textContent).toContain("No Contributions Yet");
  expect(sidebars()).toHaveLength(1);
  expect(container.querySelector(".alloy-history")).toBe(history);
  expect(container.querySelector(".alloy-composer")).toBe(composer);
  expect(mocks.location.search).toBe("");
  // Pressing the active tool closes the rail; so does the rail's own Close button.
  await act(async () => workbenchButton().click());
  await settle();
  expect(sidebar()).toBeNull();
  await act(async () => anchorsButton().click());
  await settle();
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Close Anchors"]')!.click()
  );
  expect(sidebar()).toBeNull();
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
  expect(labels).not.toContain("Search Messages");
  expect(labels.some(label => label?.startsWith("Back to"))).toBe(false);
  expect(labels[0]).toBe("Anchors");
  expect(menu.querySelector('[role="separator"]')).not.toBeNull();
  await act(async () => menu.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click());
  await settle();
  expect(heading()).toBe("Anchors");
});

it("uses a closable drawer on narrow screens", async () => {
  mocks.wide = false;
  await render();
  await settle();
  expect(sidebar()).toBeNull();
  const members = membersButton();
  expect(members.getAttribute("aria-pressed")).toBe("false");
  members.focus();
  await act(async () => members.click());
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("drawer");
  expect(members.getAttribute("aria-pressed")).toBe("true");
  // Focus lands on the visible active tab, and the conversation behind the drawer is inert.
  expect(document.activeElement).toBe(
    sidebar()!.querySelector('[role="tab"][aria-selected="true"]')
  );
  expect(container.querySelector(".alloy-conversation-workspace")?.hasAttribute("inert")).toBe(
    true
  );
  expect(container.querySelector(".alloy-history")).not.toBeNull();
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(sidebar()).toBeNull();
  expect(document.activeElement).toBe(members);
  await act(async () => anchorsButton().click());
  await settle();
  expect(heading()).toBe("Anchors");
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Close Anchors"]')!.click()
  );
  expect(sidebar()).toBeNull();
});

it("switches between Thread, Anchors, Workbench and Members inside one rail", async () => {
  await render("?thread=decision-message");
  await settle();
  expect(sidebars()).toHaveLength(1);
  expect(heading()).toBe("Thread");
  expect(
    [...sidebar()!.querySelectorAll('[role="tab"]')].map(item => item.textContent)
  ).toEqual(["Thread", "Anchors", "Workbench", "Members"]);
  expect(sidebar()!.querySelector(".alloy-thread-panel")).not.toBeNull();
  for (const label of ["Anchors", "Workbench", "Members", "Thread"]) {
    await act(async () => tab(label).click());
    await settle();
    expect(heading()).toBe(label);
    expect(sidebars()).toHaveLength(1);
  }
  // Closing the rail closes the thread too.
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Close Thread"]')!.click()
  );
  await settle();
  expect(sidebar()).toBeNull();
  expect(mocks.location.search).toBe("");
});

it("returns to the Thread tab when the open thread is chosen again from another tab", async () => {
  await render("?thread=decision-message");
  await settle();
  await act(async () => tab("Anchors").click());
  await settle();
  expect(heading()).toBe("Anchors");
  await act(async () =>
    container
      .querySelector<HTMLButtonElement>('.alloy-history .alloy-message [aria-label="Thread"]')!
      .click()
  );
  await settle();
  expect(heading()).toBe("Thread");
});

it("leaves the rail out entirely while a Contribution or upload fills the pane", async () => {
  await render("?thread=decision-message&artifact=contribution-1");
  await settle();
  expect(sidebar()).toBeNull();
  await act(() => root.unmount());
  root = createRoot(container);
  await render("?uploadWork=image");
  await settle();
  expect(sidebar()).toBeNull();
  expect(mocks.sections).not.toHaveBeenCalledWith("room", "members", undefined, expect.anything());
});

it("opens an older ?panel=pins link as the Anchors rail and keeps the anchor target", async () => {
  await render("?panel=pins#alloy-anchor-pin-9");
  await settle();
  expect(heading()).toBe("Anchors");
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
