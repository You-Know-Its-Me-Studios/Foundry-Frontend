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
  return { ...actual, authClient: { ...actual.authClient, logout: vi.fn() } };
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
const avatar = () => host.querySelector<HTMLButtonElement>(".family-bar-account")!;
const menu = () => host.querySelector<HTMLElement>(".account-menu-panel");
async function click(node: HTMLElement) {
  await act(async () => node.click());
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.mocked(authClient.logout).mockReset().mockResolvedValue(undefined);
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
  expect(host.querySelector(".account-menu a")).toBeNull();
  // The portrait, then one decorative caret: no generic account icon.
  expect(Array.from(avatar().children, child => child.getAttribute("class") || child.tagName)).toEqual([
    "family-account-portrait",
    "svg"
  ]);
  expect(avatar().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  expect(avatar().getAttribute("aria-expanded")).toBe("false");
  await click(avatar());
  expect(host.querySelector("output")?.textContent).toBe("/projects");
  expect(avatar().getAttribute("aria-controls")).toBe(menu()?.id);
  expect(menu()?.querySelector(".account-menu-identity")?.textContent).toContain(
    "Avery Studio@averyView Profile"
  );
  // Family Cue #02: ordered Switch product group directly below identity
  const switchLabels = [...menu()!.querySelectorAll(".family-switch-item strong")].map(
    node => node.textContent
  );
  expect(switchLabels).toEqual(["Foundry", "Alloy", "Glint", "Glint Studio"]);
  expect(menu()?.querySelector('.family-switch-item[aria-current="page"] strong')?.textContent).toBe(
    "Foundry"
  );
  // Family Cue #04: single account ownership line
  expect(menu()?.querySelector(".family-ownership-line")?.textContent).toContain(
    "One account across Foundry, Alloy, Glint & Amity AI"
  );
  expect(
    [...menu()!.querySelectorAll("a:not(.family-switch-item):not(.family-ownership-line a)")].map(
      link => [
        link.querySelector(".account-menu-identity-copy")?.textContent || link.textContent,
        link.getAttribute("href")
      ]
    )
  ).toEqual([
    ["Avery Studio@averyView Profile", "/people/member"],
    ["Workspace", "/workspace"],
    ["My Store", "/workspace/store"],
    ["Bookmarks", "/workspace/saved"],
    ["My Files", "/workspace/files"],
    ["Your Library", "/workspace/library"],
    ["Analytics", "/workspace/analytics"],
    ["Billing & Usage", "/workspace/billing"],
    ["Profile & Account", "/workspace/settings"],
    ["Help & Docs", "/help"]
  ]);
  expect(menu()?.querySelector('[href="/workspace/notifications/preferences"]')).toBeNull();
  // Feedback is in the account menu in every app.
  expect(menu()?.querySelector(".account-menu-group button")?.textContent).toBe("Send Feedback");
});

it.each([
  "/people/member",
  "/workspace",
  "/workspace/store",
  "/workspace/saved",
  "/workspace/files",
  "/workspace/library",
  "/workspace/analytics",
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
  expect(host.querySelectorAll(".account-menu a")).toHaveLength(0);
});

it("signs out once, blocks duplicate submission and reports failure before retry", async () => {
  let reject!: (error: Error) => void;
  const operation = authClient.logout;
  vi.mocked(operation).mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      })
  );
  await render();
  await click(avatar());
  const buttons = [...menu()!.querySelectorAll<HTMLButtonElement>(".account-menu-sign-out button")];
  await act(async () => {
    buttons[0].click();
    buttons[0].click();
  });
  expect(operation).toHaveBeenCalledTimes(1);
  expect(buttons).toHaveLength(1);
  expect(buttons.every(button => button.disabled)).toBe(true);
  expect(menu()?.querySelector('[role="status"]')?.textContent).toContain("Signing out");
  await act(async () => reject(new Error("Sign-out could not complete. Retry.")));
  expect(host.querySelector("output")?.textContent).toBe("/projects");
  expect(menu()?.querySelector('[role="alert"]')?.textContent).toContain(
    "Sign-out could not complete. Retry."
  );
  expect(buttons.every(button => !button.disabled)).toBe(true);
  await click(buttons[0]);
  expect(operation).toHaveBeenCalledTimes(2);
  expect(host.querySelector("output")?.textContent).toBe("/sign-in?app=foundry");
  expect(menu()).toBeNull();
});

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
  expect(menu()?.querySelector(".account-menu-identity")?.getAttribute("href")).toBe(
    "/people/other"
  );
  app = { ...app, data: { ...app.data, session: { profileId: null } } };
  await render();
  expect(menu()).toBeNull();
  expect(host.textContent).toContain("Sign In");
  expect(host.textContent).not.toContain("Other Member");
});
