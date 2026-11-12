// @vitest-environment jsdom
import { expect, it } from "vitest";
import { PageResourceCache } from "../app/resources";
import { resourceAffected } from "../services/data";
import { reconcilePageResources } from "./pageResources";

it("revalidates directory pages for relevant profile, relationship and account mutations", () => {
  for (const path of [
    "/profiles/me",
    "/alloy/people/bob/block",
    "/alloy/conversations/room/actions",
    "/alloy/communities/hub/invitations",
    "/alloy/account",
    "/auth/logout"
  ]) {
    expect(resourceAffected("alloy-directory:alice:bob", path)).toBe(true);
  }
  expect(resourceAffected("alloy-directory:alice:bob", "/notifications/read-all")).toBe(false);
});

it("clears retained directory identity rows on access changes even when their profile is not in the current result page", () => {
  const cache = new PageResourceCache(),
    entry = cache.get("alloy-directory:alice:bob");
  entry.set(() => ({ people: [{ id: "bob", name: "Bob" }], bots: [] }));
  reconcilePageResources(cache, {
    seq: 1,
    type: "access.changed",
    targetId: "private-other-person"
  });
  expect(entry.snapshot().data).toBeUndefined();
  expect(entry.snapshot().loaded).toBe(false);
  expect(entry.dirty).toBe(true);
});

it("retains directory state through unrelated events and discards it on account-cache clearing", () => {
  const cache = new PageResourceCache(),
    entry = cache.get("alloy-directory:alice:");
  entry.set(() => ({ people: [{ id: "bob", name: "Bob" }], bots: [] }));
  reconcilePageResources(cache, { seq: 2, type: "task.changed", communityId: "unrelated-hub" });
  expect(entry.snapshot().loaded).toBe(true);
  cache.clear();
  expect(entry.snapshot().data).toBeUndefined();
  expect(cache.get("alloy-directory:alice:").snapshot().loaded).toBe(false);
});
