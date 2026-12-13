// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: { profileId: "p_owner" }, blockedPeople: [], projects: [], roles: [], profiles: [] },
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
  FoundryHeader: () => createElement("nav", { "data-testid": "foundry-rail" }),
}));

const videoMocks = vi.hoisted(() => ({
  VIDEO_CATEGORY_OPTIONS: [
    { value: "devlog", label: "Devlog" },
    { value: "gameplay", label: "Gameplay" },
    { value: "tutorial", label: "Tutorial" },
    { value: "showcase", label: "Showcase" },
    { value: "replay", label: "Stream Replay" },
    { value: "other", label: "Other" },
  ],
  formatDuration: (sec: number | null | undefined) =>
    sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : "",
  getVideoDetail: vi.fn(),
  recordVideoView: vi.fn(),
  postVideoComment: vi.fn(),
  deleteVideoComment: vi.fn(),
  getPublicChannel: vi.fn(),
  setChannelFollow: vi.fn(),
  getVideoStudioState: vi.fn(),
  updateStudioChannel: vi.fn(),
  provisionStudioLiveInput: vi.fn(),
  revealStudioStreamKey: vi.fn(),
  rotateStudioStreamKey: vi.fn(),
  createStudioDirectUpload: vi.fn(),
  syncStudioUpload: vi.fn(),
  updateStudioVideo: vi.fn(),
  deleteStudioVideo: vi.fn(),
  uploadVideoFileResumable: vi.fn(),
}));

vi.mock("./api", () => videoMocks);

import { CreatorChannelPage } from "./CreatorChannelPage";
import { WatchVideoPage } from "./WatchVideoPage";
import { WorkspaceChannelPage } from "./WorkspaceChannelPage";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.clearAllMocks();
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

