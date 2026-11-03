// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  page: {} as any,
  move: vi.fn(async () => ({})),
  refresh: vi.fn(async () => {}),
  event: vi.fn(() => () => {}),
}));
vi.mock("./state", () => ({
  useAlloy: () => ({ messaging: { onEvent: mocks.event } }),
  useTaskScope: () => () => true,
  errorText: (error: Error) => error.message,
  humanDate: () => "Today",
  useResource: (_load: unknown, key: string) => ({
    data: key.startsWith("board-options:")
      ? { items: [{ id: "project-1", name: "Current Project" }] }
      : mocks.page,
    loading: false,
    refresh: mocks.refresh,
    setData: vi.fn(),
    requestGeneration: () => 0,
  }),
}));
vi.mock("./boardApi", async (original) => {
  const module = await original<typeof import("./boardApi")>();
  return { ...module, boardApi: { ...module.boardApi, move: mocks.move } };
});
import { HubBoard } from "./Board";

let root: Root, container: HTMLDivElement;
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
  checklist: { total: 0, done: 0 },
};
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.page = {
    canWrite: true,
    canManage: true,
    people: [],
    columns: { backlog: { total: 1, items: [task] } },
  };
  mocks.move.mockClear();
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
  await act(() =>
    root.render(
      <MemoryRouter>
        <div className="alloy-app">
          <HubBoard communityId="hub-1" />
        </div>
      </MemoryRouter>,
    ),
  );
}

it("uses the shared anchored popover for task moves without changing the trusted move payload", async () => {
  await mount();
  const trigger = container.querySelector<HTMLButtonElement>(
    '[aria-label="Move Options for Review the work"]',
  )!;
  await act(() => trigger.click());
  const popover = container.querySelector<HTMLElement>(
    ".alloy-action-popover.alloy-task-move-popover",
  )!;
  expect(popover.getAttribute("role")).toBe("dialog");
  expect(popover.style.left).not.toBe("");
  const select = popover.querySelector("select")!;
  await act(() => {
    select.value = "in-progress";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(mocks.move).toHaveBeenCalledWith(
    "hub-1",
    task,
    "in-progress",
    undefined,
    undefined,
  );
  expect(container.querySelector(".alloy-task-move-popover")).toBeNull();
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("keeps filter selection in the existing query and supports Escape dismissal", async () => {
  await mount();
  const trigger = container.querySelector<HTMLButtonElement>(
    ".alloy-board-filter-choice button",
  )!;
  await act(() => trigger.click());
  const filter = container.querySelector(
    ".alloy-action-popover.alloy-board-filter-popover",
  )!;
  expect(filter.querySelector("input")).toBe(document.activeElement);
  await act(() =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(container.querySelector(".alloy-board-filter-popover")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  await act(() => trigger.click());
  const choice = [
    ...container.querySelectorAll<HTMLButtonElement>(
      ".alloy-board-options button",
    ),
  ].find((button) => button.textContent === "Current Project")!;
  await act(() => choice.click());
  expect(trigger.textContent).toBe("Current Project");
  expect(container.querySelector(".alloy-board-filter-popover")).toBeNull();
});

it("does not expose task movement to a read-only Board", async () => {
  mocks.page.canWrite = false;
  await mount();
  expect(container.querySelector(".alloy-task-move-trigger")).toBeNull();
});
