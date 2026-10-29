// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  api: {
    conversation: vi.fn(),
    messages: vi.fn(),
    artifact: vi.fn(),
    createArtifact: vi.fn(),
    requestWork: vi.fn(),
    version: vi.fn(),
    conversationAction: vi.fn(),
  },
  refresh: vi.fn(),
  draft: {
    draft: { body: "A message draft to preserve", mediaIds: [] },
    status: "Draft synced",
    error: "",
    change: vi.fn(),
    clearIfMatches: vi.fn(),
    resolve: vi.fn(),
  },
  services: { media: { url: vi.fn(), upload: vi.fn() } },
}));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "me", name: "Member", handle: "member" }),
  useApp: () => ({ services: mocks.services, data: { media: [] } }),
}));
vi.mock("../services/api", () => ({ request: vi.fn(), isDemoMode: false }));
vi.mock("./api", () => ({ alloyApi: mocks.api }));
vi.mock("./useDraft", () => ({ useDraft: () => mocks.draft }));
vi.mock("./state", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAlloy: () => ({ home: { profiles: [] }, refresh: mocks.refresh }),
}));
import { ConversationScreen } from "./Conversation";
let root: Root,
  container: HTMLDivElement,
  navigate: NavigateFunction,
  location: string;
const artifact = {
  id: "work",
  title: "A worktable",
  kind: "text",
  conversationId: "conversation",
  ownerId: "me",
  latestVersion: 1,
  createdAt: "2026-10-28T00:00:00Z",
  intent: "feedback",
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
            element: createElement(ConversationScreen),
          }),
          createElement(Route, {
            path: "*",
            element: createElement("p", null, "Another page"),
          }),
        ),
      ),
    ),
  );
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
async function submit() {
  await act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}
beforeEach(() => {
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
      unread: 0,
    },
    messages: [],
    artifacts: [artifact],
    requests: [],
    pins: [],
    members: [{ id: "me", name: "Member" }],
    presence: [],
  });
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
        createdAt: "2026-10-28T00:00:00Z",
      },
    ],
    annotations: [],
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
  await render("?panel=share");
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
  mocks.api.conversation
    .mockResolvedValueOnce(detail)
    .mockReturnValueOnce(pending.promise);
  mocks.api.createArtifact.mockResolvedValue({ id: "new-work" });
  await render("?panel=share");
  await submit();
  await act(async () => navigate("/alloy/settings"));
  await act(async () => {
    pending.resolve(detail);
    await pending.promise;
  });
  expect(location).toBe("/alloy/settings");
  expect(mocks.draft.clearIfMatches).not.toHaveBeenCalled();
});
it("does not close a later task when a help request resolves", async () => {
  const pending = deferred<{ id: string }>();
  mocks.api.requestWork.mockReturnValue(pending.promise);
  await render("?panel=request");
  await submit();
  await act(async () => navigate("/alloy/messages/conversation?panel=search"));
  await act(async () => {
    pending.resolve({ id: "request" });
    await pending.promise;
  });
  expect(location).toBe("/alloy/messages/conversation?panel=search");
  expect(container.textContent).toContain("Search this conversation");
});
it("does not close a newly reopened version task when an earlier version publish resolves", async () => {
  const pending = deferred<{ id: string }>();
  mocks.api.version.mockReturnValue(pending.promise);
  await render("?artifact=work&version=new");
  await submit();
  await act(async () => navigate("/alloy/messages/conversation?artifact=work"));
  await act(async () =>
    navigate("/alloy/messages/conversation?artifact=work&version=new"),
  );
  await act(async () => {
    pending.resolve({ id: "v2" });
    await pending.promise;
  });
  expect(location).toBe(
    "/alloy/messages/conversation?artifact=work&version=new",
  );
  expect(container.textContent).toContain("New version of A worktable");
});
it("does not apply a late search response to a later task", async () => {
  const pending = deferred<{ messages: never[] }>();
  mocks.api.messages.mockReturnValue(pending.promise);
  await render("?panel=search");
  await submit();
  await act(async () => navigate("/alloy/messages/conversation?panel=members"));
  await act(async () => {
    pending.resolve({ messages: [] });
    await pending.promise;
  });
  expect(location).toBe("/alloy/messages/conversation?panel=members");
  expect(container.textContent).toContain("People in this conversation");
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
        createdAt: "2026-10-28T00:00:00Z",
      },
    ],
    annotations: [],
  });
  await render("?artifact=work&version=new");
  expect(container.textContent).toContain(
    "You do not have permission to publish a new version here.",
  );
  expect(
    [...container.querySelectorAll("button")].some(
      (button) => button.textContent === "Add version",
    ),
  ).toBe(false);
  expect(mocks.api.version).not.toHaveBeenCalled();
});
