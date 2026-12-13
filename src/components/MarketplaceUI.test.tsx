// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import type { MarketProduct } from "../domain/marketplace";

vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) => {
    if (key === "product-xray:product") {
      return {
        data: {
          productId: "product",
          releaseVersion: "1.4.0",
          publisher: { verified: true, shippedCount: 2, prooflineEarned: true },
          files: [
            {
              fileId: "f-1",
              filename: "useful-tool.zip",
              size: 4096,
              sha256: "b".repeat(64),
              inspectionState: "passed",
              xray: {
                version: "2.0.0",
                totalFiles: 8,
                readableSourceFiles: 8,
                binaryFiles: 0,
                otherFiles: 0,
                extensions: { ts: 8 },
                sourceReadability: "all_readable",
                obfuscationSuspected: false,
                obfuscationSignals: 0,
                outboundHosts: [],
                outboundHostCount: 0,
                outboundHostsTruncated: false,
                textTruncated: false,
                touchpoints: {
                  shellExec: false,
                  filesystemWrite: false,
                  registryOrSystemConfig: false,
                  credentialOrEnvPaths: false
                },
                trustTier: "transparent_source",
                analyzedAt: "2026-12-10T00:00:00Z"
              }
            }
          ]
        },
        loading: false,
        refreshing: false,
        refresh: vi.fn()
      };
    }
    if (key === "pricing") {
      return {
        data: {
          membership: { platformFeeBps: 500, name: "Builder" },
          pricing: {
            processingBps: 290,
            processingFixed: 30,
            memberships: { free: { productCommissionBps: 1000 } }
          }
        },
        loading: false,
        refreshing: false,
        refresh: vi.fn()
      };
    }
    return { data: undefined, loading: false, refreshing: false, refresh: vi.fn() };
  },
  expansionServices: { commerce: { pricing: vi.fn() } }
}));
import { MarketCard, productPrice } from "./MarketplaceUI";
import { MarketplaceDirectory } from "./MarketplaceDirectory";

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

it("renders MarketplaceDirectory master-detail inspector and switches selected listing on Inspect click", async () => {
  const second = {
    ...product,
    id: "product-2",
    title: "Sprite Atlas Packer",
    summary: "Deterministic CLI atlas generator.",
    pricing: "free",
    licenses: [{ id: "free", kind: "code-commercial", price: 0, minimum: 0 }]
  } as MarketProduct;

  await act(() =>
    root.render(
      createElement(
        AppContext.Provider,
        {
          value: {
            application: "foundry",
            data: { session: { profileId: null }, profiles: [], blockedPeople: [] },
            services: {},
            act: async (fn: () => Promise<unknown>) => fn()
          } as never
        },
        createElement(
          MemoryRouter,
          {},
          createElement(MarketplaceDirectory, {
            products: [product, second],
            creators: [],
            wishlistedIds: [],
            onSaved: async () => undefined
          })
        )
      )
    )
  );

  const inspector = host.querySelector('aside[aria-label="Listing quick inspector"]')!;
  expect(inspector).not.toBeNull();
  expect(inspector.textContent).toContain("A useful tool");
  expect(inspector.textContent).toContain("Transparent Source");
  expect(inspector.textContent).toContain("0 detected");
  expect(inspector.textContent).not.toContain("Payout Split");
  expect(inspector.textContent).not.toContain("Fee table");
  expect(inspector.querySelector('a[href="/marketplace/products/product"]')).not.toBeNull();
  expect(host.querySelectorAll(".market-studio-card .button")).toHaveLength(0);
  expect(host.querySelector(".market-studio-summary")?.textContent).toBe("Useful preview details.");

  const inspectSecond = host.querySelector<HTMLButtonElement>('button[aria-label="Inspect Sprite Atlas Packer"]')!;
  expect(inspectSecond).not.toBeNull();
  await act(() => inspectSecond.click());
  expect(inspector.textContent).toContain("Sprite Atlas Packer");
  expect(inspector.textContent).not.toContain("No sale, no split");
  expect(inspector.textContent).not.toContain("$0 platform fee");
  expect(inspector.querySelector('a[href="/marketplace/products/product-2"]')).not.toBeNull();
});
