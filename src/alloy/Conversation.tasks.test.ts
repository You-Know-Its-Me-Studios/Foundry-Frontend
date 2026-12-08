// @vitest-environment jsdom
import { act, createElement, useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction
} from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
import type { HistoryData, HistoryKey, RetainedData, RetainedResource } from "./retained";
let resources: PageResourceCache;
function useFixtureResource<T extends RetainedData>(
  resource: RetainedResource<T>,
  load: (signal: AbortSignal) => Promise<T>
) {
  const loader = useMemo(() => ({ current: load }), [resource]);
  loader.current = load;
  const snapshot = useSyncExternalStore(resource.subscribe, resource.snapshot, resource.snapshot);
  const refresh = useCallback(() => resource.refresh(loader.current, true), [resource, loader]);
  useEffect(() => {
    void resource.refresh(loader.current);
  }, [resource, loader]);
  return { ...snapshot, refresh, setData: resource.setData, invalidate: resource.invalidate };
}
const mocks = vi.hoisted(() => ({
  api: {
    conversation: vi.fn(),
    conversationSection: vi.fn(),
    messages: vi.fn(),
    artifact: vi.fn(),
    createArtifact: vi.fn(),
    requestWork: vi.fn(),
    version: vi.fn(),
    conversationAction: vi.fn()
  },
  refresh: vi.fn(),
  draft: {
    draft: { body: "A message draft to preserve", mediaIds: [] },
    change: vi.fn(),
    clearIfMatches: vi.fn()
  },
  services: { media: { url: vi.fn(), upload: vi.fn() } }
}));
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  usePerson: () => ({ id: "me", name: "Member", handle: "member" }),
  useApp: () => ({
    resources,
    application: "alloy",
    appLoading: false,
    services: mocks.services,
    data: { session: { profileId: "me" }, media: [] },
    account: { id: "account-me", profileId: "me", emailVerified: true }
  })
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  request: vi.fn(),


}));
vi.mock("./api", async original => ({ ...(await original<object>()), alloyApi: mocks.api }));
vi.mock("./useComposer", () => ({
  useComposer: () => ({ ...mocks.draft, snapshot: () => mocks.draft.draft })
}));
vi.mock("./state", async importOriginal => ({
  ...(await importOriginal<object>()),
  useAlloy: () => ({
    home: { profileId: "me", communities: [], requests: [], conversations: [] },
    refresh: mocks.refresh,
    messaging,
    loadPage: vi.fn(async () => {})
  }),
  useConversationDetail: (id: string) =>
    useFixtureResource(messaging.conversations.main(id), signal =>
      mocks.api.conversation(id, signal)
    ),
  useConversationHistory: (
    id: string,
    key: HistoryKey,
    load: (signal: AbortSignal) => Promise<HistoryData>
  ) => useFixtureResource(messaging.conversations.history(id, key), load)
}));
import { MessagingSession } from "./delivery";
let messaging = new MessagingSession("me");
import { ConversationScreen } from "./Conversation";
import { request } from "../services/api";
let root: Root, container: HTMLDivElement, navigate: NavigateFunction, location: string;
const artifact = {
  id: "work",
  title: "A worktable",
  kind: "text",
  conversationId: "conversation",
  ownerId: "me",
  latestVersion: 1,
  createdAt: "2026-10-28T00:00:00Z",
  intent: "feedback"
};
function Navigation() {
  navigate = useNavigate();
  const current = useLocation();
  location = current.pathname + current.search;
  return null;
}
async function render(search: string) {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [`/alloy/messages/conversation${search}`] },
        createElement(Navigation),
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "/alloy/messages/:conversationId",
            element: createElement(ConversationScreen)
          }),
          createElement(Route, {
            path: "*",
            element: createElement("p", null, "Another page")
          })
        )
      )
    )
  );
  await lazyScreens();
}
/** The Worktable and its composer load on first open; wait for them as a browser would. */
async function lazyScreens() {
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(container.textContent).not.toContain("Opening…");
  });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}
