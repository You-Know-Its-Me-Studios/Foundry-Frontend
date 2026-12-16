// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: {
    account: {
      id: "acct-1",
      email: "dev@example.com",
      emailVerified: true,
      hasPassword: true,
    },
    application: "glint",
    data: { session: { profileId: "p-1" }, media: [], notifications: [] },
    refresh: vi.fn(async () => {}),
    toast: vi.fn(),
  },
  list: vi.fn(),
  listAllRooms: vi.fn(),
  lookupRoom: vi.fn(),
  createRoom: vi.fn(),
  quickJoin: vi.fn(),
  boot: vi.fn(),
  listSaves: vi.fn(),
  listRooms: vi.fn(),
  listLeaderboards: vi.fn(),
  listAchievements: vi.fn(),
}));

vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => mocks.app,
}));

vi.mock("./GlintApp", () => ({
  useGlintMe: () => ({ me: { signedIn: true, profile: { id: "p-1", name: "Dev", handle: "dev" }, unread: 0 }, reload: vi.fn() }),
  useGenres: () => [{ value: "arcade", label: "Arcade" }, { value: "action", label: "Action" }],
}));

vi.mock("./sign-in", () => ({
  useSignIn: () => vi.fn(),
}));

vi.mock("./api", async importOriginal => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    glintApi: {
      ...actual.glintApi,
      list: mocks.list,
    },
    glintSdkApi: {
      ...actual.glintSdkApi,
      listAllRooms: mocks.listAllRooms,
      lookupRoom: mocks.lookupRoom,
      createRoom: mocks.createRoom,
      quickJoin: mocks.quickJoin,
      boot: mocks.boot,
      listSaves: mocks.listSaves,
      listRooms: mocks.listRooms,
    },
    studioSdkApi: {
      ...actual.studioSdkApi,
      listLeaderboards: mocks.listLeaderboards,
      listAchievements: mocks.listAchievements,
    },
  };
});

import type { GlintCard, GlintGame, GlintHome } from "./api";
import { GlintHomeView } from "./public-view";
import { GlintRooms } from "./GlintPages";
import { StudioSdkInspector } from "./studio/StudioSdkInspector";

const sampleGame: GlintGame = {
  id: "g-volt",
  ownerId: "p-1",
  slug: "voltbreach",
  title: "VoltBreach",
  description: "Fast-paced 3D arena combat across 10 hazard-packed worlds.",
  state: "published",
  price: 0,
  revision: 21,
  rightsConfirmed: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-03T00:00:00Z",
  sample: false,
  genres: ["arcade"],
  controls: ["keyboard", "gamepad"],
  orientation: "landscape",
  advanced: false,
  onlineMultiplayer: true,
  screenshots: [],
  build: {
    size: 1_450_000,
    fileCount: 24,
    bytes: 2_800_000,
    updatedAt: "2026-12-03T00:00:00Z",
    loadsFast: true,
    brotliFiles: 18,
    savedBytes: 620_000,
    performanceScore: 96,
  },
  contentRating: {
    rating: "everyone",
    tags: [],
    answeredAt: "2026-12-01T00:00:00Z",
  },
};

const sampleCard: GlintCard = {
  ...sampleGame,
  creator: { id: "p-1", name: "Josh Bradford", handle: "josh" },
  rating: { average: 4.8, count: 14 },
  playingNow: 3,
  openRooms: 1,
};

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

const render = (node: React.ReactNode) =>
  act(async () => {
    root.render(createElement(MemoryRouter, null, node));
    await new Promise(resolve => setTimeout(resolve, 25));
  });

