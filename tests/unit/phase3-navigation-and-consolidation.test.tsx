// @vitest-environment jsdom
import { act, createContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isHomePath, isPulsePath, treelessMode } from "../../src/alloy/spineModes";
import { feedPath, isFeedPath } from "../../src/alloy/HomePosts";
import { AlloyCommandPalette } from "../../src/alloy/AlloyCommandPalette";
import { FoundryFooter } from "../../src/components/FoundryFooter";
import { PlatformSearch } from "../../src/components/search/PlatformSearch";

const mocks = vi.hoisted(() => {
  const projects = vi.fn();
  const people = vi.fn();
  return {
    projects,
    people,
    marketSearch: vi.fn(),
    courseList: vi.fn(),
    glintList: vi.fn(),
    glintGenres: vi.fn(),
    hubSearch: vi.fn(),
    alloySearch: vi.fn(),
    appValue: {
      services: { catalog: { projects, people } },
      data: { media: [], session: { profileId: null } },
      application: "foundry" as const,
      appLoading: false,
      account: null as null | { email: string; emailVerified: boolean }
    }
  };
});

vi.mock("../../src/app/state", () => ({
  AppContext: createContext<typeof mocks.appValue | null>(mocks.appValue),
  useApp: () => mocks.appValue,
  usePerson: () => undefined
}));

// The platform search reads Hubs through the shared request; the rest of the module stays real.
vi.mock("../../src/services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../../src/services/api")>()),
  request: mocks.hubSearch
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

