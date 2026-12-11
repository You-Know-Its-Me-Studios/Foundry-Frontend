// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";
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
