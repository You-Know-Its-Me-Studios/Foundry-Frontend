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
import { PageResourceCache } from "../app/resources";
const mocks = vi.hoisted(() => ({
  alloy: {} as any,
  create: vi.fn(),
  direct: vi.fn(),
  search: vi.fn(),
  personLookup: vi.fn(),
  app: { data: { session: { profileId: "me" } }, account: { id: "account-me", profileId: "me", emailVerified: true, onboardingRequired: false }, services: { media: { url: vi.fn() } }, resources: undefined as unknown as PageResourceCache, application: "alloy", appLoading: false },
  person: { id: "me", name: "Me" },
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => mocks.person,
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<object>()), request: vi.fn(), isDemoMode: false, isLocalMockMode: false,
}));
vi.mock("./api", () => ({
  alloyApi: { createConversation: mocks.create, startDirectMessage: mocks.direct, people: mocks.search, person: mocks.personLookup },
}));
vi.mock("./state", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAlloy: () => mocks.alloy,
}));
import { NewConversationScreen } from "./Conversation";

let root: Root,
  container: HTMLDivElement,
  navigate: NavigateFunction,
  pathname: string;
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
          element: createElement(NewConversationScreen),
        }),
        createElement(Route, {
          path: "*",
          element: createElement("p", null, "Another page"),
        }),
      ),
    ),
  );
}
function recipientCheckbox() {
  return [...container.querySelectorAll("label")].find(label => label.textContent?.includes(profile.name))?.querySelector<HTMLInputElement>('input[type="checkbox"]');
}
function submit() {
  container
    .querySelector("form")!
    .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}
async function writeMessage(body = "Hello Bob") {
  await act(async () => {
    const input = container.querySelector<HTMLTextAreaElement>("textarea")!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, body);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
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
  mocks.search.mockReset().mockResolvedValue({ people: [profile] });
  mocks.personLookup.mockReset().mockResolvedValue(profile);
  mocks.alloy = {
    home: { profileId: "me", communities: [], requests: [], conversations: [] },
    loading: false,
    error: "",
    refresh: vi.fn(async () => {}),
    loadPage: vi.fn(async () => {}),
    messaging: { onEvent: vi.fn(() => () => {}) },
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
it("waits for authorized navigation before resolving a direct recipient and sends that recipient", async () => {
  mocks.alloy.home = undefined;
  mocks.alloy.loading = true;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.querySelector("form")).toBeNull();
  expect(localStorage.getItem(key("bob"))).toBeNull();
  mocks.alloy.home = { profileId: "me", communities: [], requests: [], conversations: [] };
  mocks.alloy.loading = false;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.textContent).toContain("Bob Example");
  expect(
    recipientCheckbox()?.checked,
  ).toBe(true);
  await writeMessage();
  expect(localStorage.getItem(key("bob"))).toBeNull();
  await act(async () => submit());
  expect(mocks.direct).toHaveBeenCalledWith({
    recipientId: "bob",
    body: "Hello Bob",
    clientId: expect.any(String),
  });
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
  const retry = [
    ...container.querySelectorAll<HTMLButtonElement>("button"),
  ].find((button) => button.textContent?.includes("Retry"));
  expect(retry).toBeTruthy();
  await act(async () => retry!.click());
  expect(mocks.alloy.refresh).toHaveBeenCalledOnce();
  mocks.alloy.home = { profileId: "me", communities: [], requests: [], conversations: [] };
  mocks.alloy.error = "";
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(
    recipientCheckbox()?.checked,
  ).toBe(true);
});
it("ignores obsolete saved recipients, message content and request IDs", async () => {
  localStorage.setItem(key(), JSON.stringify({ clientId: "obsolete", selected: ["bob", "unavailable"], body: "Private old text", subject: "Saved topic", query: "Bob" }));
  await act(async () => render());
  expect(container.textContent).not.toContain("Private old text");
  expect(container.querySelector<HTMLInputElement>('input[type="search"]')?.value || "").toBe("");
  const open = [...container.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "Select Recipients")!;
  expect(open.disabled).toBe(true); expect(mocks.direct).not.toHaveBeenCalled();
});
it("retains active first-message text and idempotency ID after a failed send without storing a draft", async () => {
  mocks.direct.mockRejectedValueOnce(new Error("Temporary send failure")).mockResolvedValueOnce({id:"created"});
  await act(async () => render("/alloy/messages/new?to=bob")); await writeMessage();
  await act(async () => submit());
  expect(container.querySelector("textarea")?.value).toBe("Hello Bob");
  expect(container.textContent).toContain("Temporary send failure"); expect(localStorage.getItem(key("bob"))).toBeNull();
  await act(async () => submit()); expect(mocks.direct.mock.calls[1]).toEqual(mocks.direct.mock.calls[0]);
});
it("disables every creation field while its request is pending", async () => {
  const pending = deferred<{ id: string }>();
  mocks.direct.mockReturnValue(pending.promise);
  await act(async () => render("/alloy/messages/new?to=bob"));
  await writeMessage();
  await act(async () => submit());
  expect(
    container.querySelector<HTMLFieldSetElement>("fieldset")?.disabled,
  ).toBe(true);
  for (const input of container.querySelectorAll("input"))
    expect(input.matches(":disabled")).toBe(true);
  expect(mocks.direct).toHaveBeenCalledOnce();
  await act(async () => {
    pending.resolve({ id: "created" });
    await pending.promise;
  });
});
it("preserves current navigation when a prior page's create resolves late", async () => {
  const pending = deferred<{ id: string }>();
  mocks.direct.mockReturnValue(pending.promise);
  await act(async () => render("/alloy/messages/new?to=bob"));
  await writeMessage();
  await act(async () => submit());
  await act(async () => navigate("/alloy/settings"));
  await act(async () => {
    pending.resolve({ id: "created-after-navigation" });
    await pending.promise;
  });
  expect(pathname).toBe("/alloy/settings");
  expect(localStorage.getItem(key("bob"))).toBeNull();
});
