// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.hoisted(() => vi.fn());
vi.mock("../services/api", () => ({ request }));

const state = (holiday: unknown) => ({
  maintenance: { active: false, message: "", level: "info" },
  registrationOpen: true,
  creatorApplicationsOpen: true,
  holiday,
  features: []
});
const rect = (left: number, right: number, top = 0, bottom = 0) =>
  ({ left, right, top, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON() {} }) as DOMRect;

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
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
async function mountGarland(placement: "header" | "footer" = "header") {
  const { HolidayGarland } = await import("./HolidayGarland");
  await act(async () => root.render(createElement(HolidayGarland, { placement })));
}
const garland = () => host.querySelector("[data-holiday]");

describe("holiday string", () => {
  it("spans the bar as a hidden decoration with nothing focusable", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(rect(0, 480));
    request.mockResolvedValue(state({ theme: "valentines" }));
    await mountGarland();
    const band = garland()!;
    expect(band.getAttribute("data-holiday")).toBe("valentines");
    expect(band.getAttribute("aria-hidden")).toBe("true");
    const svg = band.querySelector("svg")!;
    expect(svg.getAttribute("width")).toBe("480");
    expect(svg.getAttribute("focusable")).toBe("false");
    expect(band.querySelector("a, button, input, [tabindex]")).toBeNull();
  });

  it("draws nothing when holiday mode is off, unknown or missing from an older backend", async () => {
    for (const holiday of [null, { theme: "halloween" }, undefined]) {
      vi.resetModules();
      request.mockResolvedValue(state(holiday));
      await mountGarland();
      expect(garland()).toBeNull();
    }
  });

  it("retries a read cancelled during startup instead of waiting for the regular refresh", async () => {
    request
      .mockRejectedValueOnce(new DOMException("This application session changed.", "AbortError"))
      .mockResolvedValue(state({ theme: "celebration" }));
    await mountGarland("footer");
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
});

describe("page margins", () => {
  function page({ viewport, column, rail }: { viewport: number; column: [number, number]; rail?: number }) {
    const header = document.createElement("header");
    header.className = "site-header";
    Object.defineProperty(header, "offsetHeight", { value: 78 });
    const main = document.createElement("main");
    main.id = "main";
    main.getBoundingClientRect = () => rect(column[0], column[1], 78, 2000);
    document.body.append(header, main);
    if (rail !== undefined) {
      const nav = document.createElement("nav");
      nav.className = "workspace-navigation";
      nav.style.position = "fixed";
      nav.getBoundingClientRect = () => rect(0, rail, 78, 900);
      document.body.append(nav);
    }
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(viewport);
  }

  it("decorates both margins beside the content column, clear of the edge and the column", async () => {
    page({ viewport: 1898, column: [344, 1544] });
    const { measureGutters } = await import("./HolidayGutters");
    const layout = measureGutters()!;
    expect(layout.top).toBe(78);
    expect(layout.left!.x).toBeGreaterThan(0);
    expect(layout.left!.x + layout.left!.width).toBeLessThan(344);
    expect(layout.right!.x).toBeGreaterThan(1544);
    expect(layout.right!.x + layout.right!.width).toBeLessThan(1898);
  });

  it("leaves margins narrower than the minimum undecorated", async () => {
    page({ viewport: 1280, column: [40, 1240] });
    const { measureGutters } = await import("./HolidayGutters");
    const layout = measureGutters()!;
    expect(layout.left).toBeUndefined();
    expect(layout.right).toBeUndefined();
  });

  it("measures the left margin from the fixed workspace rail, not the viewport edge", async () => {
    page({ viewport: 1898, column: [449, 1789], rail: 250 });
    const { measureGutters, GUTTER_MIN_WIDTH } = await import("./HolidayGutters");
    const layout = measureGutters()!;
    expect(layout.left!.x).toBeGreaterThan(250);
    expect(layout.left!.width).toBeGreaterThanOrEqual(GUTTER_MIN_WIDTH);
    expect(layout.right).toBeUndefined();
  });
});

describe("Alloy sidebar scene", () => {
  async function mountScene(holiday: unknown) {
    request.mockResolvedValue(state(holiday));
    const { HolidaySidebarScene } = await import("./HolidayGutters");
    await act(async () => root.render(createElement(HolidaySidebarScene)));
    return host.querySelector("[data-holiday-scene]");
  }

  it("is absent when holiday mode is off", async () => {
    expect(await mountScene(null)).toBeNull();
  });

  it("adds fireworks on Celebration Day only", async () => {
    const scene = (await mountScene({ theme: "celebration" }))!;
    expect(scene.getAttribute("aria-hidden")).toBe("true");
    expect(scene.querySelectorAll("svg").length).toBeGreaterThan(1);
    await act(async () => root.unmount());
    root = createRoot(host);
    vi.resetModules();
    const christmas = (await mountScene({ theme: "christmas" }))!;
    expect(christmas.querySelectorAll("svg")).toHaveLength(1);
  });
});
