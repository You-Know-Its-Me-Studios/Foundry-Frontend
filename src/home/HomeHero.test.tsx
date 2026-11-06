// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, StaticRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  create: vi.fn(),
  dispose: vi.fn(),
  host: undefined as HTMLDivElement | undefined,
  options: undefined as any,
}));
vi.mock("./metrics", async (original) => ({
  ...(await original<typeof import("./metrics")>()),
  usePublicMetrics: () => ({ data: undefined, error: false, visible: false }),
}));
vi.mock("./vortex/renderer", () => ({
  createVortex: (host: HTMLDivElement, options: any) => {
    mocks.create();
    mocks.host = host;
    mocks.options = options;
    options.ready();
    return { select: mocks.select, dispose: mocks.dispose };
  },
}));

let root: Root,
  container: HTMLDivElement,
  intersect: IntersectionObserverCallback;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersect = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.select.mockClear();
  mocks.create.mockClear();
  mocks.dispose.mockClear();
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const start = "/register?app=foundry&next=%2Fprojects%2Fnew";
async function render() {
  await act(() =>
    root.render(
      createElement(MemoryRouter, {}, createElement(HomeHero, { start })),
    ),
  );
}

function comparableMarkup(element: Element) {
  const clone = element.cloneNode(true) as Element;
  // React DOM sets image sources last; HTML attribute order has no presentation meaning.
  for (const node of [clone, ...clone.querySelectorAll("*")]) {
    // DOM CSS serialization adds spaces/semicolons to the same SSR declarations.
    if (node instanceof HTMLElement && node.hasAttribute("style"))
      node.setAttribute("style", node.style.cssText);
    const attributes = [...node.attributes].sort((left, right) =>
      left.name.localeCompare(right.name),
    );
    for (const attribute of attributes) node.removeAttribute(attribute.name);
    for (const attribute of attributes)
      node.setAttribute(attribute.name, attribute.value);
  }
  return clone.outerHTML;
}

it("uses the same styled hero before and after the application starts", async () => {
  const initial = document.createElement("div");
  initial.innerHTML = renderToStaticMarkup(
    createElement(
      StaticRouter,
      { location: "/" },
      createElement(HomeHeroView, { start }),
    ),
  );
  await render();
  const prefix = container
    .querySelector(".foundry-stage")!
    .id.replace(/-idea$/, "");
  const clientHero = comparableMarkup(
    container.querySelector(".foundry-home-hero")!,
  ).replaceAll(prefix, "foundry-hero");
  expect(clientHero).toBe(
    comparableMarkup(initial.querySelector(".foundry-home-hero")!),
  );
});

it("keeps stage keyboard navigation, focus and the animation surface connected", async () => {
  await render();
  const surface = container.querySelector(".foundry-vortex");
  const controls =
    container.querySelectorAll<HTMLButtonElement>(".foundry-stage");
  await act(() => {
    controls[0].focus();
    controls[0].dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
  });
  expect(document.activeElement).toBe(controls[1]);
  expect(controls[1].getAttribute("aria-pressed")).toBe("true");
  expect(
    container.querySelector(".foundry-stage-example h2")?.textContent,
  ).toBe("The Right Skill, at the Right Moment");
  await act(async () => {
    intersect(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    await vi.dynamicImportSettled();
  });
  expect(mocks.host).toBe(surface);
  expect(mocks.options.connectors).toHaveLength(4);
  expect(
    mocks.options.connectors.every((node: HTMLElement) => node.isConnected),
  ).toBe(true);
  expect(mocks.select).toHaveBeenLastCalledWith(1);
  expect(
    container.querySelector(".foundry-home-hero")?.getAttribute("data-visual"),
  ).toBe("live");
  await act(() => root.render(null));
  expect(mocks.dispose).toHaveBeenCalledOnce();
});

it("keeps one renderer and its ready state through ordinary updates and repeated intersection notifications", async () => {
  await render();
  await act(async () => {
    intersect(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    await vi.dynamicImportSettled();
  });
  await act(() =>
    root.render(
      createElement(
        MemoryRouter,
        {},
        createElement(HomeHero, { start: "/projects/new" }),
      ),
    ),
  );
  await act(() => {
    container.querySelectorAll<HTMLButtonElement>(".foundry-stage")[2].click();
    intersect(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
  });
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.dispose).not.toHaveBeenCalled();
  expect(
    container.querySelector(".foundry-home-hero")?.getAttribute("data-visual"),
  ).toBe("live");
});
