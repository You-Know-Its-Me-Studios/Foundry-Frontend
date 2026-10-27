// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  app: {} as any,
  states: {} as Record<string, any>,
  loaders: {} as Record<string, () => Promise<unknown>>,
  list: vi.fn(),
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => undefined,
  useTask: () => ({}),
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string, loader: () => Promise<unknown>) => {
    mocks.loaders[key] = loader;
    return mocks.states[key];
  },
  expansionServices: { community: { list: mocks.list } },
}));
vi.mock("../components/News", () => ({
  HomeNews: () => createElement("section", { "data-news": true }, "News"),
}));
import { Home } from "./Home";

let root: Root, container: HTMLDivElement;
const successful = (items: unknown[] = []) => ({
  data: { items },
  loading: false,
  error: undefined,
  refresh: vi.fn(),
});
const project = {
  id: "isolated-project",
  ownerId: "project-owner",
  name: "Isolated Project",
  tagline: "A test project",
  status: "published",
  visibility: "public",
  recruitment: "active",
};
const person = {
  id: "isolated-person",
  name: "Isolated Member",
  visibility: "public",
  availability: "open",
  headline: "Game Developer",
};
const resource = {
  id: "isolated-resource",
  title: "Plan a Small First Contribution",
  kind: "guide",
  access: "free",
};
function populatePrimary() {
  mocks.app.data.projects = [project];
  mocks.app.data.roles = [
    {
      id: "isolated-role",
      projectId: project.id,
      title: "Level Designer",
      description: "Build a small level",
      status: "open",
    },
  ];
  mocks.app.data.profiles = [person];
}
function Location() {
  const location = useLocation();
  return createElement(
    "output",
    { "data-location": true },
    location.pathname + location.search,
  );
}
async function render() {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        {},
        createElement(Home),
        createElement(Location),
      ),
    );
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app = {
    data: {
      session: { profileId: null },
      blockedPeople: [],
      projects: [],
      roles: [],
      profiles: [],
    },
  };
  mocks.states = {
    "home-resources": successful(),
    "home-sessions": successful(),
    "home-marketplace": successful(),
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
describe("Homepage Content Composition", () => {
  it("consolidates confirmed empty areas into one invitation without retaining blank sections or an aside", async () => {
    await render();
    expect(container.querySelectorAll(".home-invitation")).toHaveLength(1);
    expect(container.querySelectorAll(".home-invitation a")).toHaveLength(1);
    expect(
      container.querySelector(".home-invitation a")?.getAttribute("href"),
    ).toBe("/projects/new");
    expect(container.querySelector("aside")).toBeNull();
    expect(container.querySelectorAll(".home-section")).toHaveLength(1);
    expect(container.querySelector("[data-news]")).not.toBeNull();
    expect(container.querySelector(".home-search")).not.toBeNull();
    expect(container.textContent).not.toMatch(
      /No projects|No products|No public profiles|No upcoming/,
    );
  });
  it("keeps practical learning while replacing the other empty sections with a single invitation", async () => {
    mocks.states["home-resources"] = successful([resource]);
    await render();
    expect(container.querySelectorAll(".home-invitation")).toHaveLength(1);
    expect(container.querySelector(".home-resources")?.textContent).toContain(
      resource.title,
    );
    expect(container.querySelector(".home-collaborators")).toBeNull();
    expect(container.querySelector(".home-sessions")).toBeNull();
    expect(container.querySelector(".home-marketplace")).toBeNull();
    await mocks.loaders["home-resources"]();
    expect(mocks.list).toHaveBeenCalledWith("resources", {
      scope: "directory",
      placement: "home",
      pageSize: 2,
    });
  });
  it("does not turn pending requests or failed primary refreshes into empty invitations", async () => {
    populatePrimary();
    for (const key of Object.keys(mocks.states))
      mocks.states[key] = {
        loading: true,
        data: { items: [] },
        refresh: vi.fn(),
      };
    await render();
    expect(container.querySelector(".home-invitation")).toBeNull();
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(3);
    mocks.app.data.projects = [];
    mocks.app.data.profiles = [];
    mocks.app.loadError = "Refresh failed";
    await render();
    expect(container.querySelector(".home-invitation")).toBeNull();
  });
  it("keeps failed sections and working retry controls, excluding failed stale-empty responses from empty detection", async () => {
    populatePrimary();
    for (const key of Object.keys(mocks.states))
      mocks.states[key] = {
        data: { items: [] },
        loading: false,
        error: new Error(`${key} request failed`),
        refresh: vi.fn(),
      };
    await render();
    expect(container.querySelector(".home-invitation")).toBeNull();
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(3);
    const buttons = Array.from(container.querySelectorAll("button")).filter(
      (button) => button.textContent === "Retry",
    );
    expect(buttons).toHaveLength(3);
    await act(async () => buttons.forEach((button) => button.click()));
    for (const state of Object.values(mocks.states))
      expect(state.refresh).toHaveBeenCalledOnce();
  });
  it("renders real content links with a single directory destination per populated section", async () => {
    populatePrimary();
    mocks.states["home-resources"] = successful([resource]);
    mocks.states["home-sessions"] = successful([
      {
        id: "isolated-session",
        title: "Build a Small Game",
        kind: "workshop",
        startsAt: "2030-01-01T14:00:00Z",
        price: { amount: 0, currency: "usd" },
      },
    ]);
    mocks.states["home-marketplace"] = successful([
      {
        id: "isolated-product",
        title: "Isolated Product",
        category: "tools-utilities",
        previews: [],
        licenses: [],
        pricing: "free",
        platforms: ["Web"],
        releaseState: "finished",
      },
    ]);
    await render();
    const home = container.querySelector(".home-page")!;
    const ordered = Array.from(home.children);
    expect(ordered[0]).toBe(container.querySelector(".home-welcome"));
    expect(ordered[1]).toBe(container.querySelector("[data-news]"));
    expect(ordered[2].querySelector("#home-project-heading")).not.toBeNull();
    expect(ordered[3]).toBe(container.querySelector(".home-collaborators"));
    expect(ordered[4]).toBe(container.querySelector(".home-resources"));
    expect(ordered[5]).toBe(container.querySelector(".home-sessions"));
    expect(ordered[6]).toBe(container.querySelector(".home-marketplace"));
    expect(container.querySelector("aside")).toBeNull();
    expect(container.querySelector(".home-invitation")).toBeNull();
    for (const path of [
      "/projects",
      "/people",
      "/learning",
      "/learning/sessions",
      "/marketplace",
    ])
      expect(container.querySelectorAll(`a[href="${path}"]`)).toHaveLength(1);
    for (const path of [
      "/projects/isolated-project",
      "/projects/isolated-project/roles/isolated-role",
      "/people/isolated-person",
      "/learning/isolated-resource",
      "/learning/sessions/isolated-session",
      "/marketplace/products/isolated-product",
    ])
      expect(container.querySelector(`a[href="${path}"]`)).not.toBeNull();
  });
  it("retains real project search and its encoded query", async () => {
    await render();
    const field = container.querySelector<HTMLInputElement>(
      "#home-project-search",
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(field, "shader & tools");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () =>
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    expect(container.querySelector("[data-location]")?.textContent).toBe(
      "/projects?search=shader+%26+tools",
    );
  });
});
