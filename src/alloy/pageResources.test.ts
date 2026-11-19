import { expect, it } from "vitest";
import { PageResourceCache } from "../app/resources";
import { reconcilePageResources } from "./pageResources";

it("retains an authorized working editor for trusted content-only changes while clearing derived Amity AI data", () => {
  const cache = new PageResourceCache();
  const artifact = cache.get("artifact:work:"),
    history = cache.get("artifact-history:work"),
    hub = cache.get("community:hub:settings:appearance"),
    amity = cache.get("amity-requests:room");
  for (const entry of [artifact, history, hub, amity])
    entry.set(() => ({ title: "Authorized retained data" }));
  reconcilePageResources(cache, { seq: 1, type: "sources.changed", contentOnly: true });
  for (const entry of [artifact, history, hub])
    expect(entry.snapshot().data).toEqual({ title: "Authorized retained data" });
  expect(amity.snapshot().data).toBeUndefined();
  cache.clear();
});
it.each(["sources.changed", "access.recheck", "membership.changed", "conversation.revoked"])(
  "keeps the existing sensitive clearing contract for %s",
  type => {
    const cache = new PageResourceCache(),
      artifact = cache.get("artifact:work:");
    artifact.scopes.add("room:room");
    artifact.set(() => ({ title: "Private data" }));
    reconcilePageResources(cache, { seq: 2, type, conversationId: "room" });
    expect(artifact.snapshot().data).toBeUndefined();
    cache.clear();
  }
);
it("does not let a content-only hint override an access event", () => {
  const cache = new PageResourceCache(),
    artifact = cache.get("artifact:work:");
  artifact.set(() => ({ title: "Private data" }));
  reconcilePageResources(cache, { seq: 3, type: "access.recheck", contentOnly: true });
  expect(artifact.snapshot().data).toBeUndefined();
  cache.clear();
});
it("softly refreshes working data without publishing an empty editor baseline", async () => {
  const cache = new PageResourceCache(),
    artifact = cache.get("artifact:work:");
  let resolve!: (value: { title: string }) => void;
  const read = new Promise<{ title: string }>(done => {
    resolve = done;
  });
  artifact.set(() => ({ title: "Existing authorized iteration" }));
  const detach = artifact.attach({}, () => read, true),
    seen: unknown[] = [];
  const unsubscribe = artifact.subscribe(() => seen.push(artifact.snapshot().data));
  reconcilePageResources(cache, { seq: 4, type: "sources.changed", contentOnly: true });
  await Promise.resolve();
  expect(artifact.snapshot().data).toEqual({ title: "Existing authorized iteration" });
  resolve({ title: "Current authorized iteration" });
  await artifact.refresh();
  expect(artifact.snapshot().data).toEqual({ title: "Current authorized iteration" });
  expect(seen).not.toContain(undefined);
  unsubscribe();
  detach();
  cache.clear();
});
