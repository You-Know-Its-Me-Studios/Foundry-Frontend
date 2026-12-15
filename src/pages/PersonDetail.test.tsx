// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TesterRankCard } from "./PersonDetail";

let root: Root;
let host: HTMLDivElement;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function renderCard(profileId: string) {
  await act(async () => {
    root.render(
      createElement(MemoryRouter, {}, createElement(TesterRankCard, { profileId }))
    );
    await new Promise(resolve => setTimeout(resolve, 20));
  });
}

describe("TesterRankCard on Unified Profile (/people/:handle)", () => {
  it("renders nothing when member has 0 completed tests and is not on Probation", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        reputation: {
          profileId: "p-empty",
          tier: "probation",
          qualityScore: 3.2,
          completionRate: 1,
          completedCount: 0,
          expiredCount: 0,
          uniqueQualifiedCreators: 0
        },
        isProbation: false,
        probationRecoveryTarget: 3
      })
    });

    await renderCard("p-empty");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/testing/testers/p-empty/reputation"),
      expect.objectContaining({ credentials: "omit" })
    );
    expect(host.innerHTML).toBe("");
  });

  it("renders earned Tester Rank with Tier badge, Quality Score, Completion Rate, Completed Passes, and /testing link", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        reputation: {
          profileId: "p-top",
          tier: "verified",
          qualityScore: 4.78,
          completionRate: 0.96,
          completedCount: 24,
          expiredCount: 1,
          uniqueQualifiedCreators: 11
        },
        isProbation: false,
        probationRecoveryTarget: 3
      })
    });

    await renderCard("p-top");

    expect(host.textContent).toContain("Tester Rank");
    expect(host.textContent).toContain("Verified");
    expect(host.textContent).toContain("4.78 / 5.00");
    expect(host.textContent).toContain("96%");
    expect(host.textContent).toContain("24");
    const link = host.querySelector<HTMLAnchorElement>('a[href="/testing"]');
    expect(link).not.toBeNull();
    expect(link?.textContent).toContain("Foundry Tester Suite");
  });

  it("renders Probation penalty status truthfully even when completedCount is 0", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        reputation: {
          profileId: "p-probation",
          tier: "probation",
          qualityScore: 2.26,
          completionRate: 0.5,
          completedCount: 0,
          expiredCount: 4,
          uniqueQualifiedCreators: 0,
          probationRecoveryCount: 1
        },
        isProbation: true,
        probationRecoveryTarget: 3
      })
    });

    await renderCard("p-probation");

    expect(host.textContent).toContain("Tester Rank");
    expect(host.textContent).toContain("Probation");
    expect(host.textContent).toContain("2.26 / 5.00");
    expect(host.textContent).toContain("50%");
    expect(host.textContent).toContain("Restricted from paid bounties until 2 more open free tests");
    const badge = host.querySelector(".badge.danger");
    expect(badge?.textContent).toBe("Probation");
  });

  it("renders nothing cleanly when reputation endpoint returns 404 or fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await renderCard("p-missing");
    expect(host.innerHTML).toBe("");
  });
});