vi.mock("../../src/glint/api", () => ({
  glintApi: {
    list: mocks.glintList,
    genres: mocks.glintGenres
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
    expect(host.textContent).toContain("Browser Games");
  });

  describe("platform search in every app's bar", () => {
    let currentPath = "";
    function LocationProbe() {
      currentPath = useLocation().pathname;
      return null;
    }
    const field = () => host.querySelector<HTMLInputElement>('input[role="combobox"]')!;
    async function type(text: string) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => {
        setter.call(field(), text);
        field().dispatchEvent(new Event("input", { bubbles: true }));
      });
      // The search waits 300ms for a pause in typing.
      await act(async () => new Promise(resolve => setTimeout(resolve, 400)));
    }
    async function render(app: "foundry" | "alloy" | "glint" | "studio" = "foundry") {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={["/projects"]}>
            <LocationProbe />
            <PlatformSearch app={app} />
          </MemoryRouter>
        );
      });
    }

    beforeEach(() => {
      mocks.appValue.account = null;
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
      mocks.glintList.mockResolvedValue({
        items: [{ id: "g1", slug: "voltbreach", title: "VoltBreach", genres: ["card"], description: "Arcade arena", price: 0, creator: { id: "u1", name: "Josh", handle: "josh" } }],
        total: 1
      });
      mocks.glintGenres.mockResolvedValue({ items: [{ value: "card", label: "Card & Board" }] });
      mocks.hubSearch.mockImplementation(async (path: string) => {
        if (path.startsWith("/alloy/search/hubs")) {
          return {
            items: [{ id: "h1", name: "Volt Crew", description: "Engine builders", joined: true, path: "/alloy/communities/h1" }]
          };
        }
        return { items: [] };
      });
    });

    it("finds Projects, People, Courses and Games as you type, opening each in the same tab", async () => {
      await render();
      await type("volt");

      expect(currentPath).toBe("/projects");
      expect(host.querySelector('[role="listbox"]')).not.toBeNull();
      expect(field().getAttribute("aria-expanded")).toBe("true");
      for (const text of ["Volt Engine", "Prototype", "Josh Bradford", "Volt Shaders 101", "Beginner", "VoltBreach", "Card & Board"])
        expect(host.textContent).toContain(text);
      expect(host.querySelector('a[href="/projects/p1"]')).not.toBeNull();
      expect(host.querySelector('a[href="/learning/courses/c1"]')).not.toBeNull();
      // Glint is served under /play here; on the live hosts the same link goes to Glint's host.
      expect(host.querySelector('a[href="/glint/games/voltbreach"]')).not.toBeNull();
      expect(host.querySelector("a[target]")).toBeNull();
      expect(host.textContent).not.toContain("↗");
      expect(mocks.glintList).toHaveBeenCalledWith({ q: "volt", page: 1 });
    });

    it("shows a failed group's error with a retry for just that group", async () => {
      await render();
      await type("volt");
      expect(host.textContent).toContain("Couldn’t search Marketplace: Marketplace unavailable");
      const retry = Array.from(host.querySelectorAll("button")).find(button => button.textContent === "Try again")!;
      expect(retry).toBeDefined();

      mocks.marketSearch.mockResolvedValue({
        items: [{ id: "m1", title: "Volt Pack", summary: "Shader presets", pricing: "free", licenses: [] }],
        total: 1
      });
      const projectReads = mocks.projects.mock.calls.length;
      await act(async () => retry.click());
      await act(async () => new Promise(resolve => setTimeout(resolve, 50)));
      expect(host.textContent).toContain("Volt Pack");
      expect(host.textContent).not.toContain("Couldn’t search");
      expect(mocks.projects.mock.calls.length).toBe(projectReads);
    });

    it("moves through matches with the arrow keys and opens the chosen one with Enter", async () => {
      await render();
      await type("volt");
      await act(async () => {
        field().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      const active = field().getAttribute("aria-activedescendant")!;
      expect(document.getElementById(active)?.getAttribute("href")).toBe("/projects/p1");
      expect(document.getElementById(active)?.getAttribute("aria-selected")).toBe("true");
      await act(async () => {
        field().form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      });
      expect(currentPath).toBe("/projects/p1");
    });

    it("narrows to one scope, and Escape closes the list", async () => {
      await render("glint");
      await type("volt");
      const games = Array.from(host.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")).find(button =>
        button.textContent?.startsWith("Games")
      )!;
      await act(async () => games.click());
      expect(games.getAttribute("aria-pressed")).toBe("true");
      expect(host.textContent).toContain("VoltBreach");
      expect(host.textContent).not.toContain("Volt Engine");

      await act(async () => {
        field().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(host.querySelector('[role="listbox"]')).toBeNull();
      expect(field().getAttribute("aria-expanded")).toBe("false");
    });

    it("searches Hubs only for a verified member, and asks a visitor to sign in", async () => {
      await render();
      await type("volt");
      expect(
        mocks.hubSearch.mock.calls.some(([path]) => String(path).startsWith("/alloy/search/hubs"))
      ).toBe(false);
      const hubs = Array.from(host.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")).find(button =>
        button.textContent?.startsWith("Hubs")
      )!;
      await act(async () => hubs.click());
      expect(host.textContent).toContain("Sign in to search Hubs.");

      await act(async () => root.render(<></>));
      mocks.appValue.account = { email: "member@example.test", emailVerified: true };
      await render("alloy");
      await type("volt");
      expect(mocks.hubSearch).toHaveBeenCalledWith("/alloy/search/hubs?q=volt");
      expect(host.textContent).toContain("Volt Crew");
      expect(host.textContent).toContain("Joined");
      expect(host.querySelector('a[href="/alloy/communities/h1"]')).not.toBeNull();
    });

    it("offers quick links to every app when the field is empty", async () => {
      await render();
      await act(async () => field().focus());
      await act(async () => {
        field().dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      for (const [text, href] of [
        ["Projects", "/projects"],
        ["Testing", "/testing"],
        ["Courses", "/learning/courses"],
        ["Explore Hubs", "/alloy/communities"],
        ["Games", "/glint/"]
      ])
        expect(
          Array.from(host.querySelectorAll('[role="option"]')).some(
            option => option.textContent?.includes(text) && option.getAttribute("href") === href
          ),
          text
        ).toBe(true);
    });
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
    expect(host.textContent).toContain("Studio Home");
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
