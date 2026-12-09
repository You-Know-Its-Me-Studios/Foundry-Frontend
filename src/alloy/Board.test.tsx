// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
let resources: PageResourceCache;

const mocks = vi.hoisted(() => ({
  page: {} as any,
  detail: undefined as any,
  capsules: [] as any[],
  save: vi.fn(),
  move: vi.fn(async () => ({})),
  refresh: vi.fn(async () => {}),
  event: vi.fn(() => () => {})
}));
vi.mock("./state", () => ({
  useAlloy: () => ({ messaging: { onEvent: mocks.event } }),
  useTaskScope: () => () => true,
  errorText: (error: Error) => error.message,
  humanDate: () => "Today",
  useResource: (_load: unknown, key: string) => ({
    data: key.startsWith("board-task:")
      ? mocks.detail
      : key.startsWith("board-options:")
        ? { items: [{ id: "person-1", name: "Current Assignee" }] }
        : key.startsWith("board-task-comments:")
          ? { items: [], people: [], canComment: true }
          : key.startsWith("hive-capsules:")
            ? { items: mocks.capsules, omitted: false }
            : mocks.page,
    loading: false,
    refresh: mocks.refresh,
    setData: vi.fn(),
    requestGeneration: () => 0
  })
}));
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  usePerson: () => ({ id: "me", name: "Member", handle: "member" }),
  useApp: () => ({
    resources,
    application: "alloy",
    appLoading: false,
    data: { session: { profileId: "me" } },
    refresh: vi.fn(async () => {})
  })
}));
vi.mock("./boardApi", async original => {
  const module = await original<typeof import("./boardApi")>();
  return { ...module, boardApi: { ...module.boardApi, move: mocks.move, save: mocks.save } };
});
import { HubBoard } from "./Board";

let root: Root, container: HTMLDivElement;
let router: ReturnType<typeof createMemoryRouter>;
const task = {
  id: "task-1",
  title: "Review the work",
  communityId: "hub-1",
  column: "backlog",
  rank: "1",
  revision: 3,
  orderRevision: 2,
  priority: "medium",
  blocked: false,
  labels: [],
  assigneeIds: [],
  checklist: { total: 0, done: 0 }
};
beforeEach(() => {
  resources = new PageResourceCache();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.page = {
    canWrite: true,
    canManage: true,
    people: [],
    columns: { backlog: { total: 1, items: [task] } }
  };
  mocks.capsules = [];
  mocks.move.mockClear();
  mocks.save.mockReset();
  mocks.detail = {
    ...task,
    description: "A saved task",
    blockedReason: "",
    sources: [],
    checklist: [],
    scopePaths: [],
    scopeConflicts: [],
    buildGateStatus: "none",
    createdAt: "2026-11-03T10:00:00Z",
    canWrite: true,
    canManage: true,
    people: []
  };
  mocks.refresh.mockClear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});
async function mount() {
  router = createMemoryRouter([
    {
      path: "*",
      element: (
        <div className="alloy-app">
          <HubBoard communityId="hub-1" />
        </div>
      )
    }
  ]);
  await act(() => root.render(<RouterProvider router={router} />));
}
/** Chooses an option of Alloy's Select by its label, as a member does: open it, then pick one. */
async function chooseOption(trigger: HTMLElement, label: string) {
  await act(() => trigger.click());
  const option = [...document.querySelectorAll<HTMLElement>('[role="listbox"] [role="option"]')].find(
    item => item.textContent === label
  )!;
  await act(async () => {
    option.click();
    await Promise.resolve();
  });
}

it("keeps fast search typing intact while updating the URL after a debounce", async () => {
  await mount();
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  for (const value of ["S", "Sa", "Saf", "Safa", "Safar", "Safari"]) {
    await act(() => {
      set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(input.value).toBe(value);
  }
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 300));
  });
  expect(input.value).toBe("Safari");
  expect(new URLSearchParams(router.state.location.search).get("q")).toBe("Safari");
  await act(() => router.navigate("/?q=Browser"));
  expect(input.value).toBe("Browser");
});

