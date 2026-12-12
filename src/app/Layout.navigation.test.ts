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
import { Layout } from "./Layout";
import { setRailCollapsed, setRailTheater } from "../components/shell/railState";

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
  setRailTheater(false);
  setRailCollapsed(false);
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

it("collapses the rail to its strip of icons and remembers the choice on <html>", async () => {
  await mount();
  const toggle = button(".app-rail-collapse");
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  await click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(document.documentElement.getAttribute("data-rail")).toBe("collapsed");
  expect(localStorage.getItem("foundry-rail")).toBe("collapsed");
  await click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(document.documentElement.hasAttribute("data-rail")).toBe(false);

  // Top bar toggle also collapses/expands and exits theater mode cleanly.
  const topToggle = button(".family-bar-rail-toggle");
  await act(async () => setRailTheater(true));
  expect(document.documentElement.getAttribute("data-rail-theater")).toBe("true");
  await click(topToggle);
  expect(document.documentElement.hasAttribute("data-rail-theater")).toBe(false);
});

it("retains a first-time editor's contextual activity without exposing unrelated management areas", async () => {
  await mount();
  const link = container.querySelector('.app-rail a[href="/workspace/store"]');
  expect(link?.textContent).toContain("My Store");
  expect(link?.getAttribute("aria-current")).toBe("true");
  expect(container.querySelector('.app-rail a[href="/workspace/storefront"]')).toBeNull();
});

it("opens slim account tools from the portrait and follows the existing settings route", async () => {
  await mount();
  const account = button(".family-bar-account");
  await click(account);
  expect(account.getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector('.account-menu-panel a[href="/workspace/billing"]')).not.toBeNull();
  expect(container.querySelector('.account-menu-panel a[href="/workspace"]')).toBeNull();
  await click(
    container.querySelector<HTMLAnchorElement>('.account-menu-panel a[href="/workspace/settings"]')!
  );
  expect(account.getAttribute("aria-expanded")).toBe("false");
  expect(
    container.querySelector('.app-rail a[href="/workspace/settings"]')?.getAttribute("aria-current")
  ).toBe("page");
});
