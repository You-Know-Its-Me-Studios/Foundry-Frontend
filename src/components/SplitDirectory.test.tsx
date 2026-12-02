// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { DIRECTORY_PAGE_SIZE, catalogResource, marketSearchFilters } from "../app/pageResources";
import { makeSeed } from "../../tests/fixtures/domain-data";
import type { Project } from "../domain/models";
import type { MarketProduct } from "../domain/marketplace";
import type { LearningResource, LearningSession } from "../domain/expansion";
import type { CourseCatalogueItem } from "../services/courses";
import { ProjectsDirectory } from "./ProjectsDirectory";
import { MarketplaceDirectory } from "./MarketplaceDirectory";
import { CoursesDirectory, ResourcesDirectory, SessionsDirectory } from "./LearningDirectory";

vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false }),
  expansionServices: {}
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let data: ReturnType<typeof makeSeed> & { session: { profileId: string | null } };

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
  data = { ...makeSeed(), session: { profileId: null } };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(children: ReactNode) {
  const context = {
    application: "foundry",
    data: { ...data, blockedPeople: [] },
    services: {},
    act: async (fn: () => Promise<unknown>) => fn()
  };
  await act(async () =>
    root.render(
      <AppContext.Provider value={context as never}>
        <MemoryRouter>{children}</MemoryRouter>
      </AppContext.Provider>
    )
  );
}

describe("Unified Split Directories & 15-per-page pagination", () => {
  it("uses 15 items per page for catalog and marketplace search resources", async () => {
    expect(DIRECTORY_PAGE_SIZE).toBe(15);
    expect(marketSearchFilters(new URLSearchParams("page=2")).pageSize).toBe(15);

    const people = vi.fn().mockResolvedValue({ items: [], page: 1, pageSize: 15, total: 0 });
    const projects = vi.fn().mockResolvedValue({ items: [], page: 1, pageSize: 15, total: 0 });
    const services = { catalog: { people, projects } } as never;

    await catalogResource(true, "page=2", services).load();
    await catalogResource(false, "page=3", services).load();

    expect(people).toHaveBeenCalledWith(expect.objectContaining({ page: 2, pageSize: 15 }));
    expect(projects).toHaveBeenCalledWith(expect.objectContaining({ page: 3, pageSize: 15 }));
  });

  it("renders ProjectsDirectory with selectable rows and sticky preview details", async () => {
    const first: Project = {
      ...data.projects[0],
      id: "proj-1",
      name: "Alloy Sync",
      tagline: "Real-time task sync for AI agent teams",
      stage: "prototype",
      recruitment: "active",
      openRoleCount: 2,
      openRoleTitles: ["Rust Engineer", "UI Designer"],
      stack: ["TypeScript", "Rust"]
    };
    const second: Project = {
      ...data.projects[0],
      id: "proj-2",
      name: "Pixel Forge",
      tagline: "Sprite pipeline for indie games",
      stage: "beta",
      recruitment: "closed",
      openRoleCount: 0,
      openRoleTitles: [],
      stack: ["WebGL"]
    };

    await render(<ProjectsDirectory projects={[first, second]} />);

    const rows = host.querySelectorAll<HTMLButtonElement>(".split-directory-row");
    expect(rows).toHaveLength(2);
    const detail = host.querySelector(".split-directory-detail")!;
    expect(detail.textContent).toContain("Alloy Sync");
    expect(detail.textContent).toContain("2 open roles");
    expect(detail.textContent).toContain("Rust Engineer");
    expect(detail.querySelector<HTMLAnchorElement>(".split-preview-actions a")?.getAttribute("href")).toBe(
      "/projects/proj-1"
    );

    await act(async () => {
      rows[1].click();
    });
    expect(detail.textContent).toContain("Pixel Forge");
    expect(detail.textContent).toContain("Sprite pipeline for indie games");
  });

  it("renders MarketplaceDirectory with prices in rows and product details on the right", async () => {
    const product: MarketProduct = {
      id: "prod-1",
      ownerId: "owner-1",
      storefrontId: "store-1",
      title: "The Hive-Coding Playbook",
      summary: "A practical guide for teams building software with AI coding agents.",
      description: "",
      category: "tools-utilities",
      pricing: "fixed",
      licenses: [{ id: "std", kind: "standard", price: 1500 }],
      previews: [],
      platforms: ["PDF", "Markdown"],
      compatibility: "Any Git host",
      aiDisclosure: { assisted: true, summary: "" },
      dependencies: [],
      attribution: "",
      releaseState: "finished",
      state: "published",
      updatedAt: "2026-12-01T00:00:00Z",
      updatePolicy: { kind: "included" },
      refundPolicyId: "default"
    } as unknown as MarketProduct;

    await render(
      <MarketplaceDirectory
        products={[product]}
        creators={[{ id: "owner-1", name: "Josh Bradford", slug: "josh" }]}
        wishlistedIds={[]}
        onSaved={async () => undefined}
      />
    );

    expect(host.querySelector(".split-row-price")?.textContent).toBe("$15.00");
    const detail = host.querySelector(".split-directory-detail")!;
    expect(detail.textContent).toContain("The Hive-Coding Playbook");
    expect(detail.textContent).toContain("Josh Bradford");
    expect(detail.textContent).toContain("Inspected");
    expect(detail.querySelector<HTMLAnchorElement>(".split-preview-actions a")?.getAttribute("href")).toBe(
      "/marketplace/products/prod-1"
    );
  });

  it("renders Learning directories (Courses, Resources, Sessions) with split preview cards", async () => {
    const course = {
      id: "course-1",
      ownerId: "owner-1",
      title: "Agent Architecture 101",
      summary: "Design predictable multi-agent loops.",
      difficulty: "intermediate",
      pricingMode: "free",
      state: "published",
      saved: false,
      categories: ["developer-tools"]
    } as unknown as CourseCatalogueItem;

    await render(
      <CoursesDirectory
        courses={[course]}
        creators={[{ id: "owner-1", name: "Josh Bradford" }]}
        renderBookmark={() => null}
      />
    );
    expect(host.querySelector(".split-directory-detail")?.textContent).toContain("Agent Architecture 101");
    expect(host.querySelector(".split-row-price")?.textContent).toBe("Free");

    const resource = {
      id: "res-1",
      ownerId: "owner-1",
      authorKind: "foundry",
      title: "MCP Tool Checklist",
      summary: "Verify permissions and input schemas.",
      kind: "guide",
      difficulty: "introductory",
      format: "article",
      access: "free",
      price: { amount: 0, currency: "USD" },
      disciplines: ["Programming"],
      tools: ["TypeScript"]
    } as unknown as LearningResource;

    await render(<ResourcesDirectory resources={[resource]} />);
    expect(host.querySelector(".split-directory-detail")?.textContent).toContain("MCP Tool Checklist");
    expect(host.querySelector(".split-directory-detail")?.textContent).toContain("Open Resource");

    const challenge = {
      id: "chal-1",
      ownerId: "owner-1",
      kind: "challenge",
      title: "Weekend Agent Sandbox",
      summary: "Build a read-only code reviewer.",
      access: "free",
      price: { amount: 0, currency: "USD" }
    } as unknown as LearningSession;

    await render(<SessionsDirectory sessions={[challenge]} challenges />);
    expect(host.querySelector(".split-directory-detail")?.textContent).toContain("Weekend Agent Sandbox");
    expect(host.querySelector(".split-directory-detail")?.textContent).toContain("View Challenge");
  });
});
