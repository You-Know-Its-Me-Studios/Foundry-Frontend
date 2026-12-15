// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { DIRECTORY_PAGE_SIZE, catalogResource, marketSearchFilters } from "../app/pageResources";
import { makeSeed } from "../../tests/fixtures/domain-data";
import type { Profile, Project } from "../domain/models";
import type { MarketProduct } from "../domain/marketplace";
import type { LearningResource, LearningSession } from "../domain/expansion";
import type { CourseCatalogueItem } from "../services/courses";
import { ProjectsDirectory } from "./ProjectsDirectory";
import { PeopleDirectory } from "./PeopleDirectory";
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

const texts = (nodes: Iterable<Element>) => Array.from(nodes, node => node.textContent);

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    ...data.profiles[0],
    id: "person-1",
    slug: "ada-lovelace",
    name: "Ada Lovelace",
    handle: "ada",
    headline: "Systems programmer and tooling builder",
    bio: "Building deterministic developer workflows and agent runtimes.",
    disciplines: ["Programming", "Agent Development"],
    skills: ["TypeScript", "Systems Architecture"],
    availability: "open",
    demo: false,
    ...overrides
  };
}

describe("Directories & 15-per-page pagination", () => {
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

  it("renders ProjectsDirectory as a dense studio table with sticky preview pane", async () => {
    const first: Project = {
      ...data.projects[0],
      id: "proj-1",
      name: "Alloy Sync",
      tagline: "Real-time task sync for AI agent teams",
      categories: ["developer-tools"],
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
      categories: ["games"],
      stage: "beta",
      recruitment: "closed",
      openRoleCount: 0,
      openRoleTitles: [],
      stack: ["WebGL"],
      preview: "software",
      evidence: [],
      imageMediaIds: undefined,
      coverMediaId: undefined
    };

    await render(<ProjectsDirectory projects={[first, second]} />);

    const headers = texts(
      host.querySelectorAll('table.projects-studio-table[aria-label="Projects"] thead th')
    );
    expect(headers).toEqual(["Project", "Open Roles", "Terms", "Stage", "Proof"]);

    const rows = host.querySelectorAll("table.projects-studio-table tbody tr.project-table-row");
    expect(rows).toHaveLength(2);
    const [alloySync, pixelForge] = rows;
    const title = alloySync.querySelector(".project-row-title");
    expect(title?.textContent).toBe("Alloy Sync");
    expect(title?.getAttribute("href")).toBe("/projects/proj-1");
    expect(alloySync.querySelector(".project-row-thumb")?.getAttribute("href")).toBe(
      "/projects/proj-1"
    );
    expect(alloySync.querySelector(".project-preview-trigger")).toBeNull();
    const rowSaveButton = alloySync.querySelector(".project-row-controls .save-control button");
    expect(rowSaveButton?.getAttribute("aria-label")).toBe("Save project");
    expect(rowSaveButton?.classList.contains("icon-button")).toBe(true);
    expect(rowSaveButton?.textContent?.trim()).toBe("");
    expect(alloySync.querySelector(".project-row-tagline")?.textContent).toBe(
      "Real-time task sync for AI agent teams"
    );
    const owner = data.profiles.find(profile => profile.id === first.ownerId)!;
    expect(alloySync.querySelector(".project-row-byline")?.textContent).toBe(
      `by ${owner.name} · TypeScript, Rust`
    );
    expect(
      texts(alloySync.querySelectorAll('[aria-label="Open roles on Alloy Sync"] .project-role-badge'))
    ).toEqual(["Rust Engineer", "UI Designer"]);
    expect(alloySync.querySelector(".project-stage-badge")?.textContent).toBe("Prototype");

    expect(pixelForge.querySelector(".project-row-title")?.getAttribute("href")).toBe(
      "/projects/proj-2"
    );
    expect(pixelForge.querySelector(".project-stage-badge")?.textContent).toBe("Beta");
    expect(pixelForge.querySelector(".project-row-monogram")?.textContent).toBe("PF");
    expect(pixelForge.querySelector(".project-row-muted")?.textContent).toBe("Not recruiting");

    const previewPane = host.querySelector('aside[aria-label="Project preview"]')!;
    expect(previewPane.textContent).toContain("Alloy Sync");
    expect(previewPane.textContent).toContain("Project overview");
  });

  it("renders PeopleDirectory as a grid of person cards with View profile and Message", async () => {
    const ada = makeProfile();
    const josh = makeProfile({
      id: "person-2",
      slug: "josh-bradford",
      name: "Josh Bradford",
      handle: "josh",
      disciplines: ["Programming", "AI Safety & Security", "Game Design"],
      availability: "unset"
    });

    await render(<PeopleDirectory people={[ada, josh]} />);

    const cards = host.querySelectorAll(
      'ul.person-listings[aria-label="Creators"] > li > article.person-listing'
    );
    expect(cards).toHaveLength(2);
    const [first, second] = cards;
    const name = first.querySelector(".person-listing-identity h2 a");
    expect(name?.textContent).toBe("Ada Lovelace");
    expect(name?.getAttribute("href")).toBe("/people/ada-lovelace");
    expect(first.querySelector(".person-listing-identity p")?.textContent).toBe("@ada");
    const portrait = first.querySelector(".person-listing-avatar");
    expect(portrait?.getAttribute("href")).toBe("/people/ada-lovelace");
    expect(portrait?.getAttribute("aria-hidden")).toBe("true");
    expect(
      first.querySelector(".person-listing-actions .save-control button")?.getAttribute("aria-label")
    ).toBe("Save person");
    expect(texts(first.querySelectorAll(".person-listing-pill"))).toEqual([
      "Open to Projects",
      "Programming",
      "Agent Development"
    ]);
    const profile = first.querySelector(".person-listing-actions a");
    expect(profile?.textContent).toBe("View profile");
    expect(profile?.getAttribute("href")).toBe("/people/ada-lovelace");
    expect(
      first.querySelector(".person-listing-actions button")?.getAttribute("aria-label")
    ).toBe("Message Ada Lovelace");

    // No availability set: no availability pill. Disciplines past the first two are counted.
    expect(texts(second.querySelectorAll(".person-listing-pill"))).toEqual([
      "Programming",
      "AI Safety & Security",
      "+1"
    ]);
    expect(second.querySelector(".person-listing-identity p")?.textContent).toBe("@josh");
  });

  it("leaves Save and Message off the signed-in member's own card", async () => {
    const self = data.profiles[0];
    data = { ...data, session: { profileId: self.id } };
    await render(<PeopleDirectory people={[self, makeProfile()]} />);
    const [own, other] = host.querySelectorAll("article.person-listing");
    expect(own.querySelector(".person-listing-identity h2")?.textContent).toBe(self.name);
    expect(own.querySelector(".save-control")).toBeNull();
    expect(texts(own.querySelectorAll(".person-listing-actions > *"))).toEqual(["View profile"]);
    expect(other.querySelector(".save-control button")?.getAttribute("aria-label")).toBe(
      "Save person"
    );
    expect(other.querySelector(".person-listing-actions button")?.getAttribute("aria-label")).toBe(
      "Message Ada Lovelace"
    );
  });

  it("renders MarketplaceDirectory as a dense studio grid with click-to-inspect and zero per-card View Product buttons", async () => {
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

    const cards = host.querySelectorAll(
      '.market-results > .market-grid[role="group"][aria-label="Marketplace products"] > article.market-studio-card'
    );
    expect(cards).toHaveLength(1);
    const card = cards[0];
    expect(card.getAttribute("data-category")).toBe("tools-utilities");
    expect(card.classList.contains("is-selected")).toBe(true);
    expect(card.querySelector(".market-viewing-badge")).toBeNull();
    expect(card.querySelector(".market-card-category")?.textContent).toBe("Tools & Utilities");
    const title = card.querySelector(".market-studio-title a");
    expect(title?.textContent).toBe("The Hive-Coding Playbook");
    expect(title?.getAttribute("href")).toBe("/marketplace/products/prod-1");
    expect(card.querySelector(".market-studio-meta")?.textContent).toContain("Josh Bradford");
    expect(card.querySelector(".market-studio-meta")?.textContent).toContain("PDF · Markdown");
    expect(
      card.querySelector('.xray-badge[aria-label="Package X-Ray inspected"] .xray-icon')
    ).not.toBeNull();
    expect(card.querySelector(".market-studio-price")?.textContent).toBe("$15.00");
    expect(card.querySelector(".market-split-tag")).toBeNull();
    expect(card.textContent).not.toContain("View Product");
    const wishlist = card.querySelector(".market-wishlist");
    expect(wishlist?.getAttribute("aria-label")).toBe("Save The Hive-Coding Playbook to Wishlist");
    expect(wishlist?.getAttribute("aria-pressed")).toBe("false");

    const inspector = host.querySelector('aside[aria-label="Listing quick inspector"]')!;
    expect(inspector.querySelector('a.market-inspector-cta[href="/marketplace/products/prod-1"]')).not.toBeNull();
  });

  it("renders the Learning directories (Courses, Resources, Challenges) as index rows", async () => {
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
    const listing = host.querySelector(
      'ul.learning-course-list[aria-label="Courses"] > li > article.learning-course'
    )!;
    const courseTitle = listing.querySelector(".learning-course-title a");
    expect(courseTitle?.textContent).toBe("Agent Architecture 101");
    expect(courseTitle?.getAttribute("href")).toBe("/learning/courses/course-1");
    expect(listing.querySelector(".learning-course-summary")?.textContent).toBe(
      "Design predictable multi-agent loops."
    );
    expect(listing.querySelector(".learning-byline")?.textContent).toBe("by Josh Bradford");
    expect(texts(listing.querySelectorAll('.learning-pills[aria-label="Course details"] li'))).toEqual([
      "Free",
      "Intermediate",
      "Self-Paced",
      "Developer Tools"
    ]);
    expect(texts(listing.querySelectorAll(".learning-course-facts dd"))).toEqual([
      "Self-Paced Course",
      "Intermediate",
      "Free"
    ]);
    const viewCourse = listing.querySelector(".learning-course-actions a");
    expect(viewCourse?.textContent).toBe("View course");
    expect(viewCourse?.getAttribute("href")).toBe("/learning/courses/course-1");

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
    const row = host.querySelector(
      'ul.learning-results[aria-label="Learning resources"] > li > article.learning-row'
    )!;
    expect(texts(row.querySelectorAll('.learning-pills[aria-label="Resource details"] li'))).toEqual([
      "Guides",
      "Introductory"
    ]);
    const resourceTitle = row.querySelector(".learning-row-title a");
    expect(resourceTitle?.textContent).toBe("MCP Tool Checklist");
    expect(resourceTitle?.getAttribute("href")).toBe("/learning/resources/res-1");
    expect(row.querySelector(".learning-row-topics")?.textContent).toBe(
      "Topics and tools: Programming · TypeScript"
    );
    expect(row.querySelector(".learning-byline")?.textContent).toBe("by Foundry");
    expect(texts(row.querySelectorAll(".learning-row-facts dd"))).toEqual(["Free", "Article"]);
    expect(row.querySelector(".learning-row-actions a")?.textContent).toBe("View resource");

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
    const challengeRow = host.querySelector(
      'ul.learning-results[aria-label="Challenges"] > li > article.learning-row'
    )!;
    expect(texts(challengeRow.querySelectorAll('.learning-pills[aria-label="Challenge details"] li'))).toEqual([
      "Challenge"
    ]);
    expect(challengeRow.querySelector(".learning-row-title a")?.textContent).toBe(
      "Weekend Agent Sandbox"
    );
    expect(texts(challengeRow.querySelectorAll(".learning-row-facts dd"))).toEqual(["Free"]);
    const viewChallenge = challengeRow.querySelector(".learning-row-actions a");
    expect(viewChallenge?.textContent).toBe("View challenge");
    expect(viewChallenge?.getAttribute("href")).toBe("/learning/challenges/chal-1");
  });
});
