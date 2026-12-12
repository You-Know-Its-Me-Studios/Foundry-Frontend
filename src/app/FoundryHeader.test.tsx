// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import {
  RAIL_THEATER_EVENT,
  setMobileRailOpen,
  setRailCollapsed,
  setRailTheater
} from "../components/shell/railState";
import { TheaterModeButton } from "../components/shell/TheaterModeButton";
import type { WorkspaceSummary } from "../services/workspace";
import { FoundryHeader } from "./FoundryHeader";

vi.mock("./expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, refresh: async () => {} })
}));

afterEach(() => {
  setRailTheater(false);
  setMobileRailOpen(false);
  setRailCollapsed(false);
});

const alloyApp = "https://alloy.joinfoundry.xyz";
// Where Foundry's own address for Alloy and Glint lead on this (local) host.
const localAlloy = "/alloy";
const glintApp = "/glint/";
const foundryCore = [
  "/",
  "/projects",
  "/testing",
  "/marketplace",
  "/live",
  "/people",
  "/learning/courses"
];
const alloyLinks = (base: string) => [base, `${base}/pulse`, `${base}/communities`];
const glintLinks = ["/glint/", "/glint/jams", "/glint/studio"];
const visitorMore = ["/pricing", "/help/foundry/how-it-works", "/help"];

const emptyWorkspace: WorkspaceSummary = {
  profileId: "p-1",
  areas: [],
  ownedProjectIds: [],
  stores: [],
  attention: [],
  counts: { projects: 0, resources: 0, sessions: 0, feedback: 0, submissions: 0, orders: 0, products: 0 }
};

const activeWorkspace: WorkspaceSummary = {
  ...emptyWorkspace,
  areas: ["projects", "storefront", "testing" as WorkspaceSummary["areas"][number]],
  ownedProjectIds: ["proj-1"],
  stores: [{ id: "st-1", name: "Studio", owner: true, invitation: false, published: true }],
  counts: { ...emptyWorkspace.counts, projects: 1, products: 1 }
};

function render(pathname: string, props: Partial<Parameters<typeof FoundryHeader>[0]> = {}) {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <FoundryHeader pathname={pathname} {...props} />
    </MemoryRouter>
  );
  return host;
}
const hrefs = (nodes: Iterable<Element>) => Array.from(nodes, node => node.getAttribute("href"));

it("offers all three apps in the bar with plain-English tooltips on browse and app routes", () => {
  const host = render("/projects", { unread: 4 });
  expect(
    Array.from(host.querySelectorAll(".family-apps .family-app"), link => [
      link.getAttribute("aria-label"),
      link.getAttribute("href"),
      link.getAttribute("target")
    ])
  ).toEqual([
    ["Foundry Home", "/", null],
    ["Alloy, 4 unread messages", localAlloy, null],
    ["Glint", glintApp, null]
  ]);
  expect(host.querySelector(".family-app-is-alloy")?.getAttribute("title")).toBe(
    "Team Hubs & Devlogs (Alloy)"
  );
  expect(host.querySelector(".family-app-is-glint")?.getAttribute("title")).toBe(
    "Browser Games (Glint)"
  );
  expect(host.querySelector(".family-app-unread")?.textContent).toBe("4");
  expect(host.querySelector(".family-bar .family-app-is-foundry svg.family-app-foundry-wordmark")).not.toBeNull();
});

it("routes the Foundry logo to /workspace when signed in and / when signed out", () => {
  const visitor = render("/projects", { signedIn: false });
  expect(visitor.querySelector(".family-app-is-foundry")?.getAttribute("href")).toBe("/");

  const member = render("/projects", { signedIn: true, workspace: emptyWorkspace });
  expect(member.querySelector(".family-app-is-foundry")?.getAttribute("href")).toBe("/workspace");

  const workspaceMember = render("/workspace", { signedIn: true, workspace: activeWorkspace });
  expect(workspaceMember.querySelector(".family-app-is-foundry")?.getAttribute("href")).toBe(
    "/workspace"
  );
});

