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
  streams: {} as any,
  showdowns: {} as any,
  testing: {} as any,
  glint: {} as any,
  pulse: {} as any,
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
  useExpansion: (key: string) => {
    if (key === "marketplace:home:preview") return mocks.marketplace;
    if (key === "catalog:true:home") return mocks.people;
    if (key === "home:creator:streams") return mocks.streams;
    if (key === "home:creator:showdowns") return mocks.showdowns;
    if (key === "home:testing:open") return mocks.testing;
    if (key === "home:glint:games") return mocks.glint;
    if (key === "home:alloy:pulse") return mocks.pulse;
    return { data: undefined, error: undefined, refresh: vi.fn() };
  }
}));
vi.mock("../home/HomeHero", () => ({
  HomeHero: ({ start }: { start: string }) =>
    createElement(
      "section",
      {},
      createElement("h1", {}, homeCopy.headline),
      createElement("a", { href: start }, "Start Free")
    )
}));
import { Home } from "./Home";

let root: Root, container: HTMLDivElement;
const project = {
  id: "public-project",
  ownerId: "owner",
  name: "Public Project",
  tagline: "A real project",
  stack: ["Godot", "Rust"],
  status: "published",
  visibility: "public",
  recruitment: "active"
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
          compensation: { kinds: ["revenue share"] },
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
  mocks.streams = { data: { items: [] }, error: undefined, refresh: vi.fn() };
  mocks.showdowns = { data: { items: [] }, error: undefined, refresh: vi.fn() };
  mocks.testing = { data: { items: [] }, error: undefined, refresh: vi.fn() };
  mocks.glint = { data: { items: [] }, error: undefined, refresh: vi.fn() };
  mocks.pulse = { data: { items: [] }, error: undefined, refresh: vi.fn() };
  mocks.metrics = { data: undefined, error: false };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});

it("shows only eligible public projects in the compact Projects table and retains demo Sample labeling", async () => {
  mocks.app.data.projects = [
    { ...project, id: "hidden", name: "Hidden", hidden: true },
    { ...project, id: "private", name: "Private", visibility: "private" },
    { ...project, id: "blocked", name: "Blocked", ownerId: "blocked" },
    { ...project, demo: true }
  ];
  await render();
  const table = container.querySelector(".front-compact-table")!;
  expect(table).not.toBeNull();
  expect(table.textContent).toContain("Public Project");
  expect(table.textContent).toContain("Sample");
  expect(table.textContent).toContain("Environment Artist");
  expect(table.textContent).toContain("Godot / Rust");
  expect(container.textContent).not.toMatch(/Hidden|Private|Blocked/);
});

it("renders the unified Discover bands without legacy Four tools or aurora clutter, and links projects and roles cleanly", async () => {
  const ids = ["first", "second", "third", "fourth", "fifth"];
  mocks.app.data.projects = ids.map(id => ({ ...project, id, name: `Project ${id}` }));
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
  expect(container.querySelector(".front-aurora")).toBeNull();
  expect(container.querySelector(".alloy-showcase")).toBeNull();
  expect(container.querySelector(".front-pillars")).toBeNull();
  expect(container.textContent).not.toContain("Four tools. One account. Zero bloat.");
  expect(container.textContent).toContain("Indie games and tools, built in the open.");
  expect(container.textContent).not.toContain("Build, test, and ship");
  expect(container.textContent).not.toContain("Watch it get built");
  expect(container.textContent).not.toContain("Iron Chef");
  expect(container.textContent).not.toContain("\u2014");

  const roleLinks = [...container.querySelectorAll('.front-compact-table a[href*="/roles/"]')].map(
    a => a.getAttribute("href")
  );
  expect(roleLinks).toEqual([
    "/projects/first/roles/first-role",
    "/projects/second/roles/second-role",
    "/projects/third/roles/third-role",
    "/projects/fourth/roles/fourth-role",
    "/projects/fifth/roles/fifth-role"
  ]);
  expect(
    container.querySelector('.front-rooms-strip [data-surface="foundry"] a[href="/projects"]')
      ?.textContent
  ).toBe("Projects");
  expect(
    container.querySelector('.front-cat-links a[href="/marketplace?categories=tools-utilities"]')
      ?.textContent
  ).toBe("Tools");
  expect(container.querySelector('.front-cat-links a[href="/learning/courses"]')?.textContent).toBe(
    "Courses"
  );
});

it("renders unified Discover directly at / for signed-in accounts without forcing a redirect", async () => {
  mocks.app.account = { id: "acct-1" };
  mocks.app.person = { id: "member" };
  await render();
  expect(container.querySelector("[data-location]")?.textContent).toBe("/");
  expect(container.querySelector("h1")?.textContent).toBe(homeCopy.headline);
  expect(container.querySelector('a[href="/workspace"]')).not.toBeNull();
});

