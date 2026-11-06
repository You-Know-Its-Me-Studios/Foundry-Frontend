// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, StaticRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => { await act(() => root.unmount()); container.remove(); vi.useRealTimers(); });
const start = "/register?app=foundry&next=%2Fshare";
async function render() { await act(() => root.render(createElement(MemoryRouter, {}, createElement(HomeHero, { start })))); }
function button(label: string) { return [...container.querySelectorAll("button")].find(node => node.textContent === label)!; }
it("keeps the usable public first paint identical to the initial client hero", async () => {
  const initial = document.createElement("div");
  initial.innerHTML = renderToStaticMarkup(createElement(StaticRouter, { location: "/" }, createElement(HomeHeroView, { start })));
  await render();
  expect(container.innerHTML).toBe(initial.innerHTML);
  expect(container.querySelector('a[href="/explore"]')).not.toBeNull();
  expect(container.querySelector('figcaption')?.textContent).toContain("Authored example, not member activity");
});
it("runs the authored timer, pauses without losing time and resets when inspecting the original version", async () => {
  await render();
  await act(() => button("Start 5-minute focus").click());
  await act(() => vi.advanceTimersByTime(2300));
  expect(container.querySelector("output")?.textContent).toBe("4:58");
  await act(() => button("Pause focus timer").click());
  await act(() => vi.advanceTimersByTime(10000));
  expect(container.querySelector("output")?.textContent).toBe("4:58");
  await act(() => button("Resume focus timer").click());
  await act(() => vi.advanceTimersByTime(2000));
  expect(container.querySelector("output")?.textContent).toBe("4:56");
  await act(() => button("1 · Original").click());
  expect(container.querySelector("output")?.textContent).toBe("5:00");
  expect(button("Go")).toBeDefined();
  expect(vi.getTimerCount()).toBe(0);
  await act(() => button("Go").click());
  await act(() => root.render(null));
  expect(vi.getTimerCount()).toBe(0);
});
