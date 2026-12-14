// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageResourceCache } from "../../app/resources";
import type { StudioGame } from "../api";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  studioGame: vi.fn(),
  genres: vi.fn(),
  uploadMedia: vi.fn(),
  mediaStatus: vi.fn(),
  toast: vi.fn(),
  resources: null as PageResourceCache | null,
}));

vi.mock("../../app/state", () => ({
  useApp: () => ({
    account: { id: "acct-1", email: "creator@example.com" },
    application: "foundry",
    appLoading: false,
    resources: mocks.resources,
    data: { session: { profileId: "p-1" }, media: [], notifications: [] },
    toast: mocks.toast,
  }),
  AppContext: { _currentValue: null },
}));

vi.mock("../../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return {
    ...actual,
    request: mocks.request,
  };
});

vi.mock("../../services", () => ({
  services: {
    media: {
      upload: mocks.uploadMedia,
      status: mocks.mediaStatus,
    },
  },
}));

vi.mock("../api", async importOriginal => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    glintApi: { ...actual.glintApi, genres: mocks.genres },
    studioApi: { ...actual.studioApi, game: mocks.studioGame },
  };
});

import { StudioGamePage } from "../GlintStudio";
import { resetTelemetryEntitlementCache, StudioTelemetry } from "./StudioFeatures";

