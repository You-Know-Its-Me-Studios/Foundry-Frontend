// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocked = vi.hoisted(() => ({
  state: {
    data: undefined as unknown,
    error: undefined as unknown,
    loading: false,
    refresh: vi.fn()
  }
}));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "person" }),
  useApp: () => ({ account: { onboardingRequired: false } })
}));
vi.mock("../app/expansion", () => ({ useExpansion: () => mocked.state }));
vi.mock("../services/api", () => ({ isLocalMockMode: false, request: vi.fn() }));
vi.mock("../services/application", () => ({ currentApplication: () => "alloy" }));
vi.mock("../components/ui", () => ({
  ErrorBox: ({ error }: { error: Error | undefined }) =>
    error ? createElement("p", { role: "alert" }, error.message) : null
}));
import { NextSteps } from "./NextSteps";
let root: Root, container: HTMLDivElement;
async function render() {
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(NextSteps))));
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocked.state.data = undefined;
  mocked.state.error = undefined;
  mocked.state.loading = false;
  mocked.state.refresh.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
it("communicates an unresolved initial read without fabricated completion or steps", async () => {
  await render();
  expect(container.querySelector('[role="status"]')?.textContent).toContain(
    "Loading Your Suggested Next Steps"
  );
  expect(container.querySelector("progress")).toBeNull();
  expect(container.querySelectorAll("li")).toHaveLength(0);
  expect(container.textContent).not.toContain("No suggested next steps");
});
it("distinguishes a confirmed empty result from failure and allows retry", async () => {
  mocked.state.data = { total: 0, completed: 0, items: [] };
  await render();
  expect(container.textContent).toContain("No suggested next steps right now.");
  expect(container.querySelector("progress")).toBeNull();
  mocked.state.data = undefined;
  mocked.state.error = new Error("Suggestions unavailable");
  await render();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Suggestions unavailable"
  );
  expect(container.textContent).not.toContain("No suggested next steps");
  await act(async () => (container.querySelector("button") as HTMLButtonElement).click());
  expect(mocked.state.refresh).toHaveBeenCalledOnce();
});
it("retains actual completion and destination links during a failed refresh", async () => {
  mocked.state.data = {
    total: 1,
    completed: 1,
    items: [
      {
        id: "conversation",
        title: "Start a Conversation",
        description: "Talk with a collaborator.",
        href: "/alloy/messages/new",
        action: "New Conversation",
        complete: true
      }
    ]
  };
  mocked.state.error = new Error("Refresh unavailable");
  await render();
  expect(container.textContent).toContain("1 of 1 complete");
  expect(container.querySelector("progress")?.value).toBe(1);
  expect(container.querySelector("a")?.getAttribute("href")).toBe("/alloy/messages/new");
  expect(container.textContent).toContain("Refresh unavailable");
});
