// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setRailTheater } from "../components/shell/railState";

const mockSession = {
  profileId: "p_owner" as string | null,
};

vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: mockSession, blockedPeople: [], projects: [], roles: [], profiles: [] },
    account: null,
    mfaChallenge: null,
  }),
  usePerson: () => ({ id: "p_owner", handle: "josh", name: "Josh" }),
  useWorkspaceSummary: () => ({ workspace: undefined, workspaceLoading: false }),
}));

vi.mock("../alloy/unread", () => ({
  useAlloyUnread: () => 0,
  useAlloyUnreadError: () => undefined,
}));

vi.mock("../amity/AmityWidget", () => ({
  AmityWidgetHost: () => null,
}));

vi.mock("../app/HeaderAccount", () => ({
  HeaderAccount: () => null,
  HeaderDrawerAccount: () => null,
}));

vi.mock("../app/FoundryHeader", () => ({
  FoundryHeader: ({ desktopRail }: { desktopRail?: boolean }) =>
    desktopRail !== false ? createElement("nav", { "data-testid": "foundry-rail", className: "foundry-rail" }) : null,
}));

const apiMocks = vi.hoisted(() => ({
  getCreatorPlatformOverview: vi.fn(),
  listCreatorStreams: vi.fn(),
  listShowdowns: vi.fn(),
  listBuildTogetherRooms: vi.fn(),
  listEpisodicSeries: vi.fn(),
  listCreatorSprints: vi.fn(),
  listCreatorKits: vi.fn(),
  getShowdown: vi.fn(),
  getCreatorStream: vi.fn(),
  getCreatorSprint: vi.fn(),
  getBuildTogetherRoom: vi.fn(),
  getEpisodicSeries: vi.fn(),
  getCreatorKit: vi.fn(),
  subscribeCreatorEvents: vi.fn(() => () => {}),
  voteShowdownTwist: vi.fn(),
  voteShowdownFinal: vi.fn(),
  controlShowdown: vi.fn(),
  postShowdownMessage: vi.fn(),
  backCreatorSprint: vi.fn(),
}));

vi.mock("./api", () => apiMocks);

import { BuildTogetherDetailPage } from "./BuildTogetherPage";
import { CreatorHubPage } from "./CreatorHubPage";
import { CreatorStreamDetailPage } from "./CreatorStreamPage";
import { EpisodicSeriesDetailPage } from "./EpisodicSeriesPage";
import { MicroSprintDetailPage } from "./MicroSprintPage";
import { ShowdownArenaDetailPage } from "./ShowdownArenaPage";
import { StyleKitDetailPage } from "./StyleKitPage";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.clearAllMocks();
  setRailTheater(false);
  apiMocks.listCreatorStreams.mockResolvedValue({ items: [] });
  apiMocks.listShowdowns.mockResolvedValue({ items: [] });
  apiMocks.listBuildTogetherRooms.mockResolvedValue({ items: [], modelReady: false, modelName: "Amity" });
  apiMocks.listEpisodicSeries.mockResolvedValue({ items: [] });
  apiMocks.listCreatorSprints.mockResolvedValue({ items: [] });
  apiMocks.listCreatorKits.mockResolvedValue({ items: [] });
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  setRailTheater(false);
  container.remove();
});

