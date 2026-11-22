// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const content = vi.hoisted(() => {
  const item = (stage: string, n: number) => ({ id: `${stage}-${n}`, stage, title: `${stage} ${n}`, summary: `Summary ${n}`, area: "Alloy", ...(stage === "shipped" ? { date: "2026-11-21" } : {}) });
  const roadmap = [...Array.from({ length: 2 }, (_, n) => item("building", n + 1)), ...Array.from({ length: 11 }, (_, n) => item("shipped", n + 1))];
  return {
    ROADMAP_TITLE: "Roadmap",
    ROADMAP_INTRO: "Intro",
    ROADMAP_STAGES: ["building", "shipped", "ideas"],
    roadmapStageLabels: { building: "In Progress", shipped: "Shipped", ideas: "Ideas" },
    roadmapItems: (stage: string) => roadmap.filter(row => row.stage === stage)
  };
});
vi.mock("../content/roadmap", () => content);

import { Roadmap } from "./Roadmap";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const show = (path = "/roadmap") => act(async () => root.render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Roadmap))));
const titles = () => [...host.querySelectorAll(".roadmap-item h3")].map(heading => heading.textContent);
const button = (name: string) => [...host.querySelectorAll("button")].find(item => item.textContent === name)!;

it("opens on the few most important items of each stage, not the whole list", async () => {
  await show();
  expect([...host.querySelectorAll(".roadmap-panel h2")].map(heading => heading.textContent)).toEqual(["In Progress", "Shipped", "Ideas"]);
  expect(titles()).toEqual(["building 1", "building 2", "shipped 1", "shipped 2", "shipped 3"]);
  expect(host.querySelector(".roadmap-panel:last-child")?.textContent).toContain("No ideas are listed yet.");
  // Only a stage with more than fits offers the rest.
  expect(button("See All 11 Shipped")).toBeTruthy();
  expect(button("See All 2 In Progress")).toBeUndefined();
});

it("opens a stage's full list from the first screen and adds more on request", async () => {
  await show();
  await act(async () => button("See All 11 Shipped").click());
  expect(host.querySelector("#roadmap-view-title")?.textContent).toBe("Shipped");
  expect(titles()).toHaveLength(8);
  expect(button("Shipped (11)").getAttribute("aria-pressed")).toBe("true");
  await act(async () => button("Show More").click());
  expect(titles()).toHaveLength(11);
  expect(button("Show More")).toBeUndefined();
  await act(async () => button("Overview").click());
  expect(host.querySelectorAll(".roadmap-panel")).toHaveLength(3);
});

it("opens directly on a stage named in the address and ignores an unknown one", async () => {
  await show("/roadmap?view=ideas");
  expect(host.querySelector("#roadmap-view-title")?.textContent).toBe("Ideas");
  expect(host.textContent).toContain("No ideas are listed yet.");
  await act(async () => root.unmount());
  root = createRoot(host);
  await show("/roadmap?view=nothing");
  expect(host.querySelectorAll(".roadmap-panel")).toHaveLength(3);
});
