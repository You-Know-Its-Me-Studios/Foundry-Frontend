// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  person: undefined as any,
  account: null as any,
  workspace: undefined as any,
  sessionProfileId: null as string | null,
  expansionResult: { data: undefined as any, loading: false, refreshing: false, error: undefined as any, refresh: vi.fn(), update: vi.fn() }
}));

vi.mock("../app/state", async () => ({
  AppContext: (await import("react")).createContext(null),
  useApp: () => ({
    data: {
      session: { profileId: mocks.sessionProfileId },
      profiles: mocks.person ? [mocks.person] : [],
      projects: [],
      roles: [],
      saved: [],
      blockedPeople: []
    },
    account: mocks.account,
    appLoading: false,
    publicPresentation: false,
    services: {
      catalog: {
        people: vi.fn(),
        projects: vi.fn()
      }
    }
  }),
  usePerson: () => mocks.person,
  useWorkspaceSummary: () => ({ workspace: mocks.workspace, workspaceLoading: false }),
  useTask: () => ({ pending: false, error: undefined, run: async (fn: () => Promise<unknown>) => fn() })
}));

vi.mock("../app/data", () => ({
  RelatedData: ({ children }: any) => children,
  useRelatedData: () => ({ data: { profiles: [] }, loading: false }),
  useRouteData: () => ({ counts: {}, pages: {}, loading: false, refresh: vi.fn() })
}));

vi.mock("../app/expansion", () => ({
  useExpansion: () => mocks.expansionResult,
  expansionServices: { community: { list: vi.fn() } }
}));

vi.mock("../app/publicPresentation", () => ({
  usePublicApiBase: () => undefined
}));

vi.mock("../components/SponsoredSlot", () => ({
  SponsoredSlot: () => null
}));

vi.mock("../components/SavedSearches", () => ({
  SaveSearchButton: () => null,
  SavedSearchAccess: () => null
}));

import { Discovery } from "./Discovery";
import { Marketplace } from "./Marketplace";
import { CourseCatalog } from "../courses/CourseCatalog";

let root: Root, container: HTMLDivElement;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("min-width"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }))
  });
  mocks.person = undefined;
  mocks.account = null;
  mocks.workspace = undefined;
  mocks.sessionProfileId = null;
  mocks.expansionResult = {
    data: { items: [], total: 0, page: 1, pageSize: 15 },
    loading: false,
    refreshing: false,
    error: undefined,
    refresh: vi.fn(),
    update: vi.fn()
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});

async function renderAt(route: string, element: React.ReactElement) {
  await act(() =>
    root.render(createElement(MemoryRouter, { key: route, initialEntries: [route] }, element))
  );
}

it("adds Create Your Profile CTA, empty CTA, sparse prompt, and plain 48h copy on Discovery", async () => {
  await renderAt("/people", createElement(Discovery, { people: true }));
  expect(container.querySelector('.browse-header a[href="/register?app=foundry"]')?.textContent).toBe(
    "Create Your Profile"
  );
  expect(container.querySelector('.empty a[href="/register?app=foundry"]')?.textContent).toBe(
    "Create Your Profile"
  );

  // Signed-in members who already have a profile do not see "Create Your Profile" CTAs
  mocks.person = { id: "me", name: "Builder", blockedIds: [] };
  mocks.sessionProfileId = "me";
  mocks.expansionResult.data = {
    items: [
      {
        id: "p1",
        name: "Ada",
        handle: "ada",
        headline: "Engine & tools programmer",
        visibility: "public",
        skills: ["Rust", "WebGPU"],
        disciplines: []
      }
    ],
    total: 1,
    page: 1,
    pageSize: 15
  };
  await renderAt("/people", createElement(Discovery, { people: true }));
  expect(container.querySelector(".browse-header a")).toBeNull();
  expect(container.textContent).not.toContain("Create Your Profile");
  expect(container.textContent).toContain("Engine & tools programmer");
  expect(container.textContent).toContain("Rust");
  expect(container.querySelector(".browse-creator-prompt")).toBeNull();

  // Projects filter uses plain 48-hour copy instead of internal SLA jargon
  mocks.expansionResult.data = { items: [], total: 0, page: 1, pageSize: 15 };
  await renderAt("/projects", createElement(Discovery, { people: false }));
  expect(container.textContent).toContain("Responsive Owners Only (replied within 48 hours)");
  expect(container.textContent).not.toContain("overdue 48h SLA");
});

it("gates Reset All on active filters, omits the legacy X-Ray banner box in favor of slim toolbar toggle, and links empty state directly to Publish a Product", async () => {
  await renderAt("/marketplace", createElement(Marketplace));
  const filterHeading = container.querySelector(".browse-filter-heading")!;
  expect(filterHeading.textContent).not.toContain("Reset All");
  expect(container.querySelector(".market-integrity-strip")).toBeNull();
  expect(container.textContent).toContain("X-Ray clear only");
  expect(container.querySelector('.empty a[href="/learning/resources"]')).toBeNull();
  expect(
    container.querySelector(
      '.empty a[href="/register?app=foundry&next=%2Fworkspace%2Fmarketplace%2Fproducts%2Fnew"]'
    )?.textContent
  ).toBe("Publish a Product");

  await renderAt("/marketplace?pricing=free", createElement(Marketplace));
  expect(container.querySelector(".browse-filter-heading")?.textContent).toContain("Reset All");
});

it("hides My Learning when logged out, keeps Create Course visible on mobile, and replaces dead /learning/resources CTA on CourseCatalog", async () => {
  await renderAt("/learning/courses", createElement(CourseCatalog));
  expect(container.querySelector('a[href="/workspace/learning/courses"]')).toBeNull();
  expect(container.querySelector(".browse-mobile-hide-create")).toBeNull();
  expect(container.querySelector(".empty h2")?.textContent).toBe("No courses available yet.");
  expect(container.querySelector(".empty p")?.textContent?.trim().length).toBeGreaterThan(20);
  expect(container.querySelector('.empty a[href="/learning/resources"]')).toBeNull();
  expect(
    container.querySelector(
      '.empty a[href="/register?app=foundry&next=%2Fworkspace%2Fstore%3Ftab%3Dcourses"]'
    )?.textContent
  ).toBe("Start a Course");
  expect(container.querySelector('.empty a[href="/marketplace"]')?.textContent).toBe(
    "Browse Marketplace"
  );

  mocks.person = { id: "me", name: "Builder" };
  await renderAt("/learning/courses", createElement(CourseCatalog));
  expect(container.querySelector('a[href="/workspace/learning/courses"]')?.textContent).toContain(
    "My Learning"
  );
});
