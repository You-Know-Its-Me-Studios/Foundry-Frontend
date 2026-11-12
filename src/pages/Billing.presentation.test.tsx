// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { emptyPublicView } from "../app/publicSnapshot";
import type { CommerceAccount } from "../domain/expansion";

const mocks = vi.hoisted(() => ({
  account: undefined as unknown as CommerceAccount
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) => ({
    loading: false,
    data: key.startsWith("billing:") ? mocks.account : { mode: "disabled", metrics: [] },
    refresh: vi.fn(),
    error: undefined
  }),
  expansionServices: {}
}));
vi.mock("../components/StorePayouts", () => ({ StorePayouts: () => null }));
import { Billing } from "./Billing";
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-03T12:00:00Z"));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mocks.account = {
    mode: "disabled",
    orders: [],
    refunds: [],
    credits: [],
    pricing: {
      id: "fixture",
      version: 1,
      approved: true,
      currency: "usd",
      effectiveAt: "2026-11-01T00:00:00Z",
      freeIntroductions: 10,
      plusIntroductions: 30,
      packCredits: 10,
      packPrice: 0,
      plusMonthly: 0,
      plusAnnual: 0,
      marketplaceFeeBps: 0,
      supportFeeBps: 0,
      processingBps: 0,
      processingFixed: 0,
      billingBps: 0,
      connectMonthlyActive: 0,
      payoutBps: 0,
      payoutFixed: 0,
      tax: "pending",
      refundPolicy: "Fixture terms",
      disputePolicy: "Fixture terms",
      discounts: []
    },
    seller: {
      status: "not-started",
      chargesEnabled: false,
      payoutsEnabled: false
    },
    entitlements: {
      plus: true,
      introductions: 10,
      included: 10,
      purchased: 0,
      resetAt: "2026-12-01T12:00:00Z",
      fullAccess: false,
      premiumResources: false,
      portfolioPublishing: false,
      engagementAnalytics: false,
      matchingAlerts: false
    },
    subscription: {
      profileId: "buyer",
      providerId: "fixture",
      customerId: "fixture",
      startsAt: "2026-11-01T12:00:00Z",
      updatedAt: "2026-11-01T12:00:00Z",
      status: "active",
      plan: "annual",
      paidThrough: "2027-11-01T12:00:00Z",
      cancelAtPeriodEnd: false,
      fundedTerms: {
        pricingVersion: 1,
        introductionsPerMonth: 30,
        through: "2027-11-01T12:00:00Z",
        orderId: "funded-order"
      }
    }
  } as CommerceAccount;
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
async function render(path = "/workspace/billing") {
  const data = emptyPublicView();
  data.session.profileId = "buyer";
  data.profiles = [{ id: "buyer", name: "Buyer" } as never];
  const app = {
    data,
    application: "foundry",
    act: async (task: () => Promise<unknown>) => task(),
    toast: vi.fn()
  };
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(MemoryRouter, { initialEntries: [path] }, createElement(Billing))
      )
    )
  );
}

it("keeps established monthly allowance resets inside a funded annual period without calling them successful renewal", async () => {
  await render();
  expect(host.textContent).toContain("Current Funded Period Ends");
  expect(host.textContent).toContain("Next Allowance Within This Paid Period");
  expect(host.textContent).toContain("depends on successful renewal");
});

it("uses the funded receipt rather than an unpaid provider period when payment needs attention", async () => {
  Object.assign(mocks.account.subscription!, {
    status: "past_due",
    paidThrough: "2026-12-01T12:00:00Z",
    fundedTerms: {
      pricingVersion: 1,
      introductionsPerMonth: 30,
      through: "2026-11-01T12:00:00Z",
      orderId: "last-paid"
    }
  });
  mocks.account.entitlements.plus = false;
  await render();
  const period = Array.from(host.querySelectorAll("p")).find(row =>
    row.textContent?.includes("Last Funded Period Ended")
  )!;
  expect(period.querySelector("time")?.dateTime).toBe("2026-11-01T12:00:00Z");
  expect(host.textContent).toContain("in the recorded funded period");
  expect(host.textContent).toContain("Next Free Allowance");
  expect(host.textContent).not.toContain("Next Allowance Within This Paid Period");
});

it("does not call an attention-state date funded without a receipt or promise a future benefit grant", async () => {
  Object.assign(mocks.account.subscription!, {
    status: "incomplete",
    paidThrough: "2026-12-01T12:00:00Z",
    fundedTerms: undefined
  });
  await render();
  expect(host.textContent).toContain("Recorded Subscription Period Ends");
  expect(host.textContent).toContain("Not Established");
  expect(host.textContent).not.toContain("Current Funded Period Ends");
});

