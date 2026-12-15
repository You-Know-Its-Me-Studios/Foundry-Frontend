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

it("renders concise editorial Discover hero copy and consistent SSR/client markup", async () => {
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
    expect(host.querySelector("h1")?.textContent).toBe("Games, tools, and dev projects.");
    expect(host.querySelector("h1")?.textContent).toBe(homeCopy.headline);
    expect(host.querySelector(".front-hero-kicker")).toBeNull();
    expect(host.querySelector(".front-standfirst")).toBeNull();
    expect(host.querySelector("a.button")?.getAttribute("href")).toBe(start);
    expect(host.querySelector("a.button")?.textContent?.trim()).toContain("Create Account");
    expect(host.querySelector(".front-hero-secondary")?.getAttribute("href")).toBe("/glint");
    expect(host.querySelector(".front-hero-secondary")?.textContent?.trim()).toContain(
      "Glint Arcade"
    );
    expect(host.querySelector(".front-hero-jumps")).toBeNull();
    expect(host.textContent).not.toContain("built in the open");
    expect(host.textContent).not.toContain("0%-fee");
    expect(host.textContent).not.toContain("Build, test, and ship");
    expect(host.textContent).not.toContain("Free to start");
    expect(host.textContent).not.toContain("Jump straight in");
    expect(host.textContent).not.toContain("Watch it get built");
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
    expect(primary?.textContent).toContain("Resume draft: Starlight");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("hides inactive Live, Projects, UX Testing, Glint, Alloy Pulse, and People sections when empty", async () => {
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
            peopleState: { status: "empty" },
            marketplaceState: { status: "empty" }
          })
        )
      )
    );
    const text = host.textContent || "";
    expect(host.querySelector(".front-hero-stage")).toBeNull();
    expect(host.querySelector(".front-live-card")).toBeNull();
    expect(host.querySelector(".front-dual-band")).toBeNull();
    expect(host.querySelector(".front-glint-band")).toBeNull();
    expect(host.querySelector(".front-pulse-band")).toBeNull();
    expect(host.querySelector(".front-people")).toBeNull();
    expect(host.querySelector(".front-room-panel")).toBeNull();
    expect(host.querySelector(".front-rooms-strip")).toBeNull();
    expect(host.querySelector(".front-tools-grid")).toBeNull();
    expect(host.querySelectorAll(".front-utility-bar a")).toHaveLength(5);
    expect(host.querySelectorAll(".front-show-me .front-filter-pill").length).toBeGreaterThanOrEqual(2);
    expect(text).not.toContain("Iron Chef");
    expect(text).not.toContain("Watch it get built");
    expect(text).not.toContain("Free tools, no account required");
    expect(text).not.toContain("\u2014");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("renders clean Marketplace cards and an unboxed Glint Arcade band with valid snapped cover widths", async () => {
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
                  categoryLabel: "Templates",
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
                },
                {
                  id: "prod-2",
                  title: "Pixel Shader Set",
                  priceLabel: "$12.00",
                  categoryLabel: "Tools",
                  categoryCode: "TOOL",
                  isFree: false,
                  hasXRay: true
                },
                {
                  id: "prod-3",
                  title: "Dialogue Graph Editor",
                  priceLabel: "Free",
                  categoryLabel: "Plugins",
                  categoryCode: "PLUG",
                  isFree: true,
                  hasXRay: true,
                  coverMediaId: "media-prod-3",
                  coverMedia: {
                    id: "media-prod-3",
                    ownerId: "u1",
                    name: "dialogue.png",
                    mime: "image/png",
                    size: 11000,
                    state: "stored",
                    createdAt: "2026-12-01T00:00:00Z",
                    publicPresentation: true,
                    image: {
                      version: "fedcba9876543210fedcba9876543210",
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
                  minTierLabel: "Trusted",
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
    // prod-1 is promoted to the Featured Spotlight and deduplicated out of the Marketplace grid below
    const spotlightImg = host.querySelector(".front-spotlight-thumb img");
    expect(spotlightImg?.getAttribute("src")).toBe(
      "/presentation-images/media-prod-1/0123456789abcdef0123456789abcdef/512.webp"
    );
    const marketImg = host.querySelector(".front-market-cover img");
    expect(marketImg?.getAttribute("src")).toBe(
      "/presentation-images/media-prod-3/fedcba9876543210fedcba9876543210/512.webp"
    );
    const marketCards = [...host.querySelectorAll(".front-market-card")];
    expect(marketCards).toHaveLength(2);
    expect(marketCards.map(c => c.textContent)).not.toContain("UI Pack");
    expect(
      marketCards[0].querySelector('.xray-badge[aria-label="Package X-Ray inspected"] .xray-icon')
    ).not.toBeNull();
    expect(marketCards[0].textContent).toContain("$12.00");
    expect(marketCards[0].textContent).toContain("View");
    expect(marketCards[0].textContent).not.toContain("Up to 97% to creator");
    expect(marketCards[1].textContent).toContain("Free");
    expect(marketCards[1].textContent).toContain("View");
    expect(marketCards[1].textContent).not.toContain("$0 platform fee");

    const glintBand = host.querySelector(".front-glint-band");
    expect(glintBand?.getAttribute("data-surface")).toBe("glint");
    expect(host.querySelector(".front-room-panel")).toBeNull();
    expect(glintBand?.querySelector(".front-glint-feature")).not.toBeNull();
    const glintImg = host.querySelector(".front-glint-thumb img");
    expect(glintImg?.getAttribute("src")).toBe(
      "/presentation-images/media-game-1/abcdef0123456789abcdef0123456789/512.webp"
    );
    expect(host.querySelector(".front-glint-play")?.textContent).toContain("Play");

    expect(host.textContent).not.toContain("Image unavailable");
    expect(host.textContent).toContain("v0.4.0");
    expect(host.textContent).not.toContain("vv0.4.0");
    expect(host.querySelectorAll(".front-live-card")).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("promotes a lone Glint game into the hero spotlight without duplicating a sparse 1-card row underneath", async () => {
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
            liveState: { status: "empty" },
            glintState: {
              status: "populated",
              items: [
                {
                  id: "game-1",
                  slug: "voltbreach",
                  title: "VoltBreach",
                  genreLabel: "Arcade",
                  priceLabel: "Free"
                }
              ]
            },
            marketplaceState: { status: "empty" }
          })
        )
      )
    );
    const stage = host.querySelector('.front-hero-stage[data-surface="glint"]');
    expect(stage).not.toBeNull();
    expect(stage?.textContent).toContain("VoltBreach");
    expect(stage?.textContent).toContain("Play");
    // Under Everything, avoid duplicating the single featured game in an awkward 1-of-4 row right underneath.
    expect(host.querySelector(".front-glint-band")).toBeNull();

    // Selecting Glint Arcade in SHOW ME focuses directly on the horizontal Glint feature view.
    const arcadeBtn = [...host.querySelectorAll<HTMLButtonElement>(".front-filter-pill")].find(
      btn => btn.textContent?.includes("Glint Arcade")
    );
    expect(arcadeBtn).toBeDefined();
    await act(async () => arcadeBtn!.click());
    expect(host.querySelector(".front-glint-band .front-glint-feature")).not.toBeNull();
    expect(host.querySelector(".front-market-band")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("renders personalized For You controls, compact Pick up where you left off strip, strict deduplication, Courses, and Active Creators", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div"),
    root = createRoot(host);
  document.body.append(host);
  let selectedMode = "";
  try {
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(HomeView, {
            start: "/workspace",
            discoverMode: "personalized",
            canPersonalize: true,
            onSelectMode: mode => {
              selectedMode = mode;
            },
            signals: {
              topCategories: ["Templates"],
              topGenres: ["Arcade"],
              followedCount: 2,
              purchaseCount: 3,
              playCount: 1,
              savedCount: 1,
              testClaimCount: 0
            },
            sectionOrder: ["marketplace", "courses", "creators", "glint"],
            resumeItems: [
              {
                kind: "glint",
                id: "game-1",
                title: "VoltBreach",
                subtitle: "Arcade",
                ctaLabel: "Play",
                to: "/glint/games/voltbreach"
              }
            ],
            glintMeta: {
              openRoomCount: 2,
              activeJam: {
                slug: "weekend-jam",
                title: "Weekend Jam",
                theme: "One Button",
                phase: "live"
              }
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
                  loadsFast: true
                }
              ]
            },
            coursesState: {
              status: "populated",
              items: [
                {
                  id: "course-1",
                  title: "Shader Fundamentals",
                  summary: "Write crisp WebGL shaders.",
                  difficulty: "Intermediate",
                  priceLabel: "Free",
                  instructorName: "Maya UI"
                }
              ]
            },
            marketplaceState: {
              status: "populated",
              items: [
                {
                  id: "prod-1",
                  title: "Admin RBAC UI Pack",
                  priceLabel: "$19",
                  categoryLabel: "Templates"
                },
                {
                  id: "prod-2",
                  title: "Retro Synth SFX Pack",
                  priceLabel: "Free",
                  categoryLabel: "Audio"
                }
              ]
            },
            creatorsState: {
              status: "populated",
              items: [
                {
                  id: "c-1",
                  name: "Maya UI",
                  handle: "mayaui",
                  headline: "Design systems & SaaS UI packs",
                  disciplines: ["Design"],
                  productCount: 4,
                  gameCount: 1,
                  projectCount: 0,
                  courseCount: 1,
                  following: true
                }
              ]
            }
          })
        )
      )
    );
    expect(host.querySelector(".front-personalize-bar")?.textContent).toContain("For You");
    expect(host.querySelector(".front-personalize-bar")?.textContent).toContain("All Latest");
    expect(host.querySelector(".front-signal-chips")?.textContent).toContain("Templates");
    expect(host.querySelector(".front-signal-chips")?.textContent).toContain("Arcade");

    // VoltBreach renders ONCE in the compact "Pick up where you left off" strip, NOT in Spotlight or Glint band
    const continueStrip = host.querySelector(".front-continue-strip");
    expect(continueStrip?.textContent).toContain("Pick up where you left off");
    expect(continueStrip?.textContent).toContain("VoltBreach");
    expect(host.querySelector(".front-hero-stage")?.textContent).toContain("Admin RBAC UI Pack");
    expect(host.querySelector(".front-hero-stage")?.textContent).not.toContain("VoltBreach");
    // Glint band renders ONLY the active Rooms + Jam ticker with ZERO giant duplicate VoltBreach card
    expect(host.querySelector(".front-glint-ticker")?.textContent).toContain("2 public lobbies open");
    expect(host.querySelector(".front-glint-ticker")?.textContent).toContain("Weekend Jam");
    expect(host.querySelector(".front-glint-band .front-glint-feature")).toBeNull();
    expect(host.querySelector(".front-glint-band .front-glint-grid")).toBeNull();
    // Marketplace band deduplicates the Spotlight item (prod-1) so only fresh prod-2 appears
    expect(host.querySelector(".front-market-band")?.textContent).toContain("Retro Synth SFX Pack");
    expect(host.querySelector(".front-market-band")?.textContent).not.toContain("Admin RBAC UI Pack");

    // Verify dynamic section ordering: Marketplace -> Courses -> Creators -> Glint (ticker-only)
    const bandHeadings = [...host.querySelectorAll(".front-band h2")].map(el => el.textContent);
    expect(bandHeadings).toEqual([
      "Marketplace For You",
      "Courses",
      "Creators to Watch",
      "Glint Arcade"
    ]);
    expect(host.querySelector(".front-creators-grid")?.textContent).toContain("4 listings · 1 game · 1 course");

    const allLatestBtn = [...host.querySelectorAll<HTMLButtonElement>(".front-mode-btn")].find(
      b => b.textContent === "All Latest"
    );
    await act(async () => allLatestBtn!.click());
    expect(selectedMode).toBe("preview");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it("never hijacks Discover with a live spotlight and deduplicates items cleanly across Everything and filtered tabs", async () => {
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
            discoverSpotlight: {
              kind: "live",
              id: "stream-1",
              title: "Rustbelt Drift Day 4",
              subtitle: "Rustbelt Drift · Mira Sol",
              eyebrow: "Live Now",
              ctaLabel: "Watch",
              to: "/live/rustbelt-drift",
              isLive: true
            },
            continuePlaying: [
              {
                id: "game-1",
                slug: "voltbreach",
                title: "VoltBreach",
                genreLabel: "Arcade",
                priceLabel: "Free"
              }
            ],
            marketplaceState: {
              status: "populated",
              items: [
                {
                  id: "prod-1",
                  title: "Admin RBAC UI Pack",
                  priceLabel: "Free",
                  categoryLabel: "Templates"
                },
                {
                  id: "prod-2",
                  title: "Grid Shader Pack",
                  priceLabel: "$9",
                  categoryLabel: "Assets"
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
                  creatorName: "Josh Bradford",
                  loadsFast: true
                }
              ]
            },
            coursesState: {
              status: "populated",
              items: [
                {
                  id: "course-1",
                  title: "Claude Code Hooks",
                  difficulty: "Beginner",
                  priceLabel: "Free",
                  instructorName: "Josh Bradford"
                }
              ]
            },
            liveState: {
              status: "populated",
              items: [
                {
                  id: "stream-1",
                  slug: "rustbelt-drift",
                  title: "Rustbelt Drift Day 4",
                  projectTitle: "Rustbelt Drift",
                  status: "live",
                  hostName: "Mira Sol",
                  engine: "Phaser 3",
                  shippedCount: 0,
                  queuedPitchCount: 0
                }
              ]
            }
          })
        )
      )
    );

    expect(
      host.querySelector(".front-lead-copy.front-hero")?.getAttribute("data-signed-in-default")
    ).toBe("true");
    // Live broadcast never hijacks the spotlight; falls back to fresh Marketplace item (not VoltBreach).
    const stage = host.querySelector(".front-hero-stage");
    expect(stage?.textContent).not.toContain("Rustbelt Drift");
    expect(stage?.textContent).toContain("Admin RBAC UI Pack");
    // VoltBreach is in Pick up where you left off, and because Glint has no ticker or other games, Glint band is omitted on Everything.
    expect(host.querySelector(".front-continue-strip")?.textContent).toContain("VoltBreach");
    expect(host.querySelector(".front-glint-band")).toBeNull();
    // Marketplace band only shows prod-2 (no Spotlight duplication).
    expect(host.querySelector(".front-market-band")?.textContent).toContain("Grid Shader Pack");
    expect(host.querySelector(".front-market-band")?.textContent).not.toContain("Admin RBAC UI Pack");
    expect(
      host.querySelector('.front-live-band a.front-mobile-only-link[href="/creator"]')
    ).not.toBeNull();

    // Filtering to Marketplace, Courses, or Glint Arcade removes the top spotlight & cross-surface resume strip cleanly.
    const clickFilter = async (label: string) => {
      const btn = [...host.querySelectorAll<HTMLButtonElement>(".front-filter-pill")].find(el =>
        el.textContent?.includes(label)
      );
      expect(btn).toBeDefined();
      await act(async () => btn!.click());
    };

    await clickFilter("Marketplace");
    expect(host.querySelector(".front-hero-stage")).toBeNull();
    expect(host.querySelector(".front-continue-strip")).toBeNull();
    expect(host.querySelectorAll(".front-market-card")).toHaveLength(2);
    expect(host.textContent).not.toContain("Rustbelt Drift");

    await clickFilter("Courses");
    expect(host.querySelector(".front-hero-stage")).toBeNull();
    expect(host.textContent).not.toContain("Rustbelt Drift");

    await clickFilter("Glint Arcade");
    expect(host.querySelector(".front-hero-stage")).toBeNull();
    expect(host.querySelector(".front-continue-strip")).toBeNull();
    expect(host.querySelector(".front-glint-band .front-glint-feature")?.textContent).toContain(
      "VoltBreach"
    );
    expect(host.querySelector(".front-glint-meta-extra")?.textContent).toContain("Loads Fast");
    expect(host.textContent).not.toContain("Rustbelt Drift");
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
