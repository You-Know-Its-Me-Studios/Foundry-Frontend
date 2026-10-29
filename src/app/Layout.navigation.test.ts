// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  person: { id: "member", name: "Test Member", avatar: "", moderator: false },
}));
vi.mock("./state", () => ({
  usePerson: () => state.person,
  useApp: () => ({
    data: {
      projects: [],
      roles: [],
      profiles: [],
      notifications: [],
      session: { profileId: state.person.id },
    },
    appLoading: false,
    workspace: { areas: [], stores: [] },
    services: {},
  }),
}));
vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
import { Layout } from "./Layout";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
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
            { element: createElement(Layout) },
            createElement(Route, {
              path: "*",
              element: createElement(
                "button",
                { id: "page-action" },
                "Page action",
              ),
            }),
          ),
        ),
      ),
    ),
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
  expect(document.activeElement).toBe(
    container.querySelector(".primary-navigation a"),
  );
  expect(
    container.querySelector("#app-navigation")?.getAttribute("data-open"),
  ).toBe("true");
  await act(async () =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
});

it("closes public navigation after a destination change and keeps the active destination", async () => {
  await mount();
  const trigger = button('[aria-controls="app-navigation"]');
  await click(trigger);
  await click(
    container.querySelector<HTMLAnchorElement>(
      '.secondary-navigation a[href="/pricing"]',
    )!,
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(
    container
      .querySelector('.secondary-navigation a[href="/pricing"]')
      ?.getAttribute("aria-current"),
  ).toBe("page");
});

it("retains a first-time editor's contextual activity and closes its disclosure with focus restored", async () => {
  await mount();
  const trigger = button('[aria-controls="workspace-navigation-links"]');
  expect(trigger.textContent).toContain("Your Content");
  expect(
    container
      .querySelector('#workspace-navigation-links a[href="/workspace/creator"]')
      ?.getAttribute("aria-current"),
  ).toBe("page");
  expect(
    container.querySelector(
      '#workspace-navigation-links a[href="/workspace/storefront"]',
    ),
  ).toBeNull();
  await click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  await act(async () =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
});

it("opens account tools while closing public navigation and follows the existing settings route", async () => {
  await mount();
  const navigation = button('[aria-controls="app-navigation"]'),
    account = button('[aria-controls="account-options"]');
  await click(navigation);
  await click(account);
  expect(navigation.getAttribute("aria-expanded")).toBe("false");
  expect(account.getAttribute("aria-expanded")).toBe("true");
  expect(
    container.querySelector('#account-options a[href="/workspace"]'),
  ).not.toBeNull();
  await click(
    container.querySelector<HTMLAnchorElement>(
      '#account-options a[href="/workspace/settings"]',
    )!,
  );
  expect(account.getAttribute("aria-expanded")).toBe("false");
  expect(
    container
      .querySelector(
        '#workspace-navigation-links a[href="/workspace/settings"]',
      )
      ?.getAttribute("aria-current"),
  ).toBe("page");
});

it("dismisses the public disclosure when keyboard focus leaves the header", async () => {
  await mount();
  const trigger = button('[aria-controls="app-navigation"]');
  await click(trigger);
  await act(async () => button("#page-action").focus());
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});
