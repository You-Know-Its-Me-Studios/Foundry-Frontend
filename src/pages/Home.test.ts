// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { HomeDocument } from "../../worker/HomeDocument";
import { loadAllPublicPages } from "../app/publicPages";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { homeCopy } from "../home/content";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  route: {} as any,
  people: {} as any,
  marketplace: {} as any,
  metrics: { data: undefined as any, error: false }
}));
vi.mock("../home/metrics", () => ({
  usePublicMetrics: () => mocks.metrics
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
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) =>
    key === "marketplace:home:preview" ? mocks.marketplace : mocks.people
}));
vi.mock("../home/HomeHero", () => ({
  HomeHero: ({ start }: { start: string }) =>
    createElement(
      "section",
      {},
      createElement("h1", {}, homeCopy.headline),
      createElement("a", { href: start }, "Start Building")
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
  mocks.marketplace = { data: undefined, error: undefined, refresh: vi.fn() };
  mocks.metrics = { data: undefined, error: false };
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
  expect(spotlight.textContent).toContain("Sample");
  expect(container.textContent).not.toMatch(/Hidden|Private|Blocked/);
  expect(container.querySelectorAll(".project-spotlight-card")).toHaveLength(1);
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

it("elevates the interactive AlloyShowcase in the hero and lists the spotlight and open roles below", async () => {
  const ids = ["first", "second", "third", "fourth", "fifth"];
  mocks.app.data.projects = ids.map(id => ({ ...project, id, name: `Project ${id}` }));
  mocks.app.data.saved = [];
  mocks.app.data.roles = ids.map(id => ({
    id: `${id}-role`,
    projectId: id,
    title: "Designer",
    status: "open",
    seats: 1,
    skills: [],
    terms: { hours: 0 },
    compensation: { kinds: [] }
  }));
  await render();
  const heroTabs = [...container.querySelectorAll(".front-lead .alloy-showcase [role='tab']")].map(
    tab => tab.textContent?.trim()
  );
  expect(heroTabs).toEqual(["Pulse", "Workbench", "Board"]);
  expect(container.querySelector(".front-lead-showcase")?.textContent).not.toContain(
    "Interactive preview"
  );
  expect(container.querySelector(".front-lead-showcase")?.textContent).not.toContain(
    "Zero sign-in"
  );
  const spotlight = container.querySelector(".front-spotlight-inline .project-spotlight-card");
  expect(spotlight?.querySelector("h2")?.textContent).toBe("Project first");
  const row = [...container.querySelectorAll(".front-role-index li")].map(item =>
    item.querySelector('a[href^="/projects/"]')?.getAttribute("href")
  );
  expect(row).toEqual([
    "/projects/first/roles/first-role",
    "/projects/second/roles/second-role",
    "/projects/third/roles/third-role",
    "/projects/fourth/roles/fourth-role",
    "/projects/fifth/roles/fifth-role"
  ]);
  expect(container.querySelectorAll(".project-spotlight-card")).toHaveLength(1);
  // The way to every project is with the project topics.
  expect(
    container.querySelector('.front-topics a[href="/projects"]')?.textContent
  ).toContain("All Projects");
});

it("keeps clear 4-pillar benefit copy below 25 items and swaps to numeric counts at 25 or more", async () => {
  mocks.metrics.data = {
    projects: 1,
    people: 24,
    products: 25,
    learning: 140,
    updatedAt: "2026-12-07T00:00:00Z"
  };
  await render();
  const doors = [...container.querySelectorAll(".front-today li")].map(item => item.textContent);
  expect(doors[0]).toContain("1. Build");
  expect(doors[0]).toContain("Define real roles");
  expect(doors[0]).not.toContain("1 project");
  expect(doors[1]).toContain("2. Test");
  expect(doors[1]).toContain("Merit-ranked");
  expect(doors[2]).toContain("3. Ship & Sell");
  expect(doors[2]).toContain("25 products");
  expect(doors[3]).toContain("4. Play");
  expect(doors[3]).toContain("Brotli-11");
});

it("renders built-in tools and live or honest Marketplace and Glint preview cards", async () => {
  mocks.marketplace.data = { items: [], total: 0, page: 1, pageSize: 3 };
  await render();
  expect(container.querySelector("#front-wedges-title")?.textContent).toBe("Built-in tools");
  expect(container.textContent).not.toContain("Try free in 60 seconds");
  expect(container.querySelector('.front-wedges a[href="/business-card"]')).not.toBeNull();
  expect(container.querySelector('.front-wedges a[href="/try/github-import"]')).not.toBeNull();
  expect(container.querySelector('.front-wedges a[href="/try/package-xray"]')).not.toBeNull();
  expect(container.querySelector('.front-wedges a[href="/mcp"]')?.textContent).toContain("Claude Code");
  expect(container.querySelector(".front-preview-card.is-marketplace .xray-badge")).not.toBeNull();
  expect(container.querySelector('.front-preview-card.is-marketplace a[href="/marketplace?pricing=free"]')).not.toBeNull();
  expect(container.querySelector('.front-preview-card.is-marketplace a[href="/try/package-xray"]')).not.toBeNull();
  expect(container.querySelector('.front-preview-card.is-glint a[href*="/jams"]')).not.toBeNull();
  expect(container.querySelector("#foundry-closing-heading")?.textContent).toBe("Built for people who ship.");
  expect(container.querySelector('.front-closing a[href="/about"]')?.textContent).toContain("Read Our Stance");
  // Never fabricate static sample product rows when the live catalog has 0 items.
  expect(container.textContent).not.toContain("Glint Cloud Save Kit");
  expect(container.querySelector(".front-preview-honest")?.textContent).toContain("SHA-256");

  mocks.marketplace.data = {
    items: [
      {
        id: "prod-live-1",
        title: "Real Pixel Shader Kit",
        state: "published",
        pricing: "free",
        category: "game-assets",
        licenses: []
      },
      {
        id: "prod-live-2",
        title: "Indie Audio Pack",
        state: "published",
        pricing: "fixed",
        category: "audio",
        licenses: [{ id: "lic-1", kind: "audio-commercial", price: 1200, minimum: 0 }]
      },
      {
        id: "prod-demo-skip",
        title: "Demo Fake Item",
        state: "published",
        demo: true,
        pricing: "free",
        category: "tools-utilities",
        licenses: []
      }
    ],
    total: 2,
    page: 1,
    pageSize: 3
  };
  await render();
  const marketLinks = [
    ...container.querySelectorAll('.front-preview-rows a[href^="/marketplace/products/"]')
  ];
  expect(marketLinks.map(a => a.getAttribute("href"))).toEqual([
    "/marketplace/products/prod-live-1",
    "/marketplace/products/prod-live-2"
  ]);
  expect(marketLinks[0].textContent).toContain("Real Pixel Shader Kit");
  expect(marketLinks[0].textContent).toContain("Free");
  expect(marketLinks[1].textContent).toContain("$12.00");
  expect(container.textContent).not.toContain("Demo Fake Item");
});

it("routes visitors to clean registration or MFA without forcing /projects/new", async () => {
  await render();
  expect(container.querySelector('a[href="/register?app=foundry"]')).not.toBeNull();
  expect(container.querySelector('a[href*="next=%2Fprojects%2Fnew"]')).toBeNull();
  mocks.app.person = { id: "member" };
  mocks.app.mfaChallenge = { pending: true };
  await render();
  expect(container.querySelector('a[href="/sign-in/mfa?app=foundry"]')).not.toBeNull();
  mocks.app.mfaChallenge = undefined;
  await render();
  expect(container.querySelector('a[href="/workspace"]')).not.toBeNull();
});

it("keeps the homepage usable while the project request loads or fails", async () => {
  mocks.route.loading = true;
  await render();
  expect(container.querySelector('.front-roles [role="status"]')?.textContent).toContain("Loading Open Roles");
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
  const section = () => container.querySelector(".front-people");
  expect(section()?.textContent).toContain("Loading People");
  expect(section()?.textContent).not.toContain("Spotlight Owner");
  mocks.people.data = { items: [], total: 0 };
  await render();
  expect(section()).toBeNull();
  mocks.people.error = new Error("People request failed");
  await render();
  expect(section()?.querySelector('[role="alert"]')?.textContent).toContain(
    "People could not be loaded"
  );
  await act(() => section()!.querySelector<HTMLButtonElement>("button")!.click());
  expect(mocks.people.refresh).toHaveBeenCalledOnce();
  mocks.people.error = undefined;
  mocks.people.data = { items: [], total: 0 };
  await render();
  expect(section()).toBeNull();
});

it("keeps the actual server people markup identical to the initial client state", async () => {
  // The edge loads every public page before rendering (worker/discovery.ts).
  await loadAllPublicPages();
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
      ?.replace(/(fl[hi]-|foundry-rock-)[A-Za-z0-9_]+/g, "$1id")
      .replace(
        /style="([^"]*)"/g,
        (_, style: string) => `style="${style.replace(/\s+/g, "").replace(/;$/, "")}"`
      );
  expect(markup(container.querySelector(".front-people")?.innerHTML)).toBe(
    markup(server.querySelector(".front-people")?.innerHTML)
  );
  expect(container.querySelector(".front-people [role=status]")?.textContent).toBe(
    "Loading People…"
  );
});
