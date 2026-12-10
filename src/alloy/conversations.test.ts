import { expect, it } from "vitest";
import type { Conversation } from "./api";
import {
  applyNavigationConversation,
  directConversations,
  isDirectConversation
} from "./conversations";

const conversation = (id: string, input: Partial<Conversation> = {}): Conversation => ({
  id,
  kind: "dm",
  subject: id,
  participantIds: ["actor", "peer"],
  readAt: {},
  unread: 1,
  permissions: {},
  updatedAt: "2026-11-03T12:00:00Z",
  ...input
});

it("includes one-to-one and multiparty conversations with absent or empty context while excluding Amity AI", () => {
  const dm = conversation("dm");
  const group = conversation("group", {
    kind: "group",
    participantIds: ["actor", "one", "two", "three"],
    projectId: "",
    communityId: "",
    supportTicketId: ""
  });
  const amity = conversation("amity", { service: "amity" });
  expect(isDirectConversation(dm)).toBe(true);
  expect(isDirectConversation(group)).toBe(true);
  expect(isDirectConversation(amity)).toBe(false);
  expect(
    directConversations([dm, group, amity])
      .map(row => row.id)
      .sort()
  ).toEqual(["dm", "group"]);
});

it.each(["communityId", "projectId", "supportTicketId"] as const)(
  "excludes a dm or group attached through %s",
  field => {
    for (const kind of ["dm", "group"] as const)
      expect(isDirectConversation(conversation("context", { kind, [field]: "context" }))).toBe(
        false
      );
  }
);

it.each(["communityId", "projectId", "supportTicketId"] as const)(
  "accepts only missing, null or empty %s as no context",
  field => {
    for (const value of [undefined, null, ""])
      expect(isDirectConversation(conversation("direct", { [field]: value }))).toBe(true);
    for (const value of [false, 0, "context"])
      expect(
        isDirectConversation(
          conversation("context", { [field]: value } as unknown as Partial<Conversation>)
        )
      ).toBe(false);
  }
);

it.each(["room", "project", "support"] as const)(
  "excludes %s records even without context fields",
  kind => {
    expect(isDirectConversation(conversation("context", { kind }))).toBe(false);
  }
);

it("classifies by relationships rather than record titles, participant count or seed origin", () => {
  expect(
    isDirectConversation(
      conversation("group", {
        kind: "group",
        subject: "Copper Choir Review Circle",
        participantIds: ["a", "b", "c", "d"]
      })
    )
  ).toBe(true);
  expect(
    isDirectConversation(
      conversation("project", {
        kind: "group",
        subject: "Private Conversation",
        projectId: "project"
      })
    )
  ).toBe(false);
});

it.each(["communityId", "projectId", "supportTicketId"] as const)(
  "does not insert an unrelated live %s conversation into navigation",
  field => {
    const rows = [conversation("dm")];
    expect(
      applyNavigationConversation(
        rows,
        conversation("context", { kind: "group", [field]: "context" })
      )
    ).toBe(rows);
  }
);

it("retains selected contextual deep links without consuming a Direct Messages slot", () => {
  const direct = Array.from({ length: 50 }, (_, index) => conversation(`dm-${index}`));
  const context = conversation("selected", { kind: "group", projectId: "project" });
  const selected = applyNavigationConversation(direct, context, context.id);
  expect(selected).toContain(context);
  expect(directConversations(selected)).toHaveLength(50);
  const updated = applyNavigationConversation(selected, {
    ...context,
    subject: "Updated project discussion"
  });
  expect(updated.find(row => row.id === context.id)?.subject).toBe("Updated project discussion");
  expect(directConversations(updated)).toHaveLength(50);
});

it("trims only the direct population when a new live Direct Message arrives", () => {
  const direct = Array.from({ length: 50 }, (_, index) =>
    conversation(`dm-${index}`, { updatedAt: "2026-11-01T00:00:00Z" })
  );
  const context = conversation("room", { kind: "room", communityId: "hub" });
  const next = applyNavigationConversation([context, ...direct], conversation("new"));
  expect(next).toContain(context);
  expect(directConversations(next)).toHaveLength(50);
  expect(directConversations(next)[0].id).toBe("new");
});

it("preserves a larger legitimately paginated direct population", () => {
  const direct = Array.from({ length: 80 }, (_, index) => conversation(`dm-${index}`));
  expect(
    directConversations(applyNavigationConversation(direct, conversation("new")))
  ).toHaveLength(80);
});

it("updates an existing Hub room in-place without reordering sibling rooms", () => {
  const openFloor = conversation("room-1", { kind: "room", communityId: "hub-1", subject: "open-floor" });
  const decisions = conversation("room-2", { kind: "room", communityId: "hub-1", subject: "decisions-and-direction" });
  const feedback = conversation("room-3", { kind: "room", communityId: "hub-1", subject: "shipped-and-feedback" });
  const updated = applyNavigationConversation(
    [openFloor, decisions, feedback],
    { ...openFloor, lastMessage: "hello", updatedAt: "2026-12-10T22:00:00Z" }
  );
  expect(updated.map(row => row.id)).toEqual(["room-1", "room-2", "room-3"]);
  expect(updated[0].lastMessage).toBe("hello");
});
