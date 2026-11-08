// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { HomeDocument } from "../../worker/HomeDocument";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { homeCopy } from "../home/content";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  route: {} as any,
  people: {} as any,
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => mocks.app.person,
  useTask: () => ({}),
}));
vi.mock("../app/data", () => ({
  useRouteData: () => mocks.route,
  RelatedData: ({ children }: any) => children,
}));
vi.mock("../app/expansion", () => ({ useExpansion: () => mocks.people }));
vi.mock("../onboarding/NextSteps", () => ({ NextSteps: () => null }));
vi.mock("../home/HomeHero", () => ({
  HomeHero: ({ start }: { start: string }) =>
    createElement(
      "section",
      {},
      createElement("h1", {}, homeCopy.headline),
      createElement("a", { href: start }, "Start a Project"),
    ),
}));
import { Home } from "./Home";

let root: Root, container: HTMLDivElement;
const project = {
  id: "public-project",
  ownerId: "owner",
  name: "Public Project",
  tagline: "A real project",
  status: "published",
  visibility: "public",
  recruitment: "interest",
};
function Location() {
  const location = useLocation();
  return createElement(
    "output",
    { "data-location": true },
    location.pathname + location.search,
  );
}
async function render() {
  await act(() =>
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
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app = {
    data: {
      session: { profileId: null },
      blockedPeople: [{ id: "blocked" }],
      projects: [],
      roles: [{ id: "role", projectId: "public-project", title: "Environment Artist", status: "open", seats: 1 }],
      profiles: [],
    },
  };
  mocks.route = { loading: false, error: undefined, refresh: vi.fn() };
  mocks.people = { data: undefined, error: undefined, refresh: vi.fn() };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});

it("shows only eligible public work and retains demo labeling", async () => {
  mocks.app.data.projects = [
    { ...project, id: "hidden", name: "Hidden", hidden: true },
    { ...project, id: "private", name: "Private", visibility: "private" },
    { ...project, id: "blocked", name: "Blocked", ownerId: "blocked" },
    { ...project, demo: true },
  ];
  await render();
  const spotlight = container.querySelector(".foundry-project-spotlight")!;
  expect(spotlight.textContent).toContain("Public Project");
  expect(spotlight.textContent).toContain("Demo");
  expect(spotlight.textContent).not.toMatch(/Hidden|Private|Blocked/);
  expect(container.querySelectorAll(".foundry-project-spotlight")).toHaveLength(
    1,
  );
});

it("preserves the project destination through registration and MFA", async () => {
  await render();
  expect(
    container.querySelector(
      'a[href="/register?app=foundry&next=%2Fprojects%2Fnew"]',
    ),
  ).not.toBeNull();
  mocks.app.person = { id: "member" };
  mocks.app.mfaChallenge = { pending: true };
  await render();
  expect(
    container.querySelector(
      'a[href="/sign-in/mfa?app=foundry&next=%2Fprojects%2Fnew"]',
    ),
  ).not.toBeNull();
  mocks.app.mfaChallenge = undefined;
  await render();
  expect(container.querySelector('a[href="/projects/new"]')).not.toBeNull();
});

it("keeps the homepage usable while the project request loads or fails", async () => {
  mocks.route.loading = true;
  await render();
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    "Loading Projects",
  );
  mocks.route.loading = false;
  mocks.route.error = new Error("Projects unavailable.");
  await render();
  expect(container.querySelector("h1")?.textContent).toBe(homeCopy.headline);
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Projects unavailable.",
  );
  await act(() =>
    Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Retry Projects"))!
      .click(),
  );
  expect(mocks.route.refresh).toHaveBeenCalledOnce();
  mocks.route.error = undefined;
  mocks.app.data.projects = [project];
  await render();
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(
    container.querySelector('a[href="/projects/public-project"]'),
  ).not.toBeNull();
});

it("removes failed project artwork while retaining its real destination", async () => {
  mocks.app.data.projects = [
    { ...project, cover: "/media/project.webp", preview: "image" },
  ];
  await render();
  await act(() =>
    container
      .querySelector(".foundry-project-spotlight img")!
      .dispatchEvent(new Event("error")),
  );
  expect(container.querySelector(".foundry-project-image img")).toBeNull();
  expect(container.querySelector(".foundry-project-image")?.textContent).toContain("Public Project");
  expect(
    container.querySelector('a[href="/projects/public-project"]'),
  ).not.toBeNull();
});

it("keeps project search and its encoded query", async () => {
  await render();
  const field = container.querySelector<HTMLInputElement>(
    "#foundry-project-search",
  )!;
  await act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(field, "shader & tools");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(() => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(container.querySelector("[data-location]")?.textContent).toBe(
    "/projects?search=shader+%26+tools",
  );
});

it("does not confuse spotlight owner data with the homepage people request", async () => {
  mocks.app.data.profiles = [
    { id: "spotlight-owner", name: "Spotlight Owner", visibility: "public" },
  ];
  await render();
  const section = () => container.querySelector(".foundry-home-people")!;
  expect(section().textContent).toContain("Loading People");
  expect(section().textContent).not.toContain("Spotlight Owner");
  mocks.people.data = { items: [], total: 0 };
  await render();
  expect(section().textContent).toContain("No public profiles to display");
  mocks.people.error = new Error("People request failed");
  await render();
  expect(section().querySelector('[role="alert"]')?.textContent).toContain(
    "People could not be loaded",
  );
  await act(() =>
    section().querySelector<HTMLButtonElement>("button")!.click(),
  );
  expect(mocks.people.refresh).toHaveBeenCalledOnce();
  mocks.people.error = undefined;
  mocks.people.data = { items: [], total: 0 };
  await render();
  expect(section().textContent).toContain("No public profiles");
});

it("keeps the actual server people markup identical to the initial client state", async () => {
  const server = document.createElement("div");
  server.innerHTML = renderToString(createElement(MemoryRouter, {}, createElement(HomeDocument)));
  await render();
  expect(container.querySelector(".foundry-home-people")?.innerHTML).toBe(server.querySelector(".foundry-home-people")?.innerHTML);
  expect(container.querySelector(".foundry-home-people [role=status]")?.textContent).toBe("Loading People…");
});
