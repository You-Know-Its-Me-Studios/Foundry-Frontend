// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const content = vi.hoisted(() => {
  const item = (stage: string, n: number, date?: string) => ({ id: `${stage}-${n}`, stage, title: `${stage} ${n}`, summary: `Summary ${n}`, area: `Area ${n}`, ...(date ? { date } : {}) });
  const roadmap = [
    item("building", 1, "2026-11-27"),
    ...Array.from({ length: 4 }, (_, n) => item("shipped", n + 1, "2026-11-21")),
    ...Array.from({ length: 4 }, (_, n) => item("shipped", n + 5, "2026-11-10"))
  ];
  return {
    ROADMAP_TITLE: "Roadmap",
    ROADMAP_INTRO: "Intro",
    roadmapItems: (stage: string) => roadmap.filter(row => row.stage === stage)
  };
});
const state = vi.hoisted(() => ({ person: null as null | { id: string }, run: vi.fn(async (task: () => Promise<unknown>) => task()) }));
const api = vi.hoisted(() => ({ request: vi.fn(async () => ({ id: "feedback-1" })) }));
vi.mock("../content/roadmap", () => content);
vi.mock("../services/api", async importOriginal => ({ ...(await importOriginal<object>()), request: api.request }));
vi.mock("../app/state", () => ({
  usePerson: () => state.person,
  useTask: () => ({ pending: false, error: undefined, run: state.run, clearError: () => undefined })
}));

import { Roadmap } from "./Roadmap";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  state.person = null;
  api.request.mockClear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const show = () => act(async () => root.render(createElement(MemoryRouter, { initialEntries: ["/roadmap"] }, createElement(Roadmap))));
const shippedTitles = () => [...host.querySelectorAll(".roadmap-updates h3")].map(heading => heading.textContent);
const button = (text: string) => [...host.querySelectorAll("button")].find(item => item.textContent?.startsWith(text));

it("shows what is in development with its target date, then Today, then the latest shipped updates", async () => {
  await show();
  const rows = [...host.querySelectorAll(".roadmap-row")];
  expect(rows[0].textContent).toContain("Nov 27, 2026");
  expect(rows[0].textContent).toContain("Target date");
  expect(rows[0].querySelector(".roadmap-stage")?.textContent).toBe("In Development");
  expect(rows[0].querySelector("h2")?.textContent).toBe("building 1");
  expect(rows[1].querySelector(".roadmap-today")?.textContent).toBe("Today");
  expect(rows[2].textContent).toContain("Nov 21, 2026");
  expect(rows[2].querySelector(".roadmap-group-title")?.textContent).toBe("Shipped");
  expect(shippedTitles()).toEqual(["shipped 1", "shipped 2", "shipped 3"]);
  expect(rows[2].textContent).toContain("Area 1");
});

it("opens every shipped update, grouped by the day it shipped, and closes again", async () => {
  await show();
  await act(async () => button("View All 8 Updates")!.click());
  expect(shippedTitles()).toHaveLength(8);
  const days = [...host.querySelectorAll(".roadmap-row .roadmap-when strong")].map(day => day.textContent);
  expect(days).toContain("Nov 10, 2026");
  expect(host.querySelectorAll(".roadmap-group-title")).toHaveLength(1);
  await act(async () => button("Show Fewer Updates")!.click());
  expect(shippedTitles()).toHaveLength(3);
});

it("asks a signed-out visitor to sign in before suggesting an idea", async () => {
  await show();
  expect(host.querySelector(".roadmap-suggest textarea")).toBeNull();
  expect(host.querySelector(".roadmap-suggest a")?.getAttribute("href")).toBe("/sign-in?next=%2Froadmap");
});

it("sends a member's suggestion through the feedback route and clears the field", async () => {
  state.person = { id: "person-1" };
  await show();
  const field = host.querySelector<HTMLTextAreaElement>(".roadmap-suggest textarea")!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  await act(async () => {
    setValue.call(field, "  Let me pin a Room  ");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button("Send Suggestion")!.click());
  expect(api.request).toHaveBeenCalledWith("/feedback", "POST", { body: "Let me pin a Room", route: "/roadmap", workflow: "roadmap-suggestion" });
  expect(field.value).toBe("");
});
