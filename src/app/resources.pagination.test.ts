// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { PageResourceCache, type PageResource } from "./resources";
import { reconcilePageResources } from "../alloy/pageResources";

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const merge = (previous: unknown, next: unknown) => [
  ...new Set([...((previous as string[]) || []), ...(next as string[])])
];
const flush = async () => {
  for (let count = 0; count < 8; count++) await Promise.resolve();
};
function retained() {
  const cache = new PageResourceCache(),
    entry = cache.get("alloy-search:messages:needle");
  entry.set(() => ["first"]);
  const base = vi.fn(async () => ["updated-first"]);
  const detach = entry.attach({}, base, true);
  return { cache, entry, base, detach };
}
function append(entry: PageResource, pending: ReturnType<typeof deferred<string[]>>) {
  let signal!: AbortSignal;
  const load = vi.fn((value: AbortSignal) => {
    signal = value;
    return pending.promise;
  });
  const promise = entry.append(load, merge);
  return {
    load,
    promise,
    get signal() {
      return signal;
    }
  };
}

it("preserves a requested search page through ordinary live reconciliation and revalidates all loaded pages", async () => {
  const { cache, entry, base } = retained(),
    pending = deferred<string[]>(),
    page = append(entry, pending);
  reconcilePageResources(cache, {
    seq: 1,
    type: "conversation.reconciled",
    conversationId: "direct"
  });
  await flush();
  expect(page.signal.aborted).toBe(false);
  expect(base).not.toHaveBeenCalled();
  expect(entry.snapshot().data).toEqual(["first"]);
  pending.resolve(["second"]);
  await page.promise;
  await entry.refresh();
  expect(entry.snapshot().data).toEqual(["updated-first", "second"]);
  expect(page.load).toHaveBeenCalledTimes(2);
  expect(entry.dirty).toBe(false);
  cache.clear();
});

it("keeps soft invalidation due when no refresh was requested during an append", async () => {
  const { cache, entry, base } = retained(),
    pending = deferred<string[]>(),
    page = append(entry, pending);
  await cache.invalidate(() => true, false, false);
  pending.resolve(["second"]);
  await page.promise;
  expect(entry.snapshot().data).toEqual(["first", "second"]);
  expect(entry.dirty).toBe(true);
  expect(base).not.toHaveBeenCalled();
  await entry.refresh();
  expect(entry.snapshot().data).toEqual(["updated-first", "second"]);
  cache.clear();
});

it("replays previously loaded pages together with the in-flight page after soft invalidation", async () => {
  const { cache, entry } = retained(),
    second = vi.fn(async () => ["second"]);
  await entry.append(second, merge);
  const pending = deferred<string[]>(),
    third = append(entry, pending);
  const refresh = cache.invalidate(() => true);
  pending.resolve(["third"]);
  await third.promise;
  await refresh;
  expect(entry.snapshot().data).toEqual(["updated-first", "second", "third"]);
  expect(second).toHaveBeenCalledTimes(2);
  expect(third.load).toHaveBeenCalledTimes(2);
  cache.clear();
});

it("keeps a successful undefined read complete while set(undefined) explicitly clears it", async () => {
  const cache = new PageResourceCache(),
    entry = cache.get("optional-authorized-result");
  await entry.refresh(async () => undefined);
  expect(entry.snapshot().loaded).toBe(true);
  expect(entry.dirty).toBe(false);
  entry.set(() => undefined);
  expect(entry.snapshot().loaded).toBe(false);
  cache.clear();
});

it("waits for an append started after the base refresh before publishing the refreshed population", async () => {
  const { cache, entry } = retained(),
    base = deferred<string[]>(),
    pending = deferred<string[]>();
  let finished = false;
  const refresh = entry
    .refresh(() => base.promise)
    .then(() => {
      finished = true;
    });
  const page = append(entry, pending);
  base.resolve(["updated-first"]);
  await flush();
  expect(finished).toBe(false);
  expect(entry.snapshot().data).toEqual(["first"]);
  pending.resolve(["second"]);
  await page.promise;
  await refresh;
  expect(entry.snapshot().data).toEqual(["updated-first", "second"]);
  cache.clear();
});

