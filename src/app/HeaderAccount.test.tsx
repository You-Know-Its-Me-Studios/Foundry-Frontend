// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext, type AppState } from "./state";
import { HeaderAccount } from "./HeaderAccount";
import { authClient } from "../services/api";
import type { Profile } from "../domain/models";
import { emptyPublicView } from "./publicSnapshot";

vi.mock("../components/NotificationMenu", () => ({
  NotificationMenu: () => <button>Notifications</button>
}));
vi.mock("../services/api", async original => {
  const actual = await original<typeof import("../services/api")>();
  return { ...actual, authClient: { ...actual.authClient, logout: vi.fn(), logoutAll: vi.fn() } };
});

let root: Root, host: HTMLDivElement, app: AppState;
const person = { id: "member", name: "Avery Studio", handle: "avery", avatar: "" } as Profile;
function Location() {
  const location = useLocation();
  return <output>{location.pathname + location.search}</output>;
}
async function render() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/projects"]}>
        <AppContext.Provider value={app}>
          <HeaderAccount />
          <Location />
          <button id="outside">Outside</button>
        </AppContext.Provider>
      </MemoryRouter>
    )
  );
}
const avatar = () => host.querySelector<HTMLButtonElement>(".account-avatar-button")!;
const menu = () => host.querySelector<HTMLElement>(".header-account-menu");
async function click(node: HTMLElement) {
  await act(async () => node.click());
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.mocked(authClient.logout).mockReset().mockResolvedValue(undefined);
  vi.mocked(authClient.logoutAll).mockReset().mockResolvedValue(undefined);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  app = {
    application: "foundry",
    data: { ...emptyPublicView(), profiles: [person], session: { profileId: person.id } },
    appLoading: false,
    account: null,
    act: async task => task()
  } as AppState;
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("opens from the avatar without navigating and exposes approved identity, product switcher and destinations", async () => {
  await render();
  expect(host.querySelector(".header-profile a")).toBeNull();
  expect(avatar().querySelector("svg")).toBeNull();
  expect(avatar().querySelector(".family-account-portrait")).not.toBeNull();
  expect(avatar().getAttribute("aria-expanded")).toBe("false");
  await click(avatar());
  expect(host.querySelector("output")?.textContent).toBe("/projects");
  expect(avatar().getAttribute("aria-controls")).toBe(menu()?.id);
  expect(menu()?.querySelector(".header-account-identity")?.textContent).toContain(
    "Avery Studio@averyView Profile"
  );
  // Family Cue #02: ordered Switch product group directly below identity
  const switchLabels = [...menu()!.querySelectorAll(".family-switch-item strong")].map(
    node => node.textContent
  );
  expect(switchLabels).toEqual(["Foundry", "Alloy", "Foundry Play", "Play Studio"]);
  expect(menu()?.querySelector('.family-switch-item[aria-current="page"] strong')?.textContent).toBe(
    "Foundry"
  );
  // Family Cue #04: single account ownership line
  expect(menu()?.querySelector(".family-ownership-line")?.textContent).toContain(
    "One account across Foundry, Alloy, Foundry Play & Amity AI"
  );
  expect(
    [...menu()!.querySelectorAll("a:not(.family-switch-item):not(.family-ownership-line a)")].map(
      link => [
        link.querySelector(".header-account-identity-copy")?.textContent || link.textContent,
        link.getAttribute("href")
      ]
    )
  ).toEqual([
    ["Avery Studio@averyView Profile", "/people/member"],
    ["Workspace", "/workspace"],
    ["Bookmarks", "/workspace/saved"],
    ["My Files", "/workspace/files"],
    ["Your Library", "/workspace/library"],
    ["Billing & Usage", "/workspace/billing"],
    ["Profile & Account", "/workspace/settings"],
    ["Help & Docs", "/help"]
  ]);
  expect(menu()?.querySelector('[href="/workspace/notifications/preferences"]')).toBeNull();
});

it.each([
  "/people/member",
  "/workspace",
  "/workspace/saved",
  "/workspace/files",
  "/workspace/library",
  "/workspace/billing",
  "/workspace/settings",
  "/help"
])("uses client navigation and closes the menu for %s", async path => {
  await render();
  await click(avatar());
  await click(menu()!.querySelector<HTMLAnchorElement>(`a[href="${path}"]`)!);
  expect(host.querySelector("output")?.textContent).toBe(path);
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(avatar());
});

it("supports ArrowDown opening, Escape focus return, outside dismissal and removal of closed links", async () => {
  await render();
  await act(async () => {
    avatar().focus();
    avatar().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  });
  expect(document.activeElement).toBe(menu()?.querySelector("a"));
  await act(async () =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(avatar());
  await click(avatar());
  await act(async () =>
    host.querySelector("#outside")!.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))
  );
  expect(menu()).toBeNull();
  expect(host.querySelectorAll(".header-profile a")).toHaveLength(0);
});

