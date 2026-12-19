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

vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, error: undefined, refresh: vi.fn(), update: vi.fn() }),
  expansionServices: {
    promotion: {
      placements: vi.fn(async () => []),
      event: vi.fn(async () => ({ billable: false, cost: 0 })),
    },
  },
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
  updateCreatorStream: vi.fn(),
  listShowdowns: vi.fn(),
  listBuildTogetherRooms: vi.fn(),
  listEpisodicSeries: vi.fn(),
  listCreatorSprints: vi.fn(),
  getShowdown: vi.fn(),
  getCreatorStream: vi.fn(),
  getCreatorSprint: vi.fn(),
  getBuildTogetherRoom: vi.fn(),
  updateBuildTogetherRoom: vi.fn(),
  getEpisodicSeries: vi.fn(),
  setEpisodeProgress: vi.fn(),
  toggleSeriesFollow: vi.fn(),
  toggleTheoryVote: vi.fn(),
  voteSeriesPoll: vi.fn(),
  postSeriesTheory: vi.fn(),
  subscribeCreatorEvents: vi.fn(() => () => {}),
  voteShowdownTwist: vi.fn(),
  voteShowdownFinal: vi.fn(),
  controlShowdown: vi.fn(),
  postShowdownMessage: vi.fn(),
  respondShowdownInvite: vi.fn(),
  applyToShowdown: vi.fn(),
  inviteShowdownBuilder: vi.fn(),
  updateShowdownStation: vi.fn(),
  backCreatorSprint: vi.fn(),
}));

const videoApiMocks = vi.hoisted(() => ({
  getWatchFeed: vi.fn(),
  getVideoStudioState: vi.fn(),
  formatDuration: (sec: number | null | undefined) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : ""),
  VIDEO_CATEGORY_OPTIONS: [
    { value: "devlog", label: "Devlog" },
    { value: "gameplay", label: "Gameplay" },
    { value: "tutorial", label: "Tutorial" },
    { value: "showcase", label: "Showcase" },
    { value: "replay", label: "Stream Replay" },
    { value: "other", label: "Other" },
  ],
}));

vi.mock("./api", () => apiMocks);
vi.mock("../video/api", () => videoApiMocks);

import { BuildTogetherDetailPage, BuildTogetherDirectoryPage } from "./BuildTogetherPage";
import { CreatorHubPage } from "./CreatorHubPage";
import { CreatorStreamDetailPage, CreatorStreamDirectoryPage } from "./CreatorStreamPage";
import { EpisodicSeriesDetailPage, EpisodicSeriesDirectoryPage } from "./EpisodicSeriesPage";
import { MicroSprintDetailPage, MicroSprintDirectoryPage } from "./MicroSprintPage";
import { ShowdownArenaDetailPage, ShowdownDirectoryPage } from "./ShowdownArenaPage";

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
  videoApiMocks.getVideoStudioState.mockResolvedValue({
    providerConfigured: true,
    channel: { id: "chan_1", ownerId: "p_owner", handle: "josh", title: "Josh", description: "", liveStatus: "offline", hasLiveInput: false, ingestUrl: "", streamKeyLast4: null, livePlaybackUrl: null, pinnedItem: null },
    quota: { tier: "free", maxStoredMinutes: 120, usedStoredMinutes: 0, maxUploadMinutes: 20, maxLiveMinutesPerSession: 180, replayRetentionDays: 14 },
    videos: [],
    linkable: { games: [], products: [], projects: [] },
  });
  videoApiMocks.getWatchFeed.mockResolvedValue({
    liveNow: [],
    videos: [],
    showdowns: [],
    buildTogether: [],
    sprints: [],
    series: [],
    counts: { liveNow: 0, videos: 0, showdowns: 0, buildTogether: 0, sprints: 0, series: 0 },
  });
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  setRailTheater(false);
  container.remove();
});

