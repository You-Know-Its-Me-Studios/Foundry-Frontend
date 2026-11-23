// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftAnchor, draftTaskTitles } from "./hiveApi";

const mocks = vi.hoisted(() => ({
  taskBrief: vi.fn(),
  thread: vi.fn(),
  tokens: vi.fn(),
  createToken: vi.fn(),
  amityConversation: vi.fn(),
  quote: vi.fn(),
  create: vi.fn(),
  pin: vi.fn()
}));
vi.mock("./hiveApi", async importOriginal => ({
  ...(await importOriginal<typeof import("./hiveApi")>()),
  hiveApi: {
    taskBrief: mocks.taskBrief,
    thread: mocks.thread,
    tokens: mocks.tokens,
    createToken: mocks.createToken
  },
  mcpEndpoint: () => "https://api.example.test/api/mcp"
}));
vi.mock("./api", () => ({
  alloyApi: { amityConversation: mocks.amityConversation, pin: mocks.pin }
}));
vi.mock("./Amity", () => ({
  amityApi: { quote: mocks.quote },
  amityCredits: (units: number) => String(units)
}));
vi.mock("./boardApi", () => ({ boardApi: { create: mocks.create } }));
vi.mock("./ui", () => ({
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
    useResource: <T,>(load: (signal: AbortSignal) => Promise<T>) => {
      const [data, setData] = useState<T>();
      const refresh = useCallback(() => load(new AbortController().signal).then(setData), [load]);
      useEffect(() => {
        void load(new AbortController().signal).then(setData);
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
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
import { CardPromptDialog, ThreadDraftDialog } from "./Hive";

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

it("shows a new token once with the Claude Code command", async () => {
  mocks.tokens.mockResolvedValue({ items: [], limit: 10 });
  mocks.createToken.mockResolvedValue({
    token: "fdy_secret",
    item: { id: "t1", name: "Laptop", prefix: "fdy_secret", createdAt: "2026-11-22T00:00:00.000Z" }
  });
  await render(<AgentAccessSettings />);
  const input = host.querySelector("input")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, "Laptop");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button("Create Token")!.click());
  expect(mocks.createToken).toHaveBeenCalledWith("Laptop");
  expect(host.textContent).toContain("It will not be shown again.");
  expect(host.textContent).toContain(
    'claude mcp add --transport http foundry-alloy https://api.example.test/api/mcp --header "Authorization: Bearer fdy_secret"'
  );
  await act(async () => button("Done")!.click());
  expect(host.textContent).not.toContain("fdy_secret");
});
