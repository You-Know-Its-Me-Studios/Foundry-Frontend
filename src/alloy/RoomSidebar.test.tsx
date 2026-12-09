// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  detail: undefined as any,
  conversations: undefined as any[] | undefined,
  communities: undefined as any[] | undefined,
  draftBody: "",
  messaging: undefined as any,
  refresh: vi.fn(async () => {}),
  sections: vi.fn(),
  deletePin: vi.fn(async () => ({ deleted: true })),
  pin: vi.fn(async () => ({})),
  wide: true,
  width: undefined as number | undefined,
  services: { media: { url: vi.fn(), upload: vi.fn() } },
  location: { search: "", hash: "" }
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    services: mocks.services,
    data: { session: { profileId: "me" } },
    account: { id: "account", profileId: "me", emailVerified: true }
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
    draft: { body: mocks.draftBody, mediaIds: [] },
    snapshot: () => ({ body: mocks.draftBody, mediaIds: [] }),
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
      conversations: mocks.conversations || [mocks.detail.conversation],
      communities: mocks.communities || [
        { id: "hub", name: "Authorized Hub", ownerId: "me", permissions: { manageRooms: true } }
      ],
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
import { rememberedHubRoom, useIsTransientRailCollapsed } from "./PageContext";

let root: Root, container: HTMLDivElement;
let transientCollapsed = false;
function LocationProbe() {
  const location = useLocation();
  mocks.location = { search: location.search, hash: location.hash };
  transientCollapsed = useIsTransientRailCollapsed();
  return null;
}
function matchViewportQuery(query: string, width: number) {
  const min = query.match(/min-width:\s*(\d+)px/);
  if (min && width < Number(min[1])) return false;
  const max = query.match(/max-width:\s*(\d+)px/);
  if (max && width > Number(max[1])) return false;
  return !!(min || max);
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  sessionStorage.clear();
  mocks.wide = true;
  mocks.width = undefined;
  mocks.conversations = undefined;
  mocks.communities = undefined;
  mocks.draftBody = "";
  transientCollapsed = false;
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matchViewportQuery(query, mocks.width ?? (mocks.wide ? 1440 : 700)),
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
    "Anchor a message or contribution in this room to find it here."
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

it("renders the dedicated 220px Hub Room Picker rail, remembers the active room, and omits Hub tab duplicates", async () => {
  mocks.conversations = [
    mocks.detail.conversation,
    {
      ...mocks.detail.conversation,
      id: "room-decisions",
      subject: "decisions-and-direction",
      unread: 3
    }
  ];
  await render();
  await settle();
  const rail = container.querySelector<HTMLElement>(".alloy-hub-rooms-rail");
  expect(rail).not.toBeNull();
  const items = [...rail!.querySelectorAll<HTMLAnchorElement>(".alloy-hub-room-item")];
  expect(items.map(item => item.querySelector(".alloy-hub-room-name")?.textContent)).toEqual([
    "review-room",
    "decisions-and-direction"
  ]);
  expect(items[0].getAttribute("aria-current")).toBe("page");
  expect(items[1].querySelector(".alloy-hub-room-unread")?.textContent).toBe("3");
  expect(rail!.querySelector(".alloy-hub-rooms-new")?.textContent).toContain("New Room");
  expect(rail!.textContent).not.toMatch(/Briefing|Kanban Board|Workbench|Hub Settings/);
  expect(rememberedHubRoom("hub")).toBe("room");
});

it("replaces the desktop room rail with a compact mobile room dropdown picker on 390px viewports", async () => {
  mocks.width = 390;
  mocks.conversations = [
    mocks.detail.conversation,
    {
      ...mocks.detail.conversation,
      id: "room-open",
      subject: "open-floor",
      unread: 2
    }
  ];
  await render();
  await settle();
  expect(container.querySelector(".alloy-hub-rooms-rail")).toBeNull();
  const trigger = container.querySelector<HTMLButtonElement>(".alloy-mobile-room-trigger");
  expect(trigger).not.toBeNull();
  expect(trigger?.textContent).toContain("review-room");
  await act(async () => trigger!.click());
  const menu = document.querySelector('[role="menu"][aria-label="Switch Room"]');
  expect(menu).not.toBeNull();
  expect(menu?.textContent).toContain("open-floor");
  expect(menu?.textContent).toContain("New Room");
});

it("requests transient AppRail collapse below 1440px when docked open without touching the foundry_rail cookie", async () => {
  document.cookie = "foundry_rail=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  mocks.width = 1280;
  await render();
  await settle();
  expect(transientCollapsed).toBe(false);
  await act(async () => anchorsButton().click());
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("column");
  expect(transientCollapsed).toBe(true);
  expect(document.cookie).not.toContain("foundry_rail=");
  await act(async () => anchorsButton().click());
  await settle();
  expect(transientCollapsed).toBe(false);

  await act(() => root.unmount());
  root = createRoot(container);
  mocks.width = 1440;
  await render();
  await settle();
  await act(async () => anchorsButton().click());
  await settle();
  expect(sidebar()?.dataset.presentation).toBe("column");
  expect(transientCollapsed).toBe(false);
});

it("moves Post AI Handoff into the + composer menu, keeps /amity strictly owner-enabled, and surfaces header counts", async () => {
  mocks.detail.pins = [
    {
      id: "pin-1",
      conversationId: "room",
      authorId: "me",
      kind: "decision",
      title: "Keep it small",
      body: "",
      createdAt: "2026-11-03T15:01:00Z"
    }
  ];
  mocks.detail.artifacts = [
    {
      id: "art-1",
      conversationId: "room",
      title: "Working Reference",
      kind: "image",
      ownerId: "me",
      latestVersion: 2,
      createdAt: "2026-11-03T15:00:00Z"
    }
  ];
  mocks.detail.conversation.amityEnabled = false;
  await render();
  await settle();
  expect(anchorsButton().querySelector(".alloy-tool-count")?.textContent).toBe("1");
  expect(workbenchButton().querySelector(".alloy-tool-count")?.textContent).toBe("1");
  const bar = container.querySelector<HTMLElement>(".alloy-composer-bar");
  expect(bar).not.toBeNull();
  expect(bar?.textContent).toContain("Attach");
  expect(bar?.textContent).toContain("Add to Workbench");
  expect(bar?.textContent).not.toContain("Post AI Handoff");
  expect(bar?.textContent).not.toContain("Post Session Capsule");
  expect(bar?.textContent).not.toContain("/amity");
  // Empty draft keeps Send disabled cleanly.
  const sendBtn = container.querySelector<HTMLButtonElement>("button.alloy-send")!;
  expect(sendBtn.disabled).toBe(true);

  // Conversation Tools menu does not duplicate Post AI Handoff.
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Conversation Tools"]')!.click()
  );
  const menu = document.querySelector('[role="menu"][aria-label="Conversation Tools"]')!;
  expect(menu.textContent).not.toContain("Post AI Handoff");

  // Opening the + composer menu reveals Post AI Handoff and opens its simplified dialog.
  await act(async () =>
    container.querySelector<HTMLButtonElement>(".alloy-composer-add")!.click()
  );
  const addMenu = document.querySelector('[role="menu"][aria-label="Add"]')!;
  const capsuleItem = [...addMenu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    item => item.textContent?.includes("Post AI Handoff")
  );
  expect(capsuleItem).toBeDefined();
  await act(async () => capsuleItem!.click());
  expect(document.body.textContent).toContain("Post AI Handoff");
  expect(document.body.textContent).toContain("Handoff Summary");

  // Enabling Amity AI on the Hub Room reveals the /amity hint ONLY for that owner-enabled room.
  await act(() => root.unmount());
  root = createRoot(container);
  mocks.detail.conversation.amityEnabled = true;
  mocks.draftBody = "Ready to send";
  await render();
  await settle();
  expect(container.querySelector(".alloy-composer-amity-hint")?.textContent).toContain("/amity");
  expect(container.querySelector<HTMLButtonElement>("button.alloy-send")!.disabled).toBe(false);
});

