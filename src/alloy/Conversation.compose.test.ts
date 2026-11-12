// @vitest-environment jsdom
import { act, createElement } from "react";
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
const mocks = vi.hoisted(() => ({
  alloy: {} as any,
  create: vi.fn(),
  direct: vi.fn(),
  search: vi.fn(),
  personLookup: vi.fn(),
  flux: vi.fn(),
  app: {
    data: { session: { profileId: "me" } },
    account: { id: "account-me", profileId: "me", emailVerified: true, onboardingRequired: false },
    services: { media: { url: vi.fn() } },
    resources: undefined as unknown as PageResourceCache,
    application: "alloy",
    appLoading: false
  },
  person: { id: "me", name: "Me" }
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => mocks.person
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<object>()),
  request: vi.fn(),
  isDemoMode: false,
  isLocalMockMode: false
}));
vi.mock("./api", () => ({
  alloyApi: {
    createConversation: mocks.create,
    startDirectMessage: mocks.direct,
    directory: mocks.search,
    person: mocks.personLookup,
    fluxConversation: mocks.flux
  }
}));
vi.mock("./state", async importOriginal => ({
  ...(await importOriginal<object>()),
  useAlloy: () => mocks.alloy
}));
import { NewConversationScreen } from "./Conversation";

let root: Root, container: HTMLDivElement, navigate: NavigateFunction, pathname: string;
const profile = { id: "bob", name: "Bob Example", handle: "bob" };
const key = (person = "new") => `foundry:alloy:new-conversation:me:${person}`;
function Navigation() {
  navigate = useNavigate();
  pathname = useLocation().pathname;
  return null;
}
function render(path = "/alloy/messages/new") {
  root.render(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(Navigation),
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/alloy/messages/new",
          element: createElement(NewConversationScreen)
        }),
        createElement(Route, {
          path: "*",
          element: createElement("p", null, "Another page")
        })
      )
    )
  );
}
function recipientCheckbox() {
  return [...container.querySelectorAll("label")]
    .find(label => label.textContent?.includes(profile.name))
    ?.querySelector<HTMLInputElement>('input[type="checkbox"]');
}
const openButton = () =>
  [...container.querySelectorAll<HTMLButtonElement>("button")].find(button =>
    /^(Open Conversation|Opening…)$/u.test(button.textContent || "")
  )!;
