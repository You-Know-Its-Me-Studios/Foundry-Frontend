// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  settings: {} as any,
  app: {} as any,
  person: {} as any,
  profileUpdate: vi.fn(),
  block: vi.fn(),
  logout: vi.fn(),
  shared: vi.fn(),
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => mocks.person,
}));
vi.mock("../services/api", () => ({
  isDemoMode: false,
  authClient: { logout: mocks.logout, mfa: { status: vi.fn(async () => ({ enabled: false, recentPrimaryAuthentication: false })) } },
  request: vi.fn((path: string, _method?: string, body?: unknown) => path === "/alloy/profile" ? mocks.profileUpdate(body) : Promise.resolve({ pending: null })),
}));
vi.mock("../services/workspace", () => ({
  workspaceServices: { preferences: mocks.shared, savePreferences: vi.fn() },
}));
vi.mock("./preferences", () => ({ useAlloyPreferences: () => mocks.settings }));
vi.mock("./state", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAlloy: () => ({
    refresh: vi.fn(async () => {}),
    home: {
      communities: [{ id: "room-community", name: "Builders", joined: true }],
    },
  }),
}));
import { AlloySettings, type SettingsSection } from "./Settings";
let root: Root, container: HTMLDivElement;
const button = (name: string) =>
  [...container.querySelectorAll("button")].find(
    (node) => node.textContent === name,
  )!;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = vi.fn();
  mocks.profileUpdate.mockReset().mockResolvedValue({ visibility: "private" });
  mocks.block.mockReset().mockResolvedValue({});
  mocks.logout.mockReset().mockResolvedValue(undefined);
  mocks.person = {
    id: "me",
    name: "Test Person",
    handle: "tester",
    visibility: "members",
    blockedIds: ["blocked"],
  };
  mocks.app = {
    data: { blockedPeople: [{ id: "blocked", name: "Blocked Person" }] },
    account: { email: "test@example.test" },
    services: { profiles: { update: mocks.profileUpdate, block: mocks.block } },
    act: vi.fn(async (task: () => Promise<unknown>) => task()),
    refresh: vi.fn(async () => {}),
  };
  mocks.settings = {
    preferences: {
      revision: 0,
      appearance: {
        textSize: "standard",
        density: "comfortable",
        reducedMotion: false,
      },
      notifications: { messages: true, mentions: true, communities: {} },
    },
    device: { browserNotifications: false, sounds: false },
    update: vi.fn(async () => {}),
    updateDevice: vi.fn(),
    refresh: vi.fn(async () => {}),
    loading: false,
    saving: false,
    error: "",
  };
  mocks.shared.mockReset().mockResolvedValue({ messages: true });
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
const render = (section: SettingsSection = "appearance") =>
  act(async () =>
    root.render(
      createElement(MemoryRouter, null, createElement(AlloySettings, { section })),
    ),
  );
it("saves only the selected appearance field and shows a real successful save", async () => {
  await render();
  const trigger = container.querySelector<HTMLButtonElement>(
    '[role="combobox"][aria-label="Text size"]',
  )!;
  await act(async () => trigger.click());
  const option = [
    ...container.querySelectorAll<HTMLElement>('[role="option"]'),
  ].find((node) => node.textContent === "Large")!;
  await act(async () => option.click());
  expect(mocks.settings.update).toHaveBeenCalledWith({
    appearance: { textSize: "large" },
  });
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    "Settings saved.",
  );
  expect(container.querySelector('[aria-label="Camera"]')).toBeNull();
});
it("uses existing authenticated profile and block mutations, and preserves account sign-out", async () => {
  await render("communication");
  await act(async () =>
    container
      .querySelector<HTMLButtonElement>('[aria-label="Profile visibility"]')!
      .click(),
  );
  await act(async () =>
    [...container.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((node) => node.textContent === "Private")!
      .click(),
  );
  expect(mocks.profileUpdate).toHaveBeenCalledWith({ visibility: "private" });
  await act(async () => button("Unblock").click());
  expect(mocks.block).toHaveBeenCalledWith("blocked", false);
  await render("account");
  const security = container.querySelector<HTMLAnchorElement>(
    'a[href="/workspace/security"]',
  )!;
  expect(security.target).toBe("_blank");
  expect(security.getAttribute("aria-label")).toContain("new tab");
  await act(async () => button("Sign out").click());
  expect(mocks.logout).toHaveBeenCalledOnce();
  expect(mocks.app.refresh).toHaveBeenCalledTimes(2);
});
it("exposes mutation failures without a saved message", async () => {
  mocks.settings.update.mockRejectedValue(
    new Error("Settings could not be saved"),
  );
  await render("notifications");
  expect(container.textContent).toContain(
    "Voice and video calls are not available yet.",
  );
  const checkbox = [
    ...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ].find((input) => input.closest("label")?.textContent === "Mentions")!;
  await act(async () => checkbox.click());
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Settings could not be saved",
  );
  expect(container.querySelector('[role="status"]')?.textContent).not.toContain(
    "saved",
  );
});
