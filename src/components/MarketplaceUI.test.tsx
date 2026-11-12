// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { MarketProduct } from "../domain/marketplace";
import { MarketCard } from "./MarketplaceUI";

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
  demo: true,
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
      createElement(
        MemoryRouter,
        {},
        createElement(MarketCard, { product, variant: "gallery" }),
      ),
    ),
  );
  const image = host.querySelector<HTMLImageElement>(
    ".browse-media-product img",
  )!;
  expect(image.alt).toBe("Tool overview");
  expect(host.textContent).toContain("Demo");
  expect(host.textContent).not.toContain("Demo Product");
  await act(() => image.dispatchEvent(new Event("error")));
  expect(host.querySelector(".browse-media img")).toBeNull();
  expect(host.querySelector('.browse-media-product [data-media-state="failed"]')).not.toBeNull();
  expect(
    host.querySelector(
      '.browse-card-title a[href="/marketplace/products/product"]',
    ),
  ).not.toBeNull();
  expect(host.textContent).toContain("From $5.00");
});