it("does not promise current funded benefits from a cancellation flag without a funded receipt", async () => {
  Object.assign(mocks.account.subscription!, {
    status: "incomplete",
    cancelAtPeriodEnd: true,
    fundedTerms: undefined
  });
  await render();
  expect(host.textContent).toContain(
    "Renewal is canceled. No current funded period is established"
  );
  expect(host.textContent).not.toContain("current funded benefits continue");
});

const tabs = () =>
  Array.from(
    host.querySelectorAll<HTMLButtonElement>(
      '[role="tablist"][aria-label="Billing Sections"] [role="tab"]'
    )
  );
const selected = () =>
  tabs().find(tab => tab.getAttribute("aria-selected") === "true")?.textContent;
const panel = (value: string) => host.querySelector<HTMLElement>(`#billing-panel-${value}`)!;

it("opens Your Plan first and keeps the whole plan summary in that one tab", async () => {
  await render();
  expect(tabs().map(tab => tab.textContent)).toEqual([
    "Your Plan",
    "Purchase History",
    "Refund Requests",
    "Project Bid Ledger",
    "Creator Payments"
  ]);
  expect(selected()).toBe("Your Plan");
  const plan = panel("plan");
  expect(plan.hidden).toBe(false);
  expect(plan.getAttribute("role")).toBe("tabpanel");
  expect(plan.getAttribute("aria-labelledby")).toBe(tabs()[0].id);
  for (const text of [
    "Legacy Foundry Plus",
    "Active",
    "Manage Payment Method & Invoices",
    "Cancel Membership",
    "Compare Memberships",
    "Project Bids",
    "Included",
    "Purchased / Adjusted",
    "Next Allowance Within This Paid Period",
    "Purchased project bids do not expire."
  ])
    expect(plan.textContent, text).toContain(text);
  // The retired overview and expandable section are gone, so nothing repeats the plan elsewhere.
  expect(host.querySelector(".billing-account-summary")).toBeNull();
  expect(host.querySelector("details.billing-plan-details, #billing-plan-details")).toBeNull();
  expect(host.textContent).not.toContain("Plan, Allowances & Management");
  expect(host.textContent!.split("Legacy Foundry Plus")).toHaveLength(2);
  expect(host.textContent).not.toContain("Manage Membership");
});

it("switches tabs by pointer and keyboard without repeating the plan in other tabs", async () => {
  await render();
  await act(async () => tabs()[1].click());
  expect(selected()).toBe("Purchase History");
  expect(panel("plan").hidden).toBe(true);
  expect(panel("plan").textContent).toBe("");
  expect(panel("orders").hidden).toBe(false);
  expect(host.textContent).not.toContain("Legacy Foundry Plus");
  expect(tabs().map(tab => tab.tabIndex)).toEqual([-1, 0, -1, -1, -1]);
  await act(async () => {
    tabs()[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  });
  expect(selected()).toBe("Refund Requests");
  expect(document.activeElement).toBe(tabs()[2]);
  await act(async () => {
    tabs()[2].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  });
  expect(selected()).toBe("Your Plan");
  await act(async () => {
    tabs()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  });
  expect(selected()).toBe("Creator Payments");
});

it("opens Your Plan directly from a Manage Membership link and the order history from a checkout return", async () => {
  await render("/workspace/billing?tab=plan");
  expect(selected()).toBe("Your Plan");
  expect(panel("plan").textContent).toContain("Cancel Membership");
  await act(async () => root.unmount());
  root = createRoot(host);
  await render("/workspace/billing?checkout=order-1");
  expect(selected()).toBe("Purchase History");
});

it("shows a Free plan without the retired explanatory sentence", async () => {
  mocks.account.subscription = null;
  Object.assign(mocks.account.entitlements, { plus: false, resetAt: "2026-12-01T12:00:00Z" });
  await render();
  const plan = panel("plan");
  expect(plan.textContent).toContain("Free");
  expect(plan.textContent).toContain("Compare Memberships");
  expect(plan.textContent).toContain("Next Free Allowance");
  expect(host.textContent).not.toContain("remain available on Free");
  expect(plan.querySelector('a[href="/pricing"]')?.textContent).toBe("Compare Memberships");
});

it("does not label an unfunded cancellation date as the end of paid access", async () => {
  Object.assign(mocks.account.subscription!, {
    status: "incomplete",
    cancelAtPeriodEnd: true,
    fundedTerms: undefined
  });
  await render();
  const plan = panel("plan");
  expect(plan.textContent).toContain("Recorded Subscription Period Ends");
  expect(plan.textContent).not.toContain("Access Ends");
});
