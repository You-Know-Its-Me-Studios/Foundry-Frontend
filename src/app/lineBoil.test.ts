// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BOIL_RATE, installLineBoil } from "./lineBoil";

let reduce = false;
const listeners = new Set<() => void>();
let stop: (() => void) | undefined;
// A drawing changes on the first animation frame after each interval.
const step = 1000 / BOIL_RATE + 16;
const seeds = () =>
  [...document.querySelectorAll("feTurbulence[data-boil]")].map(node => node.getAttribute("seed"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
  reduce = false;
  listeners.clear();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return reduce;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener)
  }));
  document.body.innerHTML =
    '<svg><filter id="boil"><feTurbulence data-boil seed="1"/></filter><filter id="boil-sm"><feTurbulence data-boil seed="1"/></filter></svg>';
});
afterEach(() => {
  stop?.();
  stop = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("redraws every boiling outline through the three drawings at the loader rate", () => {
  stop = installLineBoil();
  expect(seeds()).toEqual(["1", "1"]);
  vi.advanceTimersByTime(step);
  expect(seeds()).toEqual(["7", "7"]);
  vi.advanceTimersByTime(step);
  expect(seeds()).toEqual(["13", "13"]);
  vi.advanceTimersByTime(step);
  expect(seeds()).toEqual(["1", "1"]);
});

it("keeps the first drawing still when reduced motion is requested", () => {
  reduce = true;
  stop = installLineBoil();
  vi.advanceTimersByTime(2000);
  expect(seeds()).toEqual(["1", "1"]);
});

it("stops on a reduced-motion change and resets to the first drawing", () => {
  stop = installLineBoil();
  vi.advanceTimersByTime(step);
  expect(seeds()).toEqual(["7", "7"]);
  reduce = true;
  listeners.forEach(listener => listener());
  expect(seeds()).toEqual(["1", "1"]);
  vi.advanceTimersByTime(2000);
  expect(seeds()).toEqual(["1", "1"]);
});

it("holds the drawing while the page scrolls", () => {
  stop = installLineBoil();
  vi.advanceTimersByTime(step);
  expect(seeds()).toEqual(["7", "7"]);
  for (let elapsed = 0; elapsed < 600; elapsed += 50) {
    document.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(50);
  }
  expect(seeds()).toEqual(["7", "7"]);
  vi.advanceTimersByTime(150 + 32);
  expect(seeds()).toEqual(["13", "13"]);
});
