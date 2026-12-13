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
  createCreatorStream: vi.fn(),
  listShowdowns: vi.fn(),
  listBuildTogetherRooms: vi.fn(),
  listEpisodicSeries: vi.fn(),
  listCreatorSprints: vi.fn(),
  getShowdown: vi.fn(),
  getCreatorStream: vi.fn(),
  getCreatorSprint: vi.fn(),
  getBuildTogetherRoom: vi.fn(),
  getEpisodicSeries: vi.fn(),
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
import { CreatorStreamDetailPage, CreatorStreamDirectoryPage } from "./CreatorStreamPage";
import { EpisodicSeriesDetailPage } from "./EpisodicSeriesPage";
import { MicroSprintDetailPage } from "./MicroSprintPage";
import { ShowdownArenaDetailPage } from "./ShowdownArenaPage";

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
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  setRailTheater(false);
  container.remove();
});

describe("Creator Platform frontend surfaces", () => {
  it("renders the public Live & Play hub with its 5 formats, theater mode toggle, and no duplicate Style Kits pillar", async () => {
    apiMocks.getCreatorPlatformOverview.mockResolvedValue({
      counts: { streams: 2, buildTogether: 1, showdowns: 3, series: 4, sprints: 1 },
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
    expect(container.textContent).not.toContain("Style Kits");
    expect(container.querySelector(".cp-pill-live")).toBeNull();
    expect(container.querySelector(".cp-live-dot")).toBeNull();
    expect(container.querySelectorAll(".cp-pill-dev").length).toBeGreaterThanOrEqual(6);
    expect(container.textContent).toContain("In Development");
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
      counts: { streams: 1, buildTogether: 0, showdowns: 0, series: 0, sprints: 0 },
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

  it("renders Launch a Creator Stream with no slug field, blank defaults, and Engine/AI/Art dropdowns supporting Other", async () => {
    apiMocks.createCreatorStream.mockResolvedValue({
      stream: {
        id: "stream_1",
        slug: "550e8400-e29b-41d4-a716-446655440000",
        title: "Build Day",
        projectTitle: "Night Shift",
        description: "Building a prototype live.",
        engine: "Custom Rust Engine",
        aiTool: "Custom Agent",
        artTool: "Custom Synth",
      },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/live"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/live", element: createElement(CreatorStreamDirectoryPage) }),
            createElement(Route, { path: "/live/:slug", element: createElement("div", null, "Stream Room") }),
          ),
        ),
      );
    });

    const startBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Start a stream"),
    );
    expect(startBtn).toBeTruthy();

    await act(async () => {
      startBtn!.click();
    });

    const form = container.querySelector("form");
    expect(form).toBeTruthy();
    expect(form!.textContent).not.toContain("URL slug");
    const inputs = Array.from(form!.querySelectorAll<HTMLInputElement>("input"));
    for (const input of inputs) {
      expect(input.value).toBe("");
    }
    const selects = Array.from(form!.querySelectorAll<HTMLSelectElement>("select"));
    expect(selects.length).toBe(3);
    for (const select of selects) {
      expect(select.value).toBe("");
      expect(Array.from(select.options).some((opt) => opt.textContent === "Other")).toBe(true);
    }

    // Choosing Other reveals a custom text input for Engine, AI stack, and Art tool
    const setReactValue = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) => {
      const proto =
        el instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : el instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };

    await act(async () => {
      for (const select of selects) {
        setReactValue(select, "__other__");
      }
    });

    const customEngine = form!.querySelector<HTMLInputElement>('input[aria-label="Custom Engine"]');
    const customAi = form!.querySelector<HTMLInputElement>('input[aria-label="Custom AI stack (optional)"]');
    const customArt = form!.querySelector<HTMLInputElement>('input[aria-label="Custom Art / audio tool (optional)"]');
    expect(customEngine).toBeTruthy();
    expect(customAi).toBeTruthy();
    expect(customArt).toBeTruthy();

    const textInputs = Array.from(form!.querySelectorAll<HTMLInputElement>("input:not([aria-label])"));
    const textarea = form!.querySelector<HTMLTextAreaElement>("textarea")!;
    await act(async () => {
      setReactValue(textInputs[0], "Build Day");
      setReactValue(textInputs[1], "Night Shift");
      setReactValue(customEngine!, "Custom Rust Engine");
      setReactValue(customAi!, "Custom Agent");
      setReactValue(customArt!, "Custom Synth");
      setReactValue(textarea, "Building a prototype live.");
    });

    await act(async () => {
      form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(apiMocks.createCreatorStream).toHaveBeenCalledTimes(1);
    const payload = apiMocks.createCreatorStream.mock.calls[0][0];
    expect(payload).not.toHaveProperty("slug");
    expect(payload.engine).toBe("Custom Rust Engine");
    expect(payload.aiTool).toBe("Custom Agent");
    expect(payload.artTool).toBe("Custom Synth");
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
