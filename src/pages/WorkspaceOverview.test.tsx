// @vitest-environment jsdom
import { act, createContext, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceSummary } from "../services/workspace";

const mocks = vi.hoisted(() => ({
  workspace: undefined as WorkspaceSummary | undefined,
  unread: 0,
  expansions: {} as Record<string, unknown>,
  appContext: null as ReturnType<typeof createContext<any>> | null
}));

vi.mock("../app/state", async () => {
  const { createContext: makeContext } = await import("react");
  mocks.appContext = makeContext<any>(null);
  return {
    AppContext: mocks.appContext,
    useWorkspaceSummary: () => ({ workspace: mocks.workspace, workspaceLoading: false })
  };
});
vi.mock("../app/expansion", () => ({
  expansionServices: { commerce: { pricing: vi.fn() } },
  useExpansion: (key: string) => {
    if (key in mocks.expansions) {
      return { data: mocks.expansions[key], loading: false, error: undefined, refresh: vi.fn() };
    }
    if (key.startsWith("notifications:")) {
      return { data: { items: [] }, loading: false, error: undefined, refresh: vi.fn() };
    }
    return { data: mocks.workspace, loading: false, error: undefined, refresh: vi.fn() };
  }
}));
vi.mock("../alloy/unread", () => ({
  useAlloyUnread: () => mocks.unread,
  useAlloyUnreadError: () => undefined
}));
vi.mock("../components/useNotificationRead", () => ({
  useNotificationRead: () => ({
    read: new Set<string>(),
    mark: vi.fn(),
    isPending: () => false
  })
}));
vi.mock("../amity/amityWidgetStore", () => ({
  openAmityWidget: vi.fn(),
  useAmityAvailability: () => ({ enabled: true })
}));

import { WorkspaceOverview } from "./WorkspaceOverview";

const baseSummary = (overrides: Partial<WorkspaceSummary> = {}): WorkspaceSummary => ({
  profileId: "person-1",
  areas: [],
  counts: {
    projects: 0,
    resources: 0,
    sessions: 0,
    feedback: 0,
    submissions: 0,
    promotions: 0,
    sponsorships: 0,
    orders: 0,
    products: 0
  },
  attention: [],
  stores: [],
  ownedProjectIds: [],
  ...overrides
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.workspace = undefined;
  mocks.unread = 0;
  mocks.expansions = {};
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const render = (node: ReactNode) =>
  act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));

