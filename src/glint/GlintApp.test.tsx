// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  genres: vi.fn(),
  parentStatus: vi.fn(),
  home: vi.fn(),
  library: vi.fn(),
  pass: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("../app/state", () => ({
  useApp: () => ({
    account: { id: "acct-1", email: "parent@example.com", hasPassword: true },
    application: "foundry",
    data: { session: { profileId: "p-1" }, media: [], notifications: [] },
    toast: vi.fn(),
    refresh: vi.fn(),
  }),
  useNotificationSummary: () => ({
    notificationSummary: { unread: 0 },
    refreshNotificationSummary: vi.fn(),
  }),
  usePerson: () => ({ id: "p-1", name: "Parent", handle: "parent" }),
}));

vi.mock("../app/theme", () => ({
  useTheme: () => ({ value: 0, set: vi.fn() }),
}));

vi.mock("../components/NotificationMenu", () => ({
  NotificationMenu: () => null,
}));

vi.mock("../components/search/PlatformSearch", () => ({
  PlatformSearch: () => createElement("div", { className: "mock-platform-search" }, "Search Foundry"),
}));

vi.mock("../amity/AmityWidget", () => ({
  AmityHeaderButton: () => null,
  AmityWidgetHost: () => null,
}));

vi.mock("../platform/FeedbackDialog", () => ({
  FeedbackButton: () => null,
}));

vi.mock("../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../services/api")>();
  return {
    ...actual,
    authClient: { ...actual.authClient, logout: mocks.logout },
  };
});

vi.mock("./api", async importOriginal => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    glintApi: {
      ...actual.glintApi,
      me: mocks.me,
      genres: mocks.genres,
      home: mocks.home,
      library: mocks.library,
      pass: mocks.pass,
    },
  };
});

vi.mock("./kids/api", async importOriginal => {
  const actual = await importOriginal<typeof import("./kids/api")>();
  return {
    ...actual,
    kidsApi: {
      ...actual.kidsApi,
      parentStatus: mocks.parentStatus,
    },
  };
});

import { GlintApp } from "./GlintApp";
import {
  ShellBreadcrumbProvider,
  UnifiedShellProvider,
  useCurrentShellBreadcrumb
} from "../components/shell/shellContext";

let root: Root;
let host: HTMLDivElement;

async function waitForUi(assertion: () => void, timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      assertion();
      return;
    } catch {
      /* Wait for lazy routes and effects under parallel Vitest load. */
    }
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 25));
    });
  }
  assertion();
}

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  mocks.me.mockReset();
  mocks.genres.mockReset().mockResolvedValue({
    items: [
      { value: "action", label: "Action" },
      { value: "horror", label: "Horror" },
    ],
  });
  mocks.parentStatus.mockReset();
  mocks.home.mockReset().mockResolvedValue({
    featured: null,
    continuing: [],
    trending: [],
    newest: [],
    genres: [],
    rows: [],
  });
  mocks.library.mockReset().mockResolvedValue({
    items: [],
  });
  mocks.pass.mockReset().mockResolvedValue({
    offer: { available: true, monthly: 399, annual: 2999 },
    status: { active: false },
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  window.localStorage.clear();
});