it("promotes Save Decision Anchor and Extract Tasks directly into the Thread header without a Drafts dropdown", async () => {
  await render("?thread=decision-message");
  await settle();
  const threadHeader = sidebar()!.querySelector<HTMLElement>(".alloy-thread-panel .alloy-conversation-heading")!;
  const buttons = [...threadHeader.querySelectorAll<HTMLButtonElement>("button")];
  const labels = buttons.map(button => button.textContent?.trim()).filter(Boolean);
  expect(labels).toContain("Save Decision Anchor");
  expect(labels).toContain("Extract Tasks");
  expect(labels).not.toContain("Drafts");
  await act(async () =>
    buttons.find(button => button.textContent?.includes("Save Decision Anchor"))!.click()
  );
  expect(document.body.textContent).toContain("Draft Decision Anchor");
});

it("keeps DMs free of the Hub Room rail, Session Capsule bar, and /amity hint, and hides New Room for non-managers", async () => {
  mocks.communities = [{ id: "hub", name: "Authorized Hub", ownerId: "someone-else", permissions: {} }];
  mocks.detail.conversation.permissions = { read: true, send: true };
  await render();
  await settle();
  expect(container.querySelector(".alloy-hub-rooms-rail")).not.toBeNull();
  expect(container.querySelector(".alloy-hub-rooms-new")).toBeNull();

  await act(() => root.unmount());
  root = createRoot(container);
  mocks.detail.conversation = {
    id: "room",
    kind: "dm",
    subject: "Bob Chen",
    peer: { id: "bob", name: "Bob Chen", handle: "bob" },
    participantIds: ["me", "bob"],
    readAt: {},
    unread: 0,
    amityEnabled: true,
    permissions: { read: true, send: true }
  };
  await render();
  await settle();
  expect(container.querySelector(".alloy-hub-rooms-rail")).toBeNull();
  expect(container.querySelector(".alloy-composer-bar")).toBeNull();
  expect(container.textContent).not.toContain("/amity");
  expect(container.textContent).not.toContain("Post Session Capsule");
  expect(container.querySelector(".alloy-conversation-heading h1")?.textContent).toContain(
    "Bob Chen"
  );
});
