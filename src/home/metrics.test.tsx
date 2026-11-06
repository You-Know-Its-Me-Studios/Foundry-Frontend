// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MetricTotal, usePublicMetrics } from "./metrics";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shows the validated total immediately, including zero and later updates, with no animation frames", async () => {
  const raf = vi.spyOn(window, "requestAnimationFrame");
  for (const value of [undefined, 0, 27109, 8]) {
    await act(() =>
      root.render(createElement(MetricTotal, { value, failed: false })),
    );
    expect(container.querySelector(".foundry-stage-total")?.textContent).toBe(
      value === undefined ? "…" : new Intl.NumberFormat("en-US").format(value),
    );
  }
  expect(raf).not.toHaveBeenCalled();
});

it("distinguishes unavailable totals and retains the last validated totals after a failed refresh", async () => {
  let state: ReturnType<typeof usePublicMetrics>;
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false });
  vi.stubGlobal("fetch", fetch);
  function Probe() {
    state = usePublicMetrics();
    return createElement(MetricTotal, {
      value: state.data?.projects,
      failed: state.error,
    });
  }
  await act(() => root.render(createElement(Probe)));
  expect(container.querySelector(".foundry-stage-total")?.textContent).toBe(
    "—",
  );
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      projects: 2345,
      people: 78,
      products: 9,
      learning: 12,
      updatedAt: new Date(Date.now() - 600000).toISOString(),
    }),
  });
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(container.querySelector(".foundry-stage-total")?.textContent).toBe(
    "2,345",
  );
  fetch.mockResolvedValueOnce({ ok: false });
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(state!.error).toBe(true);
  expect(container.querySelector(".foundry-stage-total")?.textContent).toBe(
    "2,345",
  );
});
