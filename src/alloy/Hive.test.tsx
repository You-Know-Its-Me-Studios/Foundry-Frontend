// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftAnchor, draftTaskTitles } from "./hiveApi";

const mocks = vi.hoisted(() => ({
  pack: vi.fn(),
  taskBrief: vi.fn(),
  thread: vi.fn(),
  amityConversation: vi.fn(),
  quote: vi.fn(),
  create: vi.fn(),
  boardList: vi.fn(),
  navigation: vi.fn(),
  pin: vi.fn()
}));
vi.mock("./hiveApi", async importOriginal => ({
  ...(await importOriginal<typeof import("./hiveApi")>()),
  hiveApi: {
    pack: mocks.pack,
    taskBrief: mocks.taskBrief,
    thread: mocks.thread
  }
}));
vi.mock("./api", () => ({
  alloyApi: {
    amityConversation: mocks.amityConversation,
    pin: mocks.pin,
    navigation: mocks.navigation
  }
}));
vi.mock("./Amity", () => ({
  amityApi: { quote: mocks.quote },
  amityCredits: (units: number) => String(units)
}));
vi.mock("./boardApi", () => ({
  lockingColumns: ["in-progress", "in-review"],
  boardApi: { create: mocks.create, list: mocks.boardList }
}));
vi.mock("./ui", () => ({
  CommunityArtwork: () => null,
  spaceTypeLabel: (template?: string) => (template === "project" ? "Project Hub" : "Hub"),
  ErrorNotice: ({ error }: { error?: string }) => (error ? <p role="alert">{error}</p> : null),
  Field: ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label>
      {label}
      {children}
    </label>
  ),
  Loading: () => null,
  Modal: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section aria-label={title}>{children}</section>
  )
}));
vi.mock("./state", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useAlloy: () => ({ home: { conversations: [], communities: [] } }),
    useResource: <T,>(
      load: (signal: AbortSignal) => Promise<T>,
      _key?: string,
      options?: { enabled?: boolean }
    ) => {
      const [data, setData] = useState<T>();
      const enabled = options?.enabled !== false;
      const refresh = useCallback(() => load(new AbortController().signal).then(setData), [load]);
      useEffect(() => {
        if (!enabled) return;
        void load(new AbortController().signal).then(setData);
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [enabled]);
      return { data, error: "", refresh };
    },
    useAction: (after?: () => Promise<unknown>) => {
      const [error, setError] = useState("");
      return {
        pending: false,
        error,
        run: async <T,>(task: () => Promise<T>) => {
          try {
            const result = await task();
            await after?.();
            return result;
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Failed");
            return undefined;
          }
        }
      };
    }
  };
});
import { AgentAccessSettings } from "./AgentAccess";
import { CardPromptDialog, ContextPackDialog, ThreadDraftDialog } from "./Hive";
import { HubHeader } from "./HubHeader";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mocks.amityConversation.mockResolvedValue({ id: "amity-dm" });
  mocks.quote.mockResolvedValue({ enabled: false, reason: "Amity AI is temporarily unavailable." });
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = (node: React.ReactNode) =>
  act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);

describe("draft parsing", () => {
  it("reads one task per bulleted or numbered line and skips headings", () => {
    expect(
      draftTaskTitles(
        "Tasks:\n- Build the slot picker\n2. Add **overwrite** confirmation\n\n* Test saves"
      )
    ).toEqual(["Build the slot picker", "Add overwrite confirmation", "Test saves"]);
  });
  it("takes a Decision Anchor title from the first line", () => {
    expect(
      draftAnchor("## Title: Three save slots\nPlayers asked for it.\nIt limits storage.")
    ).toEqual({
      title: "Three save slots",
      body: "Players asked for it.\nIt limits storage."
    });
  });
});

it("shows the card's brief for copying and says when Amity AI is unavailable", async () => {
  mocks.taskBrief.mockResolvedValue({
    hub: { id: "hub", name: "Garden" },
    task: { id: "task", title: "Save menu" },
    markdown: "# Task: Save menu"
  });
  await render(<CardPromptDialog hubId="hub" taskId="task" close={() => undefined} />);
  expect(host.querySelector("textarea")?.value).toBe("# Task: Save menu");
  expect(button("Copy Prompt")).toBeDefined();
  // Opening the dialog asks nothing of Amity AI until the member chooses to draft.
  expect(mocks.quote).not.toHaveBeenCalled();
  await act(async () => button("Draft with Amity AI")!.click());
  expect(host.textContent).toContain(
    "Amity AI is temporarily unavailable. You can still edit the draft yourself."
  );
  expect(button("Ask Amity to Draft")).toBeUndefined();
});

