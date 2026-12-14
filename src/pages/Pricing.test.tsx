// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const pricing = vi.hoisted(() => ({ value: undefined as unknown }));
const person = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("../app/expansion", () => ({
  expansionServices: { commerce: { pricing: vi.fn() } },
  useExpansion: (key: string) =>
    key === "pricing"
      ? { data: pricing.value, loading: false, refresh: vi.fn() }
      : { data: undefined, loading: false, refresh: vi.fn() }
}));
vi.mock("../app/state", () => ({ usePerson: () => person.value }));
vi.mock("../components/ExpansionUI", () => ({
  DataState: ({ children }: { children: unknown }) => children,
  PurchaseButton: ({ title, targetId, kind, className }: { title: string; targetId?: string; kind?: string; className?: string }) =>
    createElement("button", { className, "data-target": targetId, "data-kind": kind }, title),
  dollars: (cents: number) => `$${(cents / 100).toFixed(2)}`
}));
vi.mock("../components/MembershipTools", () => ({
  AnnualUpgradeButton: ({ tier, eligibleForIntro }: { tier: string; eligibleForIntro?: boolean }) =>
    createElement("button", { "data-annual-upgrade": tier }, eligibleForIntro ? `Upgrade to ${tier} Annual (50% off)` : `Upgrade to ${tier} Annual`),
  MembershipChangeButton: ({ tier }: { tier: string }) => createElement("button", {}, `Switch to ${tier}`),
  UsageWarnings: () => null,
  safeTaskReturn: () => "/"
}));
vi.mock("./MembershipWorkspace", () => ({ SellerSavings: () => null }));

import { Pricing, feeBreakEvenCents, saleScope } from "./Pricing";

const optionAData = (sale: unknown = null, extra: object = {}) => ({
  pricing: {
    activeTiers: ["free", "pro", "studio"],
    memberships: {
      free: {
        id: "free",
        name: "Free",
        purpose: "Start shipping software and games with $0 collaborator seats.",
        monthly: 0,
        annual: 0,
        introductions: 15,
        amityCredits: 25,
        storageBytes: 5_000_000_000,
        paidProducts: null,
        productCommissionBps: 1000,
        premium: false
      },
      pro: {
        id: "pro",
        name: "Pro",
        purpose: "Lower 5% sales fees, 100 GB storage, white-label portfolio, License Key API, and Glint Pass.",
        monthly: 1900,
        annual: 19000,
        introductions: 75,
        amityCredits: 400,
        storageBytes: 100_000_000_000,
        paidProducts: null,
        productCommissionBps: 500,
        premium: true
      },
      studio: {
        id: "studio",
        name: "Studio",
        purpose: "3% sales fees, 250 GB storage, Team Radar, Credit Rolls, and Client Review Portals.",
        monthly: 3900,
        annual: 39000,
        introductions: 200,
        amityCredits: 1000,
        storageBytes: 250_000_000_000,
        paidProducts: null,
        productCommissionBps: 300,
        premium: true
      }
    },
    recurringAddons: {
      "addon-storage-250": {
        id: "addon-storage-250",
        name: "+250 GB R2 Storage",
        category: "storage",
        summary: "Stackable 250 GB shared R2 storage.",
        monthly: 1000,
        annual: 10000,
        stackable: true,
        storageBytes: 250_000_000_000
      }
    },
    marketplaceFeeBps: 1000,
    featureMatrix: [
      {
        id: "alloy",
        minimum: "free",
        title: "Alloy workspace access",
        description: "Pulse, direct messages, Hubs, Kanban Boards, and Workbench review."
      },
      {
        id: "license-key-api",
        minimum: "pro",
        title: "License Key API",
        description: "Auto-issued product license keys with activation caps."
      },
      {
        id: "client-review-portals",
        minimum: "studio",
        title: "Client Review Portals",
        description: "Passcode-optional client review pages wired to Hub tasks and Workbench."
      }
    ]
  },
  membership: null,
  fullAccess: false,
  membershipSale: sale,
  glintPass: { available: true, monthly: 399, annual: 2999, status: { active: false } },
  ...extra
});

