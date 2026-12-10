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
  it("shows the 4-door quick-start strip for newcomers with zero active work and no goal-picker coddling", async () => {
    mocks.workspace = baseSummary();
    await render(<WorkspaceOverview />);
    const text = host.textContent || "";
    expect(text).toContain("Workspace");
    expect(text).toContain("+ New Project");
    expect(text).toContain("+ New Test Request");
    expect(host.querySelector('a[href="/testing/new"]')?.textContent).toContain("+ New Test Request");
    expect(text).toContain("Start or Import a Project");
    expect(text).toContain("Run or Take a Test");
    expect(text).toContain("Publish a Product or Course");
    expect(text).toContain("Upload a Glint Build");
    expect(text).not.toContain("Choose Goals");
    expect(text).not.toContain("Customize Goals");
    expect(text).not.toContain("Next Steps");
  });

  it("hides the quick-start strip automatically once the member has active work", async () => {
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
    expect(text).not.toContain("Nothing active yet");
    expect(text).not.toContain("Start or Import a Project");
    expect(text).toContain("Needs Action");
    expect(text).toContain("Active Work");
    expect(text).toContain("Projects");
    expect(text).toContain("Tests");
    expect(text).toContain("Store");
    expect(text).toContain("Presence");
    expect(text).toContain("Open Alloy / Glint Studio");
  });
});