describe("WorkspaceOverview", () => {
  it("shows the balanced 4-goal starter launcher on Day 1, hides duplicate header actions, suppresses empty Needs Action, and omits inline Amity AI", async () => {
    mocks.workspace = baseSummary();
    await render(<WorkspaceOverview />);
    const text = host.textContent || "";
    expect(text).toContain("Workspace");
    expect(text).toContain("Pick a starting point");
    expect(text).toContain("Build or Join a Project");
    expect(text).toContain("Test Builds & Earn or Post a Test");
    expect(text).toContain("Sell Tools or Ship a Game");
    expect(text).toContain("Browse Tools & Build Profile");
    expect(text).not.toContain("+ New Project");
    expect(text).not.toContain("+ New Test Request");
    expect(text).not.toContain("Needs Action");
    expect(text).not.toContain("Nothing waiting on you");
    expect(text).not.toContain("Amity AI");
    expect(text).not.toContain("Choose Goals");
    expect(text).not.toContain("Customize Goals");
    expect(text).toContain("Profile & Links");
  });

  it("shows only active area cards and + Start Something New launcher once the member has active work", async () => {
    mocks.workspace = baseSummary({
      counts: {
        ...baseSummary().counts,
        projects: 2,
        products: 1
      },
      ownedProjectIds: ["proj-1"],
      stores: [{ id: "store-1", name: "Studio Forge", owner: true, published: true, invitation: false }]
    });
    await render(<WorkspaceOverview />);
    const text = host.textContent || "";
    expect(text).not.toContain("Pick a starting point");
    expect(text).toContain("+ New Project");
    expect(text).toContain("+ New Test Request");
    expect(text).not.toContain("Needs Action");
    expect(text).toContain("Active Work");
    expect(text).toContain("Projects");
    expect(text).toContain("Store");
    expect(text).not.toContain("Presence");
    expect(text).toContain("+ Start Something New");
    expect(text).toContain("Playtest or Post a Build");
    expect(text).toContain("Set Up Profile & Links");
    expect(text).toContain("Alloy Hubs");
    expect(text).toContain("Glint Studio");
    expect(host.querySelector(".ws-middle-band")).not.toBeNull();
    expect(host.querySelector(".ws-kpi-foot")).toBeNull();
  });

  it("recognizes active playtesters, buyers, and pending recruiting items without trapping them in Day 1", async () => {
    mocks.workspace = baseSummary({
      areas: ["testing" as WorkspaceSummary["areas"][number]],
      counts: {
        ...baseSummary().counts,
        orders: 1
      },
      attention: [
        {
          label: "Applicants to My Projects",
          count: 2,
          href: "/workspace/recruitment?tab=incoming"
        }
      ]
    });
    await render(<WorkspaceOverview />);
    const text = host.textContent || "";
    expect(text).not.toContain("Pick a starting point");
    expect(text).toContain("Needs Action");
    expect(text).toContain("Applicants to My Projects: 2");
    expect(text).toContain("Active Work");
    expect(text).toContain("Tests");
    expect(text).toContain("Library & Files");
    expect(text).toContain("Recruiting");
  });

  it("renders the Concept 6 bento overview with real KPI metrics, projects table, payout split, 0%-fee tests, and files table", async () => {
    mocks.workspace = baseSummary({
      areas: ["projects", "storefront", "library"],
      counts: {
        ...baseSummary().counts,
        projects: 1,
        products: 3,
        orders: 2
      },
      ownedProjectIds: ["proj-1"],
      stores: [{ id: "store-1", name: "Forge Works", owner: true, published: true, invitation: false }]
    });
    mocks.unread = 3;
    mocks.expansions = {
      "workspace-overview:basic-summary": {
        totals: {
          profileViews: 10,
          projectViews: 120,
          productViews: 45,
          courseViews: 0,
          storefrontViews: 85,
          totalViews: 260,
          downloads: 18,
          enrollments: 0,
          followers: 12,
          publishedProjects: 1,
          publishedProducts: 3,
          publishedCourses: 0
        }
      },
      "workspace-overview:testing": {
        reputation: { tier: "trusted" },
        activeClaims: [{ claim: { id: "c-1" } }],
        pastClaims: [],
        hostedRequests: [
          {
            id: "tr-1",
            title: "Starlight Runner Alpha",
            alloyHubId: "hub-1",
            gameId: "g-1",
            pendingSubmissionsCount: 2
          }
        ],
        directPayments: []
      },
      "workspace-overview:files": {
        total: 4,
        page: 1,
        pageSize: 5,
        folder: null,
        breadcrumbs: [],
        items: [
          {
            key: "market:f-1",
            id: "f-1",
            source: "market",
            kind: "file",
            name: "dungeon-kit-v2.zip",
            size: 12_500_000,
            inspectionState: "passed",
            modifiedAt: "2026-12-01T00:00:00Z",
            createdAt: "2026-12-01T00:00:00Z",
            folderId: null,
            revision: 1
          }
        ]
      },
      "workspace-overview:glint-games": {
        items: [
          {
            id: "g-1",
            title: "Starlight Runner",
            slug: "starlight-runner",
            state: "published",
            build: { size: 4_000_000, fileCount: 12, bytes: 4_000_000, updatedAt: "2026-12-01T00:00:00Z" }
          }
        ]
      },
      "workspace-overview:alloy-hubs": [{ id: "hub-1", name: "Starlight Runner" }],
      "workspace-overview:pricing": {
        pricing: {},
        membership: { tier: "pro", name: "Pro", premium: true, platformFeeBps: 500 }
      }
    };
    const Provider = mocks.appContext!.Provider;
    await render(
      <Provider
        value={{
          data: {
            session: { profileId: "person-1" },
            memberships: [],
            projects: [
              {
                id: "proj-1",
                ownerId: "person-1",
                name: "Starlight Runner",
                stage: "prototype",
                status: "published",
                recruitment: "open",
                openRoleCount: 2,
                updatedAt: "2026-12-10T12:00:00Z",
                pulse: { activityTier: "active_today", lastActiveAt: "2026-12-10T12:00:00Z", tasksClosedLast7d: 4, latestBuildAt: null }
              }
            ]
          }
        }}
      >
        <WorkspaceOverview />
      </Provider>
    );
    const text = host.textContent || "";
    expect(text).toContain("Starlight Runner");
    expect(text).toContain("Active today");
    expect(text).toContain("Published");
    expect(text).toContain("Forge Works");
    expect(text).toContain("95%");
    expect(text).toContain("Foundry fee 5%");
    expect(text).toContain("0% Foundry Fee");
    expect(text).toContain("Trusted");
    expect(text).toContain("dungeon-kit-v2.zip");
    expect(text).toContain("Clean");
    expect(text).toContain("3 unread messages");
    expect(text).toContain("Alloy Hubs");
    expect(text).toContain("Glint Studio");
    expect(host.querySelectorAll(".ws-kpi-card")).toHaveLength(4);
    expect(host.querySelector(".ws-kpi-foot")).toBeNull();
    expect(host.querySelector(".ws-middle-band")).not.toBeNull();
    expect(host.querySelector(".ws-studio-table")).not.toBeNull();
    const hrefs = [...host.querySelectorAll<HTMLAnchorElement>("a")].map(a => a.getAttribute("href") || "");
    expect(hrefs).toContain("/alloy");
    expect(hrefs).toContain("/alloy/communities/hub-1");
    expect(hrefs).toContain("/glint/studio");
    expect(hrefs.some(href => href.includes("alloy.joinfoundry.xyz") || href.includes("glint.joinfoundry.xyz"))).toBe(false);
  });
});