it("adds each drafted task to the Backlog linked to the thread", async () => {
  mocks.thread.mockResolvedValue({
    conversationId: "room",
    threadId: "message",
    communityId: "hub",
    root: { id: "message", excerpt: "Plan the save menu" },
    markdown: "# Thread"
  });
  mocks.create.mockResolvedValue({});
  await render(
    <ThreadDraftDialog
      kind="tasks"
      conversationId="room"
      threadId="message"
      close={() => undefined}
    />
  );
  const textarea = host.querySelector("textarea")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(textarea, "- Build the slot picker\n- Add overwrite confirmation");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button("Add 2 Tasks to Backlog")!.click());
  expect(mocks.create).toHaveBeenCalledTimes(2);
  expect(mocks.create).toHaveBeenCalledWith(
    "hub",
    expect.any(String),
    "backlog",
    expect.objectContaining({
      title: "Build the slot picker",
      sources: [{ kind: "message", id: "message" }]
    })
  );
  expect(host.textContent).toContain("2 tasks added to the Backlog");
});

it("shows HIVE_CONTEXT.md, TASK.md, and simplified AI Handoff in Agent Context / MCP dialog and links to Foundry AI Agents", async () => {
  mocks.pack.mockResolvedValue({
    hub: { id: "hub", name: "Garden" },
    format: "markdown",
    version: "1",
    generatedAt: "2026-11-03T10:00:00Z",
    markdown: "# HIVE_CONTEXT: Garden"
  });
  await render(<ContextPackDialog hubId="hub" close={() => undefined} />);
  const tabLabels = [...host.querySelectorAll('[role="tab"]')].map(item => item.textContent?.trim());
  expect(tabLabels).toEqual(["HIVE_CONTEXT.md", "TASK.md", "AI Handoff"]);
  expect(host.textContent).toContain("Download HIVE_CONTEXT.md");
  expect(host.textContent).toContain("# HIVE_CONTEXT: Garden");
  const agentsLink = [...host.querySelectorAll("a")].find(item =>
    item.getAttribute("href")?.includes("/workspace/agents")
  );
  expect(agentsLink).toBeDefined();
  const handoffTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(item =>
    item.textContent?.includes("AI Handoff")
  );
  expect(handoffTab).toBeDefined();
  await act(async () => handoffTab!.click());
  expect(host.textContent).toContain("Handoff Summary");
});

it("renders HubHeader tabs, Rooms unread count, lazy Active Locks pill, Send Build to Testers, and 1-click Agent Context / MCP", async () => {
  mocks.boardList.mockResolvedValue({
    columns: {
      "in-progress": {
        total: 1,
        items: [{ id: "t1", scopePaths: ["src/auth/*"], scopeConflicts: [] }]
      }
    },
    people: [],
    canWrite: true,
    canManage: true
  });
  mocks.pack.mockResolvedValue({
    hub: { id: "hub-1", name: "Moss & Mechanics" },
    format: "markdown",
    version: "1",
    generatedAt: "2026-11-03T10:00:00Z",
    markdown: "# HIVE_CONTEXT: Moss & Mechanics"
  });
  const community = {
    id: "hub-1",
    name: "Moss & Mechanics",
    description: "Game project hub",
    ownerId: "me",
    joined: true,
    template: "project",
    visibility: "restricted" as const,
    permissions: { owner: true },
    roles: []
  };
  await render(
    <HubHeader
      community={community}
      communities={[community]}
      activeTab="board"
      roomsUnread={3}
      defaultRoomId="room-1"
      canManage
    />
  );
  expect(host.querySelector(".alloy-hub-header-monogram")?.textContent).toBe("M&");
  const tabs = [...host.querySelectorAll(".alloy-hub-header-tab")];
  expect(tabs).toHaveLength(6);
  expect(tabs.map(tab => tab.textContent)).toEqual(
    expect.arrayContaining([
      expect.stringContaining("Briefing"),
      expect.stringContaining("Rooms"),
      expect.stringContaining("Board"),
      expect.stringContaining("Workbench"),
      expect.stringContaining("Pulse"),
      expect.stringContaining("Amity AI")
    ])
  );
  expect(host.querySelector('.alloy-hub-header-tab[aria-current="page"]')?.textContent).toContain("Board");
  expect(host.querySelector(".alloy-hub-header-badge")?.textContent).toBe("3");
  const locksLink = host.querySelector<HTMLAnchorElement>(".alloy-hub-header-locks");
  expect(locksLink?.getAttribute("href")).toContain("view=board&locked=yes");
  expect(locksLink?.textContent).toContain("1 Lock");
  const testerLink = host.querySelector<HTMLAnchorElement>(".alloy-hub-header-test");
  expect(testerLink?.getAttribute("href")).toContain("/testing/new?hubId=hub-1");
  expect(testerLink?.textContent).toContain("Send Build to Testers");
  const ctxButton = host.querySelector<HTMLButtonElement>(".alloy-hub-header-ctx")!;
  await act(async () => ctxButton.click());
  expect(host.textContent).toContain("Download HIVE_CONTEXT.md");
});

it("sends AI agent setup to Foundry's AI Agents settings", async () => {
  await render(<AgentAccessSettings />);
  const link = [...host.querySelectorAll("a")].find(item => item.textContent === "Open AI Agents Settings");
  expect(link?.getAttribute("href")).toContain("/workspace/agents");
  expect(host.querySelector("input")).toBeNull();
});
