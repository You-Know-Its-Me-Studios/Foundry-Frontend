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
const resource = {
  id: "isolated-resource",
  title: "Build a Small Browser Game",
  summary: "Create and test a playable prototype.",
  kind: "guide",
  access: "free",
};
function populateProjects() {
  mocks.app.data.projects = [
    { ...project, id: "hidden-project", name: "Hidden project", hidden: true },
    {
      ...project,
      id: "private-project",
      name: "Private project",
      visibility: "private",
    },
    {
      ...project,
      id: "blocked-project",
      name: "Blocked project",
      ownerId: "blocked",
    },
    project,
    { ...project, id: "second-project", name: "Second eligible project" },
  ];
  mocks.app.data.roles = mocks.app.data.projects.map((p: typeof project) => ({
    id: `${p.id}-role`,
    projectId: p.id,
    title: "Level Designer",
    status: "open",
  }));
  mocks.app.data.blockedPeople = [{ id: "blocked", name: "Blocked owner" }];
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
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        {},
        createElement(Home),
        createElement(Location),
      ),
    ),
  );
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
    appLoading: false,
    refresh: vi.fn(),
  };
  mocks.states = { "home-resources": successful() };
  mocks.loaders = {};
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("Homepage composition", () => {
  it("shows one eligible project and one start action, with editorial content and existing footer links", async () => {
    populateProjects();
    mocks.states["home-resources"] = successful([
      resource,
      { ...resource, id: "paid", title: "Paid resource", access: "paid" },
      { ...resource, id: "extra", title: "Extra resource" },
    ]);
    await render();
    const left = container.querySelector(".home-introduction")!;
    const right = container.querySelector(".home-editorial")!;
    expect(left.querySelector("h1")?.textContent).toBe("Make Games Build Software Find Your People");
    expect(left.querySelector(".home-welcome > p")?.textContent).toBe(
      "Find collaborators, share your work, and learn together.",
    );
    expect(left.querySelectorAll(".home-spotlight")).toHaveLength(1);
    expect(left.querySelector(".home-spotlight")?.textContent).toContain(
      project.name,
    );
    expect(left.textContent).not.toMatch(
      /Hidden project|Private project|Blocked project|Second eligible/,
    );
    expect(left.querySelectorAll('a[href="/projects/new"]')).toHaveLength(1);
    expect(left.querySelector("[data-news]")).toBeNull();
    expect(right.querySelector("[data-news]")).not.toBeNull();
    expect(right.querySelectorAll(".home-resource")).toHaveLength(2);
    expect(right.textContent).toContain("Guide · Free");
    expect(right.textContent).toContain("Guide · Paid");
    expect(container.querySelectorAll("footer")).toHaveLength(1);
    for (const path of ["/terms", "/privacy", "/help"])
      expect(right.querySelector(`footer a[href="${path}"]`)).not.toBeNull();
    expect(
      container.querySelector(
        ".home-collaborators, .home-sessions, .home-marketplace",
      ),
    ).toBeNull();
    expect(Object.keys(mocks.loaders)).toEqual(["home-resources"]);
    await mocks.loaders["home-resources"]();
    expect(mocks.list).toHaveBeenCalledWith("resources", {
      scope: "directory",
      placement: "home",
      pageSize: 2,
    });
  });
  it("keeps missing content truthful without placeholder images or duplicate invitations", async () => {
    await render();
    expect(container.querySelector("img, .home-spotlight")).toBeNull();
    expect(container.textContent).toContain(
      "Browse Projects",
    );
    expect(container.textContent).toContain(
      "No learning resources to show yet.",
    );
    expect(container.querySelectorAll(".home-invitation")).toHaveLength(1);
    expect(container.querySelector('a[href="/projects/new"]')).not.toBeNull();
    expect(container.querySelector('a[href="/projects"]')).not.toBeNull();
    expect(container.querySelector("[data-news]")).not.toBeNull();
  });
  it("shows loading instead of empty results and retains the search and start action", async () => {
    mocks.app.appLoading = true;
    mocks.states["home-resources"] = { ...successful(), loading: true };
    await render();
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(2);
    expect(container.textContent).not.toMatch(/No projects|No learning/);
    expect(container.querySelector(".home-search")).not.toBeNull();
    expect(container.querySelector('a[href="/projects/new"]')).not.toBeNull();
  });
  it("retries independent project and learning failures and renders recovered data", async () => {
    mocks.app.loadError = "Projects are unavailable.";
    mocks.states["home-resources"] = {
      ...successful(),
      error: new Error("Learning is unavailable."),
    };
    await render();
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(2);
    expect(container.textContent).not.toMatch(/No projects|No learning/);
    const buttons = Array.from(container.querySelectorAll("button"));
    await act(async () => {
      buttons
        .find((button) => button.textContent === "Retry Projects")!
        .click();
      buttons
        .find((button) => button.textContent === "Retry Learning")!
        .click();
    });
    expect(mocks.app.refresh).toHaveBeenCalledOnce();
    expect(mocks.states["home-resources"].refresh).toHaveBeenCalledOnce();
    mocks.app.loadError = undefined;
    populateProjects();
    mocks.states["home-resources"] = successful([resource]);
    await render();
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.querySelector(".home-spotlight")?.textContent).toContain(
      project.name,
    );
    expect(container.querySelector(".home-resource")?.textContent).toContain(
      resource.title,
    );
  });
  it("removes failed spotlight images while keeping the genuine project and its link", async () => {
    populateProjects();
    Object.assign(mocks.app.data.projects[3], {
      cover: "/media/isolated-project.webp",
      preview: "image",
    });
    await render();
    expect(
      container.querySelector(".home-spotlight img")?.getAttribute("src"),
    ).toBe("/media/isolated-project.webp");
    await act(async () =>
      container.querySelector("img")!.dispatchEvent(new Event("error")),
    );
    expect(container.querySelector(".home-spotlight-image")).toBeNull();
    expect(container.querySelector(".home-spotlight-with-image")).toBeNull();
    expect(
      container.querySelector(`a[href="/projects/${project.id}"]`),
    ).not.toBeNull();
    expect(container.querySelector(".home-spotlight")?.textContent).toContain(
      project.tagline,
    );
  });
  it("keeps real project search and its encoded query", async () => {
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
