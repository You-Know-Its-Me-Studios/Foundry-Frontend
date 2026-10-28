import { beforeEach, describe, expect, it, vi } from "vitest";
const request = vi.hoisted(() => vi.fn());
vi.mock("../../src/services/api", () => ({ request }));
import { alloyApi } from "../../src/alloy/api";

describe("Alloy authenticated API contract", () => {
  beforeEach(() => request.mockReset());
  it("sends only revision, body, and attachments to the strict draft endpoint", async () => {
    const draft = {
      revision: 7,
      body: "Work in progress",
      mediaIds: ["file"],
      updatedAt: 100,
      unsynced: true,
      profileId: "person",
      replyToId: "message",
    };
    await alloyApi.saveDraft("conversation", draft);
    expect(request).toHaveBeenCalledWith(
      "/alloy/conversations/conversation/draft",
      "PUT",
      { revision: 7, body: "Work in progress", mediaIds: ["file"] },
    );
  });
  it("retains clientId across caller retries and encodes conversation identifiers", async () => {
    const message = { clientId: "once", body: "Hello", mediaIds: [] };
    await alloyApi.send("room/a", message);
    await alloyApi.send("room/a", message);
    expect(request.mock.calls[0]).toEqual([
      "/alloy/conversations/room%2Fa/messages",
      "POST",
      message,
    ]);
    expect(request.mock.calls[1]).toEqual(request.mock.calls[0]);
  });
  it("accepts an invite through the explicit acceptance mutation", async () => {
    await alloyApi.acceptInvite("invitation-token");
    expect(request).toHaveBeenCalledWith(
      "/alloy/invites/invitation-token/accept",
      "POST",
    );
  });
  it("keeps image comments attached to the exact artifact version", async () => {
    const input = {
      versionId: "version-2",
      body: "A little more contrast here",
      anchor: { kind: "image" as const, x: 0.25, y: 0.75 },
    };
    await alloyApi.annotate("art", input);
    expect(request).toHaveBeenCalledWith(
      "/alloy/artifacts/art/annotations",
      "POST",
      input,
    );
  });
  it("uses server thread and message-context cursors instead of filtering the latest page", async () => {
    await alloyApi.messages("room", "before", undefined, "root-message");
    expect(request.mock.calls[0][0]).toBe(
      "/alloy/conversations/room/messages?before=before&threadId=root-message&limit=50",
    );
    await alloyApi.messages(
      "room",
      undefined,
      undefined,
      undefined,
      "old-message",
    );
    expect(request.mock.calls[1][0]).toBe(
      "/alloy/conversations/room/messages?around=old-message&limit=50",
    );
  });
});
