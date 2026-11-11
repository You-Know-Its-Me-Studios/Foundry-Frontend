// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";
import { emptyPublicView } from "../app/publicSnapshot";

const service = vi.hoisted(() => ({
  pricing: vi.fn(),
  quote: vi.fn(),
  checkout: vi.fn(),
}));
vi.mock("../services", () => ({ expansionServices: { commerce: service } }));
import { PurchaseButton } from "./ExpansionUI";
let root: Root, container: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
  service.pricing.mockReset().mockResolvedValue({ mode: "disabled" });
  service.quote
    .mockReset()
    .mockResolvedValue({
      id: "trusted-quote",
      kind: "resource",
      targetId: "resource",
      title: "Current Resource",
      subtotal: 0,
      discount: 0,
      total: 0,
      tax: "pending",
      currency: "usd",
      terms: "Accepted terms from the current server quote.",
    });
  service.checkout.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function render() {
  const data = emptyPublicView();
  data.session.profileId = "buyer";
  data.profiles = [{ id: "buyer", name: "Buyer" } as never];
  const app = {
    data,
    resources: new PageResourceCache(),
    application: "foundry",
    appLoading: false,
    act: async (task: () => Promise<unknown>) => task(),
  };
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(
          MemoryRouter,
          {},
          createElement(PurchaseButton, {
            kind: "resource",
            targetId: "resource",
            amount: 0,
          }),
        ),
      ),
    ),
  );
  await act(async () =>
    Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Review Purchase")!
      .click(),
  );
}

it("allows a server-confirmed zero-price acquisition without enabling unavailable payment collection", async () => {
  await render();
  const button = Array.from(container.querySelectorAll("button")).find((item) =>
    item.textContent?.includes("Confirm No-Charge Acquisition"),
  )!;
  expect(button.disabled).toBe(false);
  expect(container.textContent).toContain("No Charge");
  expect(container.textContent).not.toContain(
    "Paid checkout is currently unavailable",
  );
  expect(service.quote).toHaveBeenCalledWith({
    kind: "resource",
    targetId: "resource",
    amount: 0,
  });
  expect(service.checkout).not.toHaveBeenCalled();
});

it("uses the actual server quote when a client-requested amount differs and keeps paid checkout unavailable", async () => {
  service.quote.mockResolvedValue({
    id: "current-quote",
    kind: "resource",
    title: "Current Resource",
    subtotal: 100,
    discount: 0,
    total: 100,
    tax: "pending",
    currency: "usd",
    terms: "Current accepted terms.",
  });
  await render();
  const button = Array.from(container.querySelectorAll("button")).find((item) =>
    item.textContent?.includes("Continue to Checkout"),
  )!;
  expect(button.disabled).toBe(true);
  expect(container.textContent).toContain("$1.00");
  expect(container.textContent).toContain("No payment has been requested");
  expect(service.checkout).not.toHaveBeenCalled();
});

it("shows the seller fee rate recorded on the server quote", async () => {
  service.quote.mockResolvedValue({
    id: "seller-quote",
    kind: "course",
    title: "Paid Course",
    subtotal: 999,
    discount: 0,
    total: 999,
    platformFee: 80,
    platformFeeBps: 800,
    sellerProceeds: 919,
    sellerId: "seller",
    tax: "pending",
    currency: "usd",
    terms: "Current accepted terms.",
  });
  await render();
  const rows = Array.from(container.querySelectorAll(".price-breakdown div")).map((row) => row.textContent);
  expect(rows).toContain("Platform Fee (8%)$0.80");
  expect(rows).toContain("Seller Proceeds$9.19");
});
