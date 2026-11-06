// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "./resources";
const fixture = vi.hoisted(() => ({ resources: null as unknown as PageResourceCache }));
vi.mock("./state", () => ({
  useApp: () => ({
    data: { session: { profileId: null } },
    account: null, resources: fixture.resources, application: "foundry", appLoading: false,
  }),
}));
vi.mock("../services", () => ({ expansionServices: {} }));
import { useNews } from "./useNews";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.resources = new PageResourceCache();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  fixture.resources.clear();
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

it("replaces previously loaded stories when shared cache reconciliation marks them stale", async () => {
  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Previously visible story"])
    .mockResolvedValue(["Eligible AI development story"]);
  await act(async () => root.render(createElement(Probe, { loader })));
  expect(container.textContent).toBe("Previously visible story");
  await act(async () => { await fixture.resources.invalidate(key => key === "news:cache-check"); });
  expect(container.textContent).toBe("Eligible AI development story");
  expect(loader).toHaveBeenCalledTimes(2);
});

it("deduplicates simultaneous refresh requests and reports the failed refresh", async () => {

  const loader = vi
    .fn()
    .mockResolvedValueOnce(["Stored article"])
    .mockRejectedValue(new Error("News could not load. Please retry."));
  await act(async () => root.render(createElement(Probe, { loader })));
  expect(loader).toHaveBeenCalledTimes(1);
  await act(async () => {
    fixture.resources.get("news:cache-check").invalidate();
    fixture.resources.refreshActive();
    fixture.resources.refreshActive();
  });
  expect(loader).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("News could not load. Please retry.");
});

it("does not refresh inactive news after leaving the page", async () => {
  const loader = vi.fn().mockResolvedValue(["Article"]);
  await act(async () => root.render(createElement(Probe, { loader })));
  await act(async () => root.render(null));
  await act(async () => {
    fixture.resources.get("news:cache-check").invalidate();
    fixture.resources.refreshActive();
    fixture.resources.refreshActive();
  });
  expect(loader).toHaveBeenCalledTimes(1);
});
