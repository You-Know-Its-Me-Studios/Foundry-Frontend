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
  alloy: {} as any,
  create: vi.fn(),
  direct: vi.fn(),
  search: vi.fn(),
  app: { services: { media: { url: vi.fn() } } },
  person: { id: "me", name: "Me" },
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => mocks.person,
}));
vi.mock("../services/api", () => ({ request: vi.fn(), isDemoMode: false }));
vi.mock("./api", () => ({
  alloyApi: { createConversation: mocks.create, startDirectMessage: mocks.direct, search: mocks.search },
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
  mocks.create.mockReset().mockResolvedValue({ id: "created" });
  mocks.direct.mockReset().mockResolvedValue({ id: "created" });
  mocks.search.mockReset().mockResolvedValue({ people: [profile] });
  mocks.alloy = {
    home: { profiles: [profile], conversations: [] },
    loading: false,
    error: "",
    refresh: vi.fn(async () => {}),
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
it("waits for authorized home data before hydrating a direct recipient and sends that recipient", async () => {
  mocks.alloy.home = undefined;
  mocks.alloy.loading = true;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.querySelector("form")).toBeNull();
  expect(localStorage.getItem(key("bob"))).toBeNull();
  mocks.alloy.home = { profiles: [profile], conversations: [] };
  mocks.alloy.loading = false;
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(container.textContent).toContain("Bob Example");
  expect(
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')
      ?.checked,
  ).toBe(true);
  await writeMessage();
  const saved = JSON.parse(localStorage.getItem(key("bob"))!);
  await act(async () => submit());
  expect(mocks.direct).toHaveBeenCalledWith({
    recipientId: "bob",
    body: "Hello Bob",
    clientId: saved.clientId,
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
  mocks.alloy.home = { profiles: [profile] };
  mocks.alloy.error = "";
  await act(async () => render("/alloy/messages/new?to=bob"));
  expect(
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')
      ?.checked,
  ).toBe(true);
});
it("hydrates saved recipients, exposes unavailable ones and blocks creation until they are removed", async () => {
  localStorage.setItem(
    key(),
    JSON.stringify({
      clientId: "saved-client-id",
      selected: ["bob", "unavailable"],
      subject: "Saved topic",
      query: "",
    }),
  );
  await act(async () => render());
  expect(container.textContent).toContain("Bob Example");
  expect(container.textContent).toContain("A selected person is unavailable");
  const open = () =>
    [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => ["Open group conversation", "Send message"].includes(button.textContent || ""),
    )!;
  expect(open().disabled).toBe(true);
  await act(async () =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find((button) => button.textContent === "Remove")!
      .click(),
  );
  expect(open().disabled).toBe(true);
  await writeMessage();
  expect(open().disabled).toBe(false);
  await act(async () => submit());
  expect(mocks.direct).toHaveBeenCalledWith({
    recipientId: "bob",
    body: "Hello Bob",
    clientId: "saved-client-id",
  });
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
it("preserves a changed draft and current navigation when a prior page's create resolves late", async () => {
  const pending = deferred<{ id: string }>();
  mocks.direct.mockReturnValue(pending.promise);
  await act(async () => render("/alloy/messages/new?to=bob"));
  await writeMessage();
  await act(async () => submit());
  const original = JSON.parse(localStorage.getItem(key("bob"))!);
  await act(async () => navigate("/alloy/settings"));
  const changed = { ...original, query: "A later search" };
  localStorage.setItem(key("bob"), JSON.stringify(changed));
  await act(async () => {
    pending.resolve({ id: "created-after-navigation" });
    await pending.promise;
  });
  expect(pathname).toBe("/alloy/settings");
  expect(JSON.parse(localStorage.getItem(key("bob"))!)).toEqual(changed);
});
