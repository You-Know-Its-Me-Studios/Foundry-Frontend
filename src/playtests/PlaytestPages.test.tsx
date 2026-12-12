// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaytestCompareResponse, PlaytestReportView } from "./api";

const mockSession = { profileId: null as string | null };

vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: mockSession, blockedPeople: [], projects: [], roles: [], profiles: [] },
    account: null,
  }),
  usePerson: () => null,
}));

const apiMocks = vi.hoisted(() => ({
  getPlaytestReport: vi.fn(),
  claimPlaytestReport: vi.fn(),
  listMyPlaytests: vi.fn(),
  comparePlaytestReports: vi.fn(),
  submitPlaytestFeedback: vi.fn(),
}));

vi.mock("./api", () => apiMocks);

import { PlaytestComparePage } from "./PlaytestComparePage";
import { PlaytestReportPage } from "./PlaytestReportPage";

function makeSampleView(overrides: Partial<PlaytestReportView> = {}): PlaytestReportView {
  return {
    id: "pt_demo_run_1",
    claimed: false,
    isOwner: false,
    projectId: null,
    parentReportId: "pt_demo_run_0",
    parentAvailable: true,
    createdAt: "2026-12-11T20:00:00Z",
    claimedAt: null,
    expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
    remainingMs: 12 * 60 * 60 * 1000,
    feedback: {},
    report: {
      schema_version: "1.0",
      meta: {
        report_id: "pt_demo_run_1",
        mode: "full",
        model_version: "ergo-playtest-v1",
        opt_in_training: false,
        game: { title: "Sombra", version: "0.2.0", git_sha: "abc1234", engine: "unreal", genres: ["stealth"] },
        passes_run: ["baseline", "blind", "informed"],
        personas_run: ["impatient_newbie", "min_maxer"],
      },
      verdict: {
        fun_score: 6,
        fun_stage: "promising_rough",
        would_play_again: "maybe_after_fixes",
        one_liner: "Tight stealth layout, but dash spam bypasses patrols.",
        strongest_hook: "Readable guard vision cones.",
        biggest_fun_killer: "Zero-cooldown dash invalidates stealth.",
      },
      dimensions: {
        first_60s_clarity: { rating: "solid", summary: "Understood cover right away." },
        decision_agency: { rating: "poor", summary: "Dash spam beats sneaking." },
      },
      telemetry_summary: {
        total_steps: 90,
        crash_count: 0,
        hang_count: 0,
        softlock_count: 0,
        dead_time_pct: 0.2,
        baseline_comparison: { agency_ratio: 1.25 },
      },
      findings: [
        {
          issue_key: "exploit:dash_spam",
          kind: "exploit",
          severity: "high",
          title: "Zero-cooldown dash bypasses patrols",
          what_happened: "Min-maxer dashed past every guard.",
          why_it_hurts_fun: "Removes stealth tension.",
          evidence: [{ run_id: "run_2", turn_or_tick: 14, elapsed_s: 19.2, excerpt: "0 alerts" }],
          suggested_fix: "Add 2.5s cooldown to dash.",
        },
      ],
      personas: [
        {
          persona_id: "min_maxer",
          quit_early: false,
          highlight_quote: "Dashing beats sneaking every time.",
          experience_summary: "Found dash exploit early.",
        },
      ],
      top_actions_next: [{ priority: 1, title: "Add dash cooldown" }],
      timeline: [{ run_id: "run_2", turn_or_tick: 14, elapsed_s: 19.2, kind: "exploit", severity: "high", label: "Dash exploit" }],
    },
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  mockSession.profileId = null;
  vi.clearAllMocks();
  apiMocks.listMyPlaytests.mockResolvedValue({ items: [] });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});

async function flush() {
  await act(async () => {
    await new Promise(r => setTimeout(r, 0));
  });
}

