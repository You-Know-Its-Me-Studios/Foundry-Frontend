// @vitest-environment jsdom
import { act, createElement, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext, useApp, useProfile, useSessionAccount, useViewData } from "../../src/app/state";
import { RelatedData } from "../../src/app/data";
import { PageResourceCache } from "../../src/app/resources";
import type { ViewData } from "../../src/domain/models";

const mocks = vi.hoisted(() => ({
  game: vi.fn(),
  games: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  alloyBuild: vi.fn(),
  importAlloyBuild: vi.fn(),
  analytics: vi.fn(),
  listAchievements: vi.fn(),
  listLeaderboards: vi.fn(),
  genres: vi.fn(),
  parentJoinCoPlayRoom: vi.fn(),
}));

vi.mock("../../src/glint/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/glint/api")>("../../src/glint/api");
  return {
    ...actual,
    glintApi: {
      ...actual.glintApi,
      genres: mocks.genres,
    },
    studioApi: {
      ...actual.studioApi,
      game: mocks.game,
      games: mocks.games,
      create: mocks.create,
      update: mocks.update,
      alloyBuild: mocks.alloyBuild,
      importAlloyBuild: mocks.importAlloyBuild,
      analytics: mocks.analytics,
    },
    studioSdkApi: {
      ...actual.studioSdkApi,
      listAchievements: mocks.listAchievements,
      listLeaderboards: mocks.listLeaderboards,
    },
  };
});

vi.mock("../../src/glint/kids/api", async () => {
  const actual = await vi.importActual<typeof import("../../src/glint/kids/api")>("../../src/glint/kids/api");
  return {
    ...actual,
    kidsApi: {
      ...actual.kidsApi,
      parentJoinCoPlayRoom: mocks.parentJoinCoPlayRoom,
    },
  };
});

import { StudioGamePage, StudioHome } from "../../src/glint/GlintStudio";
import { BuildPlayer } from "../../src/alloy/BuildPlayer";
import { GameSessionViewport } from "../../src/glint/game/GameStageOverlays";
import { ParentInsightsTab } from "../../src/glint/kids/parent/ParentInsightsTab";
import { ParentCoPlayTab } from "../../src/glint/kids/parent/ParentCoPlayTab";

function makeBaseView(): ViewData {
  return {
    schemaVersion: 6,
    revision: 1,
    profiles: [],
    projects: [],
    roles: [],
    applications: [],
    expressionsOfInterest: [],
    savedSearches: [],
    invitations: [],
    offers: [],
    memberships: [],
    updates: [],
    milestones: [],
    saved: [],
    notifications: [],
    media: [],
    reports: [],
    blockedPeople: [],
    session: { profileId: "owner-1" },
  };
}

function makeStudioGame() {
  return {
    game: {
      id: "game-1",
      ownerId: "owner-1",
      slug: "voltbreach",
      title: "VoltBreach",
      description: "High-speed arcade disk arena.",
      state: "draft" as const,
      price: 0,
      revision: 3,
      rightsConfirmed: true,
      createdAt: "2026-11-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
      sample: false,
      genres: ["arcade"],
      controls: ["keyboard" as const],
      orientation: "landscape" as const,
      advanced: false,
      screenshots: [],
      build: { size: 2_100_000, fileCount: 12, bytes: 2_100_000, updatedAt: "2026-12-01T00:00:00Z" },
      contentRating: null,
    },
    ratingDue: [],
    refundPolicies: [],
    documents: [],
    store: { owner: true, seller: { ready: true, supportEmail: "", sellerDisclosure: "" } },
    uploads: {},
  };
}