it("coalesces soft refreshes and preserves additive simultaneous appends", async () => {
  const { cache, entry, base } = retained(),
    one = deferred<string[]>(),
    two = deferred<string[]>();
  const first = append(entry, one),
    second = append(entry, two);
  const refresh = cache.invalidate(() => true);
  const sameRefresh = entry.refresh();
  one.resolve(["second"]);
  await first.promise;
  await flush();
  expect(second.signal.aborted).toBe(false);
  expect(base).not.toHaveBeenCalled();
  two.resolve(["third"]);
  await second.promise;
  await refresh;
  await sameRefresh;
  expect(base).toHaveBeenCalledTimes(1);
  expect(entry.snapshot().data).toEqual(["updated-first", "second", "third"]);
  cache.clear();
});

it("reports a failed append, drains pending soft revalidation and allows an explicit retry", async () => {
  const { cache, entry } = retained(),
    pending = deferred<string[]>(),
    page = append(entry, pending);
  const outcome = page.promise.catch(error => error);
  const refresh = cache.invalidate(() => true);
  pending.reject(new Error("Next page unavailable"));
  expect((await outcome).message).toBe("Next page unavailable");
  await refresh;
  expect(entry.snapshot().data).toEqual(["updated-first"]);
  await entry.append(async () => ["second"], merge);
  expect(entry.snapshot().data).toEqual(["updated-first", "second"]);
  cache.clear();
});

it.each(["remove", "set", "dispose", "account"] as const)(
  "immediately fences an append and waiting refresh on authoritative %s",
  async action => {
    const { cache, entry, base } = retained(),
      pending = deferred<string[]>(),
      page = append(entry, pending);
    let settled = false;
    const refresh = entry.refresh().then(() => {
      settled = true;
    });
    await flush();
    if (action === "set") entry.set(() => ["authoritative"]);
    else if (action === "dispose") entry.dispose();
    else if (action === "account") cache.clear();
    else entry.invalidate(true, new Error("Access changed"));
    expect(page.signal.aborted).toBe(true);
    await flush();
    expect(settled).toBe(true);
    expect(base).not.toHaveBeenCalled();
    expect(entry.snapshot().data).toEqual(action === "set" ? ["authoritative"] : undefined);
    // This test loader deliberately ignores AbortSignal: a late result must not
    // revive cleared account/access data or trigger the deferred refresh.
    pending.resolve(["must-not-return"]);
    await page.promise;
    await refresh;
    expect(entry.snapshot().data).toEqual(action === "set" ? ["authoritative"] : undefined);
    expect(base).not.toHaveBeenCalled();
    cache.clear();
  }
);

it("clears access-denied page results and never replays their queued refresh", async () => {
  const { cache, entry, base } = retained(),
    pending = deferred<string[]>(),
    page = append(entry, pending);
  const denied = vi.fn();
  cache.onDenied = denied;
  const outcome = page.promise.catch(error => error);
  const refresh = entry.refresh();
  pending.reject(Object.assign(new Error("Membership revoked"), { code: "PERMISSION" }));
  expect((await outcome).message).toBe("Membership revoked");
  await refresh;
  expect(entry.snapshot().data).toBeUndefined();
  expect(base).not.toHaveBeenCalled();
  expect(denied).toHaveBeenCalledOnce();
  cache.clear();
});

it("cancels a superseded search only after its final real consumer leaves", async () => {
  const { cache, entry, detach } = retained(),
    pending = deferred<string[]>(),
    page = append(entry, pending);
  const second = entry.attach({}, async () => ["unused"], true);
  const refresh = entry.refresh();
  detach();
  entry.supersedeSearch();
  expect(page.signal.aborted).toBe(false);
  second();
  await flush();
  expect(page.signal.aborted).toBe(true);
  await refresh;
  pending.resolve(["old-query-result"]);
  await page.promise;
  expect(entry.snapshot().data).toEqual(["first"]);
  cache.clear();
});
