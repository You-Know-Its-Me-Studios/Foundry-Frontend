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
  people: {} as any
}));
vi.mock("../app/state", async () => ({
  AppContext: (await import("react")).createContext(null),
  useApp: () => mocks.app,
  usePerson: () => mocks.app.person,
  useTask: () => ({})
}));
vi.mock("../app/data", async () => ({
  RouteDataContext: (await import("react")).createContext(null),
  useRouteData: () => mocks.route,
  RelatedData: ({ children }: any) => children
}));
vi.mock("../app/expansion", () => ({ useExpansion: () => mocks.people }));
vi.mock("../onboarding/NextSteps", () => ({ NextSteps: () => null }));
vi.mock("../home/HomeHero", () => ({
  HomeHero: ({ start }: { start: string }) =>
    createElement(
      "section",
      {},
      createElement("h1", {}, homeCopy.headline),
      createElement("a", { href: start }, "Start a Project")
    )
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
  recruitment: "interest"
};
function Location() {
  const location = useLocation();
  return createElement("output", { "data-location": true }, location.pathname + location.search);
}
async function render() {
  await act(() =>
    root.render(createElement(MemoryRouter, {}, createElement(Home), createElement(Location)))
  );
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app = {
    data: {
      session: { profileId: null },
      blockedPeople: [{ id: "blocked" }],
      projects: [],
      roles: [
        {
          id: "role",
          projectId: "public-project",
          title: "Environment Artist",
          status: "open",
          seats: 1,
          skills: ["Blender", "Lighting"],
          terms: { hours: 10, weeklyCommitment: { min: 5, max: 10, flexible: false } }
        }
      ],
      profiles: [],
      applications: [],
      memberships: [],
      expressionsOfInterest: [],
      invitations: [],
      offers: []
    },
    account: null
  };
  mocks.route = { loading: false, error: undefined, refresh: vi.fn(), counts: {} };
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
    { ...project, demo: true }
  ];
  await render();
  const spotlight = container.querySelector(".project-spotlight-card")!;
  expect(spotlight.textContent).toContain("Public Project");
  expect(spotlight.textContent).toContain("Demo");
  expect(container.textContent).not.toMatch(/Hidden|Private|Blocked/);
  expect(container.querySelectorAll(".project-spotlight-card")).toHaveLength(1);
  // A single eligible project needs no carousel controls.
  expect(container.querySelector(".carousel-controls")).toBeNull();
});

it("shows the project's own recruitment facts and omits details it does not supply", async () => {
  mocks.app.data.projects = [
    { ...project, recruitment: "active", stage: "prototype", recruitmentType: "fixed" }
  ];
  await render();
  const card = container.querySelector(".project-spotlight-card")!;
  const facts = Object.fromEntries(
    [...card.querySelectorAll(".project-spotlight-facts > div")].map(row => [
      row.querySelector("dt")!.textContent,
      row.querySelector("dd")!.textContent
    ])
  );
  expect(facts).toMatchObject({
    Openings: "1 Open Role",
    Roles: "Environment Artist",
    Skills: "Blender · Lighting",
    Commitment: "5–10 Hours / Week"
  });
  expect(facts.Stage).toBeTruthy();
  expect(
    card.querySelector('a[href="/projects/public-project"].project-spotlight-action')?.textContent
  ).toBe("View Project Details");
  mocks.app.data.roles = [
    {
      id: "role",
      projectId: "public-project",
      title: "Environment Artist",
      status: "open",
      seats: 1,
      skills: [],
      terms: { hours: 0 }
    }
  ];
  await render();
  const sparse = Object.fromEntries(
    [...container.querySelectorAll(".project-spotlight-facts > div")].map(row => [
      row.querySelector("dt")!.textContent,
      row.querySelector("dd")!.textContent
    ])
  );
  expect(sparse).not.toHaveProperty("Skills");
  expect(sparse).not.toHaveProperty("Commitment");
});

it("moves between projects only when asked, by buttons, positions or arrow keys", async () => {
  vi.useFakeTimers();
  mocks.app.data.projects = ["first", "second", "third"].map(id => ({
    ...project,
    id,
    name: `Project ${id}`
  }));
  mocks.app.data.roles = ["first", "second", "third"].map(id => ({
    id: `${id}-role`,
    projectId: id,
    title: "Designer",
    status: "open",
    seats: 1,
    skills: [],
    terms: { hours: 0 }
  }));
  await render();
  const name = () => container.querySelector(".project-spotlight-card h2")?.textContent;
  const button = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
  expect(
    container.querySelector('[aria-roledescription="carousel"]')?.getAttribute("aria-label")
  ).toBe("Projects Recruiting Now");
  expect(name()).toBe("Project first");
  expect(container.querySelector(".carousel-status")?.textContent).toBe("1 of 3");
  expect(button("Previous Project").disabled).toBe(true);
  // No autoplay: time passing changes nothing.
  await act(async () => {
    vi.advanceTimersByTime(10_000);
  });
  expect(name()).toBe("Project first");
  await act(async () => button("Next Project").click());
  expect(name()).toBe("Project second");
  expect(
    container.querySelector('[aria-roledescription="slide"]')?.getAttribute("aria-label")
  ).toBe("Project 2 of 3");
  expect(button("Project 2 of 3").getAttribute("aria-current")).toBe("true");
  await act(async () => button("Project 3 of 3").click());
  expect(name()).toBe("Project third");
  expect(button("Next Project").disabled).toBe(true);
  const region = container.querySelector('[aria-roledescription="carousel"]')!;
  await act(async () => {
    region.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  });
  expect(name()).toBe("Project second");
  vi.useRealTimers();
});

