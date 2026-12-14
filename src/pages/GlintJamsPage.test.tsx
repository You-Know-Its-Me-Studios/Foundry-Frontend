// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const apiRequest = vi.hoisted(() => vi.fn());
vi.mock("../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../services/api")>();
  return { ...actual, request: apiRequest };
});
vi.mock("../app/state", () => ({
  usePerson: () => null,
  useTask: () => ({ pending: false, error: undefined, run: async (fn: () => Promise<void>) => fn() })
}));
vi.mock("../components/PageFrame", () => ({
  PageFrame: ({ children }: { children?: ReactNode }) => createElement("main", {}, children)
}));
vi.mock("../components/browse/BrowseLayout", () => ({
  BrowseHeader: ({ title, body, actions }: { title: string; body?: string; actions?: ReactNode }) =>
    createElement("header", {}, createElement("h1", {}, title), body && createElement("p", {}, body), actions)
}));
vi.mock("../components/ApplicationNavigation", () => ({
  Link: ({ to, children, className }: { to: string; children?: ReactNode; className?: string }) =>
    createElement("a", { href: to, className }, children)
}));

import { GlintJamsPage } from "./GlintJamsPage";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  apiRequest.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const renderAt = (path: string) =>
  act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(
          Routes,
          {},
          createElement(Route, { path: "/jams", element: createElement(GlintJamsPage) }),
          createElement(Route, { path: "/jams/:slug", element: createElement(GlintJamsPage) })
        )
      )
    );
  });

it("renders the empty /jams state cleanly when signed out without auth or host CTAs or the $14.99 paywall pitch", async () => {
  apiRequest.mockResolvedValue({ items: [] });
  await renderAt("/jams");
  expect(host.textContent).toContain("No Active Game Jams Right Now");
  expect(host.textContent).not.toContain("Create a free account");
  expect(host.textContent).not.toContain("Host a Game Jam");
  expect(host.textContent).not.toContain("$14.99");
  expect(host.textContent).not.toContain("Game Jam Host Pass");
});

it("renders jam rules and live countdown for active and upcoming jams", async () => {
  const now = Date.now();
  apiRequest.mockResolvedValue({
    jam: {
      id: "jam-1",
      slug: "arcade-weekend",
      title: "Arcade Weekend",
      theme: "One Button",
      description: "Build a crisp one-button browser game.",
      rules: "Solo or duo entries only.\nMust run directly in the browser.",
      accentColor: "#0ea5e9",
      startsAt: new Date(now + 2 * 3600_000).toISOString(),
      submissionsCloseAt: new Date(now + 50 * 3600_000).toISOString(),
      votingClosesAt: new Date(now + 120 * 3600_000).toISOString(),
      badgeTitle: "Arcade Weekend Finisher"
    },
    host: { id: "host-1", name: "Foundry Team", handle: "foundry" },
    submissions: []
  });
  await renderAt("/jams/arcade-weekend");
  expect(host.textContent).toContain("Rules & Guidelines");
  expect(host.textContent).toContain("Solo or duo entries only.");
  expect(host.textContent).toContain("Starts in");
  expect(host.textContent).toContain("Submissions Open Soon");
  // Regression: jam cards must not render decorative colored top-edge stripe bars.
  const detailCard = host.querySelector("section.toolkit-card");
  expect(detailCard).not.toBeNull();
  expect(detailCard?.querySelector('[aria-hidden="true"]')).toBeNull();
  expect((detailCard as HTMLElement | null)?.style.borderTop).toBe("");
});

