// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useComposer } from "../../src/alloy/useComposer";
import { removeRetiredMessageDrafts } from "../../src/alloy/retiredMessageDrafts";

describe("Alloy in-memory composer", () => {
  let root: Root, container: HTMLDivElement, current: ReturnType<typeof useComposer>;
  function Harness() { current = useComposer(); return createElement("p", null, current.draft.body); }
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div"); document.body.append(container); root = createRoot(container); localStorage.clear();
  });
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.useRealTimers(); });
  it("keeps active text and attachments through rerenders without storage writes or timers", async () => {
    vi.useFakeTimers(); const writes = vi.spyOn(Storage.prototype, "setItem");
    await act(async () => root.render(createElement(Harness)));
    await act(async () => current.change({ body: "unsent 🌿", mediaIds: ["upload"] }));
    await act(async () => { root.render(createElement(Harness)); await vi.advanceTimersByTimeAsync(25000); });
    expect(current!.draft).toEqual({ body: "unsent 🌿", mediaIds: ["upload"] }); expect(writes).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
  });
  it("never restores old drafts and clears on a conversation or account remount", async () => {
    localStorage.setItem("foundry:alloy:draft:person:room", JSON.stringify({ body: "old server copy" }));
    await act(async () => root.render(createElement(Harness, { key: "alice:room" })));
    expect(current!.draft.body).toBe("");
    await act(async () => current.change({ body: "Alice private text" }));
    await act(async () => root.render(createElement(Harness, { key: "bob:room" })));
    expect(current!.draft.body).toBe("");
  });
  it("clears only the successfully delivered content, preserving newer typing and attachments", async () => {
    await act(async () => root.render(createElement(Harness)));
    await act(async () => current.change({ body: "newer", mediaIds: ["new-file"] }));
    await act(async () => current.clearIfMatches("submitted", [])); expect(current!.draft.body).toBe("newer");
    await act(async () => current.clearIfMatches("newer", ["new-file"])); expect(current!.draft.body).toBe(""); expect(current!.draft.mediaIds).toEqual([]);
  });
  it("removes only exact obsolete message-draft keys", () => {
    const retired = ["foundry:alloy:draft:alice:room", "foundry:alloy:new-conversation:bob:new"];
    const kept = ["foundry:alloy:outbox:alice:room", "foundry:alloy:community-draft:alice:new", "foundry:alloy:draft:alice:room:unrelated", "foundry:other:draft:alice:room", "unrelated"];
    for (const key of [...retired, ...kept]) localStorage.setItem(key, "unchanged");
    removeRetiredMessageDrafts(localStorage); removeRetiredMessageDrafts(localStorage);
    for (const key of retired) expect(localStorage.getItem(key)).toBeNull();
    for (const key of kept) expect(localStorage.getItem(key)).toBe("unchanged");
  });
});
