// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSession = {
  profileId: "p_owner" as string | null,
};

vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: mockSession, blockedPeople: [], projects: [], roles: [], profiles: [] },
    account: null,
  }),
  usePerson: () => ({ id: "p_owner", handle: "josh", name: "Josh" }),
}));

const apiMocks = vi.hoisted(() => ({
  getCreatorPlatformOverview: vi.fn(),
  getShowdown: vi.fn(),
  subscribeCreatorEvents: vi.fn(() => () => {}),
  voteShowdownTwist: vi.fn(),
  voteShowdownFinal: vi.fn(),
  controlShowdown: vi.fn(),
  postShowdownMessage: vi.fn(),
}));

vi.mock("./api", () => apiMocks);

import { CreatorHubPage } from "./CreatorHubPage";
import { ShowdownArenaDetailPage } from "./ShowdownArenaPage";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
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

describe("Creator Platform frontend surfaces", () => {
  it("renders the public Creator Platform hub with all 6 pillars and no preview banner", async () => {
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
    expect(container.textContent).toContain("Foundry Creator Platform");
    expect(container.textContent).toContain("Creator Live Streams");
    expect(container.textContent).toContain("Iron Chef Build Showdowns");
    expect(container.textContent).toContain("Build Together");
    expect(container.textContent).toContain("Episodic Games");
    expect(container.textContent).toContain("Audience-Backed Micro-Sprints");
    expect(container.textContent).toContain("Creator Pipelines & Style Kits");
  });

  it("switches Iron Chef multi-view layout and active audio station", async () => {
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
          { slot: 1, profileId: null, name: "Mira Okafor", handle: "waxwing", gameTitle: "Wax Wings", gamePitch: "Candle", engine: "Godot 4", aiStack: ["Claude Code"], streamEmbedUrl: null, accentColor: "#ff5a1f" },
          { slot: 2, profileId: null, name: "Dev Reyes", handle: "dev", gameTitle: "Thin Ice", gamePitch: "Ice grid", engine: "Unity 6", aiStack: ["Cursor"], streamEmbedUrl: null, accentColor: "#38bdf8" },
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
          createElement(Routes, null, createElement(Route, { path: "/showdowns/:slug", element: createElement(ShowdownArenaDetailPage) })),
        ),
      );
    });

    expect(container.textContent).toContain("EVERYTHING MELTS");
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
});
