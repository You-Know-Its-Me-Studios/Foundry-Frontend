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
import {
  ShellBreadcrumbProvider,
  useShellBreadcrumb
} from "../components/shell/shellContext";
import { TheaterModeButton } from "../components/shell/TheaterModeButton";
import { FoundryHeader } from "./FoundryHeader";

vi.mock("./expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, refresh: async () => {} })
}));

afterEach(() => {
  setRailTheater(false);
  setMobileRailOpen(false);
  setRailCollapsed(false);
});

const foundryCoreSignedOut = ["/discover", "/projects", "/testing", "/marketplace", "/creator", "/people"];
const alloyCore = ["/alloy", "/alloy/pulse", "/alloy/communities"];
const glintCore = ["/glint", "/glint/jams", "/glint/rooms", "/glint/studio"];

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

it("renders the calm ColdMarketingBar without left rail or phone tabs on signed-out /", () => {
  const host = render("/", { signedIn: false });

  expect(host.querySelector("header.family-bar.family-bar-marketing")).not.toBeNull();
  expect(host.querySelector(".app-rail.foundry-rail")).toBeNull();
  expect(host.querySelector(".phone-tabs")).toBeNull();
  expect(host.querySelector('a.family-app-is-foundry[href="/"]')).not.toBeNull();
  expect(host.querySelector('a[href="/discover"]')?.textContent).toBe("Discover");
  expect(host.querySelector('a[href="/glint"]')?.textContent).toBe("Games");
  expect(host.querySelector('a[href="/pricing"]')?.textContent).toBe("Pricing");
  expect(host.querySelector('.family-bar-actions a[href="/sign-in?app=foundry"]')?.textContent).toBe(
    "Sign in"
  );
  expect(host.querySelector('.family-bar-actions a[href="/register?app=foundry"]')?.textContent).toBe(
    "Start free"
  );
  expect(host.querySelector(".family-bar-actions .appearance-menu button")?.getAttribute("aria-label")).toBe(
    "Switch to dark mode"
  );

  // Signed-out /discover renders the unified collapsible left siderail and breadcrumb bar.
  const discoverHost = render("/discover", { signedIn: false });
  expect(discoverHost.querySelector(".family-bar-marketing")).toBeNull();
  expect(discoverHost.querySelector(".app-rail.foundry-rail")).not.toBeNull();
  expect(discoverHost.querySelector(".phone-tabs")).not.toBeNull();
  expect(discoverHost.querySelector(".app-rail-head .app-rail-brand")?.getAttribute("href")).toBe("/");
  expect(discoverHost.querySelector(".app-rail-head .app-rail-brand-tile")).toBeNull();
  expect(
    discoverHost.querySelector(".app-rail-head .app-rail-brand > svg.foundry-brand-mark.app-rail-brand-mark")
  ).not.toBeNull();
  expect(discoverHost.querySelector(".app-rail-head .app-rail-brand-name")?.textContent).toBe("Foundry");
  expect(discoverHost.querySelector(".app-rail-head .app-rail-brand-sub")).toBeNull();
  expect(discoverHost.querySelector(".family-bar-breadcrumb")?.textContent).toBe("Foundry/Discover");
});

it("organizes all 4 studio groups with single-domain in-app routes, unread count, zero fake LIVE badge when liveCount is 0, and zero external subdomain jumps", () => {
  const host = render("/projects", { signedIn: false, unread: 4 });

  for (const [group, surface] of [
    ["Foundry", "foundry"],
    ["Alloy", "alloy"],
    ["Glint", "glint"],
    ["Your Studio", "foundry"]
  ] as const) {
    const node = host.querySelector(`.app-rail [role="group"][aria-label="${group}"]`);
    expect(node).not.toBeNull();
    expect(node?.getAttribute("data-surface")).toBe(surface);
  }
  expect(host.querySelector('.app-rail a[href="/glint/studio"]')?.getAttribute("data-surface")).toBe(
    "glint-studio"
  );
  expect(host.querySelector('.app-rail-foot a[href="/pricing"]')?.getAttribute("data-surface")).toBe(
    "foundry"
  );

  expect(hrefs(host.querySelectorAll(".app-rail .app-rail-scroll a"))).toEqual([
    ...foundryCoreSignedOut,
    ...alloyCore,
    ...glintCore,
    "/sign-in?app=foundry"
  ]);

  // Zero external alloy.joinfoundry.xyz or glint.joinfoundry.xyz hrefs anywhere in the rail or mobile drawer.
  for (const link of host.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href") || "";
    expect(href).not.toMatch(/alloy\.joinfoundry\.xyz|glint\.joinfoundry\.xyz/);
  }

  expect(host.querySelector('.app-rail a[href="/projects"]')?.getAttribute("aria-current")).toBe(
    "page"
  );
  expect(host.querySelector('.app-rail a[href="/projects"]')?.textContent?.trim()).toBe("Projects");
  expect(host.querySelector(".family-bar-breadcrumb")?.textContent).toBe("Foundry/Projects");
  expect(host.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="live"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="dev"]')?.textContent).toBe("In Dev");
  expect(host.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="live"]')).toBeNull();
  expect(host.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="dev"]')?.textContent).toBe("In Dev");
  expect(host.querySelector('.app-rail a[href="/alloy"] .app-rail-count')?.textContent).toBe("4");
  expect(hrefs(host.querySelectorAll(".app-rail-foot a"))).toEqual(["/pricing"]);
  expect(host.querySelector(".app-rail-foot .app-rail-collapse")?.getAttribute("aria-expanded")).toBe(
    "true"
  );
});