describe("GlintApp Kids Beta Flag & Locked Parent Gate Isolation", () => {
  it("hides ALL adult chrome on /glint/kids/parent when /glint/me returns 403 kid_mode_locked", async () => {
    mocks.me.mockRejectedValue(
      new ServiceError("PERMISSION", "Locked while Kids Mode is active.", { reason: "kid_mode_locked" }),
    );
    mocks.parentStatus.mockResolvedValue({
      configured: true,
      parentGateUnlocked: false,
      kioskLocked: true,
      vpc: null,
      eligibility: null,
      kids: [],
      devices: [],
      activeCoPlayRooms: [],
      oath: [],
      retention: {
        version: "2026.1",
        title: "COPPA",
        zeroPiiGuarantee: "",
        firstPartyOnly: "",
        edgeSensorGuarantee: "",
        rawEventRetentionDays: 90,
        retentionSchedule: "",
      },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/kids/parent"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });
    await waitForUi(() => {
      expect(host.textContent).toContain("Unlock Parent Gate");
    }, 10000);

    expect(host.querySelector(".family-bar")).toBeNull();
    expect(host.querySelector(".app-rail")).toBeNull();
    expect(host.querySelector(".glint-footer")).toBeNull();
    expect(host.textContent).not.toContain("Search Foundry");
    expect(host.textContent).not.toContain("Player Pass");
    expect(host.textContent).not.toContain("Marketplace");
    expect(host.textContent).not.toContain("Pricing");
  }, 15000);

  it("hides Glint Kids account menu entry when kidsBeta is false and shows it when kidsBeta is true", async () => {
    mocks.me.mockResolvedValue({
      signedIn: true,
      profile: { id: "p-1", name: "Parent", handle: "parent" },
      unread: 0,
      kidsBeta: false,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "arcade", initialEntries: ["/glint/"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });
    await waitForUi(() => {
      expect(host.querySelector<HTMLButtonElement>(".account-menu > button")).toBeTruthy();
    });

    const accountButton = host.querySelector<HTMLButtonElement>(".account-menu > button");
    expect(accountButton).toBeTruthy();
    await act(async () => {
      accountButton!.click();
    });
    expect(document.body.textContent).not.toContain("Glint Kids (Parents)");

    await act(async () => root.unmount());
    root = createRoot(host);

    mocks.me.mockResolvedValue({
      signedIn: true,
      profile: { id: "p-1", name: "Parent", handle: "parent" },
      unread: 0,
      kidsBeta: true,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "arcade", initialEntries: ["/glint/"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });
    await waitForUi(() => {
      expect(host.querySelector<HTMLButtonElement>(".account-menu > button")).toBeTruthy();
    });

    const accountButtonBeta = host.querySelector<HTMLButtonElement>(".account-menu > button");
    expect(accountButtonBeta).toBeTruthy();
    await act(async () => {
      accountButtonBeta!.click();
    });
    expect(document.body.textContent).toContain("Glint Kids (Parents)");
  }, 15000);

  it("keeps Studio rail lean, strips duplicated Studio mobile More tabs, and renders lean 5-item Arcade rail with quiet For Creators footer", async () => {
    mocks.me.mockResolvedValue({
      signedIn: true,
      profile: { id: "p-1", name: "Studio", handle: "studio" },
      unread: 0,
      kidsBeta: false,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/studio"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });
    await waitForUi(() => {
      const studioRail = host.querySelector(".app-rail");
      const studioLabels = [...(studioRail?.querySelectorAll(".app-rail-label") || [])].map(el =>
        el.textContent?.trim(),
      );
      expect(studioLabels).toContain("Releases");
      expect(studioLabels).toContain("Game Jams");
      expect(studioLabels).toContain("Sales & Payouts");
      expect(studioLabels).toContain("SDK Docs");
      expect(studioLabels).not.toContain("Game Manuals");
      expect(studioLabels).not.toContain("Playtests");
      expect(studioLabels).not.toContain("Orders");

      // Studio mobile More strips the 4 duplicated bottom tabs and keeps Switch to Arcade, Settings, Appearance.
      const studioDrawer = host.querySelector("dialog.phone-drawer");
      expect(studioDrawer?.textContent).toContain("Switch to Arcade");
      expect(studioDrawer?.textContent).toContain("Settings");
      expect(studioDrawer?.textContent).toContain("Appearance");
      expect(studioDrawer?.textContent).not.toContain("Sales & Payouts");
      expect(studioDrawer?.textContent).not.toContain("SDK Docs");
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "arcade", initialEntries: ["/glint/"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });

    await waitForUi(() => {
      expect(host.querySelector(".family-bar")?.getAttribute("data-quiet-apps")).toBe("true");
      const arcadeRail = host.querySelector(".app-rail");
      const primaryLabels = [...(arcadeRail?.querySelectorAll(".app-rail-scroll .app-rail-label") || [])].map(el =>
        el.textContent?.trim(),
      );
      expect(primaryLabels).toEqual(["Games", "Rooms", "Jams", "Library", "Player Pass"]);
      expect(arcadeRail?.querySelector('[aria-label="Genres"]')).toBeNull();

      const creatorsFoot = arcadeRail?.querySelector('.app-rail-foot [aria-label="For Creators"]');
      expect(creatorsFoot?.textContent).toContain("Publish a game");
      const testGamesLink = [...(creatorsFoot?.querySelectorAll<HTMLAnchorElement>("a") || [])].find(a =>
        a.textContent?.includes("Test Unreleased Games"),
      );
      expect(testGamesLink).toBeDefined();
      expect(testGamesLink?.getAttribute("href")).toContain("/testing?target=glint");

      const arcadeDrawer = host.querySelector("dialog.phone-drawer");
      expect(arcadeDrawer?.textContent).toContain("Creator Studio");
      expect(arcadeDrawer?.querySelector('[aria-label="Genres"]')).toBeNull();
    });

    // Signed-out Arcade hides Settings from the rail foot.
    await act(async () => root.unmount());
    root = createRoot(host);
    mocks.me.mockResolvedValue({ signedIn: false });
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "arcade-signed-out", initialEntries: ["/glint/"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });
    await waitForUi(() => {
      const signedOutFoot = host.querySelector(".app-rail-foot");
      expect(signedOutFoot?.querySelector('a[href="/glint/account"]')).toBeNull();
      expect(signedOutFoot?.textContent).toContain("Publish a game");
      expect(host.querySelector("main")?.textContent).not.toContain("Loading");
    });
  }, 15000);

  it("redirects retired /glint/studio/playtests cleanly to /testing and /glint/library?tab=playtests to /workspace/testing", async () => {
    mocks.me.mockResolvedValue({
      signedIn: true,
      profile: { id: "p-1", name: "Builder", handle: "builder" },
      unread: 0,
      kidsBeta: false,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/studio/playtests"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
            createElement(Route, { path: "/testing", element: createElement("div", null, "Foundry Testing Directory") }),
          ),
        ),
      );
    });

    await waitForUi(() => {
      expect(host.textContent).toContain("Foundry Testing Directory");
    });

    await act(async () => root.unmount());
    root = createRoot(host);

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/library?tab=playtests"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
            createElement(Route, {
              path: "/workspace/testing",
              element: createElement("div", null, "Foundry My Tests"),
            }),
          ),
        ),
      );
    });

    await waitForUi(() => {
      expect(host.textContent).toContain("Foundry My Tests");
    });

    await act(async () => root.unmount());
    root = createRoot(host);

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/library"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
          ),
        ),
      );
    });

    await waitForUi(() => {
      const tabs = [...host.querySelectorAll('[role="tab"]')].map(el => el.textContent?.trim());
      expect(tabs).toEqual(["All", "Owned", "Recently Played", "Wishlist"]);
      // Library header no longer crowds casual players with Test Unreleased Games / My Tests buttons.
      const libraryHead = host.querySelector("main .glint-page-head");
      expect(libraryHead?.textContent).not.toContain("Test Unreleased Games");
      expect(libraryHead?.textContent).not.toContain("My Tests");
      const railFooterTestLink = [
        ...(host.querySelectorAll<HTMLAnchorElement>(".app-rail-foot a") || []),
      ].find(a => a.textContent?.includes("Test Unreleased Games"));
      expect(railFooterTestLink?.getAttribute("href")).toContain("/testing?target=glint");
    });
  }, 15000);

  it("omits duplicate FamilyBar, AppRail, and PhoneNav when mounted inside Foundry's unified Layout and shows internal nav + breadcrumbs", async () => {
    mocks.me.mockResolvedValue({
      signedIn: true,
      profile: { id: "p-1", name: "Builder", handle: "builder" },
      unread: 0,
      kidsBeta: false,
    });
    function BreadcrumbProbe() {
      const segments = useCurrentShellBreadcrumb();
      return createElement("output", { "data-testid": "shell-crumb" }, segments?.map(s => s.label).join(" / ") || "");
    }

    await act(async () => {
      root.render(
        createElement(
          UnifiedShellProvider,
          null,
          createElement(
            ShellBreadcrumbProvider,
            null,
            createElement(BreadcrumbProbe),
            createElement(
              MemoryRouter,
              { initialEntries: ["/glint/"] },
              createElement(
                Routes,
                {},
                createElement(Route, { path: "/glint/*", element: createElement(GlintApp) }),
              ),
            ),
          ),
        ),
      );
    });

    await waitForUi(() => {
      expect(host.querySelector(".family-bar")).toBeNull();
      expect(host.querySelector(".app-rail")).toBeNull();
      expect(host.querySelector(".phone-tabs")).toBeNull();
      const embeddedBar = host.querySelector(".glint-embedded-bar");
      expect(embeddedBar).not.toBeNull();
      expect(embeddedBar?.textContent).toContain("Arcade");
      expect(embeddedBar?.textContent).toContain("Game Jams");
      expect(embeddedBar?.textContent).toContain("Rooms");
      expect(embeddedBar?.textContent).toContain("Studio & SDK");
      expect(host.querySelector('[data-testid="shell-crumb"]')?.textContent).toBe("Glint / Arcade");
    });
  }, 15000);
});