describe("Creator Platform frontend surfaces", () => {
  it("renders the Live Watch feed with Watch tab, theater toggle, zero Your Channel nav button, and zero fake LIVE badges", async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        root.render(
          createElement(
            MemoryRouter,
            { initialEntries: ["/creator"] },
            createElement(Routes, null, createElement(Route, { path: "/creator", element: createElement(CreatorHubPage) })),
          ),
        );
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
    } finally {
      vi.useRealTimers();
    }

    expect(container.textContent).not.toContain("CREATOR_PLATFORM_ENABLED");
    expect(container.textContent).toContain("Watch");
    expect(container.textContent).not.toContain("Overview");
    expect(container.textContent).toContain("Code with Me");
    expect(container.textContent).toContain("Showdowns");
    expect(container.textContent).toContain("Build Together");
    expect(container.textContent).toContain("In Development");
    expect(container.textContent).toContain("Weekly episodes");
    expect(container.textContent).toContain("Micro-Sprints");
    expect(container.textContent).not.toContain("Your Channel");
    expect(container.querySelector(".fv-pill-live")).toBeNull();
    expect(container.querySelector(".fw-badge-live")).toBeNull();
    expect(container.querySelector(".cp-pill-live")).toBeNull();
    expect(container.textContent).toContain("In Development");
    expect(container.textContent).toContain("Nothing live or uploaded yet");
    expect(container.textContent).not.toContain("Open Your Channel");
    expect(container.textContent).not.toContain("Upload / Go Live");
    expect(container.textContent).not.toContain("Upload a devlog or connect OBS");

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

  it("shows LIVE NOW and uploaded videos on Watch only when real broadcasters and videos exist", async () => {
    videoApiMocks.getVideoStudioState.mockResolvedValue({
    providerConfigured: true,
    channel: { id: "chan_1", ownerId: "p_owner", handle: "josh", title: "Josh", description: "", liveStatus: "offline", hasLiveInput: false, ingestUrl: "", streamKeyLast4: null, livePlaybackUrl: null, pinnedItem: null },
    quota: { tier: "free", maxStoredMinutes: 120, usedStoredMinutes: 0, maxUploadMinutes: 20, maxLiveMinutesPerSession: 180, replayRetentionDays: 14 },
    videos: [],
    linkable: { games: [], products: [], projects: [] },
  });
  videoApiMocks.getWatchFeed.mockResolvedValue({
      liveNow: [
        {
          channelId: "chan_1",
          handle: "kei",
          name: "Kei Amano",
          channelTitle: "Kei Builds",
          title: "Writing the tide shader",
          projectTitle: "Tidewater",
          engine: "Godot 4",
          streamSlug: "shader-pass",
          playbackUrl: "https://stream.mux.com/live_pb_1.m3u8",
          thumbnailUrl: "https://image.mux.com/live_pb_1/thumbnail.jpg",
          startedAt: new Date().toISOString(),
        },
      ],
      videos: [
        {
          id: "vid_1",
          ownerId: "p_owner",
          channelId: "chan_1",
          source: "upload",
          status: "ready",
          errorMessage: null,
          title: "Procedural Lighting Devlog #1",
          description: "Quick walkthrough.",
          tags: ["Godot"],
          category: "devlog",
          visibility: "public",
          durationSeconds: 312,
          aspectRatio: "16:9",
          playbackUrl: "https://stream.mux.com/vid_pb_1.m3u8",
          thumbnailUrl: "https://image.mux.com/vid_pb_1/thumbnail.jpg",
          linkedStreamSlug: null,
          linkedGameSlug: null,
          linkedProductId: null,
          linkedProjectId: null,
          viewCount: 42,
          commentCount: 3,
          expiresAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          publishedAt: new Date().toISOString(),
          creator: { id: "p_owner", handle: "kei", name: "Kei Amano", channelTitle: "Kei Builds" },
        },
      ],
      showdowns: [
        {
          id: "sd_watch_1",
          slug: "one-button-boss",
          number: 47,
          hostId: "p_owner",
          theme: "One Button",
          subtitle: "Single-key boss rush",
          durationMinutes: 90,
          votingDurationSeconds: 180,
          status: "live",
          startedAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 40 * 60_000).toISOString(),
          votingEndsAt: null,
          builders: [
            {
              slot: 1,
              profileId: "p_owner",
              name: "Kei Amano",
              handle: "kei",
              gameTitle: "Iron Jaw",
              gamePitch: "Parry boss",
              engine: "Godot 4",
              aiStack: [],
              accentColor: "#fcc800",
              inviteStatus: "accepted",
              liveStatus: "live",
              liveThumbnailUrl: "https://image.mux.com/live_pb_1/thumbnail.jpg",
            },
          ],
          twists: [],
          winnerSlot: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      buildTogether: [],
      sprints: [
        {
          id: "sp_watch_1",
          slug: "pocket-synth",
          creatorId: "p_owner",
          studioName: "Kei Builds",
          category: "Tool",
          title: "Pocket Synth Toy",
          tagline: "7-day synth tool",
          durationDays: 7,
          goalCents: 10000,
          raisedCents: 6200,
          backerCount: 186,
          pledgeTiersCents: [0, 500],
          startsAt: new Date().toISOString(),
          unlocksAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
          status: "active",
          streamSlug: null,
          deliverableSummary: "Synth app",
          deliverableUrl: null,
          milestones: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_owner", handle: "kei", name: "Kei Amano" },
        },
      ],
      series: [
        {
          id: "sr_watch_1",
          slug: "lighthouse-keepers",
          creatorId: "p_owner",
          creatorStudioLabel: "Kei Builds",
          title: "Lighthouse Keepers",
          tagline: "Weekly narrative puzzle",
          description: "Mystery series",
          genre: "Narrative puzzle",
          releaseSchedule: "Weekly · Thu",
          typicalLengthMinutes: 25,
          savesCarryOver: true,
          accentColor: "#fcc800",
          glintGameSlug: null,
          seasons: [{ number: 1, title: "Season 1", status: "airing" }],
          followerCount: 40,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_owner", handle: "kei", name: "Kei Amano" },
          airedEpisodeCount: 14,
          totalEpisodeCount: 15,
        },
      ],
      counts: { liveNow: 2, videos: 1, showdowns: 1, buildTogether: 0, sprints: 1, series: 1 },
    });

    vi.useFakeTimers();
    try {
      await act(async () => {
        root.render(
          createElement(
            MemoryRouter,
            { initialEntries: ["/creator"] },
            createElement(Routes, null, createElement(Route, { path: "/creator", element: createElement(CreatorHubPage) })),
          ),
        );
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
    } finally {
      vi.useRealTimers();
    }

    expect(container.querySelector(".fw-badge-live")).toBeTruthy();
    expect(container.textContent).toContain("Live now");
    expect(container.textContent).toContain("2 ON AIR");
    expect(container.textContent).toContain("Writing the tide shader");
    expect(container.textContent).toContain("Showdown #47");
    expect(container.textContent).toContain("Procedural Lighting Devlog #1");
    expect(container.textContent).toContain("42 views");
    expect(container.textContent).toContain("WEEKLY EPISODES");
    expect(container.textContent).toContain("EP 14");
    expect(container.textContent).toContain("MICRO-SPRINTS");
    expect(container.textContent).toContain("62%");
    expect(container.textContent).not.toContain("Nothing live or uploaded yet");
  });

  it("switches multi-view layout, active audio station, and renders Lineup table and tabbed rail", async () => {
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
    expect(container.textContent).toContain("LINEUP");
    expect(container.textContent).toContain("Pitch a Twist");
    expect(container.textContent).not.toContain("MATCH RULES");
    expect(container.textContent).not.toContain("Apply for open slot");
    expect(container.textContent).not.toContain("APPLY FOR SLOT");
    expect(container.querySelector(".sd-now-playhead")).toBeTruthy();
    expect(container.querySelector(".sd-now-playhead")?.textContent).toContain("NOW ·");

    const stationOneBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Audio Station 01 Mira Okafor"]',
    );
    const stationTwoBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Audio Station 02 Dev Reyes"]',
    );
    expect(stationOneBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(stationTwoBtn?.getAttribute("aria-pressed")).toBe("false");

    await act(async () => {
      stationTwoBtn!.click();
    });

    expect(stationTwoBtn?.getAttribute("aria-pressed")).toBe("true");
    expect(stationOneBtn?.getAttribute("aria-pressed")).toBe("false");

    const quadBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Quad",
    );
    expect(quadBtn).toBeTruthy();
    await act(async () => {
      quadBtn!.click();
    });
    expect(container.querySelector(".cp-arena-allfour")).toBeTruthy();

    const railTabs = Array.from(container.querySelectorAll<HTMLButtonElement>('.sd-rail-tabs button[role="tab"]'));
    expect(railTabs[0]?.textContent).toContain("Arena Chat");
    expect(railTabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(railTabs[1]?.textContent).toContain("Pitch a Twist");
    expect(container.querySelector('input[placeholder="Say something to the arena"]')).toBeTruthy();

    await act(async () => {
      railTabs[1]!.click();
    });
    expect(railTabs[1]?.getAttribute("aria-selected")).toBe("true");
  });

  it("renders Showdowns directory with single host CTA, live hero quad, voting replays, completed winner share, and working status filters", async () => {
    apiMocks.listShowdowns.mockResolvedValue({
      items: [
        {
          id: "sd_dir_live",
          slug: "one-button-boss-rush",
          number: 12,
          hostId: "p_other",
          theme: "ONE-BUTTON BOSS RUSH",
          subtitle: "Single-key boss fight.",
          durationMinutes: 90,
          votingDurationSeconds: 180,
          status: "live",
          startedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
          endsAt: new Date(Date.now() + 70 * 60_000).toISOString(),
          votingEndsAt: null,
          openSlots: [],
          viewerCount: 18,
          builders: [
            {
              slot: 1,
              profileId: "p_1",
              name: "Tomas K.",
              handle: "tomas_k",
              gameTitle: "Iron Jaw",
              gamePitch: "Parry boss",
              engine: "Godot 4",
              aiStack: ["Codex"],
              accentColor: "#fcc800",
              inviteStatus: "accepted",
              liveStatus: "live",
              liveThumbnailUrl: "https://image.mux.com/live1/thumbnail.jpg",
            },
          ],
          twists: [],
          winnerSlot: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "sd_dir_sched",
          slug: "no-text-allowed",
          number: 13,
          hostId: "p_other",
          theme: "NO TEXT ALLOWED",
          subtitle: "Tell the whole story without text.",
          durationMinutes: 90,
          votingDurationSeconds: 180,
          status: "scheduled",
          startedAt: new Date(Date.now() + 86_400_000).toISOString(),
          endsAt: null,
          votingEndsAt: null,
          openSlots: [3, 4],
          builders: [
            {
              slot: 1,
              profileId: "p_1",
              name: "Kestrel",
              handle: "kestrel_dev",
              gameTitle: "Mute Beacon",
              gamePitch: "Shutters only",
              engine: "Godot 4",
              aiStack: [],
              accentColor: "#fcc800",
              inviteStatus: "accepted",
            },
            {
              slot: 2,
              profileId: "p_2",
              name: "Mira Sol",
              handle: "mira_sol",
              gameTitle: "Signpost",
              gamePitch: "Gestures only",
              engine: "Phaser 3",
              aiStack: [],
              accentColor: "#fc5810",
              inviteStatus: "accepted",
            },
          ],
          twists: [],
          winnerSlot: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "sd_dir_vote",
          slug: "zero-g-heist",
          number: 11,
          hostId: "p_other",
          theme: "ZERO-G VAULT HEIST",
          subtitle: "Watch replays and seal your vote.",
          durationMinutes: 90,
          votingDurationSeconds: 3600,
          status: "voting",
          startedAt: new Date(Date.now() - 180 * 60_000).toISOString(),
          endsAt: new Date(Date.now() - 90 * 60_000).toISOString(),
          votingEndsAt: new Date(Date.now() + 30 * 60_000).toISOString(),
          finalVoteCount: 5,
          builders: [
            {
              slot: 1,
              profileId: "p_1",
              name: "Tomas K.",
              handle: "tomas_k",
              gameTitle: "Airlock Gambit",
              gamePitch: "Zero-G stealth",
              engine: "Godot 4",
              aiStack: [],
              accentColor: "#fcc800",
              inviteStatus: "accepted",
              replayThumbnailUrl: "https://image.mux.com/rep1/thumbnail.jpg",
            },
          ],
          twists: [],
          winnerSlot: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "sd_dir_done",
          slug: "ten-second-dungeon",
          number: 10,
          hostId: "p_other",
          theme: "TEN-SECOND DUNGEON",
          subtitle: "Final tallies revealed.",
          durationMinutes: 60,
          votingDurationSeconds: 180,
          status: "completed",
          startedAt: new Date(Date.now() - 86_400_000).toISOString(),
          endsAt: new Date(Date.now() - 82_800_000).toISOString(),
          votingEndsAt: new Date(Date.now() - 82_000_000).toISOString(),
          finalVoteCount: 4,
          winnerSlot: 2,
          winnerVoteCount: 3,
          winnerVotePercent: 75,
          builders: [
            {
              slot: 1,
              profileId: "p_1",
              name: "Kestrel",
              handle: "kestrel_dev",
              gameTitle: "Collapse Floor",
              gamePitch: "Run",
              engine: "Godot 4",
              aiStack: [],
              accentColor: "#fcc800",
              inviteStatus: "accepted",
            },
            {
              slot: 2,
              profileId: "p_2",
              name: "Mira Sol",
              handle: "mira_sol",
              gameTitle: "Countdown Crypt",
              gamePitch: "Dash",
              engine: "Phaser 3",
              aiStack: [],
              accentColor: "#fc5810",
              inviteStatus: "accepted",
            },
          ],
          twists: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/showdowns"] },
          createElement(Routes, null, createElement(Route, { path: "/showdowns", element: createElement(ShowdownDirectoryPage) })),
        ),
      );
    });

    const hostButtons = Array.from(container.querySelectorAll("button")).filter((b) =>
      b.textContent?.toLowerCase().includes("host"),
    );
    expect(hostButtons.length).toBe(1);
    expect(container.textContent).toContain("ONE-BUTTON BOSS RUSH");
    expect(container.textContent).not.toContain("STATION 04 · OPEN");
    expect(container.textContent).toContain("18 watching");
    expect(container.textContent).toContain("NO TEXT ALLOWED");
    expect(container.textContent).toContain("2 OPEN SLOTS");
    expect(container.textContent).toContain("ZERO-G VAULT HEIST");
    expect(container.textContent).toContain("5 sealed votes");
    expect(container.textContent).toContain("TEN-SECOND DUNGEON");
    expect(container.textContent).toContain("WINNER · 02");
    expect(container.textContent).toContain("75% of 4 sealed votes");

    const votingFilterTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')).find((b) =>
      b.textContent?.includes("Voting"),
    );
    expect(votingFilterTab).toBeTruthy();
    await act(async () => {
      votingFilterTab!.click();
    });
    expect(container.textContent).toContain("ZERO-G VAULT HEIST");
    expect(container.textContent).not.toContain("ONE-BUTTON BOSS RUSH");
    expect(container.textContent).not.toContain("TEN-SECOND DUNGEON");
  });

  it("renders replay chapter seek timestamps and live viewer counts on Code with Me", async () => {
    apiMocks.getCreatorStream.mockResolvedValue({
      stream: {
        id: "stream_replay_1",
        slug: "godot-lantern",
        hostId: "p_other",
        title: "Lantern Physics Pass",
        projectTitle: "Lantern Rock",
        description: "Tuning coastal fog and swing physics.",
        engine: "Godot 4",
        aiTool: "Claude Code",
        artTool: "",
        livePlaybackUrl: null,
        replayVideoId: "vid_rep_1",
        replayPlaybackUrl: "https://stream.mux.com/pb_rep_1.m3u8",
        replayThumbnailUrl: "https://image.mux.com/pb_rep_1/thumbnail.jpg",
        dayDurationHours: 6,
        status: "ended",
        activePitchId: null,
        activePitchStartedAt: null,
        pinnedNotice: "",
        startedAt: new Date(Date.now() - 3600_000).toISOString(),
        endedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      host: { id: "p_other", handle: "tide", name: "Tide Dev" },
      channel: { hasLiveInput: true, liveStatus: "offline", liveStartedAt: null },
      viewerCount: 14,
      isHost: false,
      activePitch: null,
      pitches: [],
      shipped: [
        {
          id: "ship_1",
          streamId: "stream_replay_1",
          sequence: 1,
          pitchId: null,
          summary: "Added wind-reactive fog shader",
          pitchedByHandle: "tide",
          pitchedByName: "Tide Dev",
          votes: 9,
          buildMinutes: 18,
          videoOffsetSeconds: 872,
          shippedAt: new Date().toISOString(),
        },
      ],
      messages: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/live/godot-lantern"] },
          createElement(Routes, null, createElement(Route, { path: "/live/:slug", element: createElement(CreatorStreamDetailPage) })),
        ),
      );
    });

    expect(container.textContent).toContain("14 watching");
    expect(container.textContent).toContain("Added wind-reactive fog shader");
    const seekBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("▶ 14:32"),
    );
    expect(seekBtn).toBeTruthy();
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
    expect(container.textContent).toContain("SCHEDULED · 1 CREATORS, 90 MIN");
    expect(container.textContent).toContain("Waiting for match start.");
    expect(container.textContent).not.toContain("LIVE ·");
    expect(container.textContent).not.toContain("MATCH COMPLETE");
    expect(container.textContent).not.toContain("ENDED");
  });

  it("renders Creator Stream tabbed Pitch/Chat board and Checkpoints changelog without cross-promoting Micro-Sprints", async () => {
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

    expect(container.textContent).toContain("#01");
    expect(container.textContent).toContain("Fog beam shader and buoy physics");
    expect(container.textContent).not.toContain("LINKED MICRO-SPRINT");
    expect(container.textContent).not.toContain("Lantern Rock 7-Day Sprint");
    expect(apiMocks.listCreatorSprints).not.toHaveBeenCalled();

    const railTabs = Array.from(container.querySelectorAll('.cwm-rail-tabs [role="tab"]')) as HTMLButtonElement[];
    expect(railTabs.map((b) => b.textContent?.replace(/\d+/g, "").trim())).toEqual([
      "Live Chat",
      "Pitch Board",
    ]);
    expect(railTabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(container.textContent).toContain("Fog looks great!");

    await act(async () => {
      railTabs[1]!.click();
    });

    expect(railTabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(container.textContent).toContain("PITCH QUEUE");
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

  it("renders Episodic Series Spoiler Shield, inline episode video playback, real chapter buttons, theory verdict counts, poll, and spoiler-safe recap", async () => {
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
        releaseSchedule: "Fridays, 6:00 PM EST",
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
          durationMinutes: 24,
          airsAt: new Date(Date.now() - 10 * 86_400_000).toISOString(),
          status: "aired",
          cliffhangerTeaser: "",
          recapSummary: "You opened the floodgate.",
          playUrl: null,
          videoId: "vid_ep1",
          attachedVideo: {
            id: "vid_ep1",
            title: "Low Water Devlog",
            status: "ready",
            durationSeconds: 180,
            playbackUrl: "https://stream.mux.com/ep1_pb.m3u8",
            thumbnailUrl: "https://image.mux.com/ep1_pb/thumbnail.jpg",
          },
          completed: true,
        },
        {
          id: "ep_2",
          seriesId: "ser_1",
          seasonNumber: 1,
          episodeNumber: 2,
          title: "Sunken Pier",
          synopsis: "Follow the bell line.",
          withholdTitleUntilPreviousAirs: false,
          durationMinutes: 28,
          airsAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
          status: "aired",
          cliffhangerTeaser: "",
          recapSummary: "You found the second winch.",
          playUrl: "https://glint.joinfoundry.xyz/play/wrackline-ep2",
          completed: false,
        },
        {
          id: "ep_3",
          seriesId: "ser_1",
          seasonNumber: 1,
          episodeNumber: 3,
          title: "Title withheld until Episode 2 airs",
          synopsis: "The synopsis surfaces once the prior episode airs.",
          withholdTitleUntilPreviousAirs: true,
          durationMinutes: 30,
          airsAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
          status: "scheduled",
          cliffhangerTeaser: "Who rang the bell under the lock?",
          recapSummary: "",
          playUrl: null,
          completed: false,
        },
      ],
      nextEpisode: {
        id: "ep_3",
        seriesId: "ser_1",
        seasonNumber: 1,
        episodeNumber: 3,
        title: "Title withheld until Episode 2 airs",
        synopsis: "The synopsis surfaces once the prior episode airs.",
        withholdTitleUntilPreviousAirs: true,
        durationMinutes: 30,
        airsAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
        status: "scheduled",
        cliffhangerTeaser: "Who rang the bell under the lock?",
        recapSummary: "",
        playUrl: null,
        completed: false,
      },
      recapItems: [{ episodeNumber: 1, title: "Low Water", summary: "You opened the floodgate." }],
      nextLockedRecap: { episodeNumber: 2, title: "Sunken Pier" },
      activePoll: {
        id: "poll_1",
        seriesId: "ser_1",
        episodeNumber: 2,
        prompt: "A lantern blinks from Pier 0.",
        question: "Who lit the harbor lantern?",
        options: [
          { id: "o1", label: "The harbormaster" },
          { id: "o2", label: "An automated relay" },
        ],
        closesAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        status: "open",
        totalVotes: 4,
        counts: { o1: 3, o2: 1 },
        viewerOptionId: null,
      },
      theoryCounts: { all: 1, holding: 0, confirmed: 1, sunk: 0 },
      theories: [
        {
          id: "th_1",
          seriesId: "ser_1",
          authorId: "p_2",
          authorHandle: "mira",
          authorName: "Mira",
          title: "The floodgate timer runs on lunar drift",
          body: "The Ep 1 markings repeat every 24h 50m.",
          spoilerThroughEpisode: 1,
          evidenceEpisodes: [1],
          verdict: "confirmed",
          verdictEpisode: 2,
          creatorReply: "Confirmed. Good eye.",
          creatorReplyAt: new Date().toISOString(),
          voteCount: 12,
          viewerVoted: false,
          createdAt: new Date().toISOString(),
        },
      ],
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
    expect(container.textContent).toContain("1 of 2 aired · Through Ep 1");
    expect(container.textContent).toContain("Watch video");
    expect(container.textContent).toContain("Play chapter");
    expect(container.textContent).toContain("2 theories past Ep 1 are shielded");
    expect(container.textContent).toContain("Who lit the harbor lantern?");
    expect(container.textContent).toContain("You opened the floodgate.");
    expect(container.textContent).toContain("E02 Sunken Pier · mark it played to unlock this recap.");

    // Clicking Watch video opens inline player without fake Play chapter buttons on video-only episode
    const watchBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Watch video",
    );
    expect(watchBtn).toBeTruthy();
    await act(async () => {
      watchBtn!.click();
    });
    expect(container.textContent).toContain("■ PLAYING · E01");
    expect(container.textContent).toContain("Close video");

    // Clicking Reveal anyway requests unshielded theories
    const revealBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Reveal anyway",
    );
    expect(revealBtn).toBeTruthy();
    await act(async () => {
      revealBtn!.click();
    });
    expect(apiMocks.getEpisodicSeries).toHaveBeenLastCalledWith("wrackline", {
      revealSpoilers: true,
      verdict: "all",
    });

    // Mobile 3-tab switcher toggles active section
    const mobileTabs = Array.from(container.querySelectorAll<HTMLButtonElement>('.we-mobile-tabs [role="tab"]'));
    expect(mobileTabs.map((t) => t.textContent?.trim())).toEqual(["Episodes", "Theories", "Poll & Recap"]);
    await act(async () => {
      mobileTabs[2]!.click();
    });
    expect(container.querySelector('.we-detail-sections')?.getAttribute("data-mobile-tab")).toBe("poll");
  });

  it("renders Weekly Episodes directory featured hero, dynamic genre filters, and status filters without duplicating featured series", async () => {
    apiMocks.listEpisodicSeries.mockResolvedValue({
      items: [
        {
          id: "ser_ash",
          slug: "ashline-station",
          creatorId: "p_other",
          creatorStudioLabel: "Quiet Hours",
          title: "ASHLINE STATION",
          tagline: "The station went dark for nine minutes.",
          description: "Orbital mystery series.",
          genre: "Sci-Fi Mystery",
          releaseSchedule: "Fridays, 6:00 PM EST",
          typicalLengthMinutes: 25,
          savesCarryOver: true,
          accentColor: "#fcc800",
          glintGameSlug: null,
          seasons: [{ number: 1, title: "Season 1", status: "airing" }],
          followerCount: 42,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_other", handle: "kestrel", name: "Kestrel Lane" },
          airedEpisodeCount: 3,
          totalEpisodeCount: 5,
          viewerCompletedCount: 2,
          viewerHighestCompletedEpisodeNumber: 2,
          latestAiredEpisode: {
            id: "ep_3",
            seasonNumber: 1,
            episodeNumber: 3,
            title: "The Second Manifest",
            durationMinutes: 28,
            airsAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
            attachedVideo: {
              id: "vid_3",
              title: "The Second Manifest",
              status: "ready",
              durationSeconds: 200,
              playbackUrl: "https://stream.mux.com/ash_ep3.m3u8",
              thumbnailUrl: "https://image.mux.com/ash_ep3/thumbnail.jpg",
            },
          },
          nextEpisode: {
            id: "ep_4",
            seasonNumber: 1,
            episodeNumber: 4,
            title: "Dead Reckoning",
            airsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
          },
          episodeTrack: [
            { id: "e1", seasonNumber: 1, episodeNumber: 1, status: "aired", airsAt: new Date().toISOString(), completed: true },
            { id: "e2", seasonNumber: 1, episodeNumber: 2, status: "aired", airsAt: new Date().toISOString(), completed: true },
            { id: "e3", seasonNumber: 1, episodeNumber: 3, status: "aired", airsAt: new Date().toISOString(), completed: false },
            { id: "e4", seasonNumber: 1, episodeNumber: 4, status: "scheduled", airsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(), completed: false },
          ],
        },
        {
          id: "ser_ferry",
          slug: "clockwork-ferry",
          creatorId: "p_2",
          creatorStudioLabel: "Tomas Games",
          title: "CLOCKWORK FERRY",
          tagline: "Harbor puzzle-box.",
          description: "Mechanical river ferry.",
          genre: "Tactical Puzzle",
          releaseSchedule: "Tuesdays, 7:00 PM EST",
          typicalLengthMinutes: 20,
          savesCarryOver: true,
          accentColor: "#38bdf8",
          glintGameSlug: null,
          seasons: [{ number: 1, title: "Season 1", status: "completed" }],
          followerCount: 27,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_2", handle: "tomas", name: "Tomas K." },
          airedEpisodeCount: 3,
          totalEpisodeCount: 3,
          viewerCompletedCount: 3,
          viewerHighestCompletedEpisodeNumber: 3,
          latestAiredEpisode: null,
          nextEpisode: null,
          episodeTrack: [],
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/series"] },
          createElement(Routes, null, createElement(Route, { path: "/series", element: createElement(EpisodicSeriesDirectoryPage) })),
        ),
      );
    });

    expect(container.querySelector(".we-featured")?.textContent).toContain("ASHLINE STATION");
    expect(container.querySelector(".we-featured")?.textContent).toContain("Dead Reckoning");
    expect(container.querySelector(".we-featured")?.textContent).toContain("THROUGH EP 2");
    expect(container.querySelector(".we-dir-grid")?.textContent).toContain("CLOCKWORK FERRY");
    expect(container.querySelector(".we-dir-grid")?.textContent).not.toContain("ASHLINE STATION");

    // Dynamic genre filter derived from real series genres surfaces Ashline Station
    const scifiTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.we-filter-tab[role="tab"]')).find(
      (b) => b.textContent?.trim() === "Sci-Fi Mystery",
    );
    expect(scifiTab).toBeTruthy();
    await act(async () => {
      scifiTab!.click();
    });
    expect(container.querySelector(".we-featured")).toBeNull();
    expect(container.querySelector(".we-dir-grid")?.textContent).toContain("ASHLINE STATION");
    expect(container.querySelector(".we-dir-grid")?.textContent).not.toContain("CLOCKWORK FERRY");

    // Reset genre and filter by Complete status
    const allGenresTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.we-filter-tab[role="tab"]')).find(
      (b) => b.textContent?.trim() === "All genres",
    );
    const completeTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.we-filter-tab[role="tab"]')).find(
      (b) => b.textContent?.trim() === "Complete",
    );
    await act(async () => {
      allGenresTab!.click();
      completeTab!.click();
    });
    expect(container.querySelector(".we-dir-grid")?.textContent).toContain("CLOCKWORK FERRY");
    expect(container.querySelector(".we-dir-grid")?.textContent).not.toContain("ASHLINE STATION");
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
    expect(payload).not.toHaveProperty("streamEmbedUrl");
    expect(payload.engine).toBe("Custom Rust Engine");
    expect(payload.aiTool).toBe("Custom Agent");
    expect(payload.artTool).toBe("Custom Synth");
  });

  it("renders Micro-Sprint arc, build logs without fake capture placeholders, tabbed Today's/Past Votes, deliverable checklist, and mobile tabs", async () => {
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
        startsAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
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
      logs: [
        {
          id: "log_3",
          sprintId: "sp_2",
          dayNumber: 3,
          title: "Pressure gauge locks at depth",
          body: "Added oxygen drain curve and hull creaks.",
          milestoneLabel: "Core loop playable",
          captureImageUrl: null,
          captureCaption: null,
          createdAt: new Date().toISOString(),
        },
      ],
      activeVote: {
        id: "sv_open",
        sprintId: "sp_2",
        dayNumber: 3,
        question: "What guards the trench floor?",
        subtitle: "Winner gets built on Day 4",
        closesAt: new Date(Date.now() + 10 * 3600_000).toISOString(),
        status: "open",
        options: [
          { id: "o1", title: "The Angler", description: "Hunts your lantern." },
          { id: "o2", title: "The Wreck", description: "Awakens when pinged." },
        ],
        totalVotes: 4,
        counts: { o1: 3, o2: 1 },
        viewerOptionId: null,
      },
      earlierVotes: [
        {
          id: "sv_old",
          sprintId: "sp_2",
          dayNumber: 1,
          question: "Pick the hull palette",
          subtitle: "Closed Day 1",
          closesAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
          status: "closed",
          options: [
            { id: "po1", title: "Brass & teal", description: "Deep diving bell." },
            { id: "po2", title: "Hazard orange", description: "Industrial rig." },
          ],
          totalVotes: 5,
          counts: { po1: 4, po2: 1 },
          viewerOptionId: null,
        },
      ],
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
    expect(container.textContent).toContain("75% FUNDED");
    expect(container.textContent).toContain("SPRINT ARC");
    expect(container.textContent).toContain("Pressure gauge locks at depth");
    expect(container.querySelector(".ms-log-figure")).toBeNull();
    expect(container.textContent).toContain("Core loop playable");
    expect(container.textContent).toContain("MILESTONE CHECKLIST");
    expect(container.textContent).toContain("1/2");
    expect(container.textContent).toContain("What guards the trench floor?");
    expect(container.textContent).toContain("Back to unlock voting. $0 RSVP counts.");

    // Switch to Past Votes tab inside the vote card
    const pastTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.ms-vote-tabs [role="tab"]')).find(
      (b) => b.textContent?.includes("Past Votes (1)"),
    );
    expect(pastTab).toBeTruthy();
    await act(async () => {
      pastTab!.click();
    });
    expect(container.textContent).toContain("Pick the hull palette");
    expect(container.textContent).toContain("Brass & teal");

    // Switch mobile detail tabs
    const mobileTabs = Array.from(container.querySelectorAll<HTMLButtonElement>('.ms-mobile-tabs [role="tab"]'));
    expect(mobileTabs).toHaveLength(3);
    await act(async () => {
      mobileTabs[2]!.click();
    });
    expect(container.querySelector(".ms-detail-shell")?.getAttribute("data-mobile-tab")).toBe("milestones");
  });

  it("renders Micro-Sprints directory featured hero, free community sprint card, shipped section, and status/category filters", async () => {
    apiMocks.listCreatorSprints.mockResolvedValue({
      items: [
        {
          id: "sp_feat",
          slug: "rustbelt-drift-7d",
          creatorId: "p_1",
          studioName: "Mira Sol Dev",
          category: "Game prototype",
          title: "Rustbelt Drift",
          tagline: "7-day arcade drift racer.",
          durationDays: 7,
          goalCents: 25000,
          raisedCents: 16500,
          backerCount: 14,
          pledgeTiersCents: [0, 500, 1000],
          startsAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
          unlocksAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
          status: "active",
          streamSlug: null,
          deliverableSummary: "Playable browser build.",
          deliverableUrl: null,
          milestones: [
            { id: "m1", title: "Drift physics", targetDay: 1, status: "done", completedDay: 1 },
            { id: "m2", title: "Track #3 hazard", targetDay: 5, status: "in_progress", completedDay: null },
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_1", handle: "mira", name: "Mira Sol" },
          currentDay: 4,
          latestLog: {
            id: "l1",
            sprintId: "sp_feat",
            dayNumber: 4,
            title: "Drift boost arc live",
            body: "Rear-tire boost arc added.",
            milestoneLabel: null,
            captureImageUrl: null,
            captureCaption: null,
            createdAt: new Date().toISOString(),
          },
          activeVote: {
            id: "v1",
            dayNumber: 4,
            question: "Pick Track #3 hazard",
            closesAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
            optionCount: 3,
            totalVotes: 8,
            leadingOption: { id: "o1", title: "Rain-slick overpass", votes: 5, percent: 63 },
          },
        },
        {
          id: "sp_free",
          slug: "signal-tower",
          creatorId: "p_2",
          studioName: "Pike Lab",
          category: "Tool",
          title: "Signal Tower Synth",
          tagline: "Zero-dependency WebAudio SFX pack.",
          durationDays: 5,
          goalCents: 0,
          raisedCents: 0,
          backerCount: 9,
          pledgeTiersCents: [0],
          startsAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
          unlocksAt: new Date(Date.now() + 4 * 86_400_000).toISOString(),
          status: "active",
          streamSlug: null,
          deliverableSummary: "TS WebAudio synth module.",
          deliverableUrl: null,
          milestones: [{ id: "m3", title: "Synth core", targetDay: 1, status: "done", completedDay: 1 }],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_2", handle: "devon", name: "Devon Pike" },
          currentDay: 2,
          latestLog: null,
          activeVote: null,
        },
        {
          id: "sp_done",
          slug: "grapple-goat",
          creatorId: "p_3",
          studioName: "Hoofbeat",
          category: "Game prototype",
          title: "Grapple Goat",
          tagline: "12 grapple levels.",
          durationDays: 7,
          goalCents: 30000,
          raisedCents: 41000,
          backerCount: 58,
          pledgeTiersCents: [0, 500],
          startsAt: new Date(Date.now() - 14 * 86_400_000).toISOString(),
          unlocksAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
          status: "unlocked",
          streamSlug: null,
          deliverableSummary: "12 grapple levels and speedrun timer.",
          deliverableUrl: null,
          milestones: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creator: { id: "p_3", handle: "kit", name: "Kit Ferreira" },
          currentDay: 7,
          latestLog: null,
          activeVote: null,
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/sprints"] },
          createElement(Routes, null, createElement(Route, { path: "/sprints", element: createElement(MicroSprintDirectoryPage) })),
        ),
      );
    });

    expect(container.querySelector(".ms-featured")?.textContent).toContain("Rustbelt Drift");
    expect(container.querySelector(".ms-featured")?.textContent).toContain("Drift boost arc live");
    expect(container.querySelector(".ms-featured")?.textContent).toContain("Pick Track #3 hazard");
    expect(container.querySelector(".ms-active-grid")?.textContent).toContain("Signal Tower Synth");
    expect(container.querySelector(".ms-active-grid")?.textContent).toContain("FREE COMMUNITY SPRINT");
    expect(container.querySelector(".ms-active-grid")?.textContent).not.toContain("Rustbelt Drift");
    expect(container.querySelector(".ms-shipped-grid")?.textContent).toContain("Grapple Goat");
    expect(container.querySelector(".ms-shipped-grid")?.textContent).toContain("OPEN DELIVERABLE");

    // Clicking Shipped status tab shows only Grapple Goat
    const shippedTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.ms-status-tab[role="tab"]')).find(
      (b) => b.textContent?.includes("Shipped"),
    );
    await act(async () => {
      shippedTab!.click();
    });
    expect(container.querySelector(".ms-featured")).toBeNull();
    expect(container.querySelector(".ms-shipped-grid")?.textContent).toContain("Grapple Goat");
    expect(container.querySelector(".ms-active-grid")).toBeNull();

    // Reset to All and filter by Free community
    const allTab = Array.from(container.querySelectorAll<HTMLButtonElement>('.ms-status-tab[role="tab"]')).find(
      (b) => b.textContent?.includes("All"),
    );
    const freeChip = Array.from(container.querySelectorAll<HTMLButtonElement>(".ms-cat-chip")).find(
      (b) => b.textContent?.trim() === "Free community",
    );
    await act(async () => {
      allTab!.click();
      freeChip!.click();
    });
    expect(container.querySelector(".ms-active-grid")?.textContent).toContain("Signal Tower Synth");
    expect(container.querySelector(".ms-active-grid")?.textContent).not.toContain("Rustbelt Drift");
    expect(container.querySelector(".ms-shipped-grid")).toBeNull();
  });

  it("renders Showdown invite accept controls for invited builder and host applicant approval queue", async () => {
    apiMocks.respondShowdownInvite.mockResolvedValue({ ok: true, inviteStatus: "accepted", slot: 2 });
    apiMocks.inviteShowdownBuilder.mockResolvedValue({
      builder: {
        slot: 3,
        profileId: "p_app",
        name: "Sora",
        handle: "sora",
        gameTitle: "Pulse Drift",
        gamePitch: "Zero-G racer.",
        engine: "Three.js",
        aiStack: [],
        accentColor: "#22c55e",
        inviteStatus: "accepted",
      },
    });
    apiMocks.getShowdown.mockResolvedValue({
      showdown: {
        id: "sd_inv",
        slug: "gravity-flip",
        number: 7,
        hostId: "p_owner",
        theme: "GRAVITY FLIP",
        subtitle: "Invert gravity mid-air.",
        durationMinutes: 60,
        votingDurationSeconds: 150,
        status: "scheduled",
        startedAt: null,
        endsAt: null,
        votingEndsAt: null,
        builders: [
          {
            slot: 1,
            profileId: "p_owner",
            name: "Josh",
            handle: "josh",
            gameTitle: "Upfall",
            gamePitch: "Flip rooms.",
            engine: "Godot 4",
            aiStack: [],
            accentColor: "#fcc800",
            inviteStatus: "accepted",
          },
          {
            slot: 2,
            profileId: "p_guest",
            name: "Mira",
            handle: "mira",
            gameTitle: "Orbit",
            gamePitch: "Spin gravity.",
            engine: "Phaser",
            aiStack: [],
            accentColor: "#fc5810",
            inviteStatus: "invited",
          },
        ],
        twists: [],
        winnerSlot: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isHost: true,
      openSlots: [3, 4],
      viewerBuilder: {
        slot: 2,
        profileId: "p_owner",
        name: "Josh",
        handle: "josh",
        gameTitle: "Orbit",
        gamePitch: "Spin gravity.",
        engine: "Phaser",
        aiStack: [],
        accentColor: "#fc5810",
        inviteStatus: "invited",
      },
      viewerApplicant: null,
      applicants: [
        {
          id: "sdapp_1",
          profileId: "p_app",
          handle: "sora",
          name: "Sora",
          gameTitle: "Pulse Drift",
          gamePitch: "Zero-G racer.",
          engine: "Three.js",
          aiStack: [],
          note: "OBS connected.",
          status: "pending",
          createdAt: new Date().toISOString(),
          reviewedAt: null,
        },
      ],
      twistTallies: {},
      finalVote: { sealed: true, total: 0, counts: null, viewerChoice: null },
      messages: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/showdowns/gravity-flip"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/showdowns/:slug", element: createElement(ShowdownArenaDetailPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("You are invited to Station 02");
    expect(container.textContent).toContain("Lock roster & start live");
    expect(container.textContent).toContain("PENDING STATION APPLICATIONS (1)");
    expect(container.textContent).toContain("Pulse Drift");
    expect(container.textContent).toContain("INVITE BUILDER BY @HANDLE (2 OPEN SLOTS)");

    const acceptBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Accept Invite"),
    );
    expect(acceptBtn).toBeTruthy();
    await act(async () => {
      acceptBtn!.click();
    });
    expect(apiMocks.respondShowdownInvite).toHaveBeenCalledWith("gravity-flip", "accept");

    const approveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Approve (Station 03)"),
    );
    expect(approveBtn).toBeTruthy();
    await act(async () => {
      approveBtn!.click();
    });
    expect(apiMocks.inviteShowdownBuilder).toHaveBeenCalledWith("gravity-flip", {
      applicantId: "sdapp_1",
      decision: "approve",
    });
  });

  it("renders a single create CTA in the page header (never duplicated in subnav or empty state) across Live directories", async () => {
    const cases = [
      { route: "/showdowns", render: () => createElement(ShowdownDirectoryPage), label: "Host a showdown" },
      { route: "/series", render: () => createElement(EpisodicSeriesDirectoryPage), label: "Start a series" },
      { route: "/sprints", render: () => createElement(MicroSprintDirectoryPage), label: "Start a sprint" },
      { route: "/live", render: () => createElement(CreatorStreamDirectoryPage), label: "Start a stream" },
      { route: "/build-together", render: () => createElement(BuildTogetherDirectoryPage), label: "New room" },
    ];

    try {
      for (const c of cases) {
        mockSession.profileId = "p_owner";
        await act(async () => {
          root.render(
            createElement(MemoryRouter, { key: `${c.route}-in`, initialEntries: [c.route] }, c.render()),
          );
        });
        const subnavButtons = Array.from(container.querySelectorAll(".cp-subnav-actions button, .cp-subnav-actions a")).filter(
          (el) => !el.classList.contains("cp-theater-btn"),
        );
        expect(subnavButtons).toHaveLength(0);
        const matchingCtas = Array.from(container.querySelectorAll("button")).filter((b) =>
          b.textContent?.toLowerCase().includes(c.label.toLowerCase()),
        );
        expect(matchingCtas).toHaveLength(1);

        mockSession.profileId = null;
        await act(async () => {
          root.render(
            createElement(MemoryRouter, { key: `${c.route}-out`, initialEntries: [c.route] }, c.render()),
          );
        });
        expect(container.textContent).not.toContain("Sign in to ");
        const signedOutCtas = Array.from(container.querySelectorAll("button")).filter((b) =>
          b.textContent?.toLowerCase().includes(c.label.toLowerCase()),
        );
        expect(signedOutCtas).toHaveLength(0);
      }
    } finally {
      mockSession.profileId = "p_owner";
    }
  });

  it("renders boosted pitches, PASS badges, and Showdown direct Station Backing controls", async () => {
    apiMocks.getCreatorStream.mockResolvedValue({
      stream: {
        id: "str_boost_1",
        slug: "boost-live",
        hostId: "p_other_host",
        title: "Shader Live",
        projectTitle: "Prism",
        description: "Building live.",
        engine: "Godot 4",
        aiTool: "",
        artTool: "",
        dayDurationHours: 4,
        status: "live",
        activePitchId: null,
        activePitchStartedAt: null,
        pinnedNotice: "",
        startedAt: new Date().toISOString(),
        endedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      host: { id: "p_other_host", handle: "otherhost", name: "Other Host" },
      isHost: false,
      activePitch: null,
      pitches: [
        {
          id: "pitch_b1",
          streamId: "str_boost_1",
          authorId: "p_fan",
          authorHandle: "fan1",
          authorName: "Fan One",
          body: "Add grappling hook",
          status: "queued",
          voteCount: 3,
          boostCents: 500,
          boostCount: 1,
          viewerVoted: false,
          createdAt: new Date().toISOString(),
          startedAt: null,
          shippedAt: null,
          buildMinutes: null,
        },
      ],
      shipped: [],
      messages: [
        {
          id: "msg_pass_1",
          streamId: "str_boost_1",
          authorId: "p_pass",
          authorHandle: "passfan",
          authorName: "Pass Fan",
          role: "viewer",
          kind: "chat",
          body: "Hype stream!",
          pitchId: null,
          authorIsMember: false,
          authorHasPass: true,
          createdAt: new Date().toISOString(),
        },
      ],
      support: {
        paymentsConfigured: true,
        tippingEnabled: true,
        creatorPayoutReady: true,
        tipLimits: { minCents: 200, maxCents: 50000, maxMessageLength: 280 },
        membershipPlan: null,
        viewerMembership: null,
        recentTips: [],
        tipCount: 0,
        tipTotalCents: 0,
      },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "stream-boost", initialEntries: ["/live/boost-live"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/live/:slug", element: createElement(CreatorStreamDetailPage) }),
          ),
        ),
      );
    });

    // Live Chat shows PASS badge
    expect(container.textContent).toContain("@passfan");
    expect(container.querySelector(".cwm-badge-pass")?.textContent).toBe("PASS");

    // Switch to Pitch Board and verify $5 BOOSTED badge + Boost button
    const pitchTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Pitch Board"),
    ) as HTMLButtonElement;
    await act(async () => {
      pitchTab.click();
    });
    expect(container.textContent).toContain("$5 BOOSTED");
    expect(container.textContent).toContain("Boost");

    // Showdown Station Backing + PASS badge
    apiMocks.getShowdown.mockResolvedValue({
      showdown: {
        id: "sd_back_1",
        slug: "back-arena",
        number: 20,
        hostId: "p_other_host",
        theme: "DIRECT BACKING",
        subtitle: "Zero escrow station backing",
        durationMinutes: 60,
        votingDurationSeconds: 120,
        status: "live",
        startedAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 20 * 60_000).toISOString(),
        votingEndsAt: null,
        builders: [
          {
            slot: 1,
            profileId: "p_station_1",
            name: "Station Dev",
            handle: "stationdev",
            gameTitle: "Dash Spire",
            gamePitch: "Fast dasher",
            engine: "Godot 4",
            aiStack: [],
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
      messages: [
        {
          id: "amsg_pass_1",
          showdownId: "sd_back_1",
          authorId: "p_pass",
          authorHandle: "passfan",
          authorName: "Pass Fan",
          role: "viewer",
          kind: "chat",
          authorHasPass: true,
          body: "Go Station 01!",
          createdAt: new Date().toISOString(),
        },
      ],
      backing: {
        stationBackingCents: { "1": 1000 },
        stationPayoutReady: { "1": true },
        hostPayoutReady: true,
        totalBackedCents: 1000,
      },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { key: "sd-back", initialEntries: ["/showdowns/back-arena"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/showdowns/:slug", element: createElement(ShowdownArenaDetailPage) }),
          ),
        ),
      );
    });

    expect(container.querySelector(".sd-badge-pass")?.textContent).toBe("PASS");
    expect(container.textContent).toContain("$10 backed");
    expect(container.textContent).toContain("Back");
  });
});
