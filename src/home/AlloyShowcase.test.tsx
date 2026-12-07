// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AlloyShowcase } from "./AlloyShowcase";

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

it("lets visitors switch across Workbench, Board, Room + /amity, and Pulse with synced state", async () => {
  await act(async () => root.render(<AlloyShowcase compact />));

  // Starts on Workbench with Pin #1 selected and v2/v3 wipe compare slider
  expect(host.textContent).toContain("Boss Arena Lighting");
  expect(host.textContent).toContain("Pin #1");
  expect(host.querySelector<HTMLInputElement>('input[type="range"]')?.value).toBe("48");

  // Selecting Pin #2 updates the anchored review note
  const pin2 = host.querySelector<HTMLButtonElement>('button[aria-label*="pin 2"]')!;
  await act(async () => pin2.click());
  expect(host.textContent).toContain("Pin #2");
  expect(host.textContent).toContain("Devon");

  // Accepting v3 in Workbench moves the linked task to Done on the Board tab
  const acceptButton = Array.from(host.querySelectorAll("button")).find(btn =>
    btn.textContent?.includes("Accept v3")
  )!;
  await act(async () => acceptButton.click());
  expect(acceptButton.textContent).toContain("v3 Accepted");

  const tabButton = (name: string) =>
    Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      btn => btn.textContent?.trim() === name
    )!;

  expect(tabButton("Compare Builds")?.getAttribute("aria-selected")).toBe("true");
  const openAlloy = host.querySelector<HTMLAnchorElement>(".alloy-showcase-foot a")!;
  expect(openAlloy.textContent).toContain("Open Alloy");
  expect(openAlloy.getAttribute("target")).toBeNull();

  await act(async () => tabButton("Kanban").click());
  expect(host.textContent).toContain("2/4 done");

  // Room tab lets visitors run /amity and jump straight back to Workbench
  await act(async () => tabButton("Ask /amity").click());
  expect(host.textContent).toContain("#ship-checklist");
  const amityButton = Array.from(host.querySelectorAll("button")).find(btn =>
    btn.textContent?.includes("Try /amity")
  )!;
  await act(async () => amityButton.click());
  expect(host.textContent).toContain("Sprint blockers:");

  // Pulse tab lets visitors toggle likes and includes a direct same-tab Glint link
  await act(async () => tabButton("Pulse & Glint").click());
  expect(host.textContent).toContain("Pulse Feed");
  expect(host.querySelector<HTMLAnchorElement>(".alloy-showcase-glint-chip")?.getAttribute("target")).toBeNull();
  const likeButton = host.querySelector<HTMLButtonElement>(".alloy-showcase-like")!;
  expect(likeButton.textContent).toContain("24");
  await act(async () => likeButton.click());
  expect(likeButton.textContent).toContain("25");
});