describe("Creator Platform frontend surfaces", () => {
  it("renders the public Creator Platform hub with all 6 pillars, format tabs, and theater mode toggle", async () => {
    apiMocks.getCreatorPlatformOverview.mockResolvedValue({
      counts: { streams: 2, buildTogether: 1, showdowns: 3, series: 4, sprints: 1, kits: 5 },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/creator"] },
          createElement(Routes, null, createElement(Route, { path: "/creator", element: createElement(CreatorHubPage) })),
        ),
      );
    });

    expect(container.textContent).not.toContain("CREATOR_PLATFORM_ENABLED");
    expect(container.textContent).toContain("Live & Play");
    expect(container.textContent).toContain("Creator Live Streams");
    expect(container.textContent).toContain("Live Build Showdowns");
    expect(container.textContent).toContain("Build Together");
    expect(container.textContent).toContain("Episodic Games");
    expect(container.textContent).toContain("Micro-Sprints");
    expect(container.textContent).toContain("Style Kits & Pipelines");
    expect(container.querySelector(".cp-pill-live")).toBeNull();
    expect(container.querySelector(".cp-live-dot")).toBeNull();
    expect(container.textContent).toContain("No live streams or showdowns on air right now.");

    expect(container.querySelector('[data-testid="foundry-rail"]')).toBeTruthy();

    const theaterBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Theater mode"),
    );
    expect(theaterBtn).toBeTruthy();

    await act(async () => {
      theaterBtn!.click();
    });

    expect(document.documentElement.getAttribute("data-rail-theater")).toBe("true");
    expect(container.querySelector('.cp-shell[data-theater="true"]')).toBeTruthy();
    expect(container.textContent).toContain("Exit theater");
  });

  it("shows LIVE badges on the Live & Play hub only when real live streams exist", async () => {
    apiMocks.getCreatorPlatformOverview.mockResolvedValue({
      counts: { streams: 1, buildTogether: 0, showdowns: 0, series: 0, sprints: 0, kits: 0 },
    });
    apiMocks.listCreatorStreams.mockResolvedValue({
      items: [
        {
          id: "st_live",
          slug: "shader-pass",
          title: "Writing the tide shader",
          projectTitle: "Tidewater",
          description: "Live shader work.",
          engine: "Godot 4",
          aiTool: "",
          artTool: "",
          status: "live",
          shippedCount: 2,
          queuedPitchCount: 4,
          host: { id: "p_owner", handle: "kei", name: "Kei Amano" },
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/creator"] },
          createElement(Routes, null, createElement(Route, { path: "/creator", element: createElement(CreatorHubPage) })),
        ),
      );
    });

    expect(container.querySelector(".cp-pill-live")).toBeTruthy();
    expect(container.textContent).toContain("1 LIVE");
    expect(container.textContent).toContain("Tidewater");
    expect(container.textContent).not.toContain("No live streams or showdowns on air right now.");
  });

  it("switches multi-view layout, active audio station, and renders The Brief spec table", async () => {
    apiMocks.getShowdown.mockResolvedValue({
      showdown: {
        id: "sd_1",
        slug: "showdown-12",
        number: 12,
        hostId: "p_owner",
        theme: "EVERYTHING MELTS",
        subtitle: "One theme. Ninety minutes. Any engine, any AI.",
        durationMinutes: 90,
        votingDurationSeconds: 150,
        status: "live",
        startedAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 30 * 60_000).toISOString(),
        votingEndsAt: null,
        commentaryEmbedUrl: null,
        builders: [
          {
            slot: 1,
            profileId: null,
            name: "Mira Okafor",
            handle: "waxwing",
            gameTitle: "Wax Wings",
            gamePitch: "Candle",
            engine: "Godot 4",
            aiStack: ["Claude Code"],
            streamEmbedUrl: null,
            accentColor: "#fcc800",
          },
          {
            slot: 2,
            profileId: null,
            name: "Dev Reyes",
            handle: "dev",
            gameTitle: "Thin Ice",
            gamePitch: "Ice grid",
            engine: "Unity 6",
            aiStack: ["Cursor"],
            streamEmbedUrl: null,
            accentColor: "#fc5810",
          },
        ],
        twists: [],
        winnerSlot: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isHost: true,
      twistTallies: {},
      finalVote: { sealed: true, total: 0, counts: null, viewerChoice: null },
      messages: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/showdowns/showdown-12"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/showdowns/:slug", element: createElement(ShowdownArenaDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("EVERYTHING MELTS");
    expect(container.textContent).toContain("The Brief");
    expect(container.textContent).toContain("Pitch a Twist");
    expect(container.textContent).toContain("Hearing 01 · Mira Okafor");

    const stationTwoBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Dev Reyes"),
    );
    expect(stationTwoBtn).toBeTruthy();

    await act(async () => {
      stationTwoBtn!.click();
    });

    expect(container.textContent).toContain("Hearing 02 · Dev Reyes");
  });

  it("renders scheduled showdowns with SCHEDULED status and zero LIVE badges", async () => {
    apiMocks.getShowdown.mockResolvedValue({
      showdown: {
        id: "sd_sched",
        slug: "showdown-13",
        number: 13,
        hostId: "p_owner",
        theme: "ONE BUTTON",
        subtitle: "Ninety minutes. Single-key controls.",
        durationMinutes: 90,
        votingDurationSeconds: 150,
        status: "scheduled",
        startedAt: null,
        endsAt: null,
        votingEndsAt: null,
        commentaryEmbedUrl: null,
        builders: [
          {
            slot: 1,
            profileId: null,
            name: "Mira Okafor",
            handle: "waxwing",
            gameTitle: "Tap Run",
            gamePitch: "One-key runner",
            engine: "Godot 4",
            aiStack: [],
            streamEmbedUrl: null,
            accentColor: "#fcc800",
          },
        ],
        twists: [],
        winnerSlot: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isHost: false,
      twistTallies: {},
      finalVote: { sealed: true, total: 0, counts: null, viewerChoice: null },
      messages: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/showdowns/showdown-13"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/showdowns/:slug", element: createElement(ShowdownArenaDetailPage) }),
          ),
        ),
      );
    });

    expect(container.querySelector(".cp-pill-live")).toBeNull();
    expect(container.querySelector(".cp-live-dot")).toBeNull();
    expect(container.textContent).toContain("SCHEDULED · 1 BUILDERS, 90 MIN");
    expect(container.textContent).toContain("Waiting for match start.");
    expect(container.textContent).not.toContain("LIVE ·");
    expect(container.textContent).not.toContain("MATCH COMPLETE");
    expect(container.textContent).not.toContain("ENDED");
  });

  it("renders Creator Stream tabbed Pitch/Chat board, Checkpoints changelog, and linked Micro-Sprint card", async () => {
    apiMocks.getCreatorStream.mockResolvedValue({
      stream: {
        id: "st_1",
        slug: "lantern-rock",
        hostId: "p_owner",
        title: "Lantern Rock Day 1",
        projectTitle: "Lantern Rock",
        description: "Lighthouse prototype built live.",
        engine: "Godot 4",
        aiTool: "Claude Code",
        artTool: "Aseprite",
        streamEmbedUrl: null,
        dayDurationHours: 12,
        status: "live",
        activePitchId: null,
        activePitchStartedAt: null,
        pinnedNotice: "",
        startedAt: new Date().toISOString(),
        endedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      host: { id: "p_owner", handle: "josh", name: "Josh" },
      isHost: true,
      activePitch: null,
      pitches: [],
      shipped: [
        {
          id: "sh_1",
          streamId: "st_1",
          sequence: 1,
          pitchId: null,
          summary: "Fog beam shader and buoy physics",
          pitchedByHandle: "mira",
          pitchedByName: "Mira",
          votes: 18,
          buildMinutes: 22,
          shippedAt: new Date().toISOString(),
        },
      ],
      messages: [
        {
          id: "m_1",
          streamId: "st_1",
          authorId: "p_2",
          authorHandle: "mira",
          authorName: "Mira",
          role: "viewer",
          kind: "chat",
          body: "Fog looks great!",
          pitchId: null,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    apiMocks.listCreatorSprints.mockResolvedValue({
      items: [
        {
          id: "sp_1",
          slug: "lantern-sprint",
          creatorId: "p_owner",
          studioName: "Small Hours",
          category: "Prototype",
          title: "Lantern Rock 7-Day Sprint",
          tagline: "Ship the vertical slice in 7 days.",
          durationDays: 7,
          goalCents: 400000,
          raisedCents: 200000,
          backerCount: 42,
          pledgeTiersCents: [0, 500],
          startsAt: new Date().toISOString(),
          unlocksAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
          status: "active",
          streamSlug: "lantern-rock",
          deliverableSummary: "Playable build",
          deliverableUrl: null,
          milestones: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_owner", handle: "josh", name: "Josh" },
        },
      ],
    });
    apiMocks.getCreatorSprint.mockResolvedValue({
      sprint: {
        id: "sp_1",
        slug: "lantern-sprint",
        creatorId: "p_owner",
        studioName: "Small Hours",
        category: "Prototype",
        title: "Lantern Rock 7-Day Sprint",
        tagline: "Ship the vertical slice in 7 days.",
        durationDays: 7,
        goalCents: 400000,
        raisedCents: 200000,
        backerCount: 42,
        pledgeTiersCents: [0, 500],
        startsAt: new Date().toISOString(),
        unlocksAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        status: "active",
        streamSlug: "lantern-rock",
        deliverableSummary: "Playable build",
        deliverableUrl: null,
        milestones: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      currentDay: 3,
      creator: { id: "p_owner", handle: "josh", name: "Josh" },
      isCreator: true,
      isBacker: false,
      viewerPledgeCents: null,
      deliverableUnlocked: false,
      paidCheckoutAvailable: false,
      logs: [],
      activeVote: null,
      earlierVotes: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/live/lantern-rock"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/live/:slug", element: createElement(CreatorStreamDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("+CP-01");
    expect(container.textContent).toContain("Fog beam shader and buoy physics");
    expect(container.textContent).toContain("Lantern Rock 7-Day Sprint");

    const chatTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes("Live Chat"),
    ) as HTMLButtonElement | undefined;
    expect(chatTab).toBeTruthy();

    await act(async () => {
      chatTab!.click();
    });

    expect(container.textContent).toContain("Fog looks great!");
  });

  it("renders Build Together pipeline strip and round-by-round Build Log", async () => {
    apiMocks.getBuildTogetherRoom.mockResolvedValue({
      room: {
        id: "bt_1",
        slug: "canvas-1",
        ownerId: "p_owner",
        title: "Nightly Canvas",
        description: "Shared Glint sandbox.",
        status: "open",
        currentBuildNumber: 3,
        turnDurationSeconds: 30,
        promptCostCredits: 1,
        starterIdeas: ["low gravity"],
        controlsHint: "Arrow keys to move.",
        glintGameSlug: null,
        activeTurn: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isOwner: true,
      modelReady: true,
      modelName: "Amity Game Builder",
      liveBuild: null,
      builds: [
        {
          id: "b_3",
          roomId: "bt_1",
          buildNumber: 3,
          prompt: "add bounce pads",
          summary: "Added spring pads on every island.",
          authorId: "p_owner",
          authorHandle: "josh",
          authorName: "Josh",
          state: "live",
          creditsCharged: 1,
          glintBuildUrl: null,
          hasPlayableSnapshot: true,
          createdAt: new Date().toISOString(),
        },
      ],
      viewerCredits: { balanceCredits: 12, complimentary: false },
      creditPacks: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/build-together/canvas-1"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/build-together/:slug", element: createElement(BuildTogetherDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("01 · TURN QUEUE");
    expect(container.textContent).toContain("03 · GLINT BUILD");
    expect(container.textContent).toContain("B0003");
    expect(container.textContent).toContain("add bounce pads");
  });

  it("renders Episodic Series Spoiler Shield switch and structured episode progress tracker", async () => {
    apiMocks.getEpisodicSeries.mockResolvedValue({
      series: {
        id: "ser_1",
        slug: "wrackline",
        creatorId: "p_other",
        creatorStudioLabel: "Harbor Works",
        title: "Wrackline",
        tagline: "One low tide a week.",
        description: "Weekly mystery.",
        genre: "Mystery",
        releaseSchedule: "Fridays",
        typicalLengthMinutes: 30,
        savesCarryOver: true,
        accentColor: "#fcc800",
        glintGameSlug: null,
        seasons: [{ number: 1, title: "Season 1", status: "airing" }],
        followerCount: 120,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      creator: { id: "p_other", handle: "ada", name: "Ada" },
      isCreator: false,
      viewerFollowing: false,
      viewerProgress: { completedEpisodeIds: ["ep_1"], highestCompletedEpisodeNumber: 1 },
      spoilerShield: { active: true, throughEpisode: 1, hiddenCount: 2 },
      episodes: [
        {
          id: "ep_1",
          seriesId: "ser_1",
          seasonNumber: 1,
          episodeNumber: 1,
          title: "Low Water",
          synopsis: "The harbor drains.",
          withholdTitleUntilPreviousAirs: false,
          durationMinutes: 30,
          airsAt: new Date().toISOString(),
          status: "aired",
          cliffhangerTeaser: "",
          recapSummary: "",
          playUrl: null,
          completed: true,
        },
      ],
      nextEpisode: null,
      recapItems: [],
      activePoll: null,
      theories: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/series/wrackline"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/series/:slug", element: createElement(EpisodicSeriesDetailPage) }),
          ),
        ),
      );
    });

    const shieldSwitch = container.querySelector('[role="switch"]');
    expect(shieldSwitch).toBeTruthy();
    expect(shieldSwitch?.getAttribute("aria-checked")).toBe("true");
    expect(container.textContent).toContain("Progress: 1/1 aired (100%)");
  });

  it("renders Style Kit Package X-Ray manifest and transparent Creator / Foundry payout split", async () => {
    apiMocks.getCreatorKit.mockResolvedValue({
      kit: {
        id: "kit_1",
        slug: "low-sun",
        listingCode: "KIT-014",
        version: "v1.2",
        category: "Lighting & shaders",
        title: "Low Sun",
        tagline: "Late-afternoon lighting pipeline.",
        creatorId: "p_other",
        creatorRole: "Lighting art director",
        provenanceStatement: "Authored from scratch.",
        showcaseFrames: [{ label: "01 · Outpost", engine: "Unreal Engine 5.4", imageUrl: null }],
        pipelineStages: [
          { step: 1, title: "Sun rig", description: "Matched elevation presets.", artifactLabel: "SunRig.uasset" },
        ],
        alsoInBox: [{ label: "Look bible", detail: "PDF look ruleset." }],
        compatibility: [
          { engine: "Unreal Engine", version: "5.4+", support: "native", shipsWith: "Material functions" },
        ],
        licenses: [{ tier: "solo", label: "Solo", seatsLabel: "1 seat", priceCents: 10000 }],
        plainLicense: { can: ["Ship commercial games"], cant: ["Resell files"], creatorKeeps: ["Full ownership"] },
        marketplaceProductId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      creator: { id: "p_other", handle: "ada", name: "Ada" },
      isCreator: false,
      provenance: {
        verifiedCreatorOwned: true,
        identityConfirmed: true,
        payoutAccountConfirmed: true,
        verifiedYear: 2026,
        statement: "Authored from scratch.",
      },
      licensesWithNet: [
        {
          tier: "solo",
          label: "Solo",
          seatsLabel: "1 seat",
          priceCents: 10000,
          commissionBps: 500,
          foundryFeeCents: 500,
          creatorReceivesCents: 9500,
          creatorSharePct: 95,
        },
      ],
      checkoutHref: null,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/kits/low-sun"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/kits/:slug", element: createElement(StyleKitDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("PACKAGE X-RAY");
    expect(container.textContent).toContain("SunRig.uasset");
    expect(container.textContent).toContain("Ada receives (95%)");
    expect(container.textContent).toContain("Foundry platform fee (5%)");
  });

  it("renders Micro-Sprint Package X-Ray milestones and transparent funding breakdown", async () => {
    apiMocks.getCreatorSprint.mockResolvedValue({
      sprint: {
        id: "sp_2",
        slug: "lantern-deep",
        creatorId: "p_other",
        studioName: "Small Hours Games",
        category: "Game prototype",
        title: "Lantern Deep",
        tagline: "Diving roguelike built in 7 days.",
        durationDays: 7,
        goalCents: 400000,
        raisedCents: 300000,
        backerCount: 64,
        pledgeTiersCents: [0, 500, 1000],
        startsAt: new Date().toISOString(),
        unlocksAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
        status: "active",
        streamSlug: "lantern-rock",
        deliverableSummary: "Playable Windows + Web prototype.",
        deliverableUrl: null,
        milestones: [
          { id: "ms_1", title: "Core loop playable", targetDay: 2, status: "done", completedDay: 2 },
          { id: "ms_2", title: "Audio pass", targetDay: 6, status: "in_progress", completedDay: null },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      currentDay: 3,
      creator: { id: "p_other", handle: "mira", name: "Mira" },
      isCreator: false,
      isBacker: false,
      viewerPledgeCents: null,
      deliverableUnlocked: false,
      paidCheckoutAvailable: false,
      logs: [],
      activeVote: null,
      earlierVotes: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/sprints/lantern-deep"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/sprints/:slug", element: createElement(MicroSprintDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("Lantern Deep");
    expect(container.textContent).toContain("75% funded");
    expect(container.textContent).toContain("PACKAGE X-RAY");
    expect(container.textContent).toContain("Core loop playable");
    expect(container.textContent).toContain("Milestones (1/2)");
  });
});
