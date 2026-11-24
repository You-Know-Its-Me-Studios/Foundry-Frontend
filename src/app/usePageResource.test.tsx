import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "./resources";
const app = vi.hoisted(() => ({ current: {} as any }));
vi.mock("./state", () => ({ useApp: () => app.current }));
import { usePageResource } from "./usePageResource";

const key = "catalog:false:search=Afterlight";
function Results({ enabled = true }: { enabled?: boolean }) {
  const state = usePageResource<string[]>(key, async () => ["Afterlight"], { enabled });
  return createElement(
    "p",
    null,
    state.error
      ? state.error.message
      : state.loading
        ? "Waiting for results"
        : state.data
          ? state.data.length
            ? state.data.join(", ")
            : "No results"
          : state.status
  );
}
const render = (enabled = true) => renderToStaticMarkup(createElement(Results, { enabled }));
beforeEach(() => {
  app.current = {
    resources: new PageResourceCache(),
    application: "foundry",
    data: { session: { profileId: null } },
    appLoading: true,
    refresh: vi.fn()
  };
});
it("does not report empty results while session initialization is pending", () => {
  expect(render()).toContain("Waiting for results");
  app.current.appLoading = false;
  expect(render()).toContain("Waiting for results");
  app.current.resources.get(key).set(() => []);
  expect(render()).toContain("No results");
  app.current.resources.get(key).set(() => ["Afterlight"]);
  expect(render()).toContain("Afterlight");
});
it("keeps deliberately unused resources disabled instead of spinning", () => {
  expect(render(false)).toContain("disabled");
  app.current.appLoading = false;
  expect(render(false)).toContain("disabled");
});
it("distinguishes a real initialization failure from empty or pending data", () => {
  app.current.loadError = "The account could not be checked. Retry.";
  expect(render()).toContain("The account could not be checked. Retry.");
  expect(render()).not.toContain("No results");
  expect(render(false)).toContain("disabled");
});
it("retains only allowlisted public orientation, fresh until a signed-in session revalidates it", async () => {
  const cache: PageResourceCache = app.current.resources;
  cache.seedPublic([
    { key, data: ["Public Afterlight"] },
    { key: "security:proof", data: ["Must never be seeded"] }
  ]);
  expect(render()).toContain("Public Afterlight");
  expect(cache.get("security:proof").snapshot().loaded).toBe(false);
  app.current.appLoading = false;
  // An anonymous visitor keeps the server's answer; a signed-in session (AppProvider) re-reads it.
  expect(cache.get(key).stale()).toBe(false);
  await cache.invalidate(seeded => cache.hasPublicSeed(seeded), false, false);
  expect(cache.get(key).stale()).toBe(true);
  await cache.get(key).refresh(async () => ["Current authorized result"]);
  expect(render()).toContain("Current authorized result");
  cache.clear();
  app.current.appLoading = true;
  expect(render()).toContain("Waiting for results");
  expect(render()).not.toContain("Current authorized result");
});
it("preserves completed authorized content during a background read", async () => {
  app.current.appLoading = false;
  const entry = app.current.resources.get(key);
  entry.set(() => ["Retained result"]);
  let finish!: (value: string[]) => void;
  const pending = entry.refresh(
    () =>
      new Promise<string[]>(resolve => {
        finish = resolve;
      })
  );
  expect(render()).toContain("Retained result");
  finish(["Updated result"]);
  await pending;
  expect(render()).toContain("Updated result");
});