it.each([false, true])(
  "preserves sign-out scope (both apps: %s), blocks duplicate submission and reports failure before retry",
  async bothApps => {
    let reject!: (error: Error) => void;
    const operation = bothApps ? authClient.logoutAll : authClient.logout;
    vi.mocked(operation).mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        })
    );
    await render();
    await click(avatar());
    const buttons = [...menu()!.querySelectorAll<HTMLButtonElement>("button")];
    const index = bothApps ? 1 : 0;
    await act(async () => {
      buttons[index].click();
      buttons[index].click();
      buttons[1 - index].click();
    });
    expect(operation).toHaveBeenCalledTimes(1);
    expect(bothApps ? authClient.logout : authClient.logoutAll).not.toHaveBeenCalled();
    expect(buttons.every(button => button.disabled)).toBe(true);
    expect(menu()?.querySelector('[role="status"]')?.textContent).toContain("Signing out");
    await act(async () => reject(new Error("Sign-out could not complete. Retry.")));
    expect(host.querySelector("output")?.textContent).toBe("/projects");
    expect(menu()?.querySelector('[role="alert"]')?.textContent).toContain(
      "Sign-out could not complete. Retry."
    );
    expect(buttons.every(button => !button.disabled)).toBe(true);
    await click(buttons[index]);
    expect(operation).toHaveBeenCalledTimes(2);
    expect(host.querySelector("output")?.textContent).toBe("/sign-in?app=foundry");
    expect(menu()).toBeNull();
  }
);

it("clears an open account menu through initialization, MFA and account changes", async () => {
  await render();
  await click(avatar());
  app = { ...app, appLoading: true };
  await render();
  expect(host.textContent).not.toContain("Avery Studio");
  expect(menu()).toBeNull();
  app = {
    ...app,
    appLoading: false,
    mfaChallenge: { expiresAt: "2030-01-01", next: "/workspace" }
  };
  await render();
  expect(host.textContent).toContain("Complete Sign-In");
  expect(host.textContent).not.toContain("Avery Studio");
  const next = {
    ...person,
    id: "other",
    name: "Other Member",
    handle: "other",
    avatar: "https://images.example/other.webp"
  };
  app = {
    ...app,
    mfaChallenge: undefined,
    data: { ...app.data, profiles: [next], session: { profileId: next.id } }
  };
  await render();
  expect(menu()).toBeNull();
  await click(avatar());
  expect(menu()?.textContent).toContain("Other Member");
  expect(menu()?.textContent).not.toContain("Avery");
  expect(menu()?.querySelector(".header-account-identity")?.getAttribute("href")).toBe(
    "/people/other"
  );
  app = { ...app, data: { ...app.data, session: { profileId: null } } };
  await render();
  expect(menu()).toBeNull();
  expect(host.textContent).toContain("Sign In");
  expect(host.textContent).not.toContain("Other Member");
});
