// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const pricing = vi.hoisted(() => ({ value: undefined as unknown }));
const person = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("../app/expansion", () => ({
  expansionServices: { commerce: { pricing: vi.fn() } },
  useExpansion: (key: string) => (key === "pricing" ? { data: pricing.value, loading: false, refresh: vi.fn() } : { data: undefined, loading: false, refresh: vi.fn() })
}));
vi.mock("../app/state", () => ({ usePerson: () => person.value }));
vi.mock("../partnerships/api", () => ({ partnershipApi: { catalog: vi.fn() } }));
vi.mock("../platform/state", () => ({ CREATOR_PARTNERSHIPS_FEATURE: "creator-partnerships", useFeature: () => false }));
vi.mock("../components/ExpansionUI", () => ({
  DataState: ({ children }: { children: unknown }) => children,
  PurchaseButton: ({ title }: { title: string }) => createElement("button", null, title),
  dollars: (cents: number) => `$${(cents / 100).toFixed(2)}`
}));
vi.mock("../components/MembershipTools", () => ({ MembershipChangeButton: () => null, UsageWarnings: () => null, safeTaskReturn: () => "/" }));
vi.mock("./MembershipWorkspace", () => ({ SellerSavings: () => null }));

import { Pricing, feeBreakEvenCents, saleScope } from "./Pricing";

const plan = (id: string, monthly: number, annual: number, productCommissionBps = 500) => ({
  id, name: id.toUpperCase(), purpose: `${id} purpose`, monthly, annual, introductions: 10, amityCredits: 0, storageBytes: 5e9, paidProducts: 5, productCommissionBps
});
const data = (sale: unknown, extra: object = {}) => ({
  pricing: {
    memberships: {
      free: plan("free", 0, 0, 1000),
      plus: plan("plus", 1900, 19000, 500),
      pro: plan("pro", 3900, 39000, 300)
    },
    marketplaceFeeBps: 1000,
    featureMatrix: []
  },
  membership: null,
  fullAccess: false,
  membershipSale: sale,
  ...extra
});
const proAnnual = { percent: 20, tiers: ["pro"], periods: ["annual"], firstPayment: { pro: { annual: 31200 } } };

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  person.value = null;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const render = () => act(async () => root.render(createElement(MemoryRouter, null, createElement(Pricing))));
const card = (name: string) => [...host.querySelectorAll(".commerce-plan")].find(section => section.querySelector("h2")?.textContent === name)!;
// The Annual button also shows the annual saving.
const annualToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Annual")
  ) as HTMLButtonElement;

it("describes exactly which plans and billing periods a sale covers", () => {
  expect(saleScope({ tiers: ["plus", "pro"], periods: ["monthly", "annual"] })).toBe("a new Plus or Pro membership, monthly or annual");
  expect(saleScope({ tiers: ["pro"], periods: ["annual"] })).toBe("a new Pro annual membership");
  expect(saleScope({ tiers: ["plus", "pro"], periods: ["monthly"] })).toBe("a new Plus or Pro monthly membership");
  expect(saleScope({ tiers: ["plus"], periods: ["monthly", "annual"] })).toBe("a new Plus membership, monthly or annual");
});

it("shows the monthly Amity AI credits and no sale when none is running", async () => {
  const base = data(null);
  base.pricing.memberships.plus.amityCredits = 400;
  pricing.value = base;
  await render();
  expect(host.querySelector(".commerce-membership-sale")).toBeNull();
  expect(card("PLUS").textContent).toContain("400 Amity AI credits per month (Fast & Deep modes)");
  expect(card("PLUS").textContent).not.toContain("coming soon");
});

it("discounts only the plans and billing periods the sale covers", async () => {
  pricing.value = data(proAnnual);
  await render();
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toContain("20% off the first payment of a new Pro annual membership");
  expect(card("PRO").querySelector("s")).toBeNull();
  await act(async () => annualToggle().click());
  expect(card("PRO").querySelector("s")?.textContent).toContain("$390.00");
  expect(card("PRO").textContent).toContain("$312.00");
  expect(card("PLUS").querySelector("s")).toBeNull();
});

it("shows the sale to visitors and complimentary full-access accounts, not to paying members", async () => {
  pricing.value = data(proAnnual, { fullAccess: true });
  person.value = { id: "owner" };
  await render();
  expect(host.querySelector(".commerce-membership-sale")).not.toBeNull();
  await act(async () => root.unmount());
  root = createRoot(host);
  pricing.value = data(proAnnual, { membership: { tier: "plus" } });
  await render();
  expect(host.querySelector(".commerce-membership-sale")).toBeNull();
});

