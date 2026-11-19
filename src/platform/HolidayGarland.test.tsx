// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const request = vi.hoisted(() => vi.fn());
vi.mock("../services/api", () => ({ request }));

const state = (holiday: unknown) => ({
  maintenance: { active: false, message: "", level: "info" },
  registrationOpen: true,
  creatorApplicationsOpen: true,
  holiday,
  features: []
});
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.resetModules();
  vi.useFakeTimers();
  request.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
async function mount(placement: "header" | "footer" = "header") {
  const { HolidayGarland } = await import("./HolidayGarland");
  await act(async () => root.render(createElement(HolidayGarland, { placement })));
}
const garland = () => host.querySelector("svg[data-holiday]");

it("draws the active holiday as a hidden, non-focusable decoration", async () => {
  request.mockResolvedValue(state({ theme: "valentines" }));
  await mount();
  const svg = garland()!;
  expect(svg.getAttribute("data-holiday")).toBe("valentines");
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(svg.getAttribute("focusable")).toBe("false");
  const pattern = svg.querySelector("pattern")!;
  expect(svg.querySelector("rect")!.getAttribute("fill")).toBe(`url(#${pattern.id})`);
});

it("draws nothing when holiday mode is off, unknown or missing from an older backend", async () => {
  for (const holiday of [null, { theme: "halloween" }, undefined]) {
    vi.resetModules();
    request.mockResolvedValue(state(holiday));
    await mount();
    expect(garland()).toBeNull();
  }
});

it("retries a read cancelled during startup instead of waiting for the regular refresh", async () => {
  request
    .mockRejectedValueOnce(new DOMException("This application session changed.", "AbortError"))
    .mockResolvedValue(state({ theme: "celebration" }));
  await mount("footer");
  expect(garland()).toBeNull();
  const { PLATFORM_STATE_RETRY_MS } = await import("./state");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(PLATFORM_STATE_RETRY_MS);
  });
  expect(request).toHaveBeenCalledTimes(2);
  expect(garland()?.getAttribute("data-holiday")).toBe("celebration");
  // Once known, failures keep the last state and do not start a retry loop.
  request.mockRejectedValue(new Error("Offline"));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(request).toHaveBeenCalledTimes(2);
});