it("renders the Live In Dev badge at 0 live and vermilion LIVE badge when liveCount > 0 across desktop rail and mobile drawer", () => {
  const zeroHost = render("/discover", { signedIn: false, liveCount: 0 });
  expect(zeroHost.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="live"]')).toBeNull();
  expect(zeroHost.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="dev"]')?.textContent).toBe("In Dev");
  expect(zeroHost.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="live"]')).toBeNull();
  expect(zeroHost.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="dev"]')?.textContent).toBe("In Dev");

  const oneHost = render("/discover", { signedIn: false, liveCount: 1 });
  expect(
    oneHost.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="live"]')?.textContent
  ).toBe("LIVE");
  expect(
    oneHost.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="live"]')?.textContent
  ).toBe("LIVE");

  const multiHost = render("/discover", { signedIn: false, liveCount: 2 });
  expect(
    multiHost.querySelector('.app-rail a[href="/creator"] .app-rail-badge[data-tone="live"]')?.textContent
  ).toBe("2 LIVE");
  expect(
    multiHost.querySelector('dialog.phone-drawer a[href="/creator"] .app-rail-badge[data-tone="live"]')?.textContent
  ).toBe("2 LIVE");
});

it("omits member name subline under Foundry, shows Workspace and Settings under Your Studio when signed in, and maps subroutes cleanly", () => {
  const host = render("/workspace", { signedIn: true });
  expect(host.querySelector(".app-rail-brand-sub")).toBeNull();

  const studioGroup = host.querySelector('.app-rail [role="group"][aria-label="Your Studio"]')!;
  expect(hrefs(studioGroup.querySelectorAll("a"))).toEqual(["/workspace", "/workspace/settings"]);
  expect(studioGroup.querySelector('a[href="/workspace"]')?.getAttribute("aria-current")).toBe(
    "page"
  );
  expect(host.querySelector(".family-bar-breadcrumb")?.textContent).toBe("Your studio/Workspace");

  // Settings deep links highlight Settings in Your Studio and show Your studio / Settings.
  for (const settingsPath of [
    "/workspace/settings",
    "/workspace/account",
    "/workspace/security",
    "/workspace/billing",
    "/workspace/notifications/preferences",
    "/workspace/agents",
    "/workspace/privacy",
    "/workspace/agreements"
  ]) {
    const page = render(settingsPath, { signedIn: true });
    expect(page.querySelector('.app-rail a[href="/workspace/settings"]')?.getAttribute("aria-current")).toBe(
      settingsPath === "/workspace/settings" ? "page" : "true"
    );
    expect(page.querySelector(".family-bar-breadcrumb")?.textContent).toBe("Your studio/Settings");
  }

  // Workspace subroutes map cleanly to Workspace.
  for (const subPath of [
    "/workspace/projects",
    "/workspace/testing",
    "/workspace/store",
    "/workspace/library",
    "/workspace/profile",
    "/business-card"
  ]) {
    const page = render(subPath, { signedIn: true });
    expect(page.querySelector('.app-rail a[href="/workspace"]')?.getAttribute("aria-current")).toBe(
      "true"
    );
  }
});

it("highlights Alloy and Glint in-app rail destinations and sets accurate route breadcrumbs", () => {
  const cases: Array<[string, string, string]> = [
    ["/alloy", "/alloy", "Alloy/Hubs"],
    ["/alloy/pulse", "/alloy/pulse", "Alloy/Pulse"],
    ["/alloy/communities", "/alloy/communities", "Alloy/Explore Hubs"],
    ["/glint", "/glint", "Glint/Arcade"],
    ["/glint/jams", "/glint/jams", "Glint/Game Jams"],
    ["/glint/rooms", "/glint/rooms", "Glint/Rooms"],
    ["/glint/studio", "/glint/studio", "Glint/Studio & SDK"],
    ["/showdowns/mech-duel", "/creator", "Foundry/Live"]
  ];

  for (const [pathname, expectedHref, expectedBreadcrumb] of cases) {
    const host = render(pathname, { signedIn: true });
    const link = host.querySelector(`.app-rail a[href="${expectedHref}"]`);
    expect(link?.getAttribute("aria-current")).toMatch(/^(?:page|true)$/);
    expect(host.querySelector(".family-bar-breadcrumb")?.textContent).toBe(expectedBreadcrumb);
  }
});