it("renders a minimal cold marketing top bar and mobile slide-over sheet on signed-out /", async () => {
  const host = render("/", { signedIn: false });
  expect(host.querySelector("header.family-bar.family-bar-marketing")).not.toBeNull();
  expect(host.querySelector(".family-app-is-foundry")?.getAttribute("href")).toBe("/");
  expect(host.querySelector(".family-bar-search")).toBeNull();
  expect(host.querySelector(".app-rail")).toBeNull();
  expect(host.querySelector(".phone-tabs")).toBeNull();
  expect(
    Array.from(host.querySelectorAll(".family-marketing-nav a"), link => [
      link.textContent?.trim(),
      link.getAttribute("href")
    ])
  ).toEqual([
    ["Games", glintApp],
    ["Playtesting", "/testing"],
    ["Marketplace", "/marketplace"],
    ["Pricing", "/pricing"]
  ]);
  expect(host.querySelector(".family-marketing-signin")?.getAttribute("href")).toBe(
    "/sign-in?app=foundry"
  );
  expect(host.querySelector(".family-marketing-cta")?.textContent?.trim()).toBe("Start Free");
  expect(host.querySelector(".family-marketing-cta")?.getAttribute("href")).toBe(
    "/register?app=foundry"
  );

  const sheet = host.querySelector("dialog.family-marketing-sheet")!;
  expect(sheet).not.toBeNull();
  expect(
    Array.from(sheet.querySelectorAll(".family-marketing-sheet-nav a"), link => [
      link.textContent?.trim(),
      link.getAttribute("href")
    ])
  ).toEqual([
    ["Games", glintApp],
    ["Playtesting", "/testing"],
    ["Marketplace", "/marketplace"],
    ["Projects", "/projects"],
    ["Courses", "/learning/courses"],
    ["Team Hubs (Alloy)", localAlloy],
    ["Pricing", "/pricing"]
  ]);
  expect(sheet.textContent).toContain("Appearance");
  expect(sheet.querySelector('.family-marketing-sheet-actions a[href="/register?app=foundry"]')?.textContent?.trim()).toBe(
    "Start Free"
  );
  expect(sheet.querySelector('.family-marketing-sheet-actions a[href="/sign-in?app=foundry"]')?.textContent?.trim()).toBe(
    "Sign In"
  );

  // Interactive check: Menu button opens and Close button dismisses the sheet cleanly.
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const liveHost = document.createElement("div");
  document.body.append(liveHost);
  const root = createRoot(liveHost);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/"]}>
        <FoundryHeader pathname="/" signedIn={false} />
      </MemoryRouter>
    );
  });
  const toggle = liveHost.querySelector<HTMLButtonElement>(".family-marketing-menu-toggle")!;
  const liveSheet = liveHost.querySelector<HTMLDialogElement>("dialog.family-marketing-sheet")!;
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(liveSheet.hasAttribute("open")).toBe(false);
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(liveSheet.hasAttribute("open")).toBe(true);
  const closeButton = liveSheet.querySelector<HTMLButtonElement>('button[aria-label="Close Menu"]')!;
  await act(async () => closeButton.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(liveSheet.hasAttribute("open")).toBe(false);
  await act(async () => root.unmount());
  liveHost.remove();
});

it("gives a visitor organized Foundry, Alloy, Glint, and More groups on the rail with LIVE pill and breadcrumb", () => {
  for (const pathname of ["/projects", "/testing", "/marketplace", "/live", "/people", "/learning/courses", ...visitorMore]) {
    const host = render(pathname, { alloy: alloyApp });
    expect(hrefs(host.querySelectorAll(".app-rail .app-rail-scroll a"))).toEqual([
      ...foundryCore,
      ...alloyLinks(alloyApp),
      ...glintLinks,
      ...visitorMore
    ]);
    expect(host.querySelector(`.app-rail a[href="${pathname}"]`)?.getAttribute("aria-current")).toBe("page");
    expect(host.querySelector('[role="group"][aria-label="Your Studio"]')).toBeNull();
    expect(host.querySelector('.app-rail a[href="/live"] .app-rail-badge[data-tone="live"]')?.textContent).toBe("LIVE");
    expect(host.querySelector(".family-bar-rail-toggle")).not.toBeNull();
    expect(host.querySelector(".family-bar-breadcrumb-current")?.textContent).toBeTruthy();
    expect(host.querySelector('.family-bar-actions a[href="/sign-in?app=foundry"]')?.textContent).toBe("Sign In");
    expect(host.querySelector('.family-bar-actions a[href="/register?app=foundry"]')?.textContent).toBe("Sign Up");
    expect(host.querySelector(".family-bar-actions .appearance-menu button")?.getAttribute("aria-label")).toBe(
      "Appearance"
    );
  }
  // Sub-surfaces of Live & Play highlight Live & Play in the rail and set the breadcrumb.
  const showdownHost = render("/showdowns/mech-duel", { alloy: alloyApp });
  expect(showdownHost.querySelector('.app-rail a[href="/live"]')?.getAttribute("aria-current")).toBe("true");
  expect(showdownHost.querySelector(".family-bar-breadcrumb-current")?.textContent).toBe("Live & Play");
});