it("uses the shared anchored popover for task moves without changing the trusted move payload", async () => {
  await mount();
  let trigger = container.querySelector<HTMLButtonElement>(
    '[aria-label="Move Options for Review the work"]'
  )!;
  await act(() => trigger.click());
  const popover = container.querySelector<HTMLElement>(
    ".alloy-action-popover.alloy-task-move-popover"
  )!;
  expect(popover.getAttribute("role")).toBe("dialog");
  expect(popover.style.left).not.toBe("");
  await chooseOption(popover.querySelector<HTMLElement>('[role="combobox"]')!, "In Progress");
  expect(mocks.move).toHaveBeenCalledWith("hub-1", task, "in-progress", undefined, undefined);
  expect(container.querySelector(".alloy-task-move-popover")).toBeNull();
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("keeps filter selection in the existing query and supports Escape dismissal", async () => {
  await mount();
  const filters = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent === "Filters"
  )!;
  await act(() => filters.click());
  let trigger = container.querySelector<HTMLButtonElement>(".alloy-board-filter-choice button")!;
  await act(() => trigger.click());
  const filter = container.querySelector(".alloy-board-filter-options")!;
  expect(filter.querySelector("input")).not.toBeNull();
  await act(() =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(container.querySelector(".alloy-board-filter-options")).toBeNull();
  expect(document.activeElement).toBe(filters);
  await act(() => filters.click());
  trigger = container.querySelector<HTMLButtonElement>(".alloy-board-filter-choice button")!;
  await act(() => trigger.click());
  const choice = [
    ...container.querySelectorAll<HTMLButtonElement>(".alloy-board-options button")
  ].find(button => button.textContent === "Current Assignee")!;
  await act(() => choice.click());
  expect(trigger.textContent).toBe("Current Assignee");
  expect(container.querySelector(".alloy-board-filter-options")).toBeNull();
});

it("does not expose task movement to a read-only Board", async () => {
  mocks.page.canWrite = false;
  await mount();
  expect(container.querySelector(".alloy-task-move-trigger")).toBeNull();
});

it("changes a task's column from the drawer through the ordered move, not the field save", async () => {
  await mount();
  await act(() => container.querySelector<HTMLButtonElement>(".alloy-task-open")!.click());
  const status = container.querySelector<HTMLElement>(
    '.alloy-task-drawer [role="combobox"][data-task-field="column"]'
  )!;
  expect(status.textContent).toBe("Backlog");
  mocks.move.mockResolvedValueOnce({ ...mocks.detail, column: "in-progress", revision: 4 });
  await chooseOption(status, "In Progress");
  expect(mocks.move).toHaveBeenCalledWith("hub-1", mocks.detail, "in-progress");
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.refresh).toHaveBeenCalled();
});

it("opens a contextual drawer and preserves unsaved input when saving fails", async () => {
  await mount();
  await act(() => container.querySelector<HTMLButtonElement>(".alloy-task-open")!.click());
  expect(container.querySelector(".alloy-task-drawer")).not.toBeNull();
  expect(container.querySelector("dialog")).toBeNull();
  const title = container.querySelector<HTMLInputElement>('[data-task-field="title"]')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      title,
      "Edited task title"
    );
    title.dispatchEvent(new Event("input", { bubbles: true }));
  });
  mocks.save.mockRejectedValueOnce(new Error("Controlled save failure"));
  await act(async () => {
    container
      .querySelector(".alloy-task-detail form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
  expect(mocks.save).toHaveBeenCalledWith("hub-1", "task-1", 3, { title: "Edited task title" });
  expect(title.value).toBe("Edited task title");
  expect(container.textContent).toContain("Controlled save failure");
  await act(() =>
    container
      .querySelector(".alloy-task-drawer")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(container.textContent).toContain("Your unsaved edits will be discarded.");
  expect(container.querySelector(".alloy-task-drawer")).not.toBeNull();
  await act(() =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find(button => button.textContent === "Keep Editing")!
      .click()
  );
  expect(title.value).toBe("Edited task title");
});

it("guards browser Back and route changes until dirty edits are explicitly discarded", async () => {
  await mount();
  await act(() => container.querySelector<HTMLButtonElement>(".alloy-task-open")!.click());
  const title = container.querySelector<HTMLInputElement>('[data-task-field="title"]')!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      title,
      "Keep my task edits"
    );
    title.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const beforeUnload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(beforeUnload);
  expect(beforeUnload.defaultPrevented).toBe(true);
  await act(() => router.navigate(-1));
  expect(router.state.location.search).toContain("task=task-1");
  expect(container.textContent).toContain("Discard your unsaved task edits and leave this view?");
  await act(() =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find(button => button.textContent === "Keep Editing")!
      .click()
  );
  expect(title.value).toBe("Keep my task edits");
  await act(() => router.navigate("/alloy/communities"));
  expect(router.state.location.pathname).toBe("/");
  await act(() =>
    [...container.querySelectorAll<HTMLButtonElement>("button")]
      .find(button => button.textContent === "Discard and Leave")!
      .click()
  );
  expect(router.state.location.pathname).toBe("/alloy/communities");
  expect(container.querySelector(".alloy-task-drawer")).toBeNull();
});

it("does not permit leaving during a pending save and rearms the guard after saving", async () => {
  await mount();
  await act(() => container.querySelector<HTMLButtonElement>(".alloy-task-open")!.click());
  const title = container.querySelector<HTMLInputElement>('[data-task-field="title"]')!;
  const change = async (value: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(title, value);
      title.dispatchEvent(new Event("input", { bubbles: true }));
    });
  await change("Saved task edit");
  let resolve!: (value: unknown) => void;
  mocks.save.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    })
  );
  await act(() =>
    container
      .querySelector(".alloy-task-detail form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  await act(() => router.navigate("/alloy/communities"));
  expect(container.textContent).toContain(
    "Your task is saving. Wait for it to finish before leaving."
  );
  expect(
    [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      button => button.textContent === "Discard and Leave"
    )!.disabled
  ).toBe(true);
  expect(router.state.location.pathname).toBe("/");
  await act(async () => {
    mocks.detail = { ...mocks.detail, title: "Saved task edit", revision: 4 };
    resolve(mocks.detail);
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe("/");
  expect(container.textContent).not.toContain(
    "Discard your unsaved task edits and leave this view?"
  );
  await change("A later unsaved edit");
  await act(() => router.navigate("/alloy/communities"));
  expect(container.textContent).toContain("Discard your unsaved task edits and leave this view?");
  expect(router.state.location.pathname).toBe("/");
});

it("surfaces per-card Session Capsule badges and toggles Scope Locks quick filter", async () => {
  const lockedTask = {
    ...task,
    id: "task-locked",
    title: "Refactor auth guard",
    column: "in-progress",
    number: 3,
    scopePaths: ["src/auth/*"],
    scopeConflicts: []
  };
  mocks.page = {
    canWrite: true,
    canManage: true,
    people: [],
    columns: {
      backlog: { total: 1, items: [task] },
      "in-progress": { total: 1, items: [lockedTask] }
    }
  };
  mocks.capsules = [
    {
      id: "cap-1",
      hubId: "hub-1",
      taskId: "task-locked",
      authorId: "me",
      authorName: "Member",
      agentLabel: "Codex",
      summary: "Updated token check",
      filesTouched: ["src/auth/guard.ts"],
      decisions: [],
      verification: "vitest passed",
      nextContext: "Add edge test",
      createdAt: "2026-11-03T11:00:00Z",
      handoff: "# Handoff"
    }
  ];
  await mount();
  expect(container.textContent).toContain("Capsule · Codex");
  expect(container.textContent).toContain("Review the work");
  const locksChip = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent?.includes("Scope Locks")
  )!;
  await act(() => locksChip.click());
  expect(new URLSearchParams(router.state.location.search).get("locked")).toBe("yes");
  expect(container.textContent).toContain("Refactor auth guard");
  expect(container.textContent).not.toContain("Review the work");
});

it("organizes Task Details into sticky Overview, Agent & Scope, and Discussion tabs", async () => {
  mocks.detail = {
    ...mocks.detail,
    scopePaths: ["src/auth/*"]
  };
  mocks.capsules = [
    {
      id: "cap-1",
      hubId: "hub-1",
      taskId: "task-1",
      authorId: "me",
      authorName: "Member",
      agentLabel: "Claude Code",
      summary: "Prepared scope lock",
      filesTouched: ["src/auth/index.ts"],
      decisions: ["Keep token TTL"],
      verification: "All tests green",
      nextContext: "Continue integration",
      createdAt: "2026-11-03T11:00:00Z",
      handoff: "# Agent Handoff"
    }
  ];
  await mount();
  await act(() => container.querySelector<HTMLButtonElement>(".alloy-task-open")!.click());
  const tabs = [...container.querySelectorAll<HTMLButtonElement>('.alloy-task-drawer-tabs [role="tab"]')];
  expect(tabs.map(tab => tab.textContent)).toEqual(["Overview", "Agent & Scope2", "Discussion"]);
  expect(tabs[0].getAttribute("aria-selected")).toBe("true");
  await act(() => tabs[1].click());
  expect(tabs[1].getAttribute("aria-selected")).toBe("true");
  const agentPanel = container.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')!;
  expect(agentPanel.textContent).toContain("Locked File Scope");
  expect(agentPanel.textContent).toContain("src/auth/*");
  expect(agentPanel.textContent).toContain("Draft Coding-Agent Prompt");
  expect(agentPanel.textContent).toContain("Copy Context for Agent");
  expect(agentPanel.textContent).toContain("Post AI Handoff");
  expect(agentPanel.textContent).toContain("AI Handoffs");
  await act(() => tabs[2].click());
  const discussionPanel = container.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')!;
  expect(discussionPanel.textContent).toContain("Comments");
});
