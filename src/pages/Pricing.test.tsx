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

import { Pricing, saleScope } from "./Pricing";

const plan = (id: string, monthly: number, annual: number) => ({
  id, name: id.toUpperCase(), purpose: `${id} purpose`, monthly, annual, introductions: 10, amityCredits: 0, storageBytes: 5e9, paidProducts: 5, productCommissionBps: 500
});
const data = (sale: unknown, extra: object = {}) => ({
  pricing: { memberships: { free: plan("free", 0, 0), plus: plan("plus", 1900, 21600), pro: plan("pro", 3900, 44400) }, marketplaceFeeBps: 1000, featureMatrix: [] },
  membership: null,
  fullAccess: false,
  membershipSale: sale,
  ...extra
});
const proAnnual = { percent: 20, tiers: ["pro"], periods: ["annual"], firstPayment: { pro: { annual: 35520 } } };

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

it("shows the monthly Amity AI credits and the first-month discount", async () => {
  const base = data({ percent: 5, tiers: ["plus", "pro"], periods: ["monthly", "annual"], firstMonthOnly: true, firstPayment: { plus: { monthly: 1805, annual: 21510 }, pro: { monthly: 3705, annual: 44215 } } }, { amityAvailableOn: "2026-11-27" });
  base.pricing.memberships.plus.amityCredits = 400;
  pricing.value = base;
  await render();
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toBe("Early-bird launch offer: 5% off the first month of a new Plus or Pro membership, monthly or annual. On an annual plan, that is 5% off one month’s share of the yearly price. Renewals are at the regular price.");
  expect(card("PLUS").textContent).toContain("400 Amity AI credits per month (Fast & Deep modes)");
  expect(card("PLUS").textContent).not.toContain("starting");
  expect(card("PLUS").querySelector(".commerce-plan-price")?.textContent).toBe("Regular price $19.00$18.05first month");
  await act(async () => annualToggle().click());
  expect(card("PLUS").querySelector(".commerce-plan-price")?.textContent).toBe("Regular price $216.00$215.10first year");
  expect(card("PRO").querySelector(".commerce-plan-price")?.textContent).toBe("Regular price $444.00$442.15first year");
  expect(card("PRO").textContent).toContain("Then $444.00 / year");
});

it("discounts only the plans and billing periods the sale covers", async () => {
  pricing.value = data(proAnnual);
  await render();
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toContain("20% off the first payment of a new Pro annual membership");
  expect(card("PRO").querySelector("s")).toBeNull();
  await act(async () => annualToggle().click());
  expect(card("PRO").querySelector("s")?.textContent).toContain("$444.00");
  expect(card("PRO").textContent).toContain("$355.20");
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