describe("Phase 4: Workshop Loop, Tabbed Glint Studio, Unified Player, Kids Quarantine & Context Isolation", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    mocks.genres.mockResolvedValue({ items: [{ value: "arcade", label: "Arcade" }] });
    mocks.analytics.mockResolvedValue({
      days: 30,
      plays: 42,
      seconds: 3600,
      players: 18,
      demoPlays: 0,
      demoPlayers: 0,
      demoToPurchase: null,
      sales: { count: 0, gross: 0, refunded: 0 },
      daily: [],
    });
    mocks.listAchievements.mockResolvedValue({ items: [] });
    mocks.listLeaderboards.mockResolvedValue({ items: [] });
    mocks.game.mockResolvedValue(makeStudioGame());
    mocks.games.mockResolvedValue({ items: [] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.clearAllMocks();
  });

  it("organizes StudioGamePage into 5 focused tabs and preserves unsaved draft edits across tab switches", async () => {
    const appValue = {
      account: { email: "creator@example.com", emailVerified: true },
      toast: vi.fn(),
      resources: new PageResourceCache(),
      data: makeBaseView(),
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

    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].map(btn => btn.textContent?.trim());
    expect(tabs).toEqual([
      "Build & X-Ray",
      "Store Page & Media",
      "Pricing & Payouts",
      "Rating & AI",
      "Features & Manuals",
    ]);

    // Switch to Store Page & Media and edit title
    const storeTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      btn => btn.textContent?.trim() === "Store Page & Media",
    )!;
    await act(async () => storeTab.click());

    const titleInput = host.querySelector<HTMLInputElement>("input[minlength='2']")!;
    expect(titleInput.value).toBe("VoltBreach");
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!;
      setter.call(titleInput, "VoltBreach Turbo");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.textContent).toContain("Unsaved changes");

    // Switch to Pricing & Payouts, then back to Store Page & Media: edit must persist!
    const pricingTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      btn => btn.textContent?.trim() === "Pricing & Payouts",
    )!;
    await act(async () => pricingTab.click());
    expect(host.textContent).toContain("Unsaved changes");

    await act(async () => storeTab.click());
    expect(host.querySelector<HTMLInputElement>("input[minlength='2']")?.value).toBe("VoltBreach Turbo");

    // Features & Manuals embeds per-game PDFs inline
    const featuresTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      btn => btn.textContent?.trim() === "Features & Manuals",
    )!;
    await act(async () => featuresTab.click());
    await act(async () => {});
    expect(host.textContent).toContain("Manuals & PDFs");
    expect(host.textContent).toContain("Achievements");
    expect(host.textContent).toContain("Leaderboards");
  });

  it("bridges Alloy Workbench BuildPlayer directly into Glint Studio promote-to-release flow", async () => {
    // 1. BuildPlayer exposes Promote to Glint Studio link with artifact & version params
    await act(async () => {
      root.render(
        createElement(BuildPlayer, {
          artifactId: "artifact-42",
          version: {
            id: "version-7",
            artifactId: "artifact-42",
            version: 7,
            authorId: "owner-1",
            createdAt: "2026-12-03T00:00:00Z",
            notes: "Added arena physics",
            metadata: { build: { entry: "index.html", fileCount: 18, bytes: 1_500_000 } },
          },
          title: "Starfall Arena",
          observations: [],
          setAnchor: vi.fn(),
          canObserve: true,
        }),
      );
    });
    const promoteLink = host.querySelector<HTMLAnchorElement>('a[href*="promoteArtifact=artifact-42"]');
    expect(promoteLink).not.toBeNull();
    expect(promoteLink?.getAttribute("href")).toContain("version=version-7");
    expect(promoteLink?.textContent).toContain("Promote to Glint Studio");

    // 2. StudioHome reads promoteArtifact & version, previews the verified build, creates draft and imports build
    mocks.alloyBuild.mockResolvedValue({
      artifactId: "artifact-42",
      versionId: "version-7",
      title: "Starfall Arena",
      version: 7,
      notes: "Added arena physics",
      fileName: "starfall-v7.zip",
      size: 1_400_000,
      fileCount: 18,
      bytes: 1_500_000,
      entry: "index.html",
      createdAt: "2026-12-03T00:00:00Z",
    });
    mocks.create.mockResolvedValue(makeStudioGame());
    mocks.importAlloyBuild.mockResolvedValue({ upload: { id: "up-1", state: "quarantined" }, studio: makeStudioGame() });

    const appValue = {
      account: { email: "creator@example.com", emailVerified: true },
      toast: vi.fn(),
      resources: new PageResourceCache(),
      data: makeBaseView(),
    };

    await act(async () => {
      root.render(
        createElement(
          AppContext.Provider,
          { value: appValue as never },
          createElement(
            MemoryRouter,
            { initialEntries: ["/studio?promoteArtifact=artifact-42&version=version-7"] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: "/studio", element: createElement(StudioHome) }),
              createElement(Route, { path: "/studio/games/:id", element: createElement("div", null, "Opened Game Sheet") }),
            ),
          ),
        ),
      );
    });
    await act(async () => {});

    expect(host.textContent).toContain("Promote from Alloy Workbench");
    expect(host.textContent).toContain("Starfall Arena · Iteration 7");
    const createBtn = [...host.querySelectorAll<HTMLButtonElement>("button")].find(btn =>
      btn.textContent?.includes("Create draft & import build"),
    )!;
    expect(createBtn).toBeDefined();

    await act(async () => {
      createBtn.closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {});

    expect(mocks.create).toHaveBeenCalledWith("Starfall Arena");
    expect(mocks.importAlloyBuild).toHaveBeenCalledWith("game-1", {
      artifactId: "artifact-42",
      versionId: "version-7",
      slot: "build",
      notes: "Added arena physics",
    });
  });

  it("renders unified session recovery overlays (superseded, save retry, save conflicts) in GameSessionViewport", async () => {
    const onResume = vi.fn();
    const retrySaveFlush = vi.fn(async () => {});
    const resolveSaveConflict = vi.fn(async () => {});
    const fakeSession = {
      launch: { url: "https://games.joinfoundry.xyz/b/1/index.html", expiresAt: "2027-01-01T00:00:00Z", gameTitle: "VoltBreach" },
      frame: { current: null },
      onFrameLoad: vi.fn(),
      loadingProgress: 100,
      gameReady: true,
      achievementToast: null,
      roomInvite: null,
      dismissInvite: vi.fn(),
      controllerOpen: false,
      gamepadActions: [],
      controllerSettings: { glyphStyle: "auto", devices: {}, games: {} },
      controllerSaving: false,
      updateControllerSettings: vi.fn(),
      closeController: vi.fn(),
      superseded: true,
      saveRetryState: { error: "Network timeout while saving" },
      retrySaveFlush,
      forceFinishWithoutSave: vi.fn(),
      saveConflicts: [
        {
          slot: "main",
          guestSave: { updatedAt: 1700000000000 },
          accountSave: { updatedAt: 1700000100000 },
        },
      ],
      resolveSaveConflict,
    };

    await act(async () => {
      root.render(
        createElement(GameSessionViewport, {
          slug: "voltbreach",
          title: "VoltBreach",
          session: fakeSession as never,
          signedIn: true,
          onResume,
          onLeave: vi.fn(),
          leaveLabel: "Stop playing",
        }),
      );
    });

    expect(host.textContent).toContain("Session active in another tab");
    expect(host.textContent).toContain("Could not confirm cloud save");
    expect(host.textContent).toContain("Choose which progress to keep");
  });

  it("uses plain parent language in ParentInsightsTab and launches Co-Play room in ParentCoPlayTab", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    mocks.parentJoinCoPlayRoom.mockResolvedValue({ code: "K7M2", slug: "whisper-compass" });

    await act(async () => {
      root.render(
        createElement(ParentInsightsTab, {
          hasKids: true,
          dashLoading: false,
          onCreateKid: vi.fn(),
          dashboard: {
            kid: { id: "kid-1", nickname: "Maya", avatarId: "gloop", ageBand: "4-6" },
            fieldNote: {
              headline: "Explored pattern bridges",
              breakthroughMoment: "Tried three approaches before solving the bridge puzzle.",
              activeMinutesToday: 18,
              tuckInCompletedToday: true,
              comicPanels: [],
              dinnerTablePrompts: ["Ask Maya how the bridge puzzle worked!"],
            },
            constellation: [],
            thinkingStyle: {
              surpriseResilience: { summary: "Bounces back quickly from surprises." },
              pauseBeforeLeap: { summary: "Pauses to plan before tapping." },
              explorationVsExploitation: { label: "Curious Explorer", ratio: 0.72 },
              curiosityMagnets: [{ channel: "nature", label: "Nature" }],
            },
            skillHints: {
              subitizingMax: 6,
              readingStage: "early_reader",
              causalLevel: 2,
              inhibitionLevel: 2,
              empathyLevel: 3,
              logicLevel: 2,
            },
            screenTimeRhythm: {
              activeMinutesToday: 18,
              dailyBudgetMinutes: 30,
              activeAgencyRatio: 88,
              tuckInCompleted7d: 5,
              coPlaySessions7d: 2,
            },
          } as never,
        }),
      );
    });

    expect(host.textContent).toContain("Today's Play Summary");
    expect(host.textContent).toContain("Strengths & Interests");
    expect(host.textContent).toContain("Adaptive Difficulty");
    expect(host.textContent).not.toMatch(/Layer [1-5]|ZPD|Shared Skill DNA/i);

    const onNotice = vi.fn();
    await act(async () => {
      root.render(
        createElement(ParentCoPlayTab, {
          activeCoPlayRooms: [{ code: "K7M2", slug: "whisper-compass", kidNickname: "Maya", playerCount: 1, maxPlayers: 2 }],
          selectedKidId: "kid-1",
          breadcrumbs: [],
          availableGames: [{ slug: "whisper-compass", title: "Whisper Compass" }],
          crumbGameSlug: "whisper-compass",
          setCrumbGameSlug: vi.fn(),
          crumbKind: "treasure",
          setCrumbKind: vi.fn(),
          crumbText: "",
          setCrumbText: vi.fn(),
          crumbIcon: "sun",
          setCrumbIcon: vi.fn(),
          crumbBusy: false,
          onCreateBreadcrumb: vi.fn(async () => {}),
          onDeleteBreadcrumb: vi.fn(async () => {}),
          onNotice,
          onError: vi.fn(),
        }),
      );
    });

    const joinBtn = [...host.querySelectorAll<HTMLButtonElement>("button")].find(btn =>
      btn.textContent?.includes("Join Child's World"),
    )!;
    await act(async () => joinBtn.click());
    await act(async () => {});

    expect(mocks.parentJoinCoPlayRoom).toHaveBeenCalledWith("whisper-compass", "K7M2");
    expect(openSpy).toHaveBeenCalledWith("/glint/games/whisper-compass/play?room=K7M2", "_blank");
    expect(host.querySelector('a[href="/glint/games/whisper-compass/play?room=K7M2"]')).not.toBeNull();
    openSpy.mockRestore();
  });

  it("merges RelatedData into ViewDataContext without shadowing AppContext.Provider", async () => {
    const rootApp = {
      application: "foundry" as const,
      resources: new PageResourceCache(),
      providers: [],
      data: makeBaseView(),
      appLoading: false,
      account: { id: "acc-1", email: "josh@joinfoundry.xyz", emailVerified: true, hasPassword: true, providers: [], emailNotifications: true },
      refreshAccount: vi.fn(),
      services: {} as never,
      refresh: vi.fn(),
      refreshNotifications: vi.fn(),
      act: vi.fn(),
      toast: vi.fn(),
    };

    let rawContextRef: unknown;
    let foundProfileName: string | undefined;
    let viewProfilesCount = 0;
    let appProfilesCount = 0;
    let accountEmail: string | undefined;

    function Inspector() {
      rawContextRef = useContext(AppContext);
      const profile = useProfile("p-extra");
      const view = useViewData();
      const app = useApp();
      const session = useSessionAccount();
      foundProfileName = profile?.name;
      viewProfilesCount = view.profiles.length;
      appProfilesCount = app.data.profiles.length;
      accountEmail = session.account?.email;
      return null;
    }

    await act(async () => {
      root.render(
        createElement(
          AppContext.Provider,
          { value: rootApp as never },
          createElement(
            RelatedData,
            {
              related: {
                profiles: [
                  {
                    id: "p-extra",
                    name: "Maya Chen",
                    handle: "maya",
                    headline: "Game Designer",
                    bio: "",
                    avatar: "",
                    disciplines: [],
                    skills: [],
                    tools: [],
                    categories: [],
                    portfolio: [],
                    availability: "open",
                    visibility: "public",
                    blockedIds: [],
                  },
                ],
              },
            },
            createElement(Inspector),
          ),
        ),
      );
    });

    // AppContext reference is NEVER shadowed by RelatedData!
    expect(rawContextRef).toBe(rootApp);
    expect(foundProfileName).toBe("Maya Chen");
    expect(viewProfilesCount).toBe(1);
    expect(appProfilesCount).toBe(1);
    expect(accountEmail).toBe("josh@joinfoundry.xyz");
  });
});
