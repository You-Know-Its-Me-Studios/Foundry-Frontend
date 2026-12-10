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

const tabButton = (name: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
    btn => btn.textContent?.trim() === name
  )!;

it("renders authentic Alloy chrome and Pulse feed with Proofline, Package X-Ray, Glint, and zero slop copy", async () => {
  await act(async () => root.render(<AlloyShowcase compact />));

  // Real Alloy views in left navigation spine + Kestrel Engine Hub (Amity AI stays out of Alloy's sidebar)
  const tabs = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]')).map(btn =>
    btn.textContent?.trim()
  );
  expect(tabs).toEqual(["Pulse", "Workbench", "Board"]);
  expect(tabButton("Pulse").getAttribute("aria-selected")).toBe("true");
  expect(host.textContent).toContain("HUBS");
  expect(host.textContent).toContain("Kestrel Engine");
  expect(host.textContent).toContain("Jump to...");
  expect(host.textContent).not.toContain("Amity AI");

  // Restored trust marks & embedded Marketplace + Glint cards on Pulse
  expect(host.querySelectorAll(".proofline-mark").length).toBeGreaterThanOrEqual(2);
  expect(host.querySelector(".xray-badge")).not.toBeNull();
  const glintLink = host.querySelector<HTMLAnchorElement>(".alloy-showcase-glint-link")!;
  expect(glintLink.textContent).toContain("Play on Glint");
  expect(glintLink.getAttribute("target")).toBeNull();

  // Same-tab Open Alloy link in quiet bottom chrome
  const openAlloy = host.querySelector<HTMLAnchorElement>(".alloy-showcase-open")!;
  expect(openAlloy.textContent).toContain("Open Alloy");
  expect(openAlloy.getAttribute("target")).toBeNull();

  // Zero old Starfall mock or patronizing AI-slop copy or em dashes
  const text = host.textContent || "";
  expect(text).not.toContain("Starfall Protocol");
  expect(text).not.toContain("Boss Arena Lighting");
  expect(text).not.toContain("Interactive preview");
  expect(text).not.toContain("Zero sign-in required");
  expect(text).not.toContain("Drag slider");
  expect(text).not.toContain("Click any card");
  expect(text).not.toContain("Try /amity");
  expect(text).not.toContain("\u2014");

  // Zero-vanity Pulse actions: Fork (no counter) and private Save toggle; zero Like or Repost buttons
  expect(host.querySelector('button[aria-label*="Like post"], button[aria-label*="Repost post"]')).toBeNull();
  const forkLink = host.querySelector<HTMLAnchorElement>('a[aria-label*="Fork post by Nadia Cho"]')!;
  expect(forkLink.textContent?.trim()).toBe("Fork");

  const bookmarkBtn = host.querySelector<HTMLButtonElement>('button[aria-label*="Bookmark post by Nadia Cho"]')!;
  expect(bookmarkBtn.textContent?.trim()).toBe("Save");
  await act(async () => bookmarkBtn.click());
  expect(bookmarkBtn.textContent?.trim()).toBe("Saved");
  expect(bookmarkBtn.getAttribute("aria-pressed")).toBe("true");

  // Filter Pulse feed to Shipped posts only
  const shippedFilter = Array.from(host.querySelectorAll<HTMLButtonElement>(".alloy-showcase-pills button")).find(
    btn => btn.textContent?.trim() === "Shipped"
  )!;
  await act(async () => shippedFilter.click());
  expect(host.textContent).toContain("Kestrel Tilemap Baker v1.4");
  expect(host.textContent).not.toContain("Lanternfall Co-op Test");
});

it("syncs Workbench approval, Board MCP scope locks, and Session Capsules", async () => {
  await act(async () => root.render(<AlloyShowcase />));

  // Switch to Workbench via left Alloy spine
  await act(async () => tabButton("Workbench").click());
  expect(host.textContent).toContain("Lanternfall HUD & Tile Lighting");
  expect(host.textContent).toContain("Pin #1");
  expect(host.querySelector<HTMLInputElement>('input[type="range"]')?.value).toBe("46");

  // Switch comparison mode to Onion Skin
  const onionBtn = Array.from(host.querySelectorAll<HTMLButtonElement>(".alloy-showcase-segmented button")).find(
    btn => btn.textContent?.trim() === "Onion Skin"
  )!;
  await act(async () => onionBtn.click());
  expect(onionBtn.getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector<HTMLInputElement>('input[aria-label*="onion skin opacity"]')?.value).toBe("45");

  // Click spatial review Pin #2
  const pin2 = host.querySelector<HTMLButtonElement>('button[aria-label*="Review pin 2"]')!;
  await act(async () => pin2.click());
  expect(host.textContent).toContain("Pin #2");
  expect(host.textContent).toContain("Nadia Cho");

  // Approve v4 in Workbench -> syncs KEST-18 to Done on Board
  const approveBtn = host.querySelector<HTMLButtonElement>(".alloy-showcase-approve")!;
  expect(approveBtn.textContent).toContain("Approve v4");
  await act(async () => approveBtn.click());
  expect(approveBtn.textContent).toContain("v4 Approved");

  // Switch to Board: 2/4 done, MCP file scope locks visible, Session Capsule opens cleanly
  await act(async () => tabButton("Board").click());
  expect(host.textContent).toContain("2/4 done");
  expect(host.textContent).toContain("src/net/lobby.ts");
  expect(host.textContent).toContain("Claude Code");
  expect(host.textContent).toContain("src/gfx/chunks.ts");

  const capsuleBtn = host.querySelector<HTMLButtonElement>(".alloy-showcase-capsule-btn")!;
  await act(async () => capsuleBtn.click());
  expect(host.textContent).toContain("vitest 48/48 passed");

  // Advance KEST-21 from In Progress -> In Review -> Done to release its MCP lock
  const lobbyCard = () =>
    host.querySelector<HTMLButtonElement>('button[aria-label*="KEST-21"]')!;
  await act(async () => lobbyCard().click());
  await act(async () => lobbyCard().click());
  expect(host.textContent).toContain("3/4 done");
  expect(host.textContent).not.toContain("src/net/lobby.ts");
  expect(host.textContent).toContain("src/gfx/chunks.ts");
});
