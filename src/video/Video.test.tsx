// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const appStateMocks = vi.hoisted(() => ({
  toast: vi.fn(),
}));

vi.mock("../app/state", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../app/state")>();
  return {
    ...actual,
    useApp: () => ({
      application: "foundry",
      data: { session: { profileId: "p_owner" }, blockedPeople: [], projects: [], roles: [], profiles: [] },
      account: null,
      mfaChallenge: null,
      toast: appStateMocks.toast,
    }),
    usePerson: () => ({ id: "p_owner", handle: "josh", name: "Josh" }),
    useWorkspaceSummary: () => ({ workspace: undefined, workspaceLoading: false }),
  };
});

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
  routeStudioLiveStream: vi.fn(),
  subscribeStudioEvents: vi.fn((_cb: () => void) => () => {}),
  createStudioDirectUpload: vi.fn(),
  syncStudioUpload: vi.fn(),
  updateStudioVideo: vi.fn(),
  deleteStudioVideo: vi.fn(),
  uploadVideoFileResumable: vi.fn(),
}));

const monetizationMocks = vi.hoisted(() => ({
  formatSupportDollars: (cents: number) => {
    const v = (cents / 100).toFixed(2);
    return v.endsWith(".00") ? `$${v.slice(0, -3)}` : `$${v}`;
  },
  getStudioMonetization: vi.fn(),
  updateStudioMembershipPlan: vi.fn(),
  startCreatorPayoutOnboarding: vi.fn(),
  createTipCheckout: vi.fn(),
  createChannelMembershipCheckout: vi.fn(),
  createChannelGiftCheckout: vi.fn(),
  createVideoTicketCheckout: vi.fn(),
  getMySpotlightBoosts: vi.fn(),
  createSpotlightBoostCheckout: vi.fn(),
  cancelChannelMembership: vi.fn(),
  confirmMonetizationCheckout: vi.fn(),
}));

const creatorPlatformMocks = vi.hoisted(() => ({
  respondShowdownInvite: vi.fn(),
}));

vi.mock("./api", () => videoMocks);
vi.mock("./monetizationApi", () => monetizationMocks);
vi.mock("../creator-platform/api", () => creatorPlatformMocks);