const studioAnnualSale = {
  percent: 20,
  tiers: ["studio"],
  periods: ["annual"],
  firstPayment: { studio: { annual: 31200 } }
};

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
const render = (initialEntry = "/pricing") =>
  act(async () =>
    root.render(createElement(MemoryRouter, { initialEntries: [initialEntry] }, createElement(Pricing)))
  );
const card = (name: string) =>
  [...host.querySelectorAll(".commerce-plan")].find(section => section.querySelector("h2")?.textContent === name)!;
const annualToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Annual")
  ) as HTMLButtonElement;
const monthlyToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Monthly")
  ) as HTMLButtonElement;

it("describes sale scopes cleanly for Option A tiers", () => {
  expect(saleScope({ tiers: ["pro", "studio"], periods: ["monthly", "annual"] })).toBe(
    "a new Pro or Studio membership, monthly or annual"
  );
  expect(saleScope({ tiers: ["studio"], periods: ["annual"] })).toBe("a new Studio annual membership");
  expect(saleScope({ tiers: ["pro"], periods: ["monthly"] })).toBe("a new Pro monthly membership");
});

it("computes exact Option A monthly and annual break-even volumes", () => {
  const free = { monthly: 0, annual: 0, productCommissionBps: 1000 };
  const pro = { monthly: 1900, annual: 19000, productCommissionBps: 500 };
  const studio = { monthly: 3900, annual: 39000, productCommissionBps: 300 };
  expect(feeBreakEvenCents(free, pro, false)).toBe(38000);
  expect(feeBreakEvenCents(free, pro, true)).toBe(31667);
  expect(feeBreakEvenCents(pro, studio, false)).toBe(100000);
  expect(feeBreakEvenCents(pro, studio, true)).toBe(83334);
});

it("renders strictly the Option A 3-tier ladder plus +250 GB Storage and Glint Pass with zero deleted SKUs", async () => {
  pricing.value = optionAData();
  await render();

  expect(card("Free")).toBeTruthy();
  expect(card("Pro")).toBeTruthy();
  expect(card("Studio")).toBeTruthy();
  expect(card("Free").textContent).toContain("10% sales fee");
  expect(card("Free").textContent).toContain("5 GB shared cloud storage");
  expect(card("Free").textContent).toContain("120 min stored video");
  expect(card("Free").textContent).toContain("Creator Channel");
  expect(card("Free").textContent).toContain("15 project applications per month");
  expect(card("Pro").textContent).toContain("5% sales fee");
  expect(card("Pro").textContent).toContain("100 GB shared cloud storage");
  expect(card("Pro").textContent).toContain("1,200 min stored video");
  expect(card("Pro").textContent).toContain("Glint Pass included");
  expect(card("Studio").textContent).toContain("3% sales fee");
  expect(card("Studio").textContent).toContain("250 GB shared cloud storage");
  expect(card("Studio").textContent).toContain("3,600 min stored video");
  expect(card("Studio").textContent).toContain("Private client and publisher review pages");

  const storageCard = host.querySelector("#addon-storage-250")!;
  expect(storageCard.textContent).toContain("+250 GB R2 Storage");
  expect(storageCard.textContent).toContain("$100.00");
  expect(storageCard.querySelector('button[data-target="addon-storage-250"]')).not.toBeNull();

  const glintCard = host.querySelector("#standalone-glint-pass")!;
  expect(glintCard.textContent).toContain("Glint Pass");
  expect(glintCard.textContent).toContain("$29.99");

  const fullText = host.textContent || "";
  expect(fullText).not.toContain("Custom Plan");
  expect(fullText).not.toContain("Feature Pack");
  expect(fullText).not.toContain("Alloy Express");
  expect(fullText).not.toContain("Launch Sprint");
  expect(fullText).not.toContain("Hiring Sprint");
  expect(fullText).not.toContain("Bid Pack");
  expect(fullText).not.toContain("Studio Team Seat");
  expect(fullText).not.toContain("luxury templates");
  expect(fullText).not.toContain("0%-fee");
  expect(fullText).not.toContain("0% Foundry fee");
  expect(fullText).not.toContain("—");
});