async function submit() {
  await act(async () => {
    (container.querySelector('[role="dialog"] form') ||
      container.querySelector("form"))!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true })
    );
  });
}
async function openWorkComposer() {
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Add Files and Tools"]')!.click()
  );
  const action = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    button => button.textContent?.includes("Add to Workbench")
  );
  expect(action).toBeTruthy();
  await act(async () => action!.click());
  await lazyScreens();
  await act(async () =>
    container
      .querySelector<HTMLButtonElement>('.alloy-contribution-editor [role="combobox"]')!
      .click()
  );
  const writing = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    option => option.textContent === "Writing"
  );
  expect(writing).toBeTruthy();
  await act(async () => writing!.click());
  const form = container.querySelector<HTMLFormElement>(".alloy-contribution-editor form")!;
  const title = form.querySelector<HTMLInputElement>("input[required]")!;
  const body = form.querySelector<HTMLTextAreaElement>("textarea[required]")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      title,
      "New work"
    );
    title.dispatchEvent(new Event("input", { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
      body,
      "Work content"
    );
    body.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeEach(() => {
  resources = new PageResourceCache();
  messaging = new MessagingSession("me");
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  for (const mock of Object.values(mocks.api)) mock.mockReset();
  mocks.refresh.mockReset().mockResolvedValue(undefined);
  mocks.draft.clearIfMatches.mockReset();
  mocks.api.conversation.mockResolvedValue({
    conversation: {
      id: "conversation",
      kind: "group",
      subject: "Conversation",
      participantIds: ["me"],
      readAt: {},
      permissions: { read: true, send: true, owner: true },
      unread: 0
    },
    messages: [],
    artifacts: [],
    requests: [],
    pins: [],
    members: [{ id: "me", name: "Member" }],
    presence: []
  });
  mocks.api.conversationSection.mockImplementation(async (_id: string, section: string) =>
    section === "work"
      ? { artifacts: [artifact], requests: [] }
      : section === "members"
        ? { members: [{ id: "me", name: "Member" }] }
        : { pins: [] }
  );
  mocks.api.messages.mockResolvedValue({ messages: [] });
  mocks.api.artifact.mockResolvedValue({
    artifact,
    versions: [
      {
        id: "v1",
        artifactId: "work",
        version: 1,
        authorId: "me",
        text: "Original content",
        notes: "",
        createdAt: "2026-10-28T00:00:00Z"
      }
    ],
    annotations: []
  });
  container = document.createElement("div");
  container.className = "alloy-app";
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
it("does not redirect after shared-work creation finishes on an unmounted task", async () => {
  const pending = deferred<{ id: string }>();
  mocks.api.createArtifact.mockReturnValue(pending.promise);
  await render("");
  await openWorkComposer();
  await submit();
  expect(mocks.api.createArtifact).toHaveBeenCalledOnce();
  await act(async () => navigate("/alloy/settings"));
  await act(async () => {
    pending.resolve({ id: "new-work" });
    await pending.promise;
  });
  expect(location).toBe("/alloy/settings");
  expect(mocks.draft.clearIfMatches).not.toHaveBeenCalled();
});
it("does not redirect when navigation changes during the post-create refresh", async () => {
  const pending = deferred<unknown>(),
    detail = await mocks.api.conversation();
  mocks.api.conversation.mockResolvedValueOnce(detail).mockReturnValueOnce(pending.promise);
  mocks.api.createArtifact.mockResolvedValue({ id: "new-work" });
  await render("");
  await openWorkComposer();
  await submit();
  await act(async () => navigate("/alloy/settings"));
  await act(async () => {
    pending.resolve(detail);
    await pending.promise;
  });
  expect(location).toBe("/alloy/settings");
  expect(mocks.draft.clearIfMatches).not.toHaveBeenCalled();
});
it("does not close a newly reopened version task when an earlier version publish resolves", async () => {
  const pending = deferred<{ id: string }>();
  mocks.api.version.mockReturnValue(pending.promise);
  await render("?artifact=work&version=new");
  await submit();
  await act(async () => navigate("/alloy/messages/conversation?artifact=work"));
  await act(async () => navigate("/alloy/messages/conversation?artifact=work&version=new"));
  await act(async () => {
    pending.resolve({ id: "v2" });
    await pending.promise;
  });
  expect(location).toBe("/alloy/messages/conversation?artifact=work&version=new");
  expect(container.textContent).toContain("Add an Iteration");
  expect(container.textContent).toContain("A worktable");
});
it("does not expose a version publish form through a URL to a reader who is not the artifact author", async () => {
  mocks.api.artifact.mockResolvedValue({
    artifact: { ...artifact, ownerId: "another-author" },
    versions: [
      {
        id: "v1",
        artifactId: "work",
        version: 1,
        authorId: "another-author",
        text: "Original content",
        notes: "",
        createdAt: "2026-10-28T00:00:00Z"
      }
    ],
    annotations: []
  });
  await render("?artifact=work&version=new");
  expect(container.textContent).toContain(
    "You do not have permission to publish a new iteration here."
  );
  expect(
    [...container.querySelectorAll("button")].some(
      button => button.textContent === "Add an iteration"
    )
  ).toBe(false);
  expect(mocks.api.version).not.toHaveBeenCalled();
});

it.each([
  { senderId: "other", manageMessages: false, actions: [] },
  { senderId: "me", manageMessages: false, actions: ["Edit", "Delete", "Report"] },
  { senderId: "other", manageMessages: true, actions: ["Delete", "Report"] }
])(
  "shows direct Report or permitted secondary actions for $senderId / manage=$manageMessages",
  async ({ senderId, manageMessages, actions }) => {
    const detail = await mocks.api.conversation();
    detail.conversation.permissions.manageMessages = manageMessages;
    detail.messages = [
      {
        id: "message",
        conversationId: "conversation",
        senderId,
        body: "A message",
        mediaIds: [],
        createdAt: "2026-10-29T12:00:00Z",
        reactions: {}
      }
    ];
    mocks.api.conversation.mockResolvedValue(detail);
    mocks.api.conversationAction.mockResolvedValue({});
    await render("");
    const row = container.querySelector<HTMLElement>("#alloy-message-message")!;
    expect(row.querySelector('[aria-label="Reply"]')?.getAttribute("data-tooltip")).toBe("Reply");
    const more = row.querySelector<HTMLButtonElement>('[aria-label="More"]');
    const report = row.querySelector<HTMLButtonElement>('[aria-label="Report"]');
    if (!actions.length) {
      expect(more).toBeNull();
      expect(report?.getAttribute("data-tooltip")).toBe("Report");
      expect(document.querySelector('[role="menu"]')).toBeNull();
    } else {
      expect(report).toBeNull();
      expect(more).not.toBeNull();
      await act(async () => more!.click());
      const items = [...document.querySelectorAll('[role="menuitem"]')];
      expect(items.map(item => item.textContent?.trim())).toEqual(actions);
      expect(items.every(item => !item.hasAttribute("data-tooltip"))).toBe(true);
    }
  }
);

it("requires a predefined reason and conditional details, preserving input after a rejected report", async () => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  const api = vi.mocked(request);
  api.mockReset().mockResolvedValue({
    reasons: [
      { code: "spam", label: "Spam or unwanted advertising" },
      { code: "other", label: "Other" }
    ]
  });
  const detail = await mocks.api.conversation();
  detail.conversation.permissions.owner = false;
  detail.messages = [
    {
      id: "reported",
      conversationId: "conversation",
      senderId: "other",
      body: "Reported message",
      mediaIds: [],
      createdAt: "2026-10-29T12:00:00Z",
      reactions: {}
    }
  ];
  mocks.api.conversation.mockResolvedValue(detail);
  mocks.api.conversationAction.mockResolvedValue({});
  await render("");
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Report"]')!.click()
  );
  const form = container.querySelector<HTMLFormElement>("dialog form")!;
  const submitReport = async () => {
    await act(async () =>
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    );
  };
  await submitReport();
  expect(container.textContent).toContain("Select a reason.");
  expect(api.mock.calls.some(([, method]) => method === "POST")).toBe(false);
  const select = container.querySelector<HTMLButtonElement>(
    '[role="combobox"][aria-label="Reason"]'
  )!;
  await act(async () => select.click());
  await act(async () =>
    [...container.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent === "Other")!
      .click()
  );
  await submitReport();
  expect(container.textContent).toContain("Explain the concern when choosing Other.");
  const textarea = form.querySelector("textarea")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
      textarea,
      "An explanation"
    );
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  api.mockRejectedValueOnce(new Error("Please retry"));
  await submitReport();
  expect(container.textContent).toContain("Please retry");
  expect(textarea.value).toBe("An explanation");
  expect(select.textContent).toBe("Other");
  api.mockResolvedValueOnce({ id: "report", state: "open" });
  await submitReport();
  expect(api).toHaveBeenLastCalledWith("/alloy/reports", "POST", {
    conversationId: "conversation",
    messageId: "reported",
    reasonCode: "other",
    details: "An explanation"
  });
  expect(container.textContent).toContain("Thanks for the report. We'll look into it.");
  expect(mocks.draft.clearIfMatches).not.toHaveBeenCalled();
});

it("saves the owner-only Room Amity AI setting independently, prevents repeats, and retains saved state on failure", async () => {
  const detail = await mocks.api.conversation();
  detail.conversation = {
    ...detail.conversation,
    kind: "room",
    communityId: "hub",
    amityEnabled: false,
    permissions: { ...detail.conversation.permissions, manageRooms: true }
  };
  mocks.api.conversation.mockImplementation(async () => structuredClone(detail));
  const pending = deferred<unknown>();
  mocks.api.conversationAction.mockReturnValueOnce(pending.promise);
  await render("?panel=menu");
  expect(container.textContent).toContain("Room Settings");
  expect(container.textContent).toContain("Back to Room");
  const toggle = container.querySelector<HTMLInputElement>('[role="switch"]')!;
  expect(toggle.checked).toBe(false);
  await act(async () => {
    toggle.click();
    toggle.click();
  });
  expect(toggle.disabled).toBe(true);
  expect(mocks.api.conversationAction).toHaveBeenCalledOnce();
  expect(mocks.api.conversationAction).toHaveBeenCalledWith("conversation", "amity", {
    amityEnabled: true
  });
  detail.conversation.amityEnabled = true;
  await act(async () => pending.resolve({ updated: true }));
  expect(toggle.checked).toBe(true);
  expect(mocks.refresh).toHaveBeenCalled();
  mocks.api.conversationAction.mockRejectedValueOnce(new Error("Setting could not be saved"));
  await act(async () => toggle.click());
  expect(toggle.checked).toBe(true);
  expect(container.textContent).toContain("Setting could not be saved");
});

it("keeps Report Room out of Room Settings for Hub owners and managers", async () => {
  const detail = await mocks.api.conversation();
  detail.conversation = {
    ...detail.conversation,
    kind: "room",
    communityId: "hub",
    permissions: { ...detail.conversation.permissions, owner: true, manageRooms: true }
  };
  mocks.api.conversation.mockImplementation(async () => structuredClone(detail));
  await render("?panel=menu");
  expect(container.textContent).toContain("Room Settings");
  expect(container.textContent).toContain("Room Permissions");
  expect(container.textContent).toContain("Delete Room");
  expect(container.textContent).not.toContain("Report Room");

  const backButton = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    el => el.textContent?.trim() === "Back to Room"
  )!;
  await act(async () => backButton.click());
  const toolsButton = container.querySelector<HTMLButtonElement>('[aria-label="Conversation Tools"]')!;
  await act(async () => toolsButton.click());
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(el =>
    el.textContent?.trim()
  );
  expect(items).toContain("Mute Room");
  expect(items).toContain("Room Settings");
  expect(items).not.toContain("Report Room");
});

