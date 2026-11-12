import { expect, it, vi } from "vitest";
import { PageResourceCache } from "./resources";

function pending() {
  let signal!: AbortSignal, finish!: (value: unknown) => void;
  const load = vi.fn(
    (next: AbortSignal) =>
      new Promise(resolve => {
        signal = next;
        finish = resolve;
        next.addEventListener("abort", () => resolve(["late response"]), { once: true });
      })
  );
  return { load, signal: () => signal, finish: (value: unknown) => finish(value) };
}

it("does not cancel a search merely because its last reader unmounts", async () => {
  const entry = new PageResourceCache().get("catalog:false:old"),
    read = pending();
  const detach = entry.attach({}, read.load, true);
  const request = entry.refresh();
  detach();
  expect(read.signal().aborted).toBe(false);
  read.finish(["Completed retained results"]);
  await request;
  expect(entry.snapshot().data).toEqual(["Completed retained results"]);
});

it("retires only an unfinished superseded search after its shared consumers detach", async () => {
  const entry = new PageResourceCache().get("catalog:false:old"),
    read = pending();
  entry.set(() => ["Retained completed result"]);
  const detachFirst = entry.attach({}, read.load, true),
    detachSecond = entry.attach({}, read.load, true);
  const request = entry.refresh();
  expect(entry.refresh()).toBe(request);
  entry.supersedeSearch();
  detachFirst();
  expect(read.signal().aborted).toBe(false);
  detachSecond();
  expect(read.signal().aborted).toBe(true);
  await request;
  expect(entry.snapshot().data).toEqual(["Retained completed result"]);
  expect(entry.snapshot().fetching).toBe(false);
  expect(entry.stale()).toBe(true);
});

it("a subscriber remains a real consumer, and returning to the key reactivates it", async () => {
  const entry = new PageResourceCache().get("catalog:false:back"),
    read = pending();
  const detach = entry.attach({}, read.load, true),
    unsubscribe = entry.subscribe(() => {});
  const request = entry.refresh();
  entry.supersedeSearch();
  detach();
  expect(read.signal().aborted).toBe(false);
  const returned = entry.attach({}, read.load, true);
  unsubscribe();
  returned();
  expect(read.signal().aborted).toBe(false);
  read.finish(["Restored result"]);
  await request;
  expect(entry.snapshot().data).toEqual(["Restored result"]);
  entry.supersedeSearch();
  expect(entry.snapshot().data).toEqual(["Restored result"]);
});
