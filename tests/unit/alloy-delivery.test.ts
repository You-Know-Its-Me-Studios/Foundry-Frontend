import { describe, expect, it, vi } from "vitest";
import { alloyApi, type Message } from "../../src/alloy/api";
import { MessagingSession, messageIdentity, mergeMessages } from "../../src/alloy/delivery";
vi.mock("../../src/alloy/Amity", () => ({ amityApi: {} }));
vi.mock("../../src/alloy/api", () => ({ alloyApi: { send: vi.fn() } }));
const message = (id: string, body = "Message"): Message => ({
  id,
  conversationId: "room",
  senderId: "alice",
  body,
  mediaIds: [],
  createdAt: "2026-10-28T12:00:00Z"
});

describe("Alloy in-memory delivery recovery", () => {
  it("keeps identities scoped to the authenticated sender and destination", () => {
    const row = { ...message("pending"), clientId: "original-id" };
    expect(messageIdentity(row)).not.toBe(messageIdentity({ ...row, senderId: "bob" }));
    expect(messageIdentity(row)).not.toBe(messageIdentity({ ...row, conversationId: "other" }));
  });
  it("preserves the immutable original payload and client ID after an uncertain send", async () => {
    const send = vi.mocked(alloyApi.send);
    send.mockRejectedValueOnce(new Error("Connection interrupted"));
    const session = new MessagingSession("alice");
    const payload = {
      clientId: "original-id",
      conversationId: "room",
      senderId: "alice",
      body: "Keep this message",
      mediaIds: ["file-1"],
      mentionIds: [],
      createdAt: "2026-10-28T12:00:00Z",
      amity: false
    };
    session.enqueue(payload);
    await Promise.resolve();
    await Promise.resolve();
    expect(session.snapshot()[0]).toMatchObject({
      clientId: payload.clientId,
      body: payload.body,
      mediaIds: ["file-1"],
      delivery: "failed"
    });
    payload.body = "Newly typed text";
    payload.mediaIds.push("unsubmitted");
    send.mockResolvedValueOnce({
      ...message("confirmed", "Keep this message"),
      clientId: "original-id",
      mediaIds: ["file-1"]
    });
    await session.retry(messageIdentity(session.snapshot()[0]));
    expect(send.mock.calls.at(-1)).toEqual([
      "room",
      {
        clientId: "original-id",
        body: "Keep this message",
        mediaIds: ["file-1"],
        mentionIds: [],
        replyToId: undefined,
        threadId: undefined
      }
    ]);
    expect(session.snapshot()).toHaveLength(1);
    expect(session.snapshot()[0].id).toBe("confirmed");
    expect(session.snapshot()[0].delivery).toBeUndefined();
    session.dispose();
  });
  it("reconciles history pages without duplicating messages or reverting edits", () => {
    const older = [
      message("a", "original"),
      { ...message("b", "second"), createdAt: "2026-10-28T12:01:00Z" }
    ];
    const newer = [
      message("a", "edited"),
      { ...message("c", "third"), createdAt: "2026-10-28T12:02:00Z" }
    ];
    expect(mergeMessages(older, newer).map(m => [m.id, m.body])).toEqual([
      ["a", "edited"],
      ["b", "second"],
      ["c", "third"]
    ]);
  });
});
