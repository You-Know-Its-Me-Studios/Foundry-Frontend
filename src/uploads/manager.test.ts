import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../services/application", () => ({ subscribeSessionControl: vi.fn() }));
const passed = (id: string) => ({ id, state: "stored", inspectionState: "passed" as const });
const pending = (id: string) => ({ id, state: "stored", inspectionState: "pending" as const });
const file = (name: string) => new File([name], name, { type: "image/png" });
const destination = { key: "gallery", label: "Images", href: "/workspace/editor/resources/new" };
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}
let manager: typeof import("./manager").uploadManager;
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  manager = (await import("./manager")).uploadManager;
});
afterEach(() => {
  manager.clearSession("foundry");
  manager.clearSession("alloy");
  vi.unstubAllGlobals();
});
describe("batch upload delivery", () => {
  it("delivers every passed image once with its selection order, even when inspection finishes out of order", async () => {
    const receive = vi.fn(),
      first = deferred<ReturnType<typeof passed>>();
    const unsubscribe = manager.receive({
      application: "foundry",
      profileId: "owner",
      key: "gallery",
      receive
    });
    await Promise.all([
      manager.enqueue(
        file("a.png"),
        "foundry",
        "owner",
        { ...destination, batchId: "batch", selectionIndex: 0 },
        async () => pending("a"),
        () => first.promise
      ),
      manager.enqueue(
        file("b.png"),
        "foundry",
        "owner",
        { ...destination, batchId: "batch", selectionIndex: 1 },
        async () => passed("b")
      )
    ]);
    expect(receive.mock.calls.map(call => call[0].id)).toEqual(["b"]);
    first.resolve(passed("a"));
    await vi.waitFor(() => expect(receive).toHaveBeenCalledTimes(2));
    expect(receive.mock.calls.map(call => call[3].destination.selectionIndex)).toEqual([1, 0]);
    expect(manager.getSnapshot().every(job => job.consumed)).toBe(true);
    unsubscribe();
    manager.receive({ application: "foundry", profileId: "owner", key: "gallery", receive });
    expect(receive).toHaveBeenCalledTimes(2);
  });
  it("bounds transfers plus inspection and continues the batch after failed inspection without attaching that file", async () => {
    const first = deferred<ReturnType<typeof passed>>(),
      second = deferred<{ id: string; state: string; inspectionState: "failed" }>(),
      third = vi.fn(async () => passed("c")),
      receive = vi.fn();
    manager.receive({ application: "foundry", profileId: "owner", key: "gallery", receive });
    const jobs = [
      manager.enqueue(
        file("a.png"),
        "foundry",
        "owner",
        destination,
        async () => pending("a"),
        () => first.promise
      ),
      manager.enqueue(
        file("b.png"),
        "foundry",
        "owner",
        destination,
        async () => pending("b"),
        () => second.promise
      ),
      manager.enqueue(file("c.png"), "foundry", "owner", destination, third)
    ];
    await vi.waitFor(() =>
      expect(manager.getSnapshot().filter(job => job.status === "Processing")).toHaveLength(2)
    );
    expect(third).not.toHaveBeenCalled();
    second.resolve({ id: "b", state: "stored", inspectionState: "failed" });
    await Promise.all(jobs);
    expect(third).toHaveBeenCalledOnce();
    expect(receive.mock.calls.map(call => call[0].id)).toEqual(["c"]);
    first.resolve(passed("a"));
    await vi.waitFor(() => expect(receive).toHaveBeenCalledTimes(2));
    expect(
      manager.getSnapshot().find(job => (job.result as { id: string }).id === "b")?.status
    ).toBe("Inspection Failed");
  });
  it("does not deliver an older replacement after a later one passes", async () => {
    const first = deferred<ReturnType<typeof passed>>(),
      receive = vi.fn();
    manager.receive({ application: "foundry", profileId: "owner", key: "gallery", receive });
    await manager.enqueue(
      file("old.png"),
      "foundry",
      "owner",
      { ...destination, replace: true },
      async () => pending("old"),
      () => first.promise
    );
    await manager.enqueue(
      file("new.png"),
      "foundry",
      "owner",
      { ...destination, replace: true },
      async () => passed("new")
    );
    first.resolve(passed("old"));
    await vi.waitFor(() =>
      expect(manager.getSnapshot().every(job => job.status === "Uploaded")).toBe(true)
    );
    expect(receive.mock.calls.map(call => call[0].id)).toEqual(["new"]);
  });
  it("never delivers a pending file after the uploading account is cleared", async () => {
    const inspection = deferred<ReturnType<typeof passed>>(),
      receive = vi.fn();
    manager.receive({ application: "foundry", profileId: "other", key: "gallery", receive });
    await manager.enqueue(
      file("private.png"),
      "foundry",
      "owner",
      destination,
      async () => pending("private"),
      () => inspection.promise
    );
    manager.clearSession("foundry", "owner");
    inspection.resolve(passed("private"));
    await Promise.resolve();
    await Promise.resolve();
    expect(receive).not.toHaveBeenCalled();
    expect(manager.getSnapshot()).toEqual([]);
  });
  it("queues inspection retries behind active inspections without uploading the file again", async () => {
    const first = deferred<ReturnType<typeof passed>>(),
      second = deferred<ReturnType<typeof passed>>(),
      retry = vi.fn(async () => passed("retry"));
    const transfer = vi.fn(async () => ({
      id: "retry",
      state: "stored",
      inspectionState: "failed" as const
    }));
    await manager.enqueue(file("retry.png"), "foundry", "owner", destination, transfer, retry);
    const retryId = manager.getSnapshot()[0].id;
    await manager.enqueue(
      file("a.png"),
      "foundry",
      "owner",
      destination,
      async () => pending("a"),
      () => first.promise
    );
    await manager.enqueue(
      file("b.png"),
      "foundry",
      "owner",
      destination,
      async () => pending("b"),
      () => second.promise
    );
    manager.retry(retryId);
    expect(retry).not.toHaveBeenCalled();
    expect(manager.getSnapshot().find(job => job.id === retryId)?.status).toBe("Queued");
    first.resolve(passed("a"));
    await vi.waitFor(() => expect(retry).toHaveBeenCalledOnce());
    expect(transfer).toHaveBeenCalledOnce();
    second.resolve(passed("b"));
  });
  it("cancels a batch without starting its waiting transfers", async () => {
    const inspection = deferred<ReturnType<typeof passed>>(),
      waiting = vi.fn(async () => passed("waiting"));
    await manager.enqueue(
      file("a.png"),
      "foundry",
      "owner",
      destination,
      async () => pending("a"),
      () => inspection.promise
    );
    await manager.enqueue(
      file("b.png"),
      "foundry",
      "owner",
      destination,
      async () => pending("b"),
      () => inspection.promise
    );
    const queued = manager
      .enqueue(file("waiting.png"), "foundry", "owner", destination, waiting)
      .catch(error => error);
    manager.cancelAll("foundry", "owner");
    expect((await queued).name).toBe("AbortError");
    expect(waiting).not.toHaveBeenCalled();
    expect(manager.getSnapshot().every(job => job.status === "Cancelled")).toBe(true);
    inspection.resolve(passed("a"));
  });
});
