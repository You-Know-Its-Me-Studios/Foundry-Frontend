// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("./state", () => ({
  useApp: () => ({
    data: { session: { profileId: null } },
    account: null,
    mutationRevision: 0,
  }),
}));
vi.mock("../services", () => ({ expansionServices: {} }));
import { useNews } from "./useNews";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

function Probe({ loader }: { loader: () => Promise<string[]> }) {
  const state = useNews("news:cache-check", loader);
  return createElement(
    "div",
    {},
    state.error ? state.error.message : state.data?.join(",") || "Loading",
  );
}

it("replaces previously loaded stories when focus returns after reclassification", async () => {
  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Previously visible story"])
    .mockResolvedValue(["Eligible AI development story"]);
  await act(async () => root.render(createElement(Probe, { loader })));
  expect(container.textContent).toBe("Previously visible story");
  await act(async () => window.dispatchEvent(new Event("focus")));
  expect(container.textContent).toBe("Eligible AI development story");
  expect(loader).toHaveBeenCalledTimes(2);
});

it("deduplicates simultaneous return events, skips hidden tabs, and reports refresh errors", async () => {
  const visible = vi
    .spyOn(document, "visibilityState", "get")
    .mockReturnValue("hidden");
  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Stored article"])
    .mockRejectedValue(new Error("News could not load. Please retry."));
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(loader).toHaveBeenCalledTimes(1);
  visible.mockReturnValue("visible");
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(loader).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("News could not load. Please retry.");
});

it("removes return listeners when leaving news", async () => {
  const loader = vi.fn().mockResolvedValue(["Article"]);
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () => root.render(null));
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(loader).toHaveBeenCalledTimes(1);
});
