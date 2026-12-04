// @vitest-environment jsdom
import { act, createContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isHomePath, isPulsePath, treelessMode } from "../../src/alloy/spineModes";
import { feedPath, isFeedPath } from "../../src/alloy/HomePosts";
import { AlloyCommandPalette } from "../../src/alloy/AlloyCommandPalette";
import { FoundryFooter } from "../../src/components/FoundryFooter";
import { HeaderSearch } from "../../src/components/HeaderSearch";

const mocks = vi.hoisted(() => {
  const projects = vi.fn();
  const people = vi.fn();
  return {
    projects,
    people,
    marketSearch: vi.fn(),
    courseList: vi.fn(),
    playList: vi.fn(),
    alloySearch: vi.fn(),
    appValue: {
      services: { catalog: { projects, people } },
      data: { media: [], session: { profileId: null } },
      application: "foundry" as const
    }
  };
});

vi.mock("../../src/app/state", () => ({
  AppContext: createContext<typeof mocks.appValue | null>(mocks.appValue),
  useApp: () => mocks.appValue,
  usePerson: () => undefined
}));

vi.mock("../../src/services/marketplace", () => ({
  marketplaceServices: {
    search: mocks.marketSearch
  }
}));

vi.mock("../../src/services/courses", () => ({
  courseServices: {
    list: mocks.courseList
  }
}));

vi.mock("../../src/play/api", () => ({
  playApi: {
    list: mocks.playList
  },
  priceLabel: (cents: number) => (cents ? `$${(cents / 100).toFixed(2)}` : "Free")
}));

vi.mock("../../src/alloy/api", () => ({
  alloyApi: {
    search: mocks.alloySearch
  }
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  // jsdom lacks HTMLDialogElement.prototype.showModal
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

describe("Phase 3: Navigation, Search, and Mental Model Consolidation", () => {
  it("focuses Alloy root on Studio Floor while preserving dedicated Pulse routes", () => {
    expect(treelessMode("/alloy")).toBeUndefined();
    expect(treelessMode("/alloy/dashboard")).toBeUndefined();
    expect(treelessMode("/alloy/pulse")).toBe("pulse");
    expect(treelessMode("/alloy/posts/abc")).toBe("pulse");
    expect(isPulsePath("/alloy")).toBe(false);
    expect(isPulsePath("/alloy/pulse")).toBe(true);
    expect(isHomePath("/alloy")).toBe(true);
    expect(isHomePath("/alloy/pulse")).toBe(true);
    expect(feedPath()).toBe("/alloy/pulse");
    expect(feedPath({ tag: "devlog" })).toBe("/alloy/pulse?tag=devlog");
    expect(isFeedPath("/alloy/pulse")).toBe(true);
  });

  it("removes redundant theme toggle from FoundryFooter so one appearance control owns Foundry", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <FoundryFooter />
        </MemoryRouter>
      );
    });
    expect(host.querySelector(".foundry-footer-theme")).toBeNull();
    expect(host.textContent).toContain("Glint Games");
  });

  it("suggests Projects, People, Marketplace, Courses, and Glint Games in a live dropdown without leaving the page", async () => {
    mocks.projects.mockResolvedValue({
      items: [{ id: "p1", name: "Volt Engine", tagline: "Fast arcade framework", stage: "prototype", stack: ["TypeScript"] }],
      total: 1
    });
    mocks.people.mockResolvedValue({
      items: [{ id: "u1", name: "Josh Bradford", handle: "josh", headline: "Indie builder" }],
      total: 1
    });
    mocks.marketSearch.mockRejectedValue(new Error("Marketplace unavailable"));
    mocks.courseList.mockResolvedValue({
      items: [{ id: "c1", title: "Volt Shaders 101", summary: "Learn custom shaders", difficulty: "beginner" }],
      total: 1
    });
    mocks.playList.mockResolvedValue({
      items: [{ id: "g1", slug: "voltbreach", title: "VoltBreach", genres: ["arcade"], description: "Arcade arena", price: 0, creator: { id: "u1", name: "Josh", handle: "josh" } }],
      total: 1
    });

    let currentPath = "";
    function LocationProbe() {
      currentPath = useLocation().pathname;
      return null;
    }

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/projects"]}>
          <LocationProbe />
          <HeaderSearch id="test-search" className="test-search" />
        </MemoryRouter>
      );
    });

    const input = host.querySelector<HTMLInputElement>("#test-search")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, "volt");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => new Promise(resolve => setTimeout(resolve, 240)));

    expect(currentPath).toBe("/projects");
    expect(host.querySelector('[role="listbox"]')).not.toBeNull();
    expect(host.textContent).toContain("Volt Engine");
    expect(host.textContent).toContain("Josh Bradford");
    expect(host.textContent).toContain("Volt Shaders 101");
    expect(host.textContent).toContain("VoltBreach");
    expect(host.querySelector('a[href="/projects/p1"]')).not.toBeNull();
    expect(host.querySelector('a[href="/learning/courses/c1"]')).not.toBeNull();
  });

  it("filters Alloy Command Palette hubs and navigates cleanly on click", async () => {
    mocks.alloySearch.mockResolvedValue({ conversations: [], messages: [], artifacts: [], people: [], communities: [] });
    let currentPath = "";
    function LocationProbe() {
      currentPath = useLocation().pathname;
      return null;
    }
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/alloy"]}>
          <LocationProbe />
          <AlloyCommandPalette
            open
            onClose={onClose}
            communities={[{ id: "hub-1", name: "Starfall Protocol", unread: 2 } as never]}
            conversations={[{ id: "dm-1", kind: "dm", subject: "Direct", peer: { name: "Maya" }, unread: 0 } as never]}
            amityId="amity-1"
          />
        </MemoryRouter>
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[role="combobox"]')!;
    expect(input).not.toBeNull();
    expect(host.textContent).toContain("Studio Floor (Dashboard)");
    expect(host.textContent).toContain("Starfall Protocol");
    expect(host.textContent).toContain("Maya");

    const hubOption = Array.from(host.querySelectorAll<HTMLButtonElement>('button[role="option"]')).find(
      btn => btn.textContent?.includes("Starfall Protocol")
    )!;
    await act(async () => hubOption.click());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(currentPath).toBe("/alloy/communities/hub-1");
  });
});
