// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ draft: vi.fn(), saveDraft: vi.fn() }));
vi.mock("../../src/alloy/api", () => ({ alloyApi: api }));
vi.mock("../../src/alloy/state", () => ({
  errorText: (error: unknown) =>
    error instanceof Error ? error.message : String(error),
}));
import { useDraft } from "../../src/alloy/useDraft";
import {
  draftKey,
  reconcileOutbox,
  type OutgoingMessage,
} from "../../src/alloy/drafts";

describe("Alloy draft synchronization", () => {
  let root: Root,
    container: HTMLDivElement,
    current: ReturnType<typeof useDraft>;
  function Harness() {
    current = useDraft("person", "room");
    return createElement("p", null, current.draft.body);
  }
  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    api.draft.mockReset();
    api.saveDraft.mockReset();
    api.draft.mockResolvedValue({
      body: "server draft",
      mediaIds: [],
      revision: 3,
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.useRealTimers();
  });
  it("restores the newer server draft when the local copy was already synced", async () => {
    localStorage.setItem(
      draftKey("person", "room"),
      JSON.stringify({
        body: "old local",
        mediaIds: [],
        revision: 1,
        updatedAt: 10,
        unsynced: false,
      }),
    );
    await act(async () => root.render(createElement(Harness)));
    expect(current!.draft.body).toBe("server draft");
    expect(api.saveDraft).not.toHaveBeenCalled();
  });
  it("preserves an unsynced local draft when another device has changed the server", async () => {
    localStorage.setItem(
      draftKey("person", "room"),
      JSON.stringify({
        body: "my unsynced text",
        mediaIds: [],
        revision: 1,
        updatedAt: 10,
        unsynced: true,
      }),
    );
    await act(async () => root.render(createElement(Harness)));
    expect(current!.draft.body).toBe("my unsynced text");
    expect(current!.error).toContain("Choose which draft to keep");
    await act(async () => current!.sync());
    expect(api.saveDraft).not.toHaveBeenCalled();
    await act(async () => current!.resolve(false));
    expect(current!.draft.body).toBe("server draft");
  });
  it("does not erase text typed while a message was being sent", async () => {
    await act(async () => root.render(createElement(Harness)));
    await act(async () => current!.change({ body: "new text" }));
    await act(async () => current!.clearIfMatches("server draft", []));
    expect(current!.draft.body).toBe("new text");
    await act(async () => current!.clearIfMatches("new text", []));
    expect(current!.draft.body).toBe("");
  });
  it("preserves local text when a competing tab changes its draft", async () => {
    await act(async () => root.render(createElement(Harness)));
    await act(async () => current!.change({ body: "this tab" }));
    await act(async () =>
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: draftKey("person", "room"),
          newValue: JSON.stringify({
            body: "other tab",
            mediaIds: [],
            revision: 4,
            updatedAt: 11,
            unsynced: true,
          }),
        }),
      ),
    );
    expect(current!.draft.body).toBe("this tab");
    expect(current!.error).toContain("another device or tab");
  });
  it("resumes an unsynced restored draft after a slow initial server read", async () => {
    vi.useFakeTimers();
    let resolveRead!: (value: {
      body: string;
      mediaIds: string[];
      revision: number;
    }) => void;
    api.draft.mockReturnValue(
      new Promise((resolve) => {
        resolveRead = resolve;
      }),
    );
    api.saveDraft.mockResolvedValue({
      body: "restored",
      mediaIds: [],
      revision: 2,
    });
    localStorage.setItem(
      draftKey("person", "room"),
      JSON.stringify({
        body: "restored",
        mediaIds: [],
        revision: 1,
        updatedAt: 10,
        unsynced: true,
      }),
    );
    await act(async () => root.render(createElement(Harness)));
    await act(async () => vi.advanceTimersByTimeAsync(1100));
    expect(api.saveDraft).not.toHaveBeenCalled();
    await act(async () =>
      resolveRead({ body: "previous", mediaIds: [], revision: 1 }),
    );
    expect(api.saveDraft).toHaveBeenCalledWith(
      "room",
      expect.objectContaining({ body: "restored", revision: 1 }),
    );
    expect(current!.status).toBe("Draft synced");
  });
  it("clears the matching composer when polling confirms an acknowledgement-lost send", async () => {
    await act(async () => root.render(createElement(Harness)));
    const outgoing: OutgoingMessage = {
      clientId: "once",
      body: "server draft",
      mediaIds: [],
      mentionIds: [],
      createdAt: "2026-10-28T12:00:00Z",
      status: "failed",
    };
    const remaining = reconcileOutbox([outgoing], [{ clientId: "once" }]);
    expect(remaining).toEqual([]);
    await act(async () =>
      current!.clearIfMatches(outgoing.body, outgoing.mediaIds),
    );
    expect(current!.draft.body).toBe("");
    expect(
      JSON.parse(localStorage.getItem(draftKey("person", "room"))!).body,
    ).toBe("");
  });
});
