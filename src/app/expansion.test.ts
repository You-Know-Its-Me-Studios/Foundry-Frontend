// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";
import { captureReadOptions } from "../services/connection";
import { PageResourceCache } from "./resources";
const state = vi.hoisted(() => ({
  profileId: null as string | null,
  resources: null as unknown as PageResourceCache,
}));
vi.mock("./state", () => ({
  useApp: () => ({
    data: { session: { profileId: state.profileId } },
    account: null, resources: state.resources, application: "foundry", appLoading: false,
  }),
}));
vi.mock("../services", () => ({ expansionServices: {} }));
import { useExpansion } from "./expansion";
let root: Root, container: HTMLDivElement;
let view: ReturnType<typeof useExpansion<string>>;
function Probe({
  scope = "one",
  loader,
}: {
  scope?: string;
  loader: () => Promise<string>;
}) {
  view = useExpansion(scope, loader);
  return createElement(
    "div",
    {},
    view.data,
    view.error?.message,
    createElement("input", {
      "aria-label": "Unsubmitted Input",
      defaultValue: "Keep this draft",
    }),
  );
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  state.profileId = null;
  state.resources = new PageResourceCache();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  state.resources.clear();
  vi.restoreAllMocks();
});
function deferred() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
it("retains inactive page reads without installing their late results in a different scope", async () => {
  const old = deferred();
  let signal: AbortSignal | undefined;
  const loader = () => {
    signal = captureReadOptions().signal;
    return old.promise;
  };
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () =>
    root.render(
      createElement(Probe, { scope: "two", loader: async () => "Current" }),
    ),
  );
  expect(signal?.aborted).toBe(false);
  await act(async () => old.resolve("Obsolete"));
  expect(view.data).toBe("Current");
});
it("deduplicates waiting refreshes and retains content and input during recovery", async () => {
  const pending = deferred();
  const loader = vi
    .fn()
    .mockResolvedValueOnce("Loaded")
    .mockReturnValue(pending.promise);
  await act(async () => root.render(createElement(Probe, { loader })));
  const input = container.querySelector("input")!;
  input.value = "Still editing";
  let a!: Promise<void>, b!: Promise<void>;
  await act(async () => {
    a = view.refresh({ background: true });
    b = view.refresh({ background: true });
  });
  expect(loader).toHaveBeenCalledTimes(2);
  expect(view.data).toBe("Loaded");
  expect(view.loading).toBe(false);
  expect(container.querySelector("input")).toBe(input);
  expect(input.value).toBe("Still editing");
  await act(async () => {
    pending.resolve("Recovered");
    await Promise.all([a, b]);
  });
  expect(view.data).toBe("Recovered");
  expect(input.value).toBe("Still editing");
});
it("supersedes a pending read after a successful mutation", async () => {
  const stale = deferred();
  let oldSignal: AbortSignal | undefined;
  const loader = vi
    .fn()
    .mockImplementationOnce(() => {
      oldSignal = captureReadOptions().signal;
      return stale.promise;
    })
    .mockResolvedValue("After Mutation");
  await act(async () => root.render(createElement(Probe, { scope: "catalog:projects", loader })));
  await act(async () => { await state.resources.invalidate(key => key === "catalog:projects"); });
  expect(oldSignal?.aborted).toBe(true);
  await act(async () => stale.resolve("Before Mutation"));
  expect(view.data).toBe("After Mutation");
});
it("clears stale protected content and surfaces authorization failures on background refresh", async () => {
  const loader = vi
    .fn()
    .mockResolvedValueOnce("Protected")
    .mockRejectedValue(new ServiceError("PERMISSION", "Access was removed."));
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () => view.refresh({ background: true }));
  expect(view.data).toBeUndefined();
  expect(view.error?.message).toBe("Access was removed.");
});
