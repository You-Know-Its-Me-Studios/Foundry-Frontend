// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "./resources";
let resources: PageResourceCache;
vi.mock("./state", () => ({
  useApp: () => ({
    data: { session: { profileId: null } },
    account: null,
    application: "foundry",
    appLoading: false,
    resources
  })
}));
vi.mock("../services", () => ({ expansionServices: {} }));
import { useNews } from "./useNews";

let root: Root, container: HTMLDivElement;
let current: ReturnType<typeof useNews<string[]>>;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  resources = new PageResourceCache();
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
  current = state;
  return createElement(
    "div",
    {},
    state.error ? state.error.message : state.data?.join(",") || "Loading"
  );
}

it("replaces previously loaded stories when the shared resource refreshes", async () => {
  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Previously visible story"])
    .mockResolvedValue(["Eligible AI development story"]);
  await act(async () => root.render(createElement(Probe, { loader })));
  expect(container.textContent).toBe("Previously visible story");
  await act(async () => current.refresh({ background: true }));
  expect(container.textContent).toBe("Eligible AI development story");
  expect(loader).toHaveBeenCalledTimes(2);
});

it("deduplicates simultaneous refreshes and reports errors", async () => {
  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Stored article"])
    .mockRejectedValue(new Error("News could not load. Please retry."));
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () => {
    await Promise.all([
      current.refresh({ background: true }),
      current.refresh({ background: true })
    ]);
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