function makeStudioGame(overrides: Partial<StudioGame> = {}): StudioGame {
  return {
    game: {
      id: "game-1",
      ownerId: "p-1",
      slug: "pixel-drift",
      title: "Pixel Drift",
      description: "Fast arcade drifting.",
      state: "draft",
      price: 0,
      revision: 1,
      rightsConfirmed: true,
      createdAt: "2026-12-08T00:00:00Z",
      updatedAt: "2026-12-08T00:00:00Z",
      sample: false,
      genres: ["arcade"],
      controls: ["keyboard"],
      orientation: "landscape",
      advanced: false,
      screenshots: [],
      contentRating: null,
    },
    documents: [],
    ratingDue: [],
    refundPolicies: [],
    store: { owner: true, seller: { ready: false, supportEmail: "", sellerDisclosure: "" } },
    uploads: {},
    ...overrides,
  };
}

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  resetTelemetryEntitlementCache();
  mocks.resources = new PageResourceCache();
  mocks.request.mockReset().mockResolvedValue({ questions: [], versions: {} });
  mocks.studioGame.mockReset();
  mocks.genres.mockReset().mockResolvedValue({ items: [{ value: "arcade", label: "Arcade" }] });
  mocks.uploadMedia.mockReset();
  mocks.mediaStatus.mockReset();
  mocks.toast.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("Glint Studio Polish Regressions", () => {
  it("does not fire /telemetry 403s on mount for free creators", async () => {
    mocks.request.mockImplementation(async (path: string) => {
      if (path === "/membership-tools/entitlements") {
        return { tier: "free", fullAccess: false, features: { "glint-telemetry": false } };
      }
      throw new Error(`Unexpected request: ${path}`);
    });

    await act(async () => {
      root.render(createElement(StudioTelemetry, { gameId: "game-1" }));
      await new Promise(r => setTimeout(r, 30));
    });

    expect(mocks.request).toHaveBeenCalledWith("/membership-tools/entitlements");
    expect(mocks.request).not.toHaveBeenCalledWith(
      "/glint/studio/games/game-1/telemetry",
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
    expect(host.textContent).toContain("Unlock Telemetry");
    expect(host.textContent).not.toContain("Refresh Telemetry");
  });

  it("shows failed upload state without 'Inspection running' or dead preview link, and disables Publish until Content Rating is saved", async () => {
    const failedUploadGame = makeStudioGame({
      uploads: {
        pendingBuild: {
          id: "up-1",
          name: "broken-build.zip",
          size: 4096,
          state: "uploading",
          updatedAt: "2026-12-08T00:00:00Z",
        },
      },
    });
    mocks.studioGame.mockResolvedValue(failedUploadGame);

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/glint/studio/games/game-1"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/glint/studio/games/:id", element: createElement(StudioGamePage) }),
          ),
        ),
      );
      await new Promise(r => setTimeout(r, 30));
    });

    expect(host.textContent).not.toContain("Inspection running");
    expect(host.textContent).toContain("Upload did not finish");
    expect(host.textContent).not.toContain("Open private preview");

    const publishTrigger = Array.from(host.querySelectorAll("button")).find(
      btn => btn.textContent?.trim() === "Publish",
    );
    expect(publishTrigger).toBeTruthy();

    await act(async () => {
      publishTrigger!.click();
    });

    const confirmPublish = Array.from(host.querySelectorAll("button")).find(
      btn => btn.textContent?.trim() === "Publish to Glint",
    );
    expect(confirmPublish).toBeTruthy();
    expect(confirmPublish!.disabled).toBe(true);
    expect(host.textContent).toContain("Save your Content Rating before publishing to Glint.");
    expect(host.textContent).toContain("Free to play (does not earn from Player Pass; set a price to earn)");
    expect(host.textContent).not.toContain("Free (included in Player Pass)");

    const tabLabels = [...host.querySelectorAll('[role="tablist"] [role="tab"]')].map(t =>
      t.textContent?.trim(),
    );
    expect(tabLabels).toEqual(["Build & Playtest", "Listing & Price", "SDK & Features"]);

    const playtestersLinks = [...host.querySelectorAll<HTMLAnchorElement>("a")].filter(a =>
      a.textContent?.includes("Request Playtesters"),
    );
    expect(playtestersLinks.length).toBe(1);
    expect(playtestersLinks[0]?.getAttribute("href")).toContain("/testing/new?glintGameId=game-1");

    // Condensed sticky right-hand rail owns each CTA once (no duplicated header/footer/section CTAs).
    const rail = host.querySelector(".asset-rail-card");
    expect(rail).not.toBeNull();
    const previewControls = [...host.querySelectorAll("a, button")].filter(el =>
      /private preview/i.test(el.textContent || ""),
    );
    expect(previewControls.length).toBe(1);
    const deleteControls = [...host.querySelectorAll("button")].filter(el =>
      el.textContent?.trim() === "Delete game",
    );
    expect(deleteControls.length).toBe(1);

    // Per-game Release Pre-Flight lives directly inside the game editor's Build & Playtest tab.
    expect(host.textContent).toContain("Release Pre-Flight");
    expect(host.querySelector("#preflight .studio-qa-list")).not.toBeNull();
  });

  it("renders freshly uploaded 16:10 cover via local preview URL instead of firing an immediate 404 image request", async () => {
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:fresh-cover-preview");
    URL.revokeObjectURL = vi.fn();

    try {
      mocks.studioGame.mockResolvedValue(makeStudioGame());
      mocks.uploadMedia.mockResolvedValue({
        id: "media-cover-99",
        ownerId: "p-1",
        name: "cover.png",
        mime: "image/png",
        size: 12000,
        state: "stored",
        inspectionState: "pending",
        createdAt: "2026-12-08T00:00:00Z",
        image: { version: "v1", width: 640, height: 400, variants: [{ width: 640, height: 400, bytes: 9000 }] },
      });
      mocks.mediaStatus.mockResolvedValue({
        id: "media-cover-99",
        inspectionState: "pending",
      });

      await act(async () => {
        root.render(
          createElement(
            MemoryRouter,
            { initialEntries: ["/glint/studio/games/game-1?tab=store"] },
            createElement(
              Routes,
              {},
              createElement(Route, { path: "/glint/studio/games/:id", element: createElement(StudioGamePage) }),
            ),
          ),
        );
        await new Promise(r => setTimeout(r, 30));
      });

      const fileInput = host.querySelector<HTMLInputElement>('input[type="file"]');
      expect(fileInput).toBeTruthy();
      const file = new File(["png"], "cover.png", { type: "image/png" });
      Object.defineProperty(fileInput, "files", { value: [file] });

      await act(async () => {
        fileInput!.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise(r => setTimeout(r, 30));
      });

      const coverImg = host.querySelector<HTMLImageElement>(".glint-studio-cover img");
      expect(coverImg).toBeTruthy();
      expect(coverImg!.getAttribute("src")).toBe("blob:fresh-cover-preview");
      expect(coverImg!.getAttribute("src")).not.toContain("/media/media-cover-99/image/");
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });
});
