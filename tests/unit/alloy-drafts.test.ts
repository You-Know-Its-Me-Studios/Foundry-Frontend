import { describe, expect, it } from "vitest";
import {
  draftKey,
  outboxKey,
  readDraft,
  readOutbox,
  reconcileOutbox,
  mergeMessages,
} from "../../src/alloy/drafts";

describe("Alloy draft and delivery recovery", () => {
  it("keeps different accounts and conversations in separate storage keys", () => {
    expect(draftKey("alice", "room")).not.toBe(draftKey("bob", "room"));
    expect(draftKey("alice", "room")).not.toBe(draftKey("alice", "other"));
    expect(draftKey("alice", "room")).not.toBe(outboxKey("alice", "room"));
  });
  it("restores draft content and revision without executing stored content", () => {
    const draft = {
      body: "<script>alert(1)</script>",
      mediaIds: ["media-1"],
      revision: 4,
      updatedAt: 10,
      unsynced: true,
    };
    expect(readDraft({ getItem: () => JSON.stringify(draft) }, "key")).toEqual(
      draft,
    );
    expect(readDraft({ getItem: () => "{broken" }, "key")).toBeUndefined();
    expect(
      readDraft(
        { getItem: () => JSON.stringify({ ...draft, mediaIds: [4] }) },
        "key",
      ),
    ).toBeUndefined();
  });
  it("preserves the original idempotency ID after an interrupted send", () => {
    const message = {
      clientId: "original-id",
      body: "Keep this message",
      mediaIds: ["file-1"],
      mentionIds: [],
      createdAt: "2026-10-28T12:00:00.000Z",
      status: "pending",
    };
    const recovered = readOutbox(
      { getItem: () => JSON.stringify([message]) },
      "key",
    );
    expect(recovered).toHaveLength(1);
    expect(recovered[0]).toMatchObject({
      clientId: message.clientId,
      body: message.body,
      mediaIds: message.mediaIds,
      status: "failed",
    });
    expect(
      reconcileOutbox(recovered, [{ clientId: "different-id" }]),
    ).toHaveLength(1);
    expect(
      reconcileOutbox(recovered, [{ clientId: message.clientId }]),
    ).toEqual([]);
  });
  it("reconciles history pages without duplicating messages or reverting edits", () => {
    const older = [
      { id: "a", body: "original", createdAt: "2026-10-28T12:00:00Z" },
      { id: "b", body: "second", createdAt: "2026-10-28T12:01:00Z" },
    ];
    const newer = [
      { id: "a", body: "edited", createdAt: older[0].createdAt },
      { id: "c", body: "third", createdAt: "2026-10-28T12:02:00Z" },
    ];
    expect(mergeMessages(older, newer).map((m) => [m.id, m.body])).toEqual([
      ["a", "edited"],
      ["b", "second"],
      ["c", "third"],
    ]);
  });
});