it("preserves the project destination through registration and MFA", async () => {
  await render();
  expect(
    container.querySelector('a[href="/register?app=foundry&next=%2Fprojects%2Fnew"]')
  ).not.toBeNull();
  mocks.app.person = { id: "member" };
  mocks.app.mfaChallenge = { pending: true };
  await render();
  expect(
    container.querySelector('a[href="/sign-in/mfa?app=foundry&next=%2Fprojects%2Fnew"]')
  ).not.toBeNull();
  mocks.app.mfaChallenge = undefined;
  await render();
  expect(container.querySelector('a[href="/projects/new"]')).not.toBeNull();
});

it("keeps the homepage usable while the project request loads or fails", async () => {
  mocks.route.loading = true;
  await render();
  expect(container.querySelector('[role="status"]')?.textContent).toContain("Loading Projects");
  mocks.route.loading = false;
  mocks.route.error = new Error("Projects unavailable.");
  await render();
  expect(container.querySelector("h1")?.textContent).toBe(homeCopy.headline);
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("Projects unavailable.");
  await act(() =>
    Array.from(container.querySelectorAll("button"))
      .find(button => button.textContent?.includes("Retry Projects"))!
      .click()
  );
  expect(mocks.route.refresh).toHaveBeenCalledOnce();
  mocks.route.error = undefined;
  mocks.app.data.projects = [project];
  await render();
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('a[href="/projects/public-project"]')).not.toBeNull();
});

it("removes failed project artwork while retaining its real destination", async () => {
  mocks.app.data.projects = [{ ...project, cover: "/media/project.webp", preview: "image" }];
  await render();
  await act(() =>
    container.querySelector(".project-spotlight-card img")!.dispatchEvent(new Event("error"))
  );
  expect(container.querySelector(".project-spotlight-card .browse-media img")).toBeNull();
  expect(container.querySelector('a[href="/projects/public-project"]')).not.toBeNull();
});

it("keeps project search and its encoded query", async () => {
  await render();
  const field = container.querySelector<HTMLInputElement>("#foundry-project-search")!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      field,
      "shader & tools"
    );
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(() => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(container.querySelector("[data-location]")?.textContent).toBe(
    "/projects?search=shader+%26+tools"
  );
});

it("does not confuse spotlight owner data with the homepage people request", async () => {
  mocks.app.data.profiles = [
    { id: "spotlight-owner", name: "Spotlight Owner", visibility: "public" }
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
    "People could not be loaded"
  );
  await act(() => section().querySelector<HTMLButtonElement>("button")!.click());
  expect(mocks.people.refresh).toHaveBeenCalledOnce();
  mocks.people.error = undefined;
  mocks.people.data = { items: [], total: 0 };
  await render();
  expect(section().textContent).toContain("No public profiles");
});

it("keeps the actual server people markup identical to the initial client state", async () => {
  const server = document.createElement("div");
  server.innerHTML = renderToString(createElement(MemoryRouter, {}, createElement(HomeDocument, {
    snapshot: { version: 1, location: "/", data: mocks.app.data, resources: [] },
    apiBase: "https://api.joinfoundry.xyz/api"
  })));
  await render();
  // The loading artwork's clip-path ids come from useId, which differs between a
  // server render and a fresh (non-hydrating) client root; hydration reuses them.
  // The DOM and the server also serialize inline styles with different spacing.
  const markup = (html?: string) =>
    html
      ?.replace(/(flh-|foundry-rock-)[A-Za-z0-9_]+/g, "$1id")
      .replace(
        /style="([^"]*)"/g,
        (_, style: string) => `style="${style.replace(/\s+/g, "").replace(/;$/, "")}"`
      );
  expect(markup(container.querySelector(".foundry-home-people")?.innerHTML)).toBe(
    markup(server.querySelector(".foundry-home-people")?.innerHTML)
  );
  expect(container.querySelector(".foundry-home-people [role=status]")?.textContent).toBe(
    "Loading People…"
  );
});
