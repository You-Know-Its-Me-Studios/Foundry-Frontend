// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { apiRequest, toastMock, studioGamesMock } = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  toastMock: vi.fn(),
  studioGamesMock: vi.fn()
}));

vi.mock("../../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, request: apiRequest };
});
vi.mock("../api", async importOriginal => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    studioApi: { ...actual.studioApi, games: studioGamesMock }
  };
});
vi.mock("../../app/state", () => ({
  useApp: () => ({ account: { id: "acct-1", email: "host@example.com" }, toast: toastMock })
}));

import { StudioJamsPage } from "./StudioJamsPlaytests";
import { StudioHome } from "../GlintStudio";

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
  studioGamesMock.mockReset().mockResolvedValue({ items: [] });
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

describe("StudioHome Tester Suite CTAs", () => {
  it("shows direct Request Playtesters CTAs linking to /testing/new?glintGameId= for both draft and published games", async () => {
    studioGamesMock.mockResolvedValue({
      items: [
        {
          id: "game-draft-1",
          ownerId: "p-1",
          slug: "combat-alpha",
          title: "Combat Alpha",
          description: "Unpublished draft build",
          state: "draft",
          price: 0,
          revision: 2,
          rightsConfirmed: false,
          createdAt: "2026-12-08T00:00:00Z",
          updatedAt: "2026-12-08T00:00:00Z",
          sample: false,
          genres: ["action"],
          controls: ["keyboard"],
          orientation: "landscape",
          advanced: false,
          screenshots: [],
          contentRating: null
        },
        {
          id: "game-live-2",
          ownerId: "p-1",
          slug: "star-runner",
          title: "Star Runner",
          description: "Published live build",
          state: "published",
          price: 499,
          revision: 5,
          rightsConfirmed: true,
          createdAt: "2026-12-08T00:00:00Z",
          updatedAt: "2026-12-08T00:00:00Z",
          sample: false,
          genres: ["arcade"],
          controls: ["keyboard"],
          orientation: "landscape",
          advanced: false,
          screenshots: [],
          contentRating: null
        }
      ]
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, {}, createElement(StudioHome)));
      await new Promise(r => setTimeout(r, 20));
    });

    const playtesterLinks = [...host.querySelectorAll<HTMLAnchorElement>("a")].filter(
      a => a.textContent?.trim() === "Request Playtesters"
    );
    const hrefs = playtesterLinks.map(a => a.getAttribute("href"));
    expect(hrefs).toContain("/testing/new?glintGameId=game-draft-1");
    expect(hrefs).toContain("/testing/new?glintGameId=game-live-2");

    // Clean 3-column summary strip (no junk 4th SDK & CLI / Host Jam KPI card).
    const kpiCells = host.querySelectorAll(".studio-kpi-cell");
    expect(kpiCells.length).toBe(3);
    expect(host.querySelector(".studio-kpi-strip")?.textContent).not.toContain("Host Jam");

    // Per-game Release Pre-Flight & Live SDK Probe belong inside the game editor, not the Releases list.
    expect(host.textContent).not.toContain("Release Pre-Flight");
    expect(host.textContent).not.toContain("Live SDK Probe");

    // Releases page keeps game-agnostic CLI & SDK quickstart with working snippet tabs.
    expect(host.textContent).toContain("npx @foundry-ykims/foundry glint upload ./dist --game <slug>");
    const scoresTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(btn =>
      btn.textContent?.includes("Scores & Medals")
    );
    expect(scoresTab).toBeTruthy();
    await act(async () => {
      scoresTab?.click();
    });
    expect(host.querySelector(".studio-code-block")?.textContent).toContain("sdk.leaderboards.submit");
  });
});