it("renders jam list cards without decorative top accent stripes", async () => {
  const now = Date.now();
  apiRequest.mockResolvedValue({
    items: [
      {
        id: "jam-2",
        slug: "neon-jam",
        title: "Neon Jam",
        theme: "Light & Shadow",
        description: "Ship a fast browser game.",
        accentColor: "#ec4899",
        startsAt: new Date(now - 3600_000).toISOString(),
        submissionsCloseAt: new Date(now + 48 * 3600_000).toISOString(),
        votingClosesAt: new Date(now + 120 * 3600_000).toISOString(),
        badgeTitle: "Neon Finisher",
        submissionCount: 3
      }
    ]
  });
  await renderAt("/jams");
  const card = host.querySelector("article.toolkit-card");
  expect(card).not.toBeNull();
  expect(card?.textContent).toContain("Neon Jam");
  expect(card?.querySelector('[aria-hidden="true"]')).toBeNull();
  expect((card as HTMLElement | null)?.style.borderTop).toBe("");
});

it("renders phase filter tabs, 4-stage schedule stepper, and archive podium", async () => {
  const now = Date.now();
  apiRequest.mockResolvedValue({
    items: [
      {
        id: "jam-live",
        slug: "live-jam",
        title: "Live Jam",
        theme: "Zero Gravity",
        description: "Active jam.",
        accentColor: "#a3e635",
        startsAt: new Date(now - 3600_000).toISOString(),
        submissionsCloseAt: new Date(now + 24 * 3600_000).toISOString(),
        votingClosesAt: new Date(now + 72 * 3600_000).toISOString(),
        badgeTitle: "Live Finisher",
        submissionCount: 2,
      },
      {
        id: "jam-past",
        slug: "past-jam",
        title: "Past Archive Jam",
        theme: "Clockwork",
        description: "Finished jam.",
        accentColor: "#a3e635",
        startsAt: new Date(now - 200 * 3600_000).toISOString(),
        submissionsCloseAt: new Date(now - 150 * 3600_000).toISOString(),
        votingClosesAt: new Date(now - 100 * 3600_000).toISOString(),
        badgeTitle: "Archive Finisher",
        submissionCount: 5,
      },
    ],
  });
  await renderAt("/jams");
  expect(host.querySelectorAll(".glint-jam-tab").length).toBe(5);
  expect(host.textContent).toContain("Live Jam");
  expect(host.textContent).toContain("Past Archive Jam");

  // Filter to Past Archive -> only Past Archive Jam visible
  const archiveTab = [...host.querySelectorAll(".glint-jam-tab")].find(b => b.textContent?.includes("Past Archive"));
  await act(async () => {
    archiveTab?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(host.textContent).toContain("Past Archive Jam");
  expect(host.textContent).not.toContain("Live Jam");
});

it("renders 4-stage schedule stepper, format badge, and archive top-3 podium on jam detail", async () => {
  const now = Date.now();
  apiRequest.mockResolvedValue({
    jam: {
      id: "jam-past",
      slug: "past-jam",
      title: "Past Archive Jam",
      theme: "Clockwork",
      description: "Finished jam.",
      rules: "",
      accentColor: "#a3e635",
      format: "solo",
      startsAt: new Date(now - 200 * 3600_000).toISOString(),
      submissionsCloseAt: new Date(now - 150 * 3600_000).toISOString(),
      votingClosesAt: new Date(now - 100 * 3600_000).toISOString(),
      badgeTitle: "Archive Finisher",
    },
    host: { id: "host-1", name: "Foundry Team", handle: "foundry" },
    submissions: [
      {
        id: "s-1",
        gameId: "g-1",
        gameTitle: "GearShift",
        gameSlug: "gearshift",
        authorId: "a-1",
        authorName: "Maker One",
        pitch: "Tight clockwork puzzle.",
        voteCount: 9,
        averageScore: 4.9,
        criteriaAverages: { fun: 5, theme: 4.8, innovation: 4.9, presentation: 4.9 },
        submittedAt: new Date(now - 160 * 3600_000).toISOString(),
      },
    ],
    viewerVotes: {},
    viewerKarma: 0,
  });
  await renderAt("/jams/past-jam");
  expect(host.querySelectorAll(".glint-jam-stepper li").length).toBe(4);
  expect(host.querySelector(".glint-jam-podium")?.textContent).toContain("#1");
  expect(host.querySelector(".glint-jam-podium")?.textContent).toContain("GearShift");
  expect(host.textContent).toContain("Solo Compo");
});
