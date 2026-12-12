// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { HomeHero, type DiscoverTopic } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";
import { HomeView } from "./HomeView";
import { homeCopy } from "./content";

it("renders the editorial Discover headline, interactive SHOW ME pills, in-app room links, and consistent SSR/client markup", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const start = "/register?app=foundry";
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
    expect(host.querySelector("h1")?.textContent).toBe("Watch it get built. Play it. Back it.");
    expect(host.querySelector("h1")?.textContent).toBe(homeCopy.headline);
    expect(host.textContent).toContain(homeCopy.introduction);
    expect(host.querySelector("a.button")?.getAttribute("href")).toBe(start);
    expect(host.querySelector("a.button")?.textContent?.trim()).toContain("Start Free");
    expect(host.querySelector(".front-hero-secondary")?.getAttribute("href")).toBe("/glint");
    expect(host.querySelector(".front-hero-tertiary")?.getAttribute("href")).toBe("/live");
    expect(
      [...host.querySelectorAll('.front-topic-bar button[type="button"]')].map(b =>
        b.textContent?.trim()
      )
    ).toEqual(["Everything", "Making", "Watching & playing", "Testing", "Hiring"]);
    expect(host.textContent).not.toContain("Build, test, and ship indie games and software.");
    expect(host.textContent).not.toContain("Four tools. One account. Zero bloat.");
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

it("offers resuming a project draft as the primary hero action when provided", async () => {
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

it("renders the dark live-stage card, 4-column proof strip, Projects/Testing tables, compact Marketplace, Glint/Alloy in-app strips, and filters via SHOW ME pills", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div"),
    root = createRoot(host);
  document.body.append(host);

  function InteractiveHarness() {
    const [topic, setTopic] = useState<DiscoverTopic>("everything");
    return createElement(HomeView, {
      start: "/register?app=foundry",
      activeTopic: topic,
      onSelectTopic: setTopic,
      projectRows: [
        {
          id: "proj-1",
          name: "Tidewater",
          tagline: "Co-op naval logistics sim",
          stageLabel: "Prototype",
          engineLabel: "Godot / Rust",
          termsLabel: "Rev Share · 8h/wk",
          roles: [{ id: "r-1", title: "Shader Artist" }],
          totalOpenRoles: 1
        }
      ],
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
            versionLabel: "v0.4.0",
            targetLabel: "Glint Playable",
            bountyLabel: "$15 / Report",
            isPaid: true,
            openSlots: 2,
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
            categoryCode: "ASST",
            isFree: false,
            hasXRay: true
          }
        ]
      },
      glintState: {
        status: "populated",
        items: [
          {
            id: "g-1",
            slug: "neon-drift",
            title: "Neon Drift",
            genreLabel: "Arcade",
            priceLabel: "Free"
          }
        ]
      },
      pulseState: {
        status: "populated",
        items: [
          {
            id: "p-1",
            authorName: "Nadia Cho",
            authorHandle: "nadia",
            tagLabel: "Shipped",
            excerpt: "Shipped v0.4 WebGL chunk culling pass."
          }
        ]
      },
      peopleState: { status: "empty" }
    });
  }

  try {
    await act(async () =>
      root.render(createElement(MemoryRouter, {}, createElement(InteractiveHarness)))
    );
    const text = host.textContent || "";
    expect(text).toContain("0% fee on testing");
    expect(text).toContain("Splits shown up front");
    expect(text).toContain("Every package gets an X-Ray");
    expect(text).toContain("One account, three rooms");
    expect(text).toContain("Building a WebGL Lighting Engine");
    expect(text).toContain("Tidewater");
    expect(text).toContain("Shader Artist");
    expect(text).toContain("Boss Rush Demo");
    expect(text).toContain("v0.4.0");
    expect(text).not.toContain("vv0.4.0");
    expect(text).toContain("3/5");
    expect(text).toContain("Pixel Lighting Kit");
    expect(text).toContain("X-Ray clear");
    expect(text).toContain("Neon Drift");
    expect(text).toContain("Shipped v0.4 WebGL chunk culling pass.");
    expect(text).not.toContain("Four tools. One account. Zero bloat.");
    expect(text).not.toContain("\u2014");

    // Verify all Alloy and Glint links stay on the single domain (/glint/* and /alloy/*).
    const hrefs = [...host.querySelectorAll("a")].map(a => a.getAttribute("href") || "");
    expect(hrefs).toContain("/glint");
    expect(hrefs).toContain("/glint/games/neon-drift");
    expect(hrefs).toContain("/alloy");
    expect(hrefs).toContain("/alloy/pulse");
    expect(hrefs).toContain("/alloy/posts/p-1");
    expect(hrefs.some(h => h.includes("alloy.joinfoundry.xyz") || h.includes("glint.joinfoundry.xyz"))).toBe(
      false
    );

    // Clicking "Testing" SHOW ME pill filters Discover sections cleanly.
    const testingPill = [...host.querySelectorAll<HTMLButtonElement>(".front-topic-pill")].find(
      btn => btn.textContent?.trim() === "Testing"
    )!;
    await act(async () => testingPill.click());
    expect(testingPill.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector("#front-testing-title")).not.toBeNull();
    expect(host.querySelector("#front-market-heading")).toBeNull();
    expect(host.querySelector("#front-live-play-heading")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