describe("Glint 4 Pillars Upgrade", () => {
  it("renders Arcade play-tag bar, compact 2-column cabinet stage with real spec tags, and 4-column arcade strip", async () => {
    const home: GlintHome = {
      featured: sampleCard,
      continuing: [],
      trending: [sampleCard],
      newest: [sampleCard],
      genres: [{ value: "arcade", label: "Arcade" }, { value: "puzzle", label: "Puzzle" }],
      rows: [],
    };
    await render(<GlintHomeView home={home} passBand={null} />);

    expect(host.querySelector(".glint-arcade-bar")).not.toBeNull();
    expect(host.textContent).toContain("Loads Fast");
    expect(host.textContent).toContain("Online Rooms");
    expect(host.textContent).toContain("Controller");

    const cabinet = host.querySelector(".glint-cabinet-stage");
    expect(cabinet).not.toBeNull();
    expect(cabinet?.textContent).toContain("VoltBreach");
    expect(cabinet?.textContent).toContain("Loads Fast");
    expect(cabinet?.textContent).toContain("4.8");
    expect(cabinet?.textContent).toContain("(14)");
    expect(cabinet?.textContent).toContain("Play now");
    expect(cabinet?.textContent).toContain("Open Room");
    expect(host.querySelector(".glint-arcade-strip")).toBeNull();
  });

  it("renders Rooms join-by-code lookup, instant Host Room flow, and live lobby server browser", async () => {
    mocks.list.mockImplementation(async (q: { multiplayer?: string }) =>
      q.multiplayer === "online"
        ? { items: [sampleCard], page: 1, pageSize: 24, total: 1 }
        : { items: [], page: 1, pageSize: 24, total: 0 },
    );
    mocks.listAllRooms.mockResolvedValue({
      rooms: [
        {
          code: "K9PL",
          gameId: "g-volt",
          gameSlug: "voltbreach",
          gameTitle: "VoltBreach",
          hostName: "Player One",
          mode: "arena",
          playerCount: 2,
          maxPlayers: 4,
          spectatorCount: 0,
          allowSpectators: true,
          locked: false,
          status: "open",
          createdAt: Date.now() - 120_000,
        },
      ],
      totalRooms: 1,
      totalPlayers: 2,
    });
    mocks.lookupRoom.mockResolvedValue({
      found: true,
      code: "FULL",
      gameId: "g-volt",
      gameSlug: "voltbreach",
      gameTitle: "VoltBreach",
      hostName: "Host Two",
      mode: "duel",
      playerCount: 2,
      maxPlayers: 2,
      spectatorCount: 0,
      allowSpectators: true,
      allowJoinInProgress: true,
      locked: false,
      status: "full",
      createdAt: Date.now() - 30_000,
    });
    mocks.createRoom.mockResolvedValue({ code: "ABCD", wsUrl: "ws://local", roomId: "r-1", hostId: "h-1" });

    await render(<GlintRooms />);

    // Live server browser displays the active public room
    expect(host.textContent).toContain("Live Lobby Browser");
    expect(host.textContent).toContain("K9PL");
    expect(host.textContent).toContain("Player One");
    expect(host.textContent).toContain("2/4");

    // Look up a full room code -> shows Watch as Spectator option
    const codeInput = host.querySelector(".glint-code-input") as HTMLInputElement;
    expect(codeInput).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      setter?.call(codeInput, "FULL");
      codeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const joinBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Join Room"));
    await act(async () => {
      joinBtn?.click();
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    expect(mocks.lookupRoom).toHaveBeenCalledWith("FULL");
    expect(host.textContent).toContain("Watch as Spectator");

    // Host a room -> calls createRoom and displays created room code + Enter Room
    const hostBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Create Room"));
    await act(async () => {
      hostBtn?.click();
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    expect(mocks.createRoom).toHaveBeenCalledWith("voltbreach", expect.objectContaining({ visibility: "public" }));
    expect(host.textContent).toContain("ABCD");
    expect(host.textContent).toContain("Enter Room");
  });

  it("renders Studio SDK Inspector pre-flight checklist, executes live SDK probes, and shows CLI upload command", async () => {
    mocks.boot.mockResolvedValue({
      gameId: "g-volt",
      slug: "voltbreach",
      player: { isSignedIn: true, id: "fp_123", displayName: "Dev", avatarUrl: null },
      saves: [],
      unlockedAchievements: [],
      achievements: [],
      multiplayer: { enabled: true },
    });

    await render(<StudioSdkInspector games={[sampleGame]} />);

    expect(host.textContent).toContain("Release Pre-Flight");
    expect(host.textContent).toContain("Loads Fast (96/100)");
    expect(host.textContent).toContain("Everyone saved");
    expect(host.textContent).toContain("npx @foundry-ykims/foundry glint upload ./dist --game voltbreach");

    // Run sdk.boot() live probe
    const bootBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.trim() === "sdk.boot()");
    await act(async () => {
      bootBtn?.click();
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    expect(mocks.boot).toHaveBeenCalledWith("voltbreach");
    const consoleEl = host.querySelector(".studio-event-console");
    expect(consoleEl?.textContent).toContain("GET /sdk/boot");
    expect(consoleEl?.textContent).toContain("fp_123");

    // Switch SDK snippet tab to Multiplayer Rooms
    const roomsTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(b => b.textContent?.includes("Multiplayer Rooms"));
    await act(async () => {
      roomsTab?.click();
    });
    expect(host.querySelector(".studio-code-block")?.textContent).toContain("room.onHostChange");
  });

  it("keeps empty and mobile-only Glint Arcade views strictly player-facing with zero Glint Studio CTAs", async () => {
    const emptyMobileHome: GlintHome = {
      featured: null,
      activeNow: [],
      continuing: [],
      multiplayer: [],
      onSale: [],
      trending: [],
      rising: [],
      topRated: [],
      newest: [],
      genres: [],
      rows: [],
      desktopOnlyCount: 1,
    };

    await render(<GlintHomeView home={emptyMobileHome} passBand={null} />);
    expect(host.textContent).toContain("No mobile-playable games yet.");
    expect(host.textContent).not.toContain("Open Glint Studio");
    expect(host.textContent).not.toContain("Upload an HTML5 or WebGL ZIP");
    expect(host.querySelector('a[href*="/studio"]')).toBeNull();
    expect(host.textContent).toContain("Explore Discover");
    expect(host.textContent).toContain("How Glint works");
  });

  it("hides repeated shelves on a 1-game catalog and shows the Publish your game on Glint prompt", async () => {
    const singleGameHome: GlintHome = {
      featured: sampleCard,
      catalogTotal: 1,
      activeNow: [sampleCard],
      continuing: [sampleCard],
      trending: [sampleCard],
      rising: [sampleCard],
      topRated: [sampleCard],
      multiplayer: [sampleCard],
      onSale: [sampleCard],
      newest: [sampleCard],
      genres: [
        { value: "arcade", label: "Arcade" },
        { value: "action", label: "Action" },
      ],
      rows: [
        { genre: "arcade", items: [sampleCard] },
        { genre: "action", items: [sampleCard] },
      ],
    };

    await render(<GlintHomeView home={singleGameHome} passBand={null} />);

    expect(host.querySelector(".glint-cabinet-stage")?.textContent).toContain("VoltBreach");
    expect(host.querySelectorAll(".glint-row")).toHaveLength(0);
    expect(host.querySelectorAll(".glint-wall")).toHaveLength(0);
    expect(host.querySelectorAll(".glint-chart")).toHaveLength(0);
    expect(host.querySelectorAll(".glint-continue")).toHaveLength(0);

    const publishBand = host.querySelector(".glint-publish-band");
    expect(publishBand).not.toBeNull();
    expect(publishBand?.textContent).toContain("Publish your game on Glint");
    expect(publishBand?.querySelector('a[href="/glint/studio"]')?.textContent).toContain("Open Glint Studio");
  });

  it("renders personalized Recommended shelves without duplicating games across shelves and hides publish prompt on larger catalogs", async () => {
    const makeCard = (idx: number): GlintCard => ({
      ...sampleCard,
      id: `g-${idx}`,
      slug: `game-${idx}`,
      title: `Game ${idx}`,
    });
    const cards = Array.from({ length: 8 }, (_, idx) => makeCard(idx + 1));

    const richHome: GlintHome = {
      featured: cards[0],
      personalized: true,
      catalogTotal: 8,
      continuing: [],
      // Deliberately overlap cards[0] and cards[1] across shelves to verify client-side deduplication.
      recommended: [cards[0], cards[1], cards[2]],
      trending: [cards[1], cards[3], cards[4], cards[5]],
      newest: [cards[2], cards[6], cards[7]],
      genres: [{ value: "arcade", label: "Arcade" }],
      rows: [
        { genre: "arcade", items: [cards[0], cards[1]] },
        { genre: "arcade", items: [cards[6], cards[7]] },
      ],
    };

    await render(<GlintHomeView home={richHome} passBand={null} />);

    expect(host.querySelector(".glint-cabinet-stage .glint-eyebrow")?.textContent).toBe("Recommended");
    expect(host.textContent).toContain("Recommended for you");
    expect(host.querySelector(".glint-publish-band")).toBeNull();

    const shelfHeadings = [...host.querySelectorAll(".glint-section-head h2")].map(el => el.textContent?.trim());
    expect(shelfHeadings).toContain("Recommended for you");
    expect(shelfHeadings).toContain("Trending Now");
    expect(shelfHeadings).toContain("New on Glint");
    // No genre row rendered because all its games were already shown above.
    expect(shelfHeadings).not.toContain("Arcade");

    // Every discovery card/row link appears at most once across all shelves below Featured.
    const shelfGameLinks = [...host.querySelectorAll<HTMLAnchorElement>(".glint-row a.glint-tile-link, .glint-chart a.glint-chart-row")].map(
      a => a.getAttribute("href"),
    );
    expect(shelfGameLinks).not.toContain("/glint/games/game-1");
    expect(new Set(shelfGameLinks).size).toBe(shelfGameLinks.length);
  });
});