it("keeps Day-1 Your Studio rail focused and tucks unstarted creator areas into collapsible Start Creating", () => {
  const host = render("/workspace", { signedIn: true, workspace: emptyWorkspace });
  const studioGroup = host.querySelector('.app-rail [role="group"][aria-label="Your Studio"]')!;
  expect(hrefs(studioGroup.querySelectorAll("a"))).toEqual([
    "/workspace",
    "/workspace/library",
    "/workspace/profile"
  ]);
  expect(studioGroup.querySelector('a[href="/workspace/profile"]')?.textContent).toContain("Profile & Links");
  const startCreating = host.querySelector('.app-rail [role="group"][aria-label="Start Creating"]')!;
  expect(startCreating).not.toBeNull();
  expect(startCreating.querySelector("button.app-rail-group-toggle")?.getAttribute("aria-expanded")).toBe("false");
  // When navigating directly to an unstarted creator page, Start Creating opens automatically so the current link highlights.
  const onProjects = render("/workspace/projects", { signedIn: true, workspace: emptyWorkspace });
  const openStart = onProjects.querySelector('.app-rail [role="group"][aria-label="Start Creating"]')!;
  expect(openStart.querySelector("button.app-rail-group-toggle")?.getAttribute("aria-expanded")).toBe("true");
  expect(openStart.querySelector('a[href="/workspace/projects"]')?.getAttribute("aria-current")).toBe("page");
});

it("auto-promotes active creator areas into Your Studio and maps Profile & Links subpaths cleanly", () => {
  const host = render("/workspace/projects", {
    signedIn: true,
    workspace: activeWorkspace,
    notificationCount: 3
  });
  for (const group of ["Foundry", "Alloy", "Glint", "Your Studio"])
    expect(host.querySelector(`.app-rail [role="group"][aria-label="${group}"]`)).not.toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Start Creating"]')).toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Presence"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/projects"]')?.getAttribute("aria-current")).toBe("page");
  expect(host.querySelector('.app-rail a[href="/projects"]')?.getAttribute("aria-current")).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/testing"]')?.textContent).toContain("My Tests");
  expect(host.querySelector('.app-rail a[href="/workspace/store"]')?.textContent).toContain("My Store");
  expect(host.querySelector('.app-rail a[href="/workspace/profile"]')?.textContent).toContain("Profile & Links");
  for (const subPath of ["/business-card", "/workspace/publishing", "/workspace/link-hub"]) {
    const subHost = render(subPath, { signedIn: true, workspace: activeWorkspace });
    expect(subHost.querySelector('.app-rail a[href="/workspace/profile"]')?.getAttribute("aria-current")).toBe("true");
  }
  expect(
    render("/workspace/testing", { signedIn: true, workspace: activeWorkspace })
      .querySelector('.app-rail a[href="/workspace/testing"]')
      ?.getAttribute("aria-current")
  ).toBe("page");
  expect(hrefs(host.querySelectorAll(".app-rail-foot a"))).toEqual(["/pricing", "/workspace/settings"]);
  expect(host.querySelector(".app-rail-foot .app-rail-collapse")?.getAttribute("aria-expanded")).toBe("true");
});