it("allows Alloy and Glint pages to push deeper breadcrumbs via useShellBreadcrumb and restores defaults on unmount", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const liveHost = document.createElement("div");
  document.body.append(liveHost);
  const root = createRoot(liveHost);

  function TidewaterHubPage() {
    useShellBreadcrumb([
      { label: "Alloy", href: "/alloy" },
      { label: "Hubs", href: "/alloy" },
      { label: "Tidewater" }
    ]);
    return <p>Tidewater hub</p>;
  }

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/alloy/communities/tidewater"]}>
        <ShellBreadcrumbProvider>
          <FoundryHeader pathname="/alloy/communities/tidewater" signedIn={true} />
          <TidewaterHubPage />
        </ShellBreadcrumbProvider>
      </MemoryRouter>
    );
  });

  expect(liveHost.querySelector(".family-bar-breadcrumb")?.textContent).toBe(
    "Alloy/Hubs/Tidewater"
  );

  // Unmounting the custom breadcrumb page restores route defaults cleanly.
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/alloy"]}>
        <ShellBreadcrumbProvider>
          <FoundryHeader pathname="/alloy" signedIn={true} />
        </ShellBreadcrumbProvider>
      </MemoryRouter>
    );
  });

  expect(liveHost.querySelector(".family-bar-breadcrumb")?.textContent).toBe("Alloy/Hubs");

  await act(async () => root.unmount());
  liveHost.remove();
});

it("keeps compact PhoneNav tabs and single-domain mobile More drawer without AccountMenu duplicates", () => {
  const signedOutHost = render("/projects", { signedIn: false });
  expect(hrefs(signedOutHost.querySelectorAll(".phone-tabs a"))).toEqual([
    "/discover",
    "/projects",
    "/testing",
    "/marketplace"
  ]);
  const signedOutDrawer = signedOutHost.querySelector("dialog.phone-drawer")!;
  expect(signedOutDrawer.querySelector('.family-switch-pills a[href="/alloy"]')).not.toBeNull();
  expect(signedOutDrawer.querySelector('.family-switch-pills a[href="/glint"]')).not.toBeNull();
  expect(signedOutDrawer.textContent).toContain("Appearance");

  const signedInHost = render("/marketplace", { signedIn: true });
  expect(hrefs(signedInHost.querySelectorAll(".phone-tabs a"))).toEqual([
    "/",
    "/projects",
    "/marketplace",
    "/workspace"
  ]);
  expect(signedInHost.querySelector(".phone-tabs button")?.textContent).toBe("More");
  const drawer = signedInHost.querySelector("dialog.phone-drawer")!;
  for (const href of [
    "/testing",
    "/creator",
    "/people",
    "/alloy",
    "/alloy/pulse",
    "/alloy/communities",
    "/glint",
    "/glint/jams",
    "/glint/rooms",
    "/glint/studio",
    "/pricing"
  ]) {
    expect(drawer.querySelector(`a[href="${href}"]`)).not.toBeNull();
  }
  for (const duplicate of ["/workspace/billing", "/workspace/settings", "/help"]) {
    expect(drawer.querySelector(`a[href="${duplicate}"]`)).toBeNull();
  }
});

it("leaves the rail and tabs out of sign-in pages while showing compact top-bar brand anchor", () => {
  const host = render("/sign-in", { desktopRail: false, phoneNav: false });
  expect(host.querySelector(".family-bar")).not.toBeNull();
  expect(host.querySelector(".family-bar")?.hasAttribute("data-has-rail")).toBe(false);
  expect(host.querySelector(".family-bar-rail-toggle")).toBeNull();
  expect(host.querySelector(".family-bar-brand.is-visible")?.getAttribute("href")).toBe("/");
  expect(host.querySelector(".family-bar-brand-tile")).toBeNull();
  expect(host.querySelector(".family-bar-brand > svg.foundry-brand-mark.family-bar-brand-mark")).not.toBeNull();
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
        <FoundryHeader pathname="/live" signedIn={true} />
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
  expect(drawer.querySelector('a[href="/creator"]')).not.toBeNull();
  expect(drawer.querySelector('a[href="/alloy"]')).not.toBeNull();
  expect(drawer.querySelector('a[href="/glint"]')).not.toBeNull();
  const closeDrawer = drawer.querySelector<HTMLButtonElement>('button[aria-label="Close Navigation"]')!;
  await act(async () => closeDrawer.click());
  expect(liveHost.querySelector("dialog.app-rail-drawer")).toBeNull();

  await act(async () => root.unmount());
  liveHost.remove();
});