async function openConversation() {
  await act(async () => openButton().click());
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  mocks.app.resources = new PageResourceCache();
  mocks.create.mockReset().mockResolvedValue({ id: "created" });
  mocks.direct.mockReset().mockResolvedValue({ id: "created" });
  mocks.search.mockReset().mockResolvedValue({ people: [profile], bots: [] });
  mocks.personLookup.mockReset().mockResolvedValue(profile);
  mocks.flux.mockReset().mockResolvedValue({ id: "private-flux" });
  mocks.alloy = {
    home: { profileId: "me", communities: [], requests: [], conversations: [] },
    loading: false,
    error: "",
    refresh: vi.fn(async () => {}),
    loadPage: vi.fn(async () => {}),
    messaging: { onEvent: vi.fn(() => () => {}) }
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
it("waits for authorized navigation before resolving a recipient and opens the selected conversation without sending", async () => {
  mocks.alloy.home = undefined;
  mocks.alloy.loading = true;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.querySelector("form")).toBeNull();
  expect(mocks.personLookup).not.toHaveBeenCalled();
  expect(localStorage.getItem(key("bob"))).toBeNull();
  mocks.alloy.home = { profileId: "me", communities: [], requests: [], conversations: [] };
  mocks.alloy.loading = false;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.textContent).toContain("Bob Example");
  expect(recipientCheckbox()?.checked).toBe(true);
  expect(container.querySelector("textarea")).toBeNull();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.direct).not.toHaveBeenCalled();
  expect(localStorage.getItem(key("bob"))).toBeNull();
  await openConversation();
  expect(mocks.create).toHaveBeenCalledWith({
    kind: "dm",
    participantIds: ["bob"],
    subject: "",
    clientId: expect.any(String)
  });
  expect(mocks.direct).not.toHaveBeenCalled();
  expect(pathname).toBe("/alloy/messages/created");
  expect(localStorage.getItem(key("bob"))).toBeNull();
});
it("keeps an initial load failure recoverable without creating an empty recipient draft", async () => {
  mocks.alloy.home = undefined;
  mocks.alloy.error = "Could not load conversations";
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.querySelector("form")).toBeNull();
  expect(container.textContent).toContain("Could not load conversations");
  expect(localStorage.getItem(key("bob"))).toBeNull();
  const retry = [...container.querySelectorAll<HTMLButtonElement>("button")].find(button =>
    button.textContent?.includes("Retry")
  );
  expect(retry).toBeTruthy();
  await act(async () => retry!.click());
  expect(mocks.alloy.refresh).toHaveBeenCalledOnce();
  mocks.alloy.home = { profileId: "me", communities: [], requests: [], conversations: [] };
  mocks.alloy.error = "";
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(recipientCheckbox()?.checked).toBe(true);
});
it("ignores obsolete saved recipients, message content and request IDs", async () => {
  localStorage.setItem(
    key(),
    JSON.stringify({
      clientId: "obsolete",
      selected: ["bob", "unavailable"],
      body: "Private old text",
      subject: "Saved topic",
      query: "Bob"
    })
  );
  await act(async () => render());
  expect(container.textContent).not.toContain("Private old text");
  expect(container.querySelector<HTMLInputElement>('input[type="search"]')?.value || "").toBe("");
  const open = openButton();
  expect(open.disabled).toBe(true);
  expect(mocks.direct).not.toHaveBeenCalled();
});
it("retains selection and the idempotency ID after failed opening without creating a message draft", async () => {
  mocks.create
    .mockRejectedValueOnce(new Error("Temporary opening failure"))
    .mockResolvedValueOnce({ id: "created" });
  await act(async () => render("/alloy/messages/new?to=bob"));
  await openConversation();
  expect(recipientCheckbox()?.checked).toBe(true);
  expect(container.textContent).toContain("Temporary opening failure");
  expect(localStorage.getItem(key("bob"))).toBeNull();
  await openConversation();
  expect(mocks.create.mock.calls[1]).toEqual(mocks.create.mock.calls[0]);
  expect(mocks.direct).not.toHaveBeenCalled();
});
it("prevents repeated opening while the canonical creation request is pending", async () => {
  const pending = deferred<{ id: string }>();
  mocks.create.mockReturnValue(pending.promise);
  await act(async () => render("/alloy/messages/new?to=bob"));
  await openConversation();
  expect(openButton().disabled).toBe(true);
  await openConversation();
  expect(mocks.create).toHaveBeenCalledOnce();
  await act(async () => {
    pending.resolve({ id: "created" });
    await pending.promise;
  });
});
it("preserves current navigation when a prior page's create resolves late", async () => {
  const pending = deferred<{ id: string }>();
  mocks.create.mockReturnValue(pending.promise);
  await act(async () => render("/alloy/messages/new?to=bob"));
  await openConversation();
  await act(async () => navigate("/alloy/settings"));
  await act(async () => {
    pending.resolve({ id: "created-after-navigation" });
    await pending.promise;
  });
  expect(pathname).toBe("/alloy/settings");
  expect(localStorage.getItem(key("bob"))).toBeNull();
});

it("changes recipient selection without navigating or sending and deliberately opens multi-person direct chains", async () => {
  const second = { id: "jane", name: "Jane Example", handle: "jane" };
  mocks.search.mockResolvedValue({ people: [profile, second], bots: [] });
  await act(async () => render());
  const inputs = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  await act(async () => {
    inputs[0].click();
    inputs[1].click();
  });
  expect(pathname).toBe("/alloy/messages/new");
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.direct).not.toHaveBeenCalled();
  await openConversation();
  expect(mocks.create).toHaveBeenCalledWith({
    kind: "group",
    participantIds: ["bob", "jane"],
    subject: "",
    clientId: expect.any(String)
  });
});

it("sends an older Flux recipient link to the Flux page without showing the composer or creating anything", async () => {
  await act(async () => render("/alloy/messages/new?to=flux-ai"));
  expect(pathname).toBe("/alloy/flux");
  expect(container.textContent).not.toContain("New Conversation");
  expect(mocks.flux).not.toHaveBeenCalled();
  expect(mocks.personLookup).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.direct).not.toHaveBeenCalled();
});
