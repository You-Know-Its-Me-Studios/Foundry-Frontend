import { expect, it } from "vitest";
import type { Conversation } from "./api";
import { contributionPath, workbenchReturn } from "./workbenchNavigation";
const room: Conversation = { id: "worktable", kind: "room", communityId: "testing", subject: "worktable", participantIds: [], readAt: {}, unread: 0, permissions: { read: true } };
it("returns directly opened Room Contributions to their actual Room", () => {
  expect(workbenchReturn(room)).toBe("/alloy/messages/worktable");
  expect(workbenchReturn(room, "/alloy/messages/worktable?message=earlier#context")).toBe("/alloy/messages/worktable?message=earlier#context");
});
it("accepts a Workbench context only for the authorized owning Hub", () => {
  expect(workbenchReturn(room, "/alloy/communities/testing?view=work")).toBe("/alloy/communities/testing?view=work");
  expect(workbenchReturn(room, "/alloy/communities/testing")).toBe("/alloy/communities/testing");
  expect(workbenchReturn(room, "/alloy/communities/another?view=work")).toBe("/alloy/messages/worktable");
});
it.each(["https://evil.test/alloy/messages/worktable", "//evil.test/", "javascript:alert(1)", "/alloy/messages/other", "/workspace/settings", "https://user:password@joinfoundry.xyz/alloy/messages/worktable"])("rejects unrelated return destinations: %s", candidate => {
  expect(workbenchReturn(room, candidate)).toBe("/alloy/messages/worktable");
});
it("keeps DM returns inside the DM and removes nested Contribution arguments", () => {
  const dm = { ...room, id: "direct", kind: "dm" as const, communityId: undefined };
  expect(workbenchReturn(dm, "/alloy/messages/direct?artifact=other&version=new&returnTo=https://evil.test")).toBe("/alloy/messages/direct");
  expect(workbenchReturn(dm, "/alloy/communities/testing?view=work")).toBe("/alloy/messages/direct");
  expect(contributionPath("direct", "a/b", "/alloy/messages/direct")).toBe("/alloy/messages/direct?artifact=a%2Fb&returnTo=%2Falloy%2Fmessages%2Fdirect");
});