import { AppContext } from "../app/state";
import { CreatorChannelPage } from "./CreatorChannelPage";
import { WatchVideoPage } from "./WatchVideoPage";
import { WorkspaceChannelPage } from "./WorkspaceChannelPage";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  if (typeof HTMLDialogElement !== "undefined") {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
    };
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  vi.clearAllMocks();
  monetizationMocks.getMySpotlightBoosts.mockResolvedValue({
    paymentsConfigured: true,
    tiers: {
      "3d": { id: "3d", label: "3 Days", durationDays: 3, amountCents: 500 },
      "7d": { id: "7d", label: "7 Days", durationDays: 7, amountCents: 900 },
      "14d": { id: "14d", label: "14 Days", durationDays: 14, amountCents: 1500 },
    },
    boosts: [],
    boostable: [
      {
        targetKind: "video",
        targetId: "vid_demo",
        title: "Voxel Water Physics Breakdown",
        summary: "Devlog showcase",
        defaultPlacement: "watch",
      },
    ],
  });
  monetizationMocks.getStudioMonetization.mockResolvedValue({
    payout: {
      ready: true,
      connected: true,
      stripeAccountId: "acct_owner_1",
      status: "ready",
      chargesEnabled: true,
      payoutsEnabled: true,
      transfersEnabled: true,
      country: "US",
      commissionBps: 500,
      feePercent: 5,
      creatorSharePercent: 95,
      tierName: "Live Suite",
      paymentsConfigured: true,
    },
    membershipPlan: {
      id: "p_owner",
      ownerId: "p_owner",
      enabled: true,
      title: "Studio Supporter",
      description: "Support monthly devlogs.",
      priceCents: 500,
      perks: ["Member badge in chat"],
      createdAt: "2026-12-13T12:00:00.000Z",
      updatedAt: "2026-12-13T12:00:00.000Z",
    },
    summary: {
      tipsCount: 2,
      tipsGrossCents: 2500,
      tipsNetBeforeStripeCents: 2375,
      sprintPledgesCount: 1,
      sprintGrossCents: 1500,
      sprintNetBeforeStripeCents: 1425,
      activeMemberCount: 3,
      estimatedMrrCents: 1500,
    },
    recentTips: [],
    recentSprintPledges: [],
    members: [],
  });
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
    expect(container.textContent).not.toContain("Open Code with Me");
    expect(container.textContent).not.toContain("Open Public Channel");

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

  it("renders Earnings & Membership tab in WorkspaceChannelPage with payout share and plan editor", async () => {
    videoMocks.getVideoStudioState.mockResolvedValue({
      providerConfigured: true,
      providerName: "mux",
      channel: {
        id: "chan_owner",
        ownerId: "p_owner",
        handle: "josh",
        name: "Josh",
        title: "Josh Dev",
        description: "Building Foundry.",
        pinnedItem: null,
        hasLiveInput: false,
        ingestUrl: null,
        streamKeyLast4: null,
        liveStatus: "offline",
        livePlaybackUrl: null,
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

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/workspace/channel?tab=monetization"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/workspace/channel", element: createElement(WorkspaceChannelPage) }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("Stripe Payout Account");
    expect(container.textContent).toContain("95%");
    expect(container.textContent).toContain("$25");
    expect(container.textContent).toContain("$15/mo recurring");
    expect(container.textContent).toContain("Channel Membership Tier");
  });

  it("renders Tip and Join Membership controls plus recent tips on CreatorChannelPage", async () => {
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
      games: [],
      products: [],
      support: {
        paymentsConfigured: true,
        tippingEnabled: true,
        creatorPayoutReady: true,
        tipLimits: { minCents: 200, maxCents: 50_000, maxMessageLength: 280 },
        membershipPlan: {
          enabled: true,
          title: "Arcade Insider",
          description: "Support weekly arcade builds.",
          priceCents: 500,
          perks: ["Member badge in chat"],
          activeMemberCount: 4,
        },
        viewerMembership: null,
        recentTips: [
          {
            id: "ctip_1",
            tipperHandle: "sam",
            tipperName: "Sam",
            amountCents: 1000,
            message: "Awesome boss design!",
            targetKind: "channel",
            targetLabel: "Mira Games",
            paidAt: "2026-12-13T15:00:00.000Z",
            isMember: true,
          },
        ],
        tipCount: 1,
        tipTotalCents: 1000,
      },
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

    expect(container.textContent).toContain("Join · $5/mo");
    expect(container.textContent).toContain("Recent Tips (1)");
    expect(container.textContent).toContain("Awesome boss design!");

    const tipBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim() === "Tip");
    expect(tipBtn).toBeTruthy();
    await act(async () => {
      tipBtn!.click();
    });
    expect(container.textContent).toContain("Send a direct tip to Mira Games");
  });

  it("auto-refreshes WorkspaceChannelPage via SSE when OBS goes live and renders Code with Me & Showdown router", async () => {
    let sseCallback: (() => void) | null = null;
    videoMocks.subscribeStudioEvents.mockImplementation((cb: () => void) => {
      sseCallback = cb;
      return () => {
        sseCallback = null;
      };
    });

    const baseQuota = {
      tier: "pro",
      usedStoredMinutes: 4,
      maxStoredMinutes: 1200,
      maxUploadMinutes: 120,
      maxLiveMinutesPerSession: 480,
      replayRetentionDays: 90,
    };

    videoMocks.getVideoStudioState
      .mockResolvedValueOnce({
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
          streamKeyLast4: "2ba8",
          liveStatus: "offline",
          liveRouteKind: null,
          livePlaybackUrl: "https://stream.mux.com/live_me.m3u8",
          activeStreamSlug: null,
          activeShowdownSlug: null,
          activeShowdownSlot: null,
          liveStartedAt: null,
          lastConnectedAt: null,
        },
        routingOptions: { streams: [], showdowns: [] },
        quota: baseQuota,
        videos: [],
        linkable: { games: [], products: [], projects: [] },
      })
      .mockResolvedValueOnce({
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
          streamKeyLast4: "2ba8",
          liveStatus: "live",
          liveRouteKind: null,
          livePlaybackUrl: "https://stream.mux.com/live_me.m3u8",
          activeStreamSlug: null,
          activeShowdownSlug: null,
          activeShowdownSlot: null,
          liveStartedAt: "2026-12-13T18:00:00.000Z",
          lastConnectedAt: "2026-12-13T18:00:00.000Z",
        },
        routingOptions: {
          streams: [],
          showdowns: [
            {
              id: "sd_1",
              slug: "gravity-flip",
              theme: "Gravity Flip",
              status: "live",
              slot: 1,
              gameTitle: "Upfall",
              inviteStatus: "accepted",
              isHost: true,
            },
            {
              id: "sd_2",
              slug: "neon-jam",
              theme: "Neon Boss Jam",
              status: "live",
              slot: 2,
              gameTitle: "Laser Fox",
              inviteStatus: "invited",
              isHost: false,
            },
          ],
        },
        quota: baseQuota,
        videos: [],
        linkable: { games: [], products: [], projects: [] },
      });

    videoMocks.routeStudioLiveStream.mockResolvedValue({
      routeKind: "showdown",
      slug: "gravity-flip",
      slot: 1,
      href: "/showdowns/gravity-flip",
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/workspace/channel?tab=live"] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: "/workspace/channel", element: createElement(WorkspaceChannelPage) }),
            createElement(Route, { path: "/showdowns/:slug", element: createElement("div", null, "Showdown Arena Page") }),
          ),
        ),
      );
    });

    expect(container.textContent).toContain("Offline");
    expect(sseCallback).toBeTruthy();

    // Simulate Mux live_stream.active SSE push -> page auto-updates with Private Preview & destination chooser
    await act(async () => {
      sseCallback!();
    });

    expect(container.textContent).toContain("LIVE · Private Preview");
    expect(container.textContent).toContain("Choose Where to Route Your Live Stream");
    expect(container.textContent).toContain("Go Live in Code with Me");
    expect(container.textContent).toContain("Gravity Flip");
    expect(container.textContent).toContain("Neon Boss Jam");
    expect(container.textContent).toContain("Pending Invite");

    const joinSdBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Join Station 01"),
    );
    expect(joinSdBtn).toBeTruthy();
    await act(async () => {
      joinSdBtn!.click();
    });
    expect(videoMocks.routeStudioLiveStream).toHaveBeenCalledWith({
      kind: "showdown",
      showdownSlug: "gravity-flip",
    });
  });

  it("saves channel settings via toast without layout-shifting notice banner and confirms before deleting videos", async () => {
    const baseState = {
      providerConfigured: true,
      providerName: "mux",
      channel: {
        id: "chan_me",
        ownerId: "p_owner",
        handle: "josh",
        name: "Josh",
        title: "Leviathan",
        description: "Building Foundry.",
        pinnedItem: null,
        hasLiveInput: false,
        ingestUrl: null,
        streamKeyLast4: null,
        liveStatus: "offline" as const,
        livePlaybackUrl: null,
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
      videos: [
        {
          id: "vid_recorded_1",
          channelId: "chan_me",
          ownerId: "p_owner",
          ownerHandle: "josh",
          ownerName: "Josh",
          channelTitle: "Leviathan",
          title: "Recorded Stream Replay",
          description: "Live build recording.",
          category: "replay" as const,
          visibility: "public" as const,
          status: "ready" as const,
          source: "live_replay" as const,
          playbackUrl: "https://stream.mux.com/rec1.m3u8",
          thumbnailUrl: null,
          durationSec: 420,
          viewCount: 12,
          tags: [],
          linkedGameSlug: null,
          linkedProductId: null,
          createdAt: "2026-12-13T18:00:00Z",
          updatedAt: "2026-12-13T18:00:00Z",
        },
      ],
      linkable: { games: [], products: [], projects: [] },
    };

    videoMocks.getVideoStudioState.mockResolvedValue(baseState);
    let resolveSave!: (value: typeof baseState) => void;
    videoMocks.updateStudioChannel.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );
    videoMocks.deleteStudioVideo.mockResolvedValue({ ok: true });

    await act(async () => {
      root.render(
        createElement(
          AppContext.Provider,
          {
            value: {
              application: "foundry",
              act: async <T,>(task: () => Promise<T>) => task(),
              toast: appStateMocks.toast,
            } as never,
          },
          createElement(
            MemoryRouter,
            { initialEntries: ["/workspace/channel?tab=settings"] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: "/workspace/channel", element: createElement(WorkspaceChannelPage) }),
            ),
          ),
        ),
      );
    });

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save channel settings"),
    ) as HTMLButtonElement;
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      saveBtn.click();
    });

    // While saving, button stays styled as fv-btn fv-btn-primary fv-save-btn without vanishing
    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.textContent).toBe("Saving...");
    expect(saveBtn.classList.contains("fv-btn")).toBe(true);
    expect(saveBtn.classList.contains("fv-btn-primary")).toBe(true);
    expect(saveBtn.classList.contains("fv-save-btn")).toBe(true);

    await act(async () => {
      resolveSave(baseState);
    });

    expect(saveBtn.disabled).toBe(false);
    expect(appStateMocks.toast).toHaveBeenCalledWith("Channel settings saved.");
    expect(container.querySelector(".fv-notice")).toBeNull();

    // Switch to Videos tab and confirm deleting a recorded video requires explicit confirmation
    const videosTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Videos"),
    ) as HTMLButtonElement;
    await act(async () => {
      videosTab.click();
    });

    const deleteBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Delete",
    ) as HTMLButtonElement;
    expect(deleteBtn).toBeTruthy();

    await act(async () => {
      deleteBtn.click();
    });

    // Must NOT delete immediately before confirmation
    expect(videoMocks.deleteStudioVideo).not.toHaveBeenCalled();
    const dialog = container.querySelector("dialog");
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain("Delete video?");
    expect(dialog?.textContent).toContain("Recorded Stream Replay");

    // Cancel leaves the video untouched
    const cancelBtn = Array.from(dialog!.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Cancel",
    ) as HTMLButtonElement;
    await act(async () => {
      cancelBtn.click();
    });
    expect(videoMocks.deleteStudioVideo).not.toHaveBeenCalled();
    expect(container.querySelector("dialog")).toBeNull();

    // Clicking Delete again and confirming deletes the video and shows a toast
    await act(async () => {
      deleteBtn.click();
    });
    const confirmBtn = Array.from(container.querySelectorAll("dialog button")).find((b) =>
      b.textContent?.toLowerCase().includes("delete video"),
    ) as HTMLButtonElement;
    expect(confirmBtn).toBeTruthy();
    await act(async () => {
      confirmBtn.click();
    });
    expect(videoMocks.deleteStudioVideo).toHaveBeenCalledWith("vid_recorded_1");
    expect(appStateMocks.toast).toHaveBeenCalledWith("Video deleted.");
  });

  it("renders Ticketed Workshop paywall when viewerHasAccess is false and shows Gift Subs + Launch Boosts", async () => {
    videoMocks.getVideoDetail.mockResolvedValue({
      video: {
        id: "vid_paid_1",
        ownerId: "p_other",
        channelId: "chan_other",
        source: "upload",
        status: "ready",
        errorMessage: null,
        title: "Full Shader Pipeline Workshop",
        description: "90-minute deep dive.",
        tags: ["Shaders"],
        category: "tutorial",
        visibility: "public",
        accessMode: "ticket",
        ticketPriceCents: 900,
        membersIncluded: true,
        viewerHasAccess: false,
        durationSeconds: 5400,
        aspectRatio: "16:9",
        playbackUrl: null,
        thumbnailUrl: "https://image.mux.com/pb_paid/thumbnail.jpg",
        linkedStreamSlug: null,
        linkedGameSlug: null,
        linkedProductId: null,
        linkedProjectId: null,
        viewCount: 12,
        commentCount: 0,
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
        description: "Indie dev workshops.",
        liveStatus: "offline",
        livePlaybackUrl: null,
        activeStreamSlug: null,
        followers: 15,
        viewerFollows: false,
        pinnedItem: null,
      },
      comments: [],
      related: [],
      support: {
        paymentsConfigured: true,
        tippingEnabled: true,
        creatorPayoutReady: true,
        tipLimits: { minCents: 200, maxCents: 50000, maxMessageLength: 280 },
        membershipPlan: {
          enabled: true,
          title: "Workshop Member",
          description: "All workshops included",
          priceCents: 500,
          perks: ["Workshop access"],
          activeMemberCount: 4,
        },
        viewerMembership: null,
        giftSupported: true,
        giftQuantities: [1, 5, 10],
        recentGifts: [],
        recentTips: [],
        tipCount: 0,
        tipTotalCents: 0,
      },
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/watch/vid_paid_1"] },
          createElement(Routes, null, createElement(Route, { path: "/watch/:id", element: createElement(WatchVideoPage) })),
        ),
      );
    });

    expect(container.querySelector("video")).toBeNull();
    expect(container.textContent).toContain("TICKETED WORKSHOP · $9");
    expect(container.textContent).toContain("Unlock for $9");
    expect(container.textContent).toContain("Gift Subs");

    // Clicking Gift Subs reveals 1 / 5 / 10 sub options
    const giftBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.trim() === "Gift Subs",
    ) as HTMLButtonElement;
    await act(async () => {
      giftBtn.click();
    });
    expect(container.textContent).toContain("1 Sub · $5");
    expect(container.textContent).toContain("5 Subs · $25");
    expect(container.textContent).toContain("10 Subs · $50");
  });
});
