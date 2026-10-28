// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  state: {} as any,
  refresh: vi.fn(),
  repay: vi.fn(),
  reconcile: vi.fn(),
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ ...mocks.state, refresh: mocks.refresh }),
}));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "seller" }),
  useApp: () => ({ data: {} }),
  useTask: () => ({
    pending: false,
    run: async (fn: () => Promise<void>) => fn(),
  }),
}));
vi.mock("../services/marketplace", () => ({
  marketplaceServices: {
    repaySellerBalance: mocks.repay,
    reconcilePayouts: mocks.reconcile,
  },
}));
import { StorePayouts } from "./StorePayouts";
let container: HTMLDivElement, root: Root;
const summary = () => ({
  currency: "usd",
  available: 0,
  pending: 0,
  held: 0,
  outstanding: 0,
  nextAmount: 0,
  nextAt: null,
  schedule: { weekday: 1, hour: 9, timezone: "UTC" },
  destinations: [],
  holds: [],
  history: [],
  historyPages: 1,
  historyPage: 1,
  breakdown: { sales: 0, commission: 0, processingFees: 0, refunds: 0, tax: 0 },
  journal: [],
  debts: [],
  repayments: [],
});
beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.state = { loading: false, data: summary() };
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
async function render() {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        null,
        createElement(StorePayouts, { storeId: "store" }),
      ),
    ),
  );
}
it("shows loading and errors without inventing a zero balance", async () => {
  mocks.state = { loading: true };
  await render();
  expect(container.textContent).toContain("Loading");
  expect(container.textContent).not.toContain("$0.00");
  mocks.state = {
    loading: false,
    error: new Error("Stripe could not confirm the balance."),
  };
  await render();
  expect(container.textContent).toContain("Stripe could not confirm");
  expect(container.textContent).not.toContain("Available Balance");
  await act(async () => container.querySelector("button")!.click());
  expect(mocks.refresh).toHaveBeenCalled();
});
it("keeps a transfer distinct from a completed bank payout", async () => {
  mocks.state.data.history = [
    {
      id: "distribution",
      amount: 1712,
      payoutAmount: 812,
      reversed: 900,
      currency: "usd",
      scheduledAt: "2026-10-26T09:00:00Z",
      stage: "transferred",
      transferredAt: "2026-10-26T09:01:00Z",
      destination: "•••• 6789",
      attempts: [],
    },
  ];
  await render();
  expect(container.textContent).toContain("$8.12");
  expect(container.textContent).toContain("Originally Allocated: $17.12");
  expect(container.textContent).toContain("Transferred to Stripe");
  expect(container.textContent).not.toContain("Bank Payout Arrival");
});
it("requires deliberate repayment consent and offers an existing pending Checkout instead of duplicating it", async () => {
  mocks.state.data.outstanding = 900;
  await render();
  const pay = () =>
    [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Pay Outstanding Balance",
    )!;
  expect(pay().disabled).toBe(true);
  expect(mocks.repay).not.toHaveBeenCalled();
  await act(async () =>
    container
      .querySelector<HTMLInputElement>('input[type="checkbox"]')!
      .click(),
  );
  expect(pay().disabled).toBe(false);
  mocks.state.data.repayments = [
    {
      id: "repayment",
      amount: 900,
      currency: "usd",
      state: "pending",
      createdAt: "2026-10-28T09:00:00Z",
      checkoutUrl: "https://checkout.stripe.com/c/pay/isolated",
    },
  ];
  await render();
  expect(pay().disabled).toBe(true);
  expect(
    container.querySelector(
      'a[href="https://checkout.stripe.com/c/pay/isolated"]',
    )?.textContent,
  ).toBe("Resume Payment");
});
