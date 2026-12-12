// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";
import { HomeView } from "./HomeView";
import { homeCopy } from "./content";

it("keeps the authored proposition, calm single-focus CTA, and server/client markup consistent", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const start = "/register?app=foundry&next=%2Fprojects%2Fnew";
  const initial = renderToStaticMarkup(
    createElement(MemoryRouter, {}, createElement(HomeHeroView, { start }))
  );
  const host = document.createElement("div"),
    root = createRoot(host);
  document.body.append(host);
  try {
    await act(async () =>
      root.render(createElement(MemoryRouter, {}, createElement(HomeHero, { start })))
    );
    expect(host.querySelector("h1")?.textContent).toBe(homeCopy.headline);
    expect(host.textContent).toContain(homeCopy.introduction);
    expect(host.querySelector("a.button")?.getAttribute("href")).toBe(start);
    expect(host.querySelector("a.button")?.textContent?.trim()).toContain("Start Building Free");
    expect(host.querySelector(".front-hero-secondary")?.textContent?.trim()).toContain(
      "Play Browser Games"
    );
    expect([...host.querySelectorAll(".front-hero-jumps a")].map(a => a.textContent?.trim())).toEqual([
      "Play Games",
      "Playtest & Earn",
      "Marketplace",
      "Projects",
      "ZIP Scanner"
    ]);
    expect(host.querySelectorAll(".front-doorway-card")).toHaveLength(0);
    expect(host.querySelector("canvas,picture")).toBeNull();
    expect(host.textContent).not.toContain("\u2014");

    const server = document.createElement("div");
    server.innerHTML = initial;
    expect(host.querySelector("h1")?.textContent).toBe(server.querySelector("h1")?.textContent);
    expect([...host.querySelectorAll("a")].map(a => a.getAttribute("href"))).toEqual(
      [...server.querySelectorAll("a")].map(a => a.getAttribute("href"))
    );
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("offers resuming a project draft as the sole primary hero action when provided", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div"),
    root = createRoot(host);
  document.body.append(host);
  try {
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(HomeHeroView, {
            start: "/workspace",
            resumeDraft: { id: "draft-1", name: "Starlight" }
          })
        )
      )
    );
    const primary = host.querySelector("a.button");
    expect(primary?.getAttribute("href")).toBe("/projects/draft-1/edit");
    expect(primary?.textContent).toContain("Resume project draft: Starlight");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("renders the 4-pillar proof strip, featured live showcase, dual Recruiting/Testing band, Marketplace split cards, and Glint/Alloy entry cards", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div"),
    root = createRoot(host);
  document.body.append(host);
  try {
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(HomeView, {
            start: "/register?app=foundry",
            hero: createElement(HomeHeroView, { start: "/register?app=foundry" }),
            liveState: {
              status: "populated",
              items: [
                {
                  id: "s-1",
                  slug: "shader-night",
                  title: "Building a WebGL Lighting Engine",
                  projectTitle: "Lumen",
                  status: "live",
                  hostName: "Nadia Cho",
                  engine: "Godot",
                  shippedCount: 4,
                  queuedPitchCount: 3
                }
              ]
            },
            testingState: {
              status: "populated",
              items: [
                {
                  id: "t-1",
                  title: "Boss Rush Demo",
                  versionLabel: "0.4.0",
                  targetLabel: "Glint Playable",
                  bountyLabel: "$15 / Report · 0% Fee",
                  isPaid: true,
                  openSlots: 3,
                  totalSlots: 5,
                  minTierLabel: "Proven+",
                  creatorName: "Josh"
                }
              ]
            },
            marketplaceState: {
              status: "populated",
              items: [
                {
                  id: "m-1",
                  title: "Pixel Lighting Kit",
                  summary: "Clean shader pipeline for 2D lighting.",
                  priceLabel: "$12.00",
                  categoryLabel: "Game Assets",
                  isFree: false,
                  hasXRay: true
                }
              ]
            },
            peopleState: { status: "empty" }
          })
        )
      )
    );
    const text = host.textContent || "";
    expect(text).toContain("0% fee on testing");
    expect(text).toContain("Splits shown up front");
    expect(text).toContain("Every package gets an X-Ray");
    expect(text).toContain("One account across Foundry, Alloy & Glint");
    expect(text).toContain("LIVE NOW");
    expect(text).toContain("Building a WebGL Lighting Engine");
    expect(text).toContain("$15 / Report · 0% Fee");
    expect(text).toContain("Pixel Lighting Kit");
    expect(text).toContain("Up to 97% payout");
    expect(text).toContain("Glint Arcade & Creator Studio");
    expect(text).toContain("Alloy Team Hubs & Pulse");
    expect(text).not.toContain("\u2014");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
