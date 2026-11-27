// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeHeroView } from "./HomeHeroView";
import { homeCopy } from "./content";
it("keeps the authored proposition and safe project destination consistent in server and client presentation", async () => {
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
    // The authored proposition in home/content.ts.
    expect(host.querySelector("h1")?.textContent).toBe(
      `${homeCopy.headlineLead} ${homeCopy.headlineHighlight}`
    );
    expect(host.textContent).toContain(homeCopy.introduction);
    expect(host.querySelector("a.button")?.getAttribute("href")).toBe(start);
    expect(host.querySelector("canvas,picture")).toBeNull();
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
