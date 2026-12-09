// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { apiRequest, toastMock } = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  toastMock: vi.fn()
}));

vi.mock("../../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, request: apiRequest };
});
vi.mock("../../app/state", () => ({
  useApp: () => ({ account: { id: "acct-1", email: "host@example.com" }, toast: toastMock })
}));

import { StudioJamsPage, StudioPlaytestsPage } from "./StudioJamsPlaytests";
import { ArcadePlaytestsPanel } from "../playtests";

let root: Root;
let host: HTMLDivElement;

function setInputValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  apiRequest.mockReset().mockResolvedValue({ items: [] });
  toastMock.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("StudioJamsPage", () => {
  it("shows actionable validation instead of silently disabling Publish", async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioJamsPage)));
    });

    const publish = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Publish 7-Day Game Jam")
    );
    expect(publish).toBeTruthy();
    expect(publish?.disabled).toBe(false);

    await act(async () => {
      publish?.click();
    });

    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "Enter a jam title with at least 4 characters."
    );
    expect(apiRequest).not.toHaveBeenCalledWith("/glint/jams", "POST", expect.anything());
  });

  it("auto-fills the /jams/ web address, preserves manual hyphens while typing, and publishes", async () => {
    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioJamsPage)));
    });

    const titleInput = host.querySelector(
      'input[placeholder="Winter Browser Jam 2026"]'
    ) as HTMLInputElement;
    const slugInput = host.querySelector(
      'input[placeholder="winter-browser-jam"]'
    ) as HTMLInputElement;

    await act(async () => {
      setInputValue(titleInput, "Spring Arcade Jam");
    });
    expect(slugInput.value).toBe("spring-arcade-jam");

    // Trailing hyphen should not be stripped mid-typing.
    await act(async () => {
      setInputValue(slugInput, "spring-");
    });
    expect(slugInput.value).toBe("spring-");

    await act(async () => {
      setInputValue(slugInput, "spring-jam-26");
    });

    const publish = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Publish 7-Day Game Jam")
    );
    await act(async () => {
      publish?.click();
    });

    expect(apiRequest).toHaveBeenCalledWith(
      "/glint/jams",
      "POST",
      expect.objectContaining({
        title: "Spring Arcade Jam",
        slug: "spring-jam-26",
        theme: "Open Theme"
      })
    );
    expect(toastMock).toHaveBeenCalledWith("Branded Glint Game Jam published!");
  });
});

describe("Private Playtest Vaults UI (Studio & Arcade)", () => {
  it("preserves joined playtests on reload in StudioPlaytestsPage and submits bug feedback", async () => {
    apiRequest.mockImplementation(async (path: string, method = "GET") => {
      if (path === "/glint/playtests" && method === "GET") {
        return {
          entitled: true,
          owned: [],
          joined: [
            {
              id: "ptv-joined-1",
              title: "Combat Alpha Vault",
              versionLabel: "0.3.0-alpha",
              buildKind: "glint",
              gameId: "game-combat-alpha",
              summary: "Test the new parry timing."
            }
          ]
        };
      }
      if (path === "/member-tools/toolkit-context") return { games: [], projects: [] };
      if (path === "/glint/playtests/ptv-joined-1/feedback" && method === "GET") {
        return { items: [] };
      }
      if (path === "/glint/playtests/ptv-joined-1/feedback" && method === "POST") {
        return {
          id: "ptf-1",
          vaultId: "ptv-joined-1",
          testerName: "Nova",
          category: "bug",
          severity: "high",
          summary: "Parry freezes input",
          details: "Pressing parry twice locks movement until reload.",
          kanbanTaskId: "task-123",
          status: "open",
          createdAt: "2026-12-08T12:00:00Z"
        };
      }
      return {};
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioPlaytestsPage)));
      await new Promise(r => setTimeout(r, 20));
    });

    expect(host.textContent).toContain("Joined Playtests (1)");
    expect(host.textContent).toContain("Combat Alpha Vault");

    const openFormBtn = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Send Bug / Feedback")
    );
    expect(openFormBtn).toBeTruthy();

    await act(async () => {
      openFormBtn!.click();
      await new Promise(r => setTimeout(r, 20));
    });

    const summaryInput = host.querySelector<HTMLInputElement>(
      'input[placeholder*="Character clips"]'
    )!;
    const detailsInput = host.querySelector<HTMLTextAreaElement>(
      'textarea[placeholder*="What happened"]'
    )!;
    expect(summaryInput).toBeTruthy();
    expect(detailsInput).toBeTruthy();

    await act(async () => {
      setInputValue(summaryInput, "Parry freezes input");
      setInputValue(detailsInput, "Pressing parry twice locks movement until reload.");
    });

    const submitBtn = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Submit Feedback")
    );
    expect(submitBtn?.disabled).toBe(false);

    await act(async () => {
      submitBtn!.click();
      await new Promise(r => setTimeout(r, 20));
    });

    expect(apiRequest).toHaveBeenCalledWith(
      "/glint/playtests/ptv-joined-1/feedback",
      "POST",
      expect.objectContaining({
        category: "bug",
        summary: "Parry freezes input",
        details: "Pressing parry twice locks movement until reload."
      })
    );
    expect(host.textContent).toContain("Parry freezes input");
    expect(host.textContent).toContain("Synced to Kanban");
  });

  it("lets players redeem an invite code in ArcadePlaytestsPanel and loads the joined playtest", async () => {
    let redeemed = false;
    apiRequest.mockImplementation(async (path: string, method = "GET") => {
      if (path === "/glint/playtests" && method === "GET") {
        return {
          entitled: false,
          owned: [],
          joined: redeemed
            ? [
                {
                  id: "ptv-2",
                  title: "Dungeon Beta",
                  versionLabel: "0.4.0-beta",
                  buildKind: "glint",
                  gameId: "game-dungeon"
                }
              ]
            : []
        };
      }
      if (path === "/glint/playtests/redeem" && method === "POST") {
        redeemed = true;
        return {
          vaultId: "ptv-2",
          title: "Dungeon Beta",
          versionLabel: "0.4.0-beta",
          buildKind: "glint",
          gameId: "game-dungeon",
          buildUrl: null
        };
      }
      if (path === "/glint/playtests/ptv-2/feedback" && method === "GET") {
        return { items: [] };
      }
      return {};
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(ArcadePlaytestsPanel)));
      await new Promise(r => setTimeout(r, 20));
    });

    const codeInput = host.querySelector<HTMLInputElement>(
      'input[placeholder="PLAY-XXXX-XXXX-XXXX"]'
    )!;
    await act(async () => {
      setInputValue(codeInput, "PLAY-ABCD-EF12-3456");
    });

    const redeemBtn = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Redeem Code")
    );
    await act(async () => {
      redeemBtn!.click();
      await new Promise(r => setTimeout(r, 30));
    });

    expect(apiRequest).toHaveBeenCalledWith("/glint/playtests/redeem", "POST", {
      code: "PLAY-ABCD-EF12-3456"
    });
    expect(host.textContent).toContain("Joined Playtests (1)");
    expect(host.textContent).toContain("Dungeon Beta");
    expect(host.textContent).toContain("Submit Feedback");
  });
});