describe("Player 0 Playtest Report & Build Compare pages", () => {
  it("renders temporary 24h report without login, shows Save CTA, caches claim token, and contains no em dashes", async () => {
    apiMocks.getPlaytestReport.mockResolvedValue(makeSampleView());

    await act(() =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/playtest/pt_demo_run_1?claim=tok_claim_xyz_12345"] },
          createElement(Routes, {}, createElement(Route, { path: "/playtest/:id", element: createElement(PlaytestReportPage) })),
        ),
      ),
    );
    await flush();

    const text = container.textContent || "";
    expect(text).toContain("Sombra");
    expect(text).toContain("6/10");
    expect(text).toContain("Temporary 24-hour report");
    expect(text).toContain("Create free account to save");
    expect(text).toContain("Zero-cooldown dash bypasses patrols");
    expect(text).toContain("Compare with previous run");
    expect(text).not.toContain("—");
    expect(window.sessionStorage.getItem("foundry:playtest-claim:pt_demo_run_1")).toBe("tok_claim_xyz_12345");
  });

  it("allows signed-in holder of claim token to claim permanently", async () => {
    mockSession.profileId = "profile_dev_1";
    const initial = makeSampleView();
    const saved = makeSampleView({ claimed: true, isOwner: true, expiresAt: null, remainingMs: null });
    apiMocks.getPlaytestReport.mockResolvedValue(initial);
    apiMocks.claimPlaytestReport.mockResolvedValue(saved);

    await act(() =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/playtest/pt_demo_run_1?claim=tok_claim_xyz_12345"] },
          createElement(Routes, {}, createElement(Route, { path: "/playtest/:id", element: createElement(PlaytestReportPage) })),
        ),
      ),
    );
    await flush();

    const btn = [...container.querySelectorAll("button")].find(b => b.textContent?.includes("Save to my Foundry account"));
    expect(btn).toBeTruthy();
    await act(async () => {
      btn!.click();
    });
    await flush();

    expect(apiMocks.claimPlaytestReport).toHaveBeenCalledWith("pt_demo_run_1", "tok_claim_xyz_12345");
    expect(container.textContent).toContain("Saved permanently");
  });

  it("renders PlaytestComparePage with Fun Scale delta and resolved issues", async () => {
    const compareRes: PlaytestCompareResponse = {
      from: makeSampleView({ id: "pt_run_a" }),
      to: makeSampleView({ id: "pt_run_b", claimed: true, expiresAt: null, remainingMs: null }),
      diff: {
        schema_version: "1.0",
        from: { report_id: "pt_run_a", title: "Sombra", version: "0.2.0", git_sha: "abc1234", created_at: "2026-12-11T19:00:00Z" },
        to: { report_id: "pt_run_b", title: "Sombra", version: "0.2.1", git_sha: "def5678", created_at: "2026-12-11T20:00:00Z" },
        verdict: {
          fun_score_before: 6,
          fun_score_after: 8,
          fun_score_delta: 2,
          fun_stage_before: "promising_rough",
          fun_stage_after: "genuinely_fun",
        },
        dimensions: { decision_agency: { before: "poor", after: "strong" } },
        telemetry: {
          crash_count_delta: 0,
          softlock_count_delta: 0,
          dead_time_pct_delta: -0.1,
          invalid_action_rate_delta: 0,
          agency_ratio_delta: 0.9,
        },
        findings: {
          resolved: [
            {
              issue_key: "exploit:dash_spam",
              kind: "exploit",
              severity: "high",
              title: "Zero-cooldown dash bypasses patrols",
            },
          ],
          persisting: [],
          regressions: [],
          positiveNew: [],
        },
      },
    };
    apiMocks.comparePlaytestReports.mockResolvedValue(compareRes);

    await act(() =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/playtest/compare/pt_run_a/pt_run_b"] },
          createElement(Routes, {}, createElement(Route, { path: "/playtest/compare/:idA/:idB", element: createElement(PlaytestComparePage) })),
        ),
      ),
    );
    await flush();

    const text = container.textContent || "";
    expect(text).toContain("Build Diff: Sombra");
    expect(text).toContain("6 -> 8 (+2)");
    expect(text).toContain("Zero-cooldown dash bypasses patrols");
    expect(text).toContain("Resolved");
    expect(text).not.toContain("—");
  });
});
