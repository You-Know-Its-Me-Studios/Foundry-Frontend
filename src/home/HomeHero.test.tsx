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

it("renders authentic Foundry hero copy, jump links, and consistent SSR/client markup", async () => {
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
    expect(host.querySelector("h1")?.textContent).toBe(
      "Build, test, and ship indie games and software."
    );
    expect(host.querySelector("h1")?.textContent).toBe(homeCopy.headline);
    expect(host.textContent).toContain(homeCopy.introduction);
    expect(host.querySelector("a.button")?.getAttribute("href")).toBe(start);
    expect(host.querySelector("a.button")?.textContent?.trim()).toContain("Start Building Free");
    expect(host.querySelector(".front-hero-secondary")?.getAttribute("href")).toBe("/glint");
    expect(host.textContent).not.toContain("Watch it get built");
    expect(host.textContent).not.toContain("SHOW ME");
    expect(host.textContent).not.toContain("Iron Chef");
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

it("hides inactive Live & Play, Projects, Testing, Glint, and Alloy sections when empty instead of rendering fake placeholders", async () => {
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
            liveState: { status: "empty" },
            projectRows: [],
            testingState: { status: "empty" },
            glintState: { status: "empty" },
            pulseState: { status: "empty" },
            peopleState: { status: "empty" },
            marketplaceState: { status: "empty" }
          })
        )
      )
    );
    const text = host.textContent || "";
    expect(host.querySelector(".front-hero-stage")).toBeNull();
    expect(host.querySelector(".front-live-card")).toBeNull();
    expect(host.querySelector(".front-proof-strip")).toBeNull();
    expect(host.querySelector(".front-dual-band")).toBeNull();
    expect(host.querySelector(".front-rooms-band")).toBeNull();
    expect(text).not.toContain("Iron Chef");
    expect(text).not.toContain("Watch it get built");
    expect(text).not.toContain("One account, three rooms");
    expect(text).not.toContain("Splits shown up front");
    expect(text).not.toContain("From Alloy Hubs");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("renders real Marketplace and Glint public presentation images with valid snapped image widths", async () => {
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
            start: "/workspace",
            marketplaceState: {
              status: "populated",
              items: [
                {
                  id: "prod-1",
                  title: "UI Pack",
                  priceLabel: "Free",
                  categoryLabel: "Templates & Starter Projects",
                  categoryCode: "TMPL",
                  isFree: true,
                  hasXRay: true,
                  coverMediaId: "media-prod-1",
                  coverMedia: {
                    id: "media-prod-1",
                    ownerId: "u1",
                    name: "cover.png",
                    mime: "image/png",
                    size: 12000,
                    state: "stored",
                    createdAt: "2026-12-01T00:00:00Z",
                    publicPresentation: true,
                    image: {
                      version: "0123456789abcdef0123456789abcdef",
                      width: 1280,
                      height: 800,
                      variants: [
                        { width: 256, height: 160, bytes: 4000 },
                        { width: 512, height: 320, bytes: 9000 },
                        { width: 768, height: 480, bytes: 14000 }
                      ]
                    }
                  }
                }
              ]
            },
            glintState: {
              status: "populated",
              items: [
                {
                  id: "game-1",
                  slug: "voltbreach",
                  title: "VoltBreach",
                  genreLabel: "Arcade",
                  priceLabel: "Free",
                  coverMediaId: "media-game-1",
                  coverMedia: {
                    id: "media-game-1",
                    ownerId: "u1",
                    name: "voltbreach.png",
                    mime: "image/png",
                    size: 18000,
                    state: "stored",
                    createdAt: "2026-12-01T00:00:00Z",
                    publicPresentation: true,
                    image: {
                      version: "abcdef0123456789abcdef0123456789",
                      width: 1280,
                      height: 800,
                      variants: [
                        { width: 256, height: 160, bytes: 4000 },
                        { width: 512, height: 320, bytes: 9000 }
                      ]
                    }
                  }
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
            liveState: {
              status: "populated",
              items: [
                {
                  id: "s-1",
                  slug: "shader-night",
                  title: "Shader Session",
                  projectTitle: "Lumen",
                  status: "live",
                  hostName: "Josh",
                  engine: "Godot",
                  shippedCount: 2,
                  queuedPitchCount: 1
                }
              ]
            }
          })
        )
      )
    );
    const marketImg = host.querySelector(".front-market-cover img");
    expect(marketImg?.getAttribute("src")).toBe(
      "/presentation-images/media-prod-1/0123456789abcdef0123456789abcdef/512.webp"
    );
    const glintImg = host.querySelector(".front-glint-thumb img");
    expect(glintImg?.getAttribute("src")).toBe(
      "/presentation-images/media-game-1/abcdef0123456789abcdef0123456789/512.webp"
    );
    expect(host.textContent).not.toContain("Image unavailable");
    expect(host.textContent).toContain("v0.4.0");
    expect(host.textContent).not.toContain("vv0.4.0");
    // Only the 1 real live session renders — zero fake filler cards.
    expect(host.querySelectorAll(".front-live-card")).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
