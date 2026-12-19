// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { HomeDocument } from "../../worker/HomeDocument";
import { loadAllPublicPages } from "../app/publicPages";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { coldHomeCopy, homeCopy } from "../home/content";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  route: {} as any,
  discover: {} as any,
  discoverKeys: [] as string[],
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
  useExpansion: (key: string) => {
    if (key.startsWith("discover:feed:")) {
      mocks.discoverKeys.push(key);
      return mocks.discover;
    }
    if (key === "marketplace:home:preview") return mocks.marketplace;
    if (key === "catalog:true:home") return mocks.people;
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
import { DiscoverPage, Home } from "./Home";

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
async function render(initialEntry = "/") {
  await act(() =>
    root.render(
      createElement(
        MemoryRouter,
        { key: initialEntry, initialEntries: [initialEntry] },
        createElement(Home),
        createElement(Location)
      )
    )
  );
}
async function renderDiscover() {
  await act(() =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/discover"] },
        createElement(DiscoverPage),
        createElement(Location)
      )
    )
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
  mocks.discover = { data: undefined, error: undefined, refresh: vi.fn() };
  mocks.discoverKeys = [];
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

it("shows the redesigned Cold Marketing Homepage with approved wordmark, animated flywheel, and suites strip on / and ?preview=landing", async () => {
  await render("/");
  expect(container.querySelector(".foundry-cold-home")).not.toBeNull();
  expect(container.querySelector(".front-hero-wordmark")).not.toBeNull();
  expect(container.querySelector("h1")?.textContent).toBe(coldHomeCopy.headline);
  expect(container.querySelector(".front-pillars")).toBeNull();
  expect(container.querySelector(".front-flywheel")).not.toBeNull();
  expect(container.querySelectorAll(".front-flywheel .fw-node")).toHaveLength(5);
  expect(container.textContent).not.toContain("The Foundry Flywheel");
  expect(container.textContent).not.toContain("From first commit");
  expect(container.textContent).not.toContain("funds the next");
  expect(container.textContent).not.toContain("0%-fee");
  expect(container.textContent).not.toContain("\u2014");
  expect(container.querySelector('.front-hero-actions a[href="/register?app=foundry"]')).not.toBeNull();
  expect(container.querySelector(".front-hero-facts")?.textContent).toContain("Free to invite");
  expect(container.querySelector(".front-hero-facts")?.textContent).toContain("Free or direct Stripe payouts");
  expect(container.textContent).not.toMatch(/foundry cut/i);
  expect(container.querySelector(".front-hero-facts")?.textContent).toContain("Up to 97%");
  expect(container.querySelector(".front-suites-band h2")?.textContent).toBe("Start free. Add suites.");
  expect(container.querySelectorAll(".front-suite-term")).toHaveLength(6);

  // Clicking a flywheel node pins it and updates the callout cleanly
  const creatorNode = [...container.querySelectorAll<HTMLButtonElement>(".front-flywheel .fw-node")].find(
    btn => btn.textContent?.includes("Creator Suite")
  );
  expect(creatorNode).toBeDefined();
  await act(() => creatorNode!.click());
  expect(container.querySelector(".front-flywheel-callout")?.textContent).toContain("Creator Suite:");
  expect(container.querySelector(".front-flywheel-callout")?.textContent).not.toContain("fund");

  const saashub = container.querySelector<HTMLAnchorElement>(
    '.front-accolades a.front-accolade-badge-saashub'
  );
  expect(saashub?.getAttribute("href")).toBe(
    "https://www.saashub.com/joinfoundry-xyz?utm_source=badge&utm_campaign=badge&utm_content=joinfoundry-xyz&badge_variant=color&badge_kind=approved"
  );
  expect(saashub?.getAttribute("target")).toBe("_blank");
  expect(saashub?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(saashub?.querySelector("img")?.getAttribute("src")).toBe(
    "https://cdn-b.saashub.com/img/badges/approved-color.png?v=1"
  );
  const mcp = container.querySelector<HTMLAnchorElement>(
    '.front-accolades a.front-accolade-badge-mcp'
  );
  expect(mcp?.getAttribute("href")).toBe("https://mcpservers.org/servers/joinfoundry-xyz-mcp");
  expect(mcp?.getAttribute("target")).toBe("_blank");
  expect(mcp?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(mcp?.textContent).toContain("MCP Servers");

  // Signed-in members previewing /?preview=landing also see the cold homepage.
  mocks.app.account = { id: "acct-1" };
  mocks.app.person = { id: "member" };
  await render("/?preview=landing");
  expect(container.querySelector(".foundry-cold-home")).not.toBeNull();
  expect(container.querySelector("h1")?.textContent).toBe(coldHomeCopy.headline);
});

it("shows only eligible public projects in the compact Projects table on Discover and retains demo Sample labeling", async () => {
  mocks.app.data.projects = [
    { ...project, id: "hidden", name: "Hidden", hidden: true },
    { ...project, id: "private", name: "Private", visibility: "private" },
    { ...project, id: "blocked", name: "Blocked", ownerId: "blocked" },
    { ...project, demo: true }
  ];
  await renderDiscover();
  const table = container.querySelector(".front-compact-table")!;
  expect(table).not.toBeNull();
  expect(table.textContent).toContain("Public Project");
  expect(table.textContent).toContain("Sample");
  expect(table.textContent).toContain("Environment Artist");
  expect(table.textContent).toContain("Godot / Rust");
  expect(container.textContent).not.toMatch(/Hidden|Private|Blocked/);
});

it("renders the unified Discover bands on /discover without legacy Four tools or aurora clutter, and links projects and roles cleanly", async () => {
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
  await renderDiscover();
  expect(container.querySelector(".front-aurora")).toBeNull();
  expect(container.querySelector(".alloy-showcase")).toBeNull();
  expect(container.querySelector(".front-pillars")).toBeNull();
  expect(container.textContent).not.toContain("Four tools. One account. Zero bloat.");
  expect(container.textContent).toContain("Games, tools, and dev projects.");
  expect(container.textContent).not.toContain("built in the open");
  expect(container.textContent).not.toContain("0%-fee");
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
    container.querySelector('.front-cat-links a[href="/marketplace?categories=tools-utilities"]')
      ?.textContent
  ).toBe("Tools");
  expect(container.querySelector('.front-cat-links a[href="/learning/courses"]')?.textContent).toBe(
    "Courses"
  );
  expect(container.querySelector(".front-rooms-strip")).toBeNull();
  expect(container.querySelector(".front-tools-grid")).toBeNull();
  expect(container.querySelector(".front-show-me")).not.toBeNull();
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

it("renders the compact utilities bar, SHOW ME controls, and personalized Discover feed without legacy marketing boxes", async () => {
  mocks.discover.data = {
    mode: "preview",
    canPersonalize: false,
    signals: { topCategories: [], topGenres: [], followedCount: 0, purchaseCount: 0, playCount: 0, savedCount: 0, testClaimCount: 0 },
    sectionOrder: [],
    spotlight: null,
    continuePlaying: [],
    glintMeta: { openRoomCount: 0, activeJam: null },
    sections: { marketplace: [], glint: [], live: [], projects: [], testing: [], courses: [], creators: [] }
  };
  await renderDiscover();
  expect(container.querySelector(".front-rooms-strip")).toBeNull();
  expect(container.querySelector(".front-tools-grid")).toBeNull();
  expect(container.querySelector(".front-economics")).toBeNull();
  expect(container.querySelectorAll(".front-utility-bar a")).toHaveLength(5);
  expect(container.querySelector('.front-utility-bar a[href="/try/package-xray"]')).not.toBeNull();
  expect(container.querySelector('.front-utility-bar a[href="/business-card"]')).not.toBeNull();
  expect(container.querySelector('.front-utility-bar a[href="/try/github-import"]')).not.toBeNull();
  expect(container.querySelector('.front-utility-bar a[href="/try/resume"]')).not.toBeNull();
  expect(container.querySelector('.front-utility-bar a[href="/mcp"]')?.textContent).toContain(
    "Claude Code"
  );
  const allHrefs = [...container.querySelectorAll("a")].map(a => a.getAttribute("href") || "");
  expect(
    allHrefs.some(h => h.includes("alloy.joinfoundry.xyz") || h.includes("glint.joinfoundry.xyz"))
  ).toBe(false);

  expect(container.textContent).not.toContain("Glint Cloud Save Kit");
  expect(container.querySelector(".front-live-honest")?.textContent).toContain("No listings published yet.");

  mocks.discover.data = {
    mode: "personalized",
    canPersonalize: true,
    signals: { topCategories: ["Assets"], topGenres: ["Arcade"], followedCount: 1, purchaseCount: 2, playCount: 1, savedCount: 0, testClaimCount: 0 },
    sectionOrder: ["marketplace", "creators"],
    spotlight: null,
    continuePlaying: [],
    glintMeta: { openRoomCount: 0, activeJam: null },
    sections: {
      marketplace: [
        {
          id: "prod-live-1",
          title: "Real Pixel Shader Kit",
          summary: "Crisp pixel shaders.",
          category: "game-assets",
          pricing: "free",
          priceCents: 0,
          priceLabel: "Free",
          isFree: true,
          hasXRay: true,
          ownerId: "c-1",
          ratingAverage: null,
          ratingCount: 0
        },
        {
          id: "prod-live-2",
          title: "Indie Audio Pack",
          summary: "Looping soundtrack.",
          category: "audio",
          pricing: "fixed",
          priceCents: 1200,
          priceLabel: "$12.00",
          isFree: false,
          hasXRay: true,
          ownerId: "c-2",
          ratingAverage: null,
          ratingCount: 0
        }
      ],
      glint: [],
      live: [],
      projects: [],
      testing: [],
      courses: [],
      creators: [
        {
          id: "c-1",
          name: "Shader Lab",
          handle: "shaderlab",
          headline: "Pixel shaders & art tools",
          disciplines: ["Art"],
          productCount: 3,
          gameCount: 0,
          projectCount: 0,
          courseCount: 0,
          following: true
        }
      ]
    }
  };
  await renderDiscover();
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
  expect(marketLinks[0].textContent).toContain("View");
  expect(marketLinks[0].textContent).not.toContain("$0 platform fee");
  expect(marketLinks[1].textContent).toContain("$12.00");
  expect(marketLinks[1].textContent).toContain("View");
  expect(marketLinks[1].textContent).not.toContain("Up to 97% to creator");
  expect(container.querySelector(".front-creators-grid")?.textContent).toContain("Shader Lab");
  expect(container.querySelector(".front-creators-grid")?.textContent).toContain("3 listings");

  // Switching from For You to All Latest requests ?mode=preview key
  const allLatestBtn = [...container.querySelectorAll<HTMLButtonElement>(".front-mode-btn")].find(
    btn => btn.textContent === "All Latest"
  );
  expect(allLatestBtn).toBeDefined();
  await act(() => allLatestBtn!.click());
  expect(mocks.discoverKeys.some(key => key.endsWith(":preview"))).toBe(true);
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
  await renderDiscover();
  expect(container.querySelector('.front-roles [role="status"]')?.textContent).toContain(
    "Loading Open Roles"
  );
  mocks.route.loading = false;
  mocks.route.error = new Error("Projects unavailable.");
  await renderDiscover();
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
  await renderDiscover();
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('a[href="/projects/public-project"]')).not.toBeNull();
});

it("navigates via the compact utilities bar without a duplicate inline project search form", async () => {
  await renderDiscover();
  expect(container.querySelector("#foundry-project-search")).toBeNull();
  const xrayLink = container.querySelector<HTMLAnchorElement>(
    '.front-utility-bar a[href="/try/package-xray"]'
  );
  expect(xrayLink?.textContent).toContain("Package X-Ray");
  await act(() => {
    xrayLink!.click();
  });
  expect(container.querySelector("[data-location]")?.textContent).toBe("/try/package-xray");
});

it("does not confuse profile state with Discover active creators", async () => {
  mocks.app.data.profiles = [
    { id: "spotlight-owner", name: "Spotlight Owner", visibility: "public" }
  ];
  await renderDiscover();
  expect(container.querySelector(".front-people")).toBeNull();
  expect(container.textContent).not.toContain("Spotlight Owner");
});

it("keeps SSR HomeDocument markup clean without flashing a blank people loader", async () => {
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
  expect(server.querySelector(".family-bar-marketing")).not.toBeNull();
  expect(server.querySelector(".app-rail.foundry-rail")).toBeNull();
  expect(server.querySelector(".front-people")).toBeNull();
  expect(server.querySelector(".front-flywheel")).not.toBeNull();
  expect(server.querySelector(".front-suites-band")).not.toBeNull();
});

it("shows the Foundry page loader instead of flashing the Cold Marketing Home page while a returning signed-in member loads Discover", async () => {
  const { writeMemberHint } = await import("../app/sessionHint");
  writeMemberHint(true);
  try {
    mocks.app.appLoading = true;
    mocks.app.account = null;
    mocks.app.person = undefined;
    await render("/");
    expect(container.querySelector(".foundry-cold-home")).toBeNull();
    expect(container.querySelector(".foundry-loader-page")?.textContent).toContain("Loading Discover");

    // Once session loads and Discover feed is still fetching, Discover keeps showing the page loader.
    mocks.app.appLoading = false;
    mocks.app.account = { id: "acct-1" };
    mocks.app.person = { id: "member" };
    mocks.discover = { data: undefined, loading: true, error: undefined, refresh: vi.fn() };
    await render("/");
    expect(container.querySelector(".foundry-cold-home")).toBeNull();
    expect(container.querySelector(".foundry-loader-page")?.textContent).toContain("Loading Discover");
  } finally {
    writeMemberHint(false);
  }
});