it("keeps desktop comparison table rendered while collapsing mobile comparison behind a toggle", async () => {
  pricing.value = data(null);
  await render();
  expect(host.querySelector(".commerce-wide-compare table")).not.toBeNull();
  expect(host.querySelector(".commerce-mobile-compare")).toBeNull();
  const toggle = host.querySelector(".commerce-mobile-compare-toggle") as HTMLButtonElement;
  expect(toggle?.textContent).toBe("Compare plans");
  await act(async () => toggle.click());
  expect(host.querySelector(".commerce-mobile-compare table")).not.toBeNull();
  expect(toggle.textContent).toBe("Hide table");
});

it("computes exact monthly and annual seller fee break-even sales volumes", () => {
  const free = { monthly: 0, annual: 0, productCommissionBps: 1000 };
  const plus = { monthly: 1900, annual: 19000, productCommissionBps: 500 };
  const pro = { monthly: 3900, annual: 39000, productCommissionBps: 300 };
  expect(feeBreakEvenCents(free, plus, false)).toBe(38000);
  expect(feeBreakEvenCents(free, plus, true)).toBe(31667);
  expect(feeBreakEvenCents(plus, pro, false)).toBe(100000);
  expect(feeBreakEvenCents(plus, pro, true)).toBe(83334);
});

it("surfaces tier unlocks on plan cards, feature descriptions in comparison, and public break-even calculator", async () => {
  const base = data(null);
  base.pricing.featureMatrix = [
    {
      id: "alloy",
      minimum: "plus",
      title: "Alloy workspace access",
      description: "Full Hubs, Kanban Boards, and Workbench review with $0 per-seat collaborator access."
    }
  ] as never;
  pricing.value = base;
  await render();

  expect(card("FREE").textContent).toContain("MCP server access for Claude Code, Cursor, and Codex");
  expect(card("PLUS").textContent).toContain("Full Alloy workspace");
  expect(card("PLUS").textContent).toContain("Dedicated portfolio publishing with custom domain");
  expect(card("PLUS").textContent).toContain("Auto-generated live project presskit");
  expect(card("PLUS").textContent).toContain("Try-in-Browser asset previews");
  expect(card("PLUS").textContent).toContain("$0 per extra seat");
  expect(card("PRO").textContent).toContain("Team chemistry, 24-hour timezone overlap, and skill bus-factor radar");
  expect(card("PRO").textContent).toContain("Provenance, Built With license clearance, and signed Studio Credit Roll exports");
  expect(card("PRO").textContent).toContain("Storefront bundles with Complete-the-Collection owned-item credit, discount codes, and scheduled sales");

  const desktopTable = host.querySelector(".commerce-wide-compare table")!;
  expect(desktopTable.textContent).toContain(
    "Full Hubs, Kanban Boards, and Workbench review with $0 per-seat collaborator access."
  );

  const calculator = host.querySelector(".commerce-fee-calculator")!;
  expect(calculator.textContent).toContain("$380/mo");
  expect(calculator.textContent).toContain("$1,000/mo");
  // Default $500/mo sales: Free=$50, Plus=$44 ($19 + $25), Pro=$54 ($39 + $15) => Plus is lowest.
  const bestMonthly = calculator.querySelector(".commerce-fee-card.is-best")!;
  expect(bestMonthly.textContent).toContain("PLUS");

  await act(async () => annualToggle().click());
  expect(calculator.textContent).toContain("$316.67/mo");
  expect(calculator.textContent).toContain("$833.34/mo");
});

it("uses outcome-focused copy on Amity credit pack cards without wholesale API cost phrasing", async () => {
  pricing.value = data(null, {
    amityAvailable: true,
    amityPacks: [{ kind: "amity-pack-5", amount: 500, credits: 250 }]
  });
  await render();
  const packCard = host.querySelector("#amity-amity-pack-5")!;
  expect(packCard.textContent).toContain("One-time top-up for extra Amity AI replies");
  expect(packCard.textContent).toContain("$0.02/credit");
  expect(packCard.textContent).toContain("refunded pro-rata");
  expect(packCard.textContent).not.toContain("Anthropic API token processing");
  expect(packCard.textContent).not.toContain("platform overhead");
});
