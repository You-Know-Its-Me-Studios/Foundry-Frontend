// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../../src/app/state";
import { PageResourceCache } from "../../src/app/resources";
import { ServiceError } from "../../src/domain/models";

const brandingScript = readFileSync(resolve("public/application-branding.js"), "utf8");

const studioApiMocks = vi.hoisted(() => ({
  game: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  analytics: vi.fn(),
  listAchievements: vi.fn(),
  listLeaderboards: vi.fn(),
  genres: vi.fn(),
}));

vi.mock("../../src/play/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/play/api")>("../../src/play/api");
  return {
    ...actual,
    playApi: {
      ...actual.playApi,
      genres: studioApiMocks.genres,
    },
    studioApi: {
      ...actual.studioApi,
      game: studioApiMocks.game,
      publish: studioApiMocks.publish,
      unpublish: studioApiMocks.unpublish,
      analytics: studioApiMocks.analytics,
    },
    studioSdkApi: {
      ...actual.studioSdkApi,
      listAchievements: studioApiMocks.listAchievements,
      listLeaderboards: studioApiMocks.listLeaderboards,
    },
  };
});

import { StudioGamePage } from "../../src/play/PlayStudio";

describe("Brand Architecture surface isolation and Play Studio release safety", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    localStorage.clear();
    document.head.innerHTML = "";
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    studioApiMocks.genres.mockResolvedValue({ items: [{ value: "arcade", label: "Arcade" }] });
    studioApiMocks.analytics.mockResolvedValue({
      days: 30,
      plays: 0,
      seconds: 0,
      players: 0,
      demoPlays: 0,
      demoPlayers: 0,
      demoToPurchase: null,
      sales: { count: 0, gross: 0, refunded: 0 },
      daily: [],
    });
    studioApiMocks.listAchievements.mockResolvedValue({ items: [] });
    studioApiMocks.listLeaderboards.mockResolvedValue({ items: [] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.clearAllMocks();
  });

  it("isolates theme preferences across all four surfaces with Play dark-only and Studio independent", () => {
    localStorage.setItem("foundry-theme", "light");
    localStorage.setItem("alloy-theme", "dark");
    localStorage.setItem("play-studio-theme", "light");
    window.eval(brandingScript);
    const apply = (
      window as Window & {
        applyApplicationBranding?: (path: string, target?: Document, title?: string) => void;
      }
    ).applyApplicationBranding!;

    apply("/", document, "Foundry");
    expect(document.documentElement.dataset.surface).toBe("foundry");
    expect(document.documentElement.dataset.theme).toBe("light");

    apply("/play", document);
    expect(document.documentElement.dataset.surface).toBe("play");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.title).toBe("Foundry Play");
    expect(localStorage.getItem("foundry-theme")).toBe("light");
    expect(localStorage.getItem("alloy-theme")).toBe("dark");
    expect(localStorage.getItem("play-studio-theme")).toBe("light");

    apply("/play/studio", document);
    expect(document.documentElement.dataset.surface).toBe("play-studio");
    expect(document.documentElement.dataset.theme).toBe("light");

    apply("/alloy/messages", document);
    expect(document.documentElement.dataset.surface).toBe("alloy");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.density).toBe("compact");

    // Unset Alloy preference defaults to OS system theme (light in jsdom).
    localStorage.removeItem("alloy-theme");
    apply("/", document);
    apply("/alloy/messages", document);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("renders unauthorized Studio deep-link screen without leaking private game titles", async () => {
    studioApiMocks.game.mockRejectedValue(new ServiceError("PERMISSION", "Forbidden"));
    const appValue = {
      account: { email: "viewer@example.com", emailVerified: true },
      toast: vi.fn(),
      data: { session: { profileId: "viewer-1" } },
    };

    await act(async () => {
      root.render(
        createElement(
          AppContext.Provider,
          { value: appValue as never },
          createElement(
            MemoryRouter,
            { initialEntries: ["/studio/games/secret-game-id"] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: "/studio/games/:id", element: createElement(StudioGamePage) }),
            ),
          ),
        ),
      );
    });
    await act(async () => {});

    expect(host.textContent).toContain("You don't have access to this Studio page");
    expect(host.textContent).toContain("Switch account");
    expect(host.textContent).toContain("Back to Play");
    expect(host.textContent).not.toContain("secret-game-id");
  });

  it("keeps Publish neutral until the release review confirmation dialog carries the single lime action", async () => {
    studioApiMocks.game.mockResolvedValue({
      game: {
        id: "game-1",
        ownerId: "owner-1",
        slug: "neon-drift",
        title: "Neon Drift",
        description: "Fast arcade racer.",
        state: "draft",
        price: 0,
        revision: 4,
        rightsConfirmed: true,
        createdAt: "2026-11-01T00:00:00Z",
        updatedAt: "2026-11-28T00:00:00Z",
        sample: false,
        genres: ["arcade"],
        controls: ["keyboard"],
        orientation: "landscape",
        advanced: false,
        screenshots: [],
        build: { size: 4_200_000, fileCount: 18, bytes: 4_200_000, updatedAt: "2026-11-28T00:00:00Z" },
        contentRating: null,
      },
      ratingDue: [],
      refundPolicies: [],
      store: { owner: true, seller: { ready: true, supportEmail: "", sellerDisclosure: "" } },
      uploads: {},
    });

    const appValue = {
      account: { email: "creator@example.com", emailVerified: true },
      toast: vi.fn(),
      resources: new PageResourceCache(),
      data: { session: { profileId: "owner-1" } },
    };

    await act(async () => {
      root.render(
        createElement(
          AppContext.Provider,
          { value: appValue as never },
          createElement(
            MemoryRouter,
            { initialEntries: ["/studio/games/game-1"] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: "/studio/games/:id", element: createElement(StudioGamePage) }),
            ),
          ),
        ),
      );
    });
    await act(async () => {});

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(host.textContent).toContain("Private draft");
    expect(host.textContent).toContain("Live public build");
    expect(host.textContent).toContain("Build 4");

    const publishBtn = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      btn => btn.textContent?.trim() === "Publish",
    )!;
    expect(publishBtn).toBeDefined();

    await act(async () => {
      publishBtn.click();
    });

    expect(studioApiMocks.publish).not.toHaveBeenCalled();
    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Neon Drift");
    expect(dialog?.textContent).toContain("Build 4");
    expect(dialog?.textContent).toContain("Public on Foundry Play");
    expect(dialog?.querySelectorAll(".play-button-accent").length).toBe(1);
    expect(dialog?.querySelector(".play-button-accent")?.textContent).toContain("Publish to Foundry Play");
  });
});