it("exposes Mute Room and Report Room directly in Conversation Tools for non-manager members without Room Settings", async () => {
  const api = vi.mocked(request);
  api.mockReset().mockResolvedValue({
    reasons: [{ code: "spam", label: "Spam or unwanted advertising" }]
  });
  const detail = await mocks.api.conversation();
  detail.conversation = {
    ...detail.conversation,
    kind: "room",
    communityId: "hub",
    muted: false,
    permissions: { ...detail.conversation.permissions, owner: false, manageRooms: false }
  };
  mocks.api.conversation.mockImplementation(async () => structuredClone(detail));
  mocks.api.conversationAction.mockResolvedValue({});

  // Direct ?panel=menu URL does not render Room Settings for non-managers.
  await render("?panel=menu");
  expect(container.textContent).not.toContain("Room Settings");

  const toolsButton = container.querySelector<HTMLButtonElement>('[aria-label="Conversation Tools"]')!;
  await act(async () => toolsButton.click());
  const menuItems = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const labels = menuItems.map(el => el.textContent?.trim());
  expect(labels).toContain("Mute Room");
  expect(labels).toContain("Report Room");
  expect(labels).not.toContain("Room Settings");

  await act(async () => {
    menuItems.find(el => el.textContent?.trim() === "Mute Room")!.click();
  });
  expect(mocks.api.conversationAction).toHaveBeenCalledWith("conversation", "mute", { muted: true });

  await act(async () => toolsButton.click());
  const reportItem = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    el => el.textContent?.trim() === "Report Room"
  )!;
  await act(async () => reportItem.click());

  const dialog = document.querySelector("dialog");
  expect(dialog?.textContent).toContain("Report Room");
  const select = dialog!.querySelector<HTMLButtonElement>('[role="combobox"][aria-label="Reason"]')!;
  await act(async () => select.click());
  await act(async () =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent === "Spam or unwanted advertising")!
      .click()
  );
  api.mockResolvedValueOnce({ id: "report-room-1", state: "open" });
  const form = dialog!.querySelector<HTMLFormElement>("form")!;
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(api).toHaveBeenLastCalledWith("/alloy/reports", "POST", {
    conversationId: "conversation",
    messageId: undefined,
    reasonCode: "spam",
    details: ""
  });
});
