// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { emptyPublicView } from "../app/publicSnapshot";
import type { CommerceAccount } from "../domain/expansion";

const mocks = vi.hoisted(() => ({
  account: undefined as unknown as CommerceAccount,
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) => ({
    loading: false,
    data: key.startsWith("billing:") ? mocks.account : { mode: "disabled", metrics: [] },
    refresh: vi.fn(),
    error: undefined,
  }),
  expansionServices: {},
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
      discounts: [],
    },
    seller: {
      status: "not-started",
      chargesEnabled: false,
      payoutsEnabled: false,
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
      matchingAlerts: false,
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
        orderId: "funded-order",
      },
    },
  } as CommerceAccount;
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
async function render() {
  const data = emptyPublicView();
  data.session.profileId = "buyer";
  data.profiles = [{ id: "buyer", name: "Buyer" } as never];
  const app = {
    data,
    application: "foundry",
    act: async (task: () => Promise<unknown>) => task(),
    toast: vi.fn(),
  };
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(MemoryRouter, {}, createElement(Billing)),
      ),
    ),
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
      orderId: "last-paid",
    },
  });
  mocks.account.entitlements.plus = false;
  await render();
  const period = Array.from(host.querySelectorAll("p")).find((row) =>
    row.textContent?.includes("Last Funded Period Ended"),
  )!;
  expect(period.querySelector("time")?.dateTime).toBe("2026-11-01T12:00:00Z");
  expect(host.textContent).toContain("in the recorded funded period");
  expect(host.textContent).toContain("Next Free Allowance");
  expect(host.textContent).not.toContain(
    "Next Allowance Within This Paid Period",
  );
});

it("does not call an attention-state date funded without a receipt or promise a future benefit grant", async () => {
  Object.assign(mocks.account.subscription!, {
    status: "incomplete",
    paidThrough: "2026-12-01T12:00:00Z",
    fundedTerms: undefined,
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
    fundedTerms: undefined,
  });
  await render();
  expect(host.textContent).toContain(
    "Renewal is canceled. No current funded period is established",
  );
  expect(host.textContent).not.toContain("current funded benefits continue");
});

it("keeps the account overview compact and opens management with keyboard focus", async () => {
  await render();
  const summary = host.querySelector('.billing-account-summary')!;
  const details = host.querySelector<HTMLDetailsElement>('#billing-plan-details')!;
  expect(summary.textContent).toContain('Legacy Foundry Plus');
  expect(summary.textContent).toContain('Project Bids');
  expect(summary.textContent).not.toContain('Monthly allowances');
  expect(summary.querySelectorAll('.bento-pricing-card')).toHaveLength(0);
  expect(details.open).toBe(false);
  expect(summary.compareDocumentPosition(host.querySelector('[aria-label="Billing Sections"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await act(() => summary.querySelector<HTMLButtonElement>('button')!.click());
  expect(details.open).toBe(true);
  expect(document.activeElement).toBe(details.querySelector('summary'));
  expect(details.textContent).toContain('Manage Payment Method & Invoices');
  expect(details.textContent).toContain('Cancel Membership');
});

it("does not label an unfunded cancellation date as the end of paid access", async () => {
  Object.assign(mocks.account.subscription!, { status:'incomplete', cancelAtPeriodEnd:true, fundedTerms:undefined });
  await render();
  const summary=host.querySelector('.billing-account-summary')!;
  expect(summary.textContent).toContain('Recorded Subscription Period Ends');
  expect(summary.textContent).not.toContain('Access Ends');
});