it("shows live project and marketplace totals only at 25 or more items", async () => {
  mocks.metrics.data = {
    projects: 1,
    people: 24,
    products: 24,
    learning: 140,
    updatedAt: "2026-12-07T00:00:00Z"
  };
  await render();
  expect(container.querySelector(".front-live-metrics")).toBeNull();

  mocks.metrics.data = {
    projects: 1,
    people: 24,
    products: 25,
    learning: 140,
    updatedAt: "2026-12-07T00:00:00Z"
  };
  await render();
  const metricText = container.querySelector(".front-live-metrics")?.textContent || "";
  expect(metricText).toContain("25 marketplace products");
  expect(metricText).not.toContain("1 project");
});

it("renders the 2x2 Free Tools ledger, Three-Room strip, flat economics bar, and clean Marketplace cards", async () => {
  mocks.marketplace.data = { items: [], total: 0, page: 1, pageSize: 8 };
  await render();
  expect(container.querySelector("#front-wedges-title")?.textContent).toBe("Free Tools");
  expect(container.querySelectorAll(".front-tools-grid li")).toHaveLength(4);
  expect(container.querySelector('.front-tools-grid a[href="/try/package-xray"]')).not.toBeNull();
  expect(container.querySelector('.front-tools-grid a[href="/business-card"]')).not.toBeNull();
  expect(container.querySelector('.front-tools-grid a[href="/try/github-import"]')).not.toBeNull();
  expect(container.querySelector('.front-tools-grid a[href="/try/resume"]')).not.toBeNull();
  expect(container.querySelector('a.front-tools-mcp[href="/mcp"]')?.textContent).toContain(
    "Claude Code"
  );
  expect(container.querySelectorAll(".front-rooms-strip .front-room-col")).toHaveLength(3);
  expect(container.querySelector('.front-rooms-strip [data-surface="foundry"]')).not.toBeNull();
  expect(container.querySelector('.front-rooms-strip [data-surface="alloy"]')).not.toBeNull();
  expect(container.querySelector('.front-rooms-strip [data-surface="glint"]')).not.toBeNull();
  expect(container.querySelector(".front-economics")?.textContent).toContain("$0 collaborator seats");
  expect(container.querySelector(".front-economics")?.textContent).toContain(
    "0% fee on playtesting"
  );
  expect(container.querySelector(".front-economics")?.textContent).toContain(
    "Up to 97% creator payout"
  );
  expect(container.querySelector('.front-economics a[href="/pricing"]')).not.toBeNull();
  expect(container.querySelector('.front-economics a[href="/about"]')).not.toBeNull();
  expect(container.querySelector('a[href="/glint"]')).not.toBeNull();
  expect(container.querySelector('a[href="/alloy/pulse"]')).not.toBeNull();
  const allHrefs = [...container.querySelectorAll("a")].map(a => a.getAttribute("href") || "");
  expect(
    allHrefs.some(h => h.includes("alloy.joinfoundry.xyz") || h.includes("glint.joinfoundry.xyz"))
  ).toBe(false);

  expect(container.textContent).not.toContain("Glint Cloud Save Kit");
  expect(container.querySelector(".front-live-honest")?.textContent).toContain("SHA-256");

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
    pageSize: 8
  };
  await render();
  const marketLinks = [
    ...container.querySelectorAll('.front-live-rows a[href^="/marketplace/products/"]')
  ];
  expect(marketLinks.map(a => a.getAttribute("href"))).toEqual([
    "/marketplace/products/prod-live-1",
    "/marketplace/products/prod-live-2"
  ]);
  expect(marketLinks[0].textContent).toContain("Real Pixel Shader Kit");
  expect(marketLinks[0].textContent).toContain("Assets");
  expect(marketLinks[0].textContent).toContain("Free");
  expect(marketLinks[0].textContent).toContain("Open");
  expect(marketLinks[0].textContent).not.toContain("$0 platform fee");
  expect(marketLinks[1].textContent).toContain("$12.00");
  expect(marketLinks[1].textContent).toContain("Up to 97% to creator");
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

it("keeps Discover usable while the project request loads or fails", async () => {
  mocks.route.loading = true;
  await render();
  expect(container.querySelector('.front-roles [role="status"]')?.textContent).toContain(
    "Loading Open Roles"
  );
  mocks.route.loading = false;
  mocks.route.error = new Error("Projects unavailable.");
  await render();
  expect(container.querySelector("h1")?.textContent).toBe(homeCopy.headline);
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Projects unavailable."
  );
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

it("navigates via the Three-Room strip without a duplicate inline project search form", async () => {
  await render();
  expect(container.querySelector("#foundry-project-search")).toBeNull();
  const glintLink = container.querySelector<HTMLAnchorElement>(
    '.front-rooms-strip [data-surface="glint"] a[href="/glint"]'
  );
  expect(glintLink?.textContent).toBe("Arcade");
  await act(() => {
    glintLink!.click();
  });
  expect(container.querySelector("[data-location]")?.textContent).toBe("/glint");
});

it("does not confuse profile state with the homepage people request", async () => {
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
  await loadAllPublicPages();
  const server = document.createElement("div");
  server.innerHTML = renderToString(
    createElement(
      MemoryRouter,
      {},
      createElement(HomeDocument, {
        snapshot: { version: 1, location: "/", data: mocks.app.data, resources: [] },
        apiBase: "https://api.joinfoundry.xyz/api"
      })
    )
  );
  await render();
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
