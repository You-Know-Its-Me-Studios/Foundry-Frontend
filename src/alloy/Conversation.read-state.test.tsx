// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  detail: undefined as any,
  messaging: undefined as any,
  refresh: vi.fn(async () => {}),
  services: { media: { url: vi.fn(), upload: vi.fn() } }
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
vi.mock("./Worktable", () => ({
  Worktable: () => <section data-testid="contribution-view">Contribution view</section>,
  ArtifactCreator: () => <section data-testid="contribution-creator">Contribution creator</section>
}));
vi.mock("./api", async original => ({
  ...(await original<object>()),
  alloyApi: { conversationAction: mocks.read }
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
  useResource: (_load: unknown, key: string, options: { enabled?: boolean } = {}) => ({
    data:
      options.enabled === false
        ? undefined
        : key.startsWith("work-request:")
          ? {
              id: "request",
              title: "Review the Contribution",
              conversationId: "room",
              kind: "review",
              state: "open",
              authorId: "other",
              volunteerIds: []
            }
          : { artifacts: [], requests: [], members: [], pins: [] },
    loaded: true,
    loading: false,
    refresh: mocks.refresh,
    setData: vi.fn(),
    invalidate: vi.fn(),
    loadMore: vi.fn()
  })
}));
import { MessagingSession } from "./delivery";
import { ConversationScreen } from "./Conversation";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.read.mockReset().mockResolvedValue({});
  mocks.messaging = new MessagingSession("me");
  mocks.detail = {
    conversation: {
      id: "room",
      kind: "room",
      subject: "review-room",
      communityId: "hub",
      participantIds: ["me", "other"],
      readAt: {},
      unread: 1,
      permissions: { read: true, send: true, owner: true }
    },
    messages: [
      {
        id: "unread-message",
        conversationId: "room",
        senderId: "other",
        body: "An unread Room message",
        mediaIds: [],
        reactions: {},
        createdAt: "2026-11-03T15:00:00Z"
      }
    ],
    members: [
      { id: "me", name: "Current Member" },
      { id: "other", name: "Another Member" }
    ],
    artifacts: [],
    requests: [],
    pins: [],
    presence: []
  };
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (
    this: HTMLElement
  ) {
    return (this.classList.contains("alloy-history")
      ? [new DOMRect(0, 0, 800, 400)]
      : []) as unknown as DOMRectList;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (
    this: HTMLElement
  ) {
    return this.classList.contains("alloy-history") ? 400 : 0;
  });
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  mocks.messaging.dispose();
  container.remove();
  vi.restoreAllMocks();
});
async function render(query: string) {
  await act(() =>
    root.render(
      <MemoryRouter initialEntries={[`/alloy/messages/room${query}`]}>
        <Routes>
          <Route path="/alloy/messages/:conversationId" element={<ConversationScreen />} />
        </Routes>
      </MemoryRouter>
    )
  );
}

it.each([
  ["?artifact=contribution", "Contribution view"],
  ["?uploadWork=text", "Contribution creator"],
  ["?panel=request&request=request", "Review the Contribution"]
])("does not mark hidden Room messages read in %s", async (query, title) => {
  await render(query);
  expect(container.textContent).toContain(title);
  expect(container.querySelector(".alloy-history")).toBeNull();
  expect(mocks.read).not.toHaveBeenCalledWith("room", "read", expect.anything());
});
it("marks the last message read when its actual timeline is rendered and visible", async () => {
  await render("");
  expect(container.querySelector(".alloy-history")).not.toBeNull();
  expect(mocks.read).toHaveBeenCalledWith("room", "read", { messageId: "unread-message" });
});
