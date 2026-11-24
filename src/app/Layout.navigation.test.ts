// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext, NotificationSummaryContext, WorkspaceSummaryContext, type AppState } from "./state";
import type { WorkspaceSummary } from "../services/workspace";
import { PageResourceCache } from "./resources";
import type { ViewData } from "../domain/models";

vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
vi.mock("../alloy/access", async importOriginal => ({
  ...(await importOriginal<typeof import("../alloy/access")>()),
  useAlloyAccess: () => ({
    data: { full: true, active: false },
    enabled: true,
    refresh: async () => {}
  })
}));
import { Layout } from "./Layout";

let root: Root, container: HTMLDivElement, app: AppState, workspace: WorkspaceSummary;
beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: Promise.resolve() }
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const person = { id: "member", name: "Test Member", avatar: "", moderator: false };
  const collections = Object.fromEntries(
    [
      "projects",
      "roles",
      "applications",
      "expressionsOfInterest",
      "savedSearches",
      "invitations",
      "offers",
      "memberships",
      "updates",
      "milestones",
      "saved",
      "notifications",
      "media",
      "reports",
      "blockedPeople"
    ].map(key => [key, []])
  );
  const data = {
    ...collections,
    profiles: [person],
    schemaVersion: 6,
    revision: 1,

    session: { profileId: person.id }
  } as unknown as ViewData;
  const resources = new PageResourceCache();
  workspace = {
    profileId: person.id,
    areas: [],
    stores: [],
    ownedProjectIds: [],
    attention: [],
    counts: { projects: 0, resources: 0, sessions: 0, feedback: 0, submissions: 0, orders: 0 }
  };
  resources.get("workspace-navigation").set(() => workspace);
  resources
    .get('data:profile-edit:{"page":1,"pageSize":20,"collection":"profile"}')
    .set(() => ({ ...data, pages: {} }));
  app = {
    application: "foundry",
    resources,
    providers: [],
    data,
    appLoading: false,
    account: null,
    services: {} as AppState["services"],
    refresh: async () => {},
    refreshAccount: async () => {},
    refreshNotifications: async () => {},
    act: async task => task(),
    toast: () => {}
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  app.resources.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function mount(path = "/workspace/editor/resources/new") {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(
          Routes,
          {},
          createElement(
            Route,
            { element: createElement(AppContext.Provider, { value: app }, createElement(NotificationSummaryContext.Provider, { value: { refreshNotificationSummary: async () => {} } }, createElement(WorkspaceSummaryContext.Provider, { value: { workspace, workspaceLoading: false } }, createElement(Layout)))) },
            createElement(Route, {
              path: "*",
              element: createElement("button", { id: "page-action" }, "Page action")
            })
          )
        )
      )
    )
  );
}
function button(selector: string) {
  return container.querySelector<HTMLButtonElement>(selector)!;
}
async function click(node: HTMLElement) {
  await act(async () => {
    node.focus();
    node.click();
  });
}

it("closes the public navigation on Escape and returns focus to its trigger", async () => {
  await mount();
  const trigger = button('[aria-controls="app-navigation"]');
  await click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(container.querySelector(".primary-navigation a"));
  expect(container.querySelector("#app-navigation")?.getAttribute("data-open")).toBe("true");
  await act(async () =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
});

it("closes public navigation after a destination change and keeps the active destination", async () => {
  await mount();
  const trigger = button('[aria-controls="app-navigation"]');
  await click(trigger);
  await click(
    container.querySelector<HTMLAnchorElement>('.secondary-navigation a[href="/pricing"]')!
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(
    container
      .querySelector('.secondary-navigation a[href="/pricing"]')
      ?.getAttribute("aria-current")
  ).toBe("page");
});

it("retains a first-time editor's contextual activity and closes its disclosure with focus restored", async () => {
  await mount();
  const trigger = button('[aria-controls="workspace-navigation-links"]');
  expect(trigger.textContent).toContain("Your Content");
  expect(
    container
      .querySelector('#workspace-navigation-links a[href="/workspace/creator"]')
      ?.getAttribute("aria-current")
  ).toBe("page");
  expect(
    container.querySelector('#workspace-navigation-links a[href="/workspace/storefront"]')
  ).toBeNull();
  await click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  await act(async () =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
});

it("opens account tools while closing public navigation and follows the existing settings route", async () => {
  await mount();
  const navigation = button('[aria-controls="app-navigation"]'),
    account = button(".account-avatar-button");
  await click(navigation);
  await click(account);
  expect(navigation.getAttribute("aria-expanded")).toBe("false");
  expect(account.getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector('.header-account-menu a[href="/workspace"]')).not.toBeNull();
  await click(
    container.querySelector<HTMLAnchorElement>(
      '.header-account-menu a[href="/workspace/settings"]'
    )!
  );
  expect(account.getAttribute("aria-expanded")).toBe("false");
  expect(
    container
      .querySelector('#workspace-navigation-links a[href="/workspace/settings"]')
      ?.getAttribute("aria-current")
  ).toBe("page");
});

it("dismisses the public disclosure when keyboard focus leaves the header", async () => {
  await mount();
  const trigger = button('[aria-controls="app-navigation"]');
  await click(trigger);
  await act(async () => button("#page-action").focus());
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});