describe("Native Foundry Video pages (Watch, Channel, Workspace Channel Studio)", () => {
  it("renders WatchVideoPage with player, channel bar, pinned item, and comments", async () => {
    videoMocks.getVideoDetail.mockResolvedValue({
      video: {
        id: "vid_demo",
        ownerId: "p_other",
        channelId: "chan_other",
        source: "upload",
        status: "ready",
        errorMessage: null,
        title: "Voxel Water Physics Breakdown",
        description: "How we tuned cellular automata water.",
        tags: ["Godot", "Shaders"],
        category: "devlog",
        visibility: "public",
        durationSeconds: 305,
        aspectRatio: "16:9",
        playbackUrl: "https://stream.mux.com/pb_demo.m3u8",
        thumbnailUrl: "https://image.mux.com/pb_demo/thumbnail.jpg",
        linkedStreamSlug: null,
        linkedGameSlug: "voltbreach",
        linkedProductId: null,
        linkedProjectId: null,
        viewCount: 128,
        commentCount: 1,
        expiresAt: null,
        createdAt: "2026-12-13T12:00:00.000Z",
        updatedAt: "2026-12-13T12:00:00.000Z",
        publishedAt: "2026-12-13T12:00:00.000Z",
        creator: { id: "p_other", handle: "mira", name: "Mira", channelTitle: "Mira Dev" },
      },
      isOwner: false,
      channel: {
        id: "chan_other",
        ownerId: "p_other",
        handle: "mira",
        name: "Mira",
        title: "Mira Dev",
        description: "Indie game devlogs.",
        liveStatus: "offline",
        livePlaybackUrl: null,
        activeStreamSlug: null,
        followers: 15,
        viewerFollows: false,
        pinnedItem: {
          kind: "product",
          id: "prod_1",
          title: "Water Shader Starter Kit",
          href: "/marketplace/products/water-shader-kit",
        },
      },
      comments: [
        {
          id: "vcmt_1",
          videoId: "vid_demo",
          authorId: "p_fan",
          authorHandle: "fan1",
          authorName: "Fan One",
          body: "Clean explanation.",
          createdAt: "2026-12-13T13:00:00.000Z",
        },
      ],
      related: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/watch/vid_demo"] },
          createElement(Routes, null, createElement(Route, { path: "/watch/:id", element: createElement(WatchVideoPage) })),
        ),
      );
    });

    expect(container.textContent).toContain("Voxel Water Physics Breakdown");
    expect(container.textContent).toContain("Mira Dev");
    expect(container.textContent).toContain("128 views");
    expect(container.textContent).toContain("Water Shader Starter Kit");
    expect(container.textContent).toContain("Clean explanation.");
    expect(container.querySelector("video")).toBeTruthy();
  });

  it("renders WorkspaceChannelPage with masked OBS stream key and upload quotas", async () => {
    videoMocks.getVideoStudioState.mockResolvedValue({
      providerConfigured: true,
      providerName: "mux",
      channel: {
        id: "chan_me",
        ownerId: "p_owner",
        handle: "josh",
        name: "Josh",
        title: "Josh Studio",
        description: "Building Foundry.",
        pinnedItem: null,
        hasLiveInput: true,
        ingestUrl: "rtmps://global-live.mux.com:443/app",
        streamKeyLast4: "9876",
        liveStatus: "offline",
        livePlaybackUrl: "https://stream.mux.com/live_me.m3u8",
        activeStreamSlug: null,
        liveStartedAt: null,
        lastConnectedAt: null,
      },
      quota: {
        tier: "pro",
        usedStoredMinutes: 14,
        maxStoredMinutes: 1200,
        maxUploadMinutes: 120,
        maxLiveMinutesPerSession: 480,
        replayRetentionDays: 90,
      },
      videos: [],
      linkable: { games: [], products: [], projects: [] },
    });
    videoMocks.revealStudioStreamKey.mockResolvedValue({
      ingestUrl: "rtmps://global-live.mux.com:443/app",
      streamKey: "sk_live_full_secret_9876",
      streamKeyLast4: "9876",
      livePlaybackUrl: "https://stream.mux.com/live_me.m3u8",
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/workspace/channel"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/workspace/channel", element: createElement(WorkspaceChannelPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("My Channel");
    expect(container.textContent).toContain("14 / 1200 min");
    expect(container.textContent).toContain("90 days");

    const liveTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Go Live (OBS Setup)"),
    );
    expect(liveTab).toBeTruthy();
    await act(async () => {
      liveTab!.click();
    });

    expect(container.textContent).toContain("rtmps://global-live.mux.com:443/app");
    expect(container.textContent).toContain("9876");
    expect(container.textContent).not.toContain("sk_live_full_secret_9876");

    const revealBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Reveal key"),
    );
    await act(async () => {
      revealBtn!.click();
    });
    expect(container.textContent).toContain("sk_live_full_secret_9876");
  });

  it("renders CreatorChannelPage with YouTube-style tabs for videos, replays, games, and marketplace", async () => {
    videoMocks.getPublicChannel.mockResolvedValue({
      channel: {
        id: "chan_mira",
        ownerId: "p_other",
        handle: "mira",
        name: "Mira",
        title: "Mira Games",
        description: "Indie arcade builder.",
        liveStatus: "offline",
        livePlaybackUrl: null,
        activeStreamSlug: null,
        liveStartedAt: null,
        followers: 24,
        viewerFollows: false,
        isOwner: false,
        prooflineEarned: true,
        pinnedItem: null,
      },
      videos: [],
      streams: [],
      games: [
        {
          id: "g_1",
          slug: "voltbreach",
          title: "VoltBreach",
          summary: "Arcade shooter",
          free: true,
          priceCents: 0,
          genres: ["Arcade"],
        },
      ],
      products: [],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/channel/mira"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/channel/:handle", element: createElement(CreatorChannelPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("Mira Games");
    expect(container.textContent).toContain("Proofline");
    expect(container.textContent).toContain("Games (1)");
    const gamesTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Games (1)"),
    );
    await act(async () => {
      gamesTab!.click();
    });
    expect(container.textContent).toContain("VoltBreach");
  });
});
