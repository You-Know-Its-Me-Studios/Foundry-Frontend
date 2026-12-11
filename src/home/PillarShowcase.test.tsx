// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { PillarShowcase } from "./PillarShowcase";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root, host: HTMLDivElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const tabButtons = () =>
  Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

const tabByLabel = (label: string) =>
  tabButtons().find(btn => btn.textContent?.trim() === label)!;

it("renders 4 accessible tabs and displays one calm pillar with a purely visual preview frame at a time", async () => {
  await act(async () =>
    root.render(createElement(MemoryRouter, {}, createElement(PillarShowcase)))
  );

  expect(tabButtons().map(btn => btn.textContent?.trim())).toEqual([
    "Browser Games",
    "Playtesting",
    "Marketplace",
    "Team Hubs"
  ]);
  expect(tabByLabel("Browser Games").getAttribute("aria-selected")).toBe("true");
  expect(host.querySelector(".front-pillar-copy h3")?.textContent).toContain(
    "HTML5 and WebGL games"
  );
  expect(host.querySelector(".pillar-action-secondary")?.textContent?.trim()).toBe(
    "Creator Studio"
  );
  expect(host.querySelectorAll(".pillar-frame button, .pillar-frame a, .pillar-frame input")).toHaveLength(
    0
  );
  expect(host.textContent).not.toContain("\u2014");

  await act(async () => tabByLabel("Playtesting").click());
  expect(tabByLabel("Playtesting").getAttribute("aria-selected")).toBe("true");
  expect(tabByLabel("Browser Games").getAttribute("aria-selected")).toBe("false");
  expect(host.querySelector('.pillar-actions a[href="/testing"]')).not.toBeNull();
  expect(host.querySelector(".pillar-frame")?.textContent).toContain("$0.00 (0%)");
  expect(host.querySelector(".pillar-frame")?.textContent).toContain("Direct Stripe");

  await act(async () => tabByLabel("Marketplace").click());
  expect(host.querySelector('.pillar-actions a[href="/marketplace"]')).not.toBeNull();
  expect(host.querySelector('.pillar-actions a[href="/learning/courses"]')).not.toBeNull();
  expect(host.querySelector(".pillar-frame")?.textContent).toContain("Package X-Ray Passed");
  expect(host.querySelector(".pillar-frame")?.textContent).toContain("Up to 97%");

  await act(async () => tabByLabel("Team Hubs").click());
  expect(host.querySelector(".front-pillar-copy")?.textContent).toContain(
    "$0 per collaborator seat"
  );
  expect(host.querySelector(".pillar-frame")?.textContent).toContain("In Review");
  expect(host.querySelectorAll(".pillar-frame button, .pillar-frame a, .pillar-frame input")).toHaveLength(
    0
  );
  expect(host.textContent).not.toContain("\u2014");
});

it("supports keyboard navigation across the 4 pillar tabs", async () => {
  await act(async () =>
    root.render(createElement(MemoryRouter, {}, createElement(PillarShowcase)))
  );

  await act(async () => {
    tabByLabel("Browser Games").dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })
    );
  });
  expect(tabByLabel("Playtesting").getAttribute("aria-selected")).toBe("true");

  await act(async () => {
    tabByLabel("Playtesting").dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", bubbles: true })
    );
  });
  expect(tabByLabel("Team Hubs").getAttribute("aria-selected")).toBe("true");

  await act(async () => {
    tabByLabel("Team Hubs").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Home", bubbles: true })
    );
  });
  expect(tabByLabel("Browser Games").getAttribute("aria-selected")).toBe("true");
});
