// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { MarketProduct } from "../domain/marketplace";
import { MarketCard, productPrice } from "./MarketplaceUI";

let host: HTMLDivElement, root: Root;
const product = {
  id: "product",
  title: "A useful tool",
  summary: "Useful preview details.",
  category: "tools-utilities",
  pricing: "fixed",
  licenses: [{ price: 500 }],
  previews: [{ kind: "image", url: "/preview.png", alt: "Tool overview" }],
  releaseState: "finished",
  platforms: ["Windows"],
  demo: true
} as MarketProduct;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});

it("uses contained public product previews and preserves a real destination after image failure", async () => {
  await act(() =>
    root.render(
      createElement(MemoryRouter, {}, createElement(MarketCard, { product, variant: "gallery" }))
    )
  );
  const image = host.querySelector<HTMLImageElement>(".browse-media-product img")!;
  expect(image.alt).toBe("Tool overview");
  expect(host.textContent).toContain("Demo");
  expect(host.textContent).not.toContain("Demo Product");
  await act(() => image.dispatchEvent(new Event("error")));
  expect(host.querySelector(".browse-media img")).toBeNull();
  expect(host.querySelector('.browse-media-product [data-media-state="failed"]')).not.toBeNull();
  expect(
    host.querySelector('.browse-card-title a[href="/marketplace/products/product"]')
  ).not.toBeNull();
  // One license shows its exact price; "From" appears only when license prices differ.
  expect(host.textContent).toContain("$5.00");
  expect(host.textContent).not.toContain("From");
  expect(productPrice({ ...product, licenses: [{ price: 500 }, { price: 900 }] } as MarketProduct)).toBe(
    "From $5.00"
  );
});

it("shows the average rating, review count and Coding Assistant Tools badges on cards", async () => {
  const coding = {
    ...product,
    category: "coding-assistant-tools",
    demo: false,
    rating: { average: 4.5, count: 2 },
    codingCompatibility: { agents: ["claude-code", "codex"], windows: ["windows-11"] }
  } as MarketProduct;
  await act(() => root.render(createElement(MemoryRouter, {}, createElement(MarketCard, { product: coding }))));
  expect(host.querySelector('[aria-label="4.5 out of 5 stars"]')).not.toBeNull();
  expect(host.textContent).toContain("2 Reviews");
  expect([...host.querySelectorAll('[aria-label="Works With"] li')].map(item => item.textContent)).toEqual([
    "Claude Code",
    "Codex",
    "Windows 11"
  ]);
  await act(() =>
    root.render(
      createElement(MemoryRouter, {}, createElement(MarketCard, { product: { ...product, rating: { average: null, count: 0 } } }))
    )
  );
  // Cards leave out an empty rating; the product page says No Reviews Yet.
  expect(host.textContent).not.toMatch(/Reviews? Yet|out of 5/);
  expect(host.querySelector('[aria-label$="out of 5 stars"]')).toBeNull();
  expect(host.querySelector('[aria-label="Works With"]')).toBeNull();
});

it("renders content rating badges only on game products and hides them on non-game listings", async () => {
  const nonGame = {
    ...product,
    category: "tools-utilities",
    contentRating: { rating: "everyone", tags: [] }
  } as MarketProduct;
  await act(() => root.render(createElement(MemoryRouter, {}, createElement(MarketCard, { product: nonGame }))));
  expect(host.querySelector(".rating-badge")).toBeNull();

  const game = {
    ...product,
    category: "small-games",
    contentRating: { rating: "everyone", tags: [] }
  } as MarketProduct;
  await act(() => root.render(createElement(MemoryRouter, {}, createElement(MarketCard, { product: game }))));
  expect(host.querySelector(".rating-badge")).not.toBeNull();
});