it("defaults to Annual billing, supports Monthly toggle, applies sales accurately, and expands Feature Matrix", async () => {
  pricing.value = optionAData(studioAnnualSale);
  await render();

  expect(annualToggle().getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toContain(
    "20% off the first payment of a new Studio annual membership"
  );
  expect(card("Studio").querySelector("s")?.textContent).toContain("$390.00");
  expect(card("Studio").textContent).toContain("$312.00");

  await act(async () => monthlyToggle().click());
  expect(monthlyToggle().getAttribute("aria-pressed")).toBe("true");
  expect(card("Studio").querySelector("s")).toBeNull();
  expect(host.querySelector("#addon-storage-250")?.textContent).toContain("$10.00");
  expect(host.querySelector(".commerce-fee-calculator")?.textContent).toContain("$380/mo");
  expect(host.querySelector(".commerce-fee-calculator")?.textContent).toContain("$1,000/mo");

  expect(host.querySelector(".commerce-wide-compare table")).toBeNull();
  const toggle = host.querySelector(".commerce-compare-toggle") as HTMLButtonElement;
  await act(async () => toggle.click());
  expect(host.querySelector(".commerce-wide-compare table")?.textContent).toContain("License Key API");
});

it("shows 50% first-year annual intro to eligible users, hides it once claimed, never stacks, and exposes prorated annual upgrade for monthly subscribers", async () => {
  const introOffer = {
    eligible: true,
    percent: 50,
    tiers: ["pro", "studio"],
    firstPayment: { pro: 9500, studio: 19500 }
  };

  // 1. Eligible guest/new user sees 50% off Pro ($95) and Studio ($195) without fake limited-time copy or add-on discounts
  pricing.value = optionAData(null, { annualIntroOffer: introOffer });
  await render();
  expect(annualToggle().textContent).toContain("50% off 1st year");
  expect(host.querySelector(".commerce-annual-intro")?.textContent).toContain("Take 50% off your first yearly subscription");
  expect(host.textContent?.toLowerCase()).not.toContain("limited time");
  expect(host.textContent).not.toContain("—");
  expect(card("Pro").querySelector("s")?.textContent).toContain("$190.00");
  expect(card("Pro").textContent).toContain("$95.00");
  expect(card("Studio").querySelector("s")?.textContent).toContain("$390.00");
  expect(card("Studio").textContent).toContain("$195.00");
  // Add-ons remain full price
  expect(host.querySelector("#addon-storage-250")?.textContent).toContain("$100.00");
  expect(host.querySelector("#standalone-glint-pass")?.textContent).toContain("$29.99");

  // 2. Never stacks with a smaller Admin sale (50% wins over 20%), and yields to a larger Admin sale (60% wins over 50%)
  pricing.value = optionAData(studioAnnualSale, { annualIntroOffer: introOffer });
  await render();
  expect(card("Studio").textContent).toContain("$195.00");
  expect(host.querySelector(".commerce-membership-sale")).toBeNull();

  pricing.value = optionAData(
    { percent: 60, tiers: ["studio"], periods: ["annual"], firstPayment: { studio: { annual: 15600 } } },
    { annualIntroOffer: introOffer }
  );
  await render();
  expect(card("Studio").textContent).toContain("$156.00");

  // 3. Active monthly subscriber (eligible) sees prorated AnnualUpgradeButton with 50% off on both Pro and Studio
  person.value = { id: "p_monthly", handle: "dev" };
  pricing.value = optionAData(null, {
    annualIntroOffer: introOffer,
    membership: { tier: "pro", name: "Pro", premium: true, platformFeeBps: 500, plan: "monthly", status: "active" }
  });
  await render();
  expect(card("Pro").querySelector('button[data-annual-upgrade="pro"]')?.textContent).toContain("50% off");
  expect(card("Studio").querySelector('button[data-annual-upgrade="studio"]')?.textContent).toContain("50% off");

  // 4. Already-claimed user sees standard annual pricing (no 50% intro banner) and prorated-only annual upgrade button
  pricing.value = optionAData(null, {
    annualIntroOffer: { eligible: false, percent: 50, tiers: ["pro", "studio"], firstPayment: {} },
    membership: { tier: "pro", name: "Pro", premium: true, platformFeeBps: 500, plan: "monthly", status: "active" }
  });
  await render();
  expect(host.querySelector(".commerce-annual-intro")).toBeNull();
  expect(card("Pro").querySelector("s")).toBeNull();
  expect(card("Pro").querySelector('button[data-annual-upgrade="pro"]')?.textContent).not.toContain("50% off");
});
