// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceSummary } from "../services/workspace";

const mocks = vi.hoisted(() => ({
  workspace: undefined as WorkspaceSummary | undefined,
  unread: 0
}));

vi.mock("../app/state", () => ({
  useWorkspaceSummary: () => ({ workspace: mocks.workspace, workspaceLoading: false })
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) => {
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
    expect(text).toContain("Open Alloy / Glint Studio");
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
});
