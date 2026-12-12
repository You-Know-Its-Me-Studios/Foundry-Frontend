// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { PayoutSplitBar, SellerNetPreview, sellerNet } from "./SellerNetPreview";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("computes server-rounded seller net and renders itemized breakdown with visual split bar", async () => {
  const terms = { feeBps: 500, processingBps: 290, processingFixed: 30 };
  expect(sellerNet(2000, terms)).toEqual({ fee: 100, processing: 88, keeps: 1812 });

  await act(async () =>
    root.render(createElement(SellerNetPreview, { price: 2000, terms, priceLabel: "License price" }))
  );

  const group = host.querySelector('[role="group"]');
  expect(group?.getAttribute("aria-label")).toBe("What you keep from one sale: License price");
  expect(host.textContent).toContain("$20.00");
  expect(host.textContent).toContain("Foundry fee (5%)");
  expect(host.textContent).toContain("-$1.00");
  expect(host.textContent).toContain("$18.12");
  const bar = host.querySelector('[role="img"]');
  expect(bar?.getAttribute("aria-label")).toContain("$18.12");
  expect(bar?.getAttribute("aria-label")).toContain("91%");
});

it("omits preview and split bar when price is free or terms are missing", async () => {
  await act(async () =>
    root.render(
      createElement(SellerNetPreview, {
        price: 0,
        terms: { feeBps: 500, processingBps: 290, processingFixed: 30 }
      })
    )
  );
  expect(host.textContent).toBe("");

  await act(async () =>
    root.render(
      createElement(PayoutSplitBar, {
        price: 0,
        terms: { feeBps: 500, processingBps: 290, processingFixed: 30 }
      })
    )
  );
  expect(host.textContent).toBe("");
});