it("keeps PhoneNav on browse routes and strips AccountMenu duplicates from signed-in mobile More", () => {
  const browsePage = render("/projects", { signedIn: false });
  expect(browsePage.querySelector(".app-rail")).not.toBeNull();
  expect(hrefs(browsePage.querySelectorAll(".phone-tabs a"))).toEqual([
    "/projects",
    "/testing",
    "/marketplace",
    "/learning/courses"
  ]);
  const signedOutDrawer = browsePage.querySelector("dialog.phone-drawer")!;
  expect(signedOutDrawer.querySelector('.family-switch-pills a[href="/alloy"]')).not.toBeNull();
  expect(signedOutDrawer.querySelector('.family-switch-pills a[href="/glint/"]')).not.toBeNull();
  expect(signedOutDrawer.textContent).toContain("Appearance");
  for (const href of ["/pricing", "/help/foundry/how-it-works", "/help"])
    expect(signedOutDrawer.querySelector(`a[href="${href}"]`)).not.toBeNull();

  const signedInHost = render("/marketplace", { signedIn: true, workspace: activeWorkspace });
  expect(hrefs(signedInHost.querySelectorAll(".phone-tabs a"))).toEqual([
    "/projects",
    "/testing",
    "/marketplace",
    "/workspace"
  ]);
  expect(signedInHost.querySelector(".phone-tabs button")?.textContent).toBe("More");
  const drawer = signedInHost.querySelector("dialog.phone-drawer")!;
  expect(drawer.querySelector('.family-switch-pills a[href="/glint/"]')).not.toBeNull();
  expect(drawer.querySelector('a[href="/glint/studio"]')).toBeNull();
  for (const href of [
    "/people",
    "/learning/courses",
    "/workspace/projects",
    "/workspace/testing",
    "/workspace/store",
    "/workspace/library",
    "/workspace/profile",
    "/pricing"
  ])
    expect(drawer.querySelector(`a[href="${href}"]`)).not.toBeNull();
  // AccountMenu duplicates are removed from signed-in Foundry mobile More.
  for (const duplicate of ["/workspace/billing", "/workspace/settings", "/help"])
    expect(drawer.querySelector(`a[href="${duplicate}"]`)).toBeNull();
  expect(drawer.textContent).not.toContain("Send Feedback");
  expect(drawer.textContent).not.toContain("Sign Out");
});

it("leaves the rail and tabs out of sign-in pages", () => {
  const host = render("/sign-in", { desktopRail: false, phoneNav: false });
  expect(host.querySelector(".family-bar")).not.toBeNull();
  expect(host.querySelector(".family-bar-rail-toggle")).toBeNull();
  expect(host.querySelector(".app-rail, .phone-tabs")).toBeNull();
});

it("supports TheaterModeButton, custom theater events, top bar rail restore, and mobile slide-over drawer", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const liveHost = document.createElement("div");
  document.body.append(liveHost);
  const root = createRoot(liveHost);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/live"]}>
        <FoundryHeader pathname="/live" signedIn={true} workspace={activeWorkspace} />
        <TheaterModeButton />
      </MemoryRouter>
    );
  });

  const theaterBtn = liveHost.querySelector<HTMLButtonElement>(".shell-theater-toggle")!;
  const topToggle = liveHost.querySelector<HTMLButtonElement>(".family-bar-rail-toggle")!;
  expect(theaterBtn.getAttribute("aria-pressed")).toBe("false");
  expect(document.documentElement.hasAttribute("data-rail-theater")).toBe(false);

  // Clicking TheaterModeButton hides the rail cleanly via data-rail-theater without mutating localStorage.
  await act(async () => theaterBtn.click());
  expect(theaterBtn.getAttribute("aria-pressed")).toBe("true");
  expect(document.documentElement.getAttribute("data-rail-theater")).toBe("true");
  expect(topToggle.getAttribute("data-theater")).toBe("true");
  expect(liveHost.querySelector(".app-rail")?.getAttribute("data-rail-theater")).toBe("true");

  // Top bar rail toggle exits theater mode in one click.
  await act(async () => topToggle.click());
  expect(document.documentElement.hasAttribute("data-rail-theater")).toBe(false);
  expect(theaterBtn.getAttribute("aria-pressed")).toBe("false");

  // Custom event triggers theater mode from any decoupled surface.
  await act(async () => {
    window.dispatchEvent(new CustomEvent(RAIL_THEATER_EVENT, { detail: { active: true } }));
  });
  expect(document.documentElement.getAttribute("data-rail-theater")).toBe("true");
  await act(async () => setRailTheater(false));

  // Mobile slide-over drawer opens and closes cleanly.
  expect(liveHost.querySelector("dialog.app-rail-drawer")).toBeNull();
  await act(async () => setMobileRailOpen(true));
  const drawer = liveHost.querySelector<HTMLDialogElement>("dialog.app-rail-drawer")!;
  expect(drawer).not.toBeNull();
  expect(drawer.hasAttribute("open")).toBe(true);
  expect(drawer.querySelector('a[href="/live"]')).not.toBeNull();
  const closeDrawer = drawer.querySelector<HTMLButtonElement>('button[aria-label="Close Navigation"]')!;
  await act(async () => closeDrawer.click());
  expect(liveHost.querySelector("dialog.app-rail-drawer")).toBeNull();

  await act(async () => root.unmount());
  liveHost.remove();
});
