import { describe, expect, it } from "vitest";
import {
  outboxKey,
  readOutbox,
  reconcileOutbox,
  mergeMessages,
} from "../../src/alloy/delivery";

describe("Alloy delivery recovery", () => {
  it("keeps different accounts and conversations in separate storage keys", () => {
    expect(outboxKey("alice", "room")).not.toBe(outboxKey("bob", "room"));
    expect(outboxKey("alice", "room")).not.toBe(outboxKey("alice", "other"));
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
