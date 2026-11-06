// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ resource: {} as any }));
vi.mock("../app/usePageResource", () => ({ usePageResource: () => mocks.resource }));
import { Home } from "./Home";
let root: Root, container: HTMLDivElement;
beforeEach(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; mocks.resource = { data: { items: [] }, loading: false, refresh: vi.fn() }; container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
afterEach(async () => { await act(() => root.unmount()); container.remove(); });
async function render() { await act(() => root.render(createElement(MemoryRouter, {}, createElement(Home)))); }
it("offers an explicitly labeled working example when no member work is published", async () => {
  await render();
  expect(container.textContent).toContain("There is no public member work to show yet");
  expect(container.querySelector("figcaption")?.textContent).toContain("not member activity");
  expect(container.querySelector('a[href="/work-example"]')).not.toBeNull();
  expect(container.querySelector('a[href="/share"]')).not.toBeNull();
});
it("keeps browsing and the working example available when discovery fails", async () => {
  mocks.resource.loading = true; await render();
  expect(container.querySelector('[role="status"]')?.textContent).toContain("Loading work");
  mocks.resource.loading = false; mocks.resource.error = new Error("Work is unavailable."); await render();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("Work is unavailable");
  expect(container.querySelector('a[href="/explore"]')).not.toBeNull();
  await act(() => [...container.querySelectorAll("button")].find(node => node.textContent === "Retry work")!.click());
  expect(mocks.resource.refresh).toHaveBeenCalledOnce();
});
it("shows eligible server results with the creator and demonstration label", async () => {
  mocks.resource.data.items = [{ id: "actual-work", name: "An inspectable timer", tagline: "Five minutes for one task", stage: "prototype", categories: ["developer-tools"], creator: { name: "Owner", handle: "owner" }, demo: true }]; await render();
  expect(container.querySelector('a[href="/work/actual-work"]')).not.toBeNull();
  expect(container.querySelector('.work-tile')?.textContent).toContain("Demonstration");
  expect(container.querySelector('.work-tile')?.textContent).toContain("Owner");
});
