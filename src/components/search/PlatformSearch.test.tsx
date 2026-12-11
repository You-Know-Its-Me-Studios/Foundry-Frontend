// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  debugCapable: false,
  listeners: new Set<() => void>(),
  testingList: vi.fn()
}));

vi.mock("../../services/api", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return {
    ...actual,
    isRealDebugCapable: () => mocks.debugCapable,
    subscribeDebugCapable: (listener: () => void) => {
      mocks.listeners.add(listener);
      return () => {
        mocks.listeners.delete(listener);
      };
    }
  };
});

vi.mock("../../services/testing", async importOriginal => {
  const actual = await importOriginal<typeof import("../../services/testing")>();
  return {
    ...actual,
    testingApi: {
      ...actual.testingApi,
      list: (...args: unknown[]) => mocks.testingList(...args)
    }
  };
});

import { PlatformSearch } from "./PlatformSearch";
import { SEARCH_SOURCES } from "./sources";
import { AccountMenu } from "../shell/AccountMenu";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.debugCapable = false;
  mocks.listeners.clear();
  mocks.testingList.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("PlatformSearch upgrades", () => {
  it("indexes Testing in Quick Jump, fixes Courses to /learning/courses, and focuses on / and Cmd+K/Ctrl+K", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/"]}>
          <PlatformSearch app="foundry" />
          <input data-testid="other-input" type="text" />
        </MemoryRouter>
      );
    });

    const searchInput = host.querySelector<HTMLInputElement>(".platform-search-input")!;
    const otherInput = host.querySelector<HTMLInputElement>('[data-testid="other-input"]')!;

    // Focusing another input ignores `/` shortcut.
    otherInput.focus();
    await act(async () => {
      otherInput.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
    });
    expect(document.activeElement).toBe(otherInput);
    expect(host.querySelector(".platform-search-panel")).toBeNull();

    // Pressing `/` outside inputs focuses PlatformSearch and opens Quick Jump.
    otherInput.blur();
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
    });
    expect(document.activeElement).toBe(searchInput);
    const panel = host.querySelector(".platform-search-panel")!;
    expect(panel).not.toBeNull();
    const quickHrefs = Array.from(panel.querySelectorAll("a"), a => a.getAttribute("href"));
    expect(quickHrefs).toContain("/testing");
    expect(quickHrefs).toContain("/learning/courses");
    expect(quickHrefs).not.toContain("/learning");

    // Closing with Escape and pressing Ctrl+K re-focuses and opens the panel.
    await act(async () => {
      searchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      searchInput.blur();
    });
    expect(host.querySelector(".platform-search-panel")).toBeNull();

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(searchInput);
    expect(host.querySelector(".platform-search-panel")).not.toBeNull();
  });

  it("returns Testing hits from SEARCH_SOURCES.testing", async () => {
    mocks.testingList.mockResolvedValue({
      items: [
        {
          id: "test-1",
          title: "Kestrel Combat Playtest",
          targetKind: "glint",
          openSlots: 4,
          bountyPerTesterCents: 1200,
          creator: { name: "Ada Builder" }
        }
      ]
    });
    const hits = await SEARCH_SOURCES.testing("kestrel", { mobile: false });
    expect(hits).toEqual([
      {
        key: "testing:test-1",
        group: "testing",
        title: "Kestrel Combat Playtest",
        meta: "Glint Playable · 4 slots open · by Ada Builder",
        tag: "$12",
        to: "/testing/test-1"
      }
    ]);
  });
});

describe("AccountMenu Profile & Links and debugCapable gating", () => {
  it("shows Profile & Links (/workspace/profile), Send Feedback, and renders View As / Debug ONLY when debugCapable is true", async () => {
    const dispatched = vi.fn();
    window.addEventListener("foundry:open-debug-panel", dispatched);
    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={["/workspace"]}>
            <AccountMenu
              app="foundry"
              person={{ name: "Ada Builder", handle: "ada", profilePath: "/people/ada" }}
              onSignOut={async () => {}}
            />
          </MemoryRouter>
        );
      });
      const trigger = host.querySelector<HTMLButtonElement>(".family-bar-account")!;
      await act(async () => trigger.click());
      const panel = host.querySelector(".account-menu-panel")!;
      expect(panel.querySelector('a[href="/workspace/profile"]')?.textContent).toContain("Profile & Links");
      expect(panel.querySelector('a[href="/business-card"]')).toBeNull();
      expect(panel.textContent).toContain("Send Feedback");
      expect(panel.textContent).not.toContain("View As / Debug");

      // Flip debugCapable to true and notify subscribers.
      await act(async () => {
        mocks.debugCapable = true;
        mocks.listeners.forEach(fn => fn());
      });
      const debugBtn = [...host.querySelectorAll<HTMLButtonElement>(".account-menu-panel button")].find(
        btn => btn.textContent?.includes("View As / Debug")
      );
      expect(debugBtn).toBeDefined();
      await act(async () => debugBtn!.click());
      expect(dispatched).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("foundry:open-debug-panel", dispatched);
    }
  });
});
