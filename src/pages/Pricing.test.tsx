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
  PurchaseButton: ({
    title,
    targetId,
    kind,
    className
  }: {
    title: string;
    targetId?: string;
    kind?: string;
    className?: string;
  }) => createElement("button", { className, "data-target": targetId, "data-kind": kind }, title),
  dollars: (cents: number) => `$${(cents / 100).toFixed(2)}`
}));
vi.mock("../components/MembershipTools", () => ({
  AnnualUpgradeButton: ({ tier, eligibleForIntro }: { tier: string; eligibleForIntro?: boolean }) =>
    createElement(
      "button",
      { "data-annual-upgrade": tier },
      eligibleForIntro ? `Upgrade to ${tier} Annual (50% off)` : `Upgrade to ${tier} Annual`
    ),
  UsageWarnings: () => null
}));
vi.mock("./MembershipWorkspace", () => ({ SellerSavings: () => null }));

import { Pricing, feeBreakEvenCents, saleScope } from "./Pricing";

const modularPricingData = (sale: unknown = null, extra: object = {}) => ({
  pricing: {
    activeTiers: ["free", "complete"],
    memberships: {
      free: {
        id: "free",
        name: "Free",
        purpose: "Core platform across Projects, Alloy, Testing, Storefront, Creator Channel, and Glint.",
        monthly: 0,
        annual: 0,
        introductions: 15,
        amityCredits: 25,
        storageBytes: 5_000_000_000,
        paidProducts: null,
        productCommissionBps: 1000,
        premium: false
      },
      complete: {
        id: "complete",
        name: "Foundry Complete",
        purpose: "All four suites bundled together plus the lowest 3% platform fee across Commerce and Live.",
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
    suites: {
      "suite-creator": {
        id: "suite-creator",
        name: "Creator Suite",
        category: "suite",
        summary: "5% Commerce fee, +100 GB storage, white-label portfolio, License Key API, and Glint Telemetry.",
        monthly: 1500,
        annual: 15000,
        stackable: false,
        storageBytes: 100_000_000_000,
        commerceCommissionBps: 500
      },
      "suite-alloy": {
        id: "suite-alloy",
        name: "Alloy Suite",
        category: "suite",
        summary: "400 Amity credits with Deep mode & Studio Memory, 75 applications, +100 GB, Team Radar, and Client Review Portals.",
        monthly: 1500,
        annual: 15000,
        stackable: false,
        storageBytes: 100_000_000_000,
        amityCredits: 400,
        introductions: 75
      },
      "suite-live": {
        id: "suite-live",
        name: "Live Suite",
        category: "suite",
        summary: "5% Live monetization fee, 1,200 min stored video, 8h streams, 90-day replays, Scheduled Posts, and analytics.",
        monthly: 1500,
        annual: 15000,
        stackable: false,
        liveCommissionBps: 500
      }
    },
    recurringAddons: {
      "suite-creator": {
        id: "suite-creator",
        name: "Creator Suite",
        category: "suite",
        summary: "5% Commerce fee and storefront tools.",
        monthly: 1500,
        annual: 15000,
        stackable: false,
        storageBytes: 100_000_000_000,
        commerceCommissionBps: 500
      },
      "suite-alloy": {
        id: "suite-alloy",
        name: "Alloy Suite",
        category: "suite",
        summary: "400 Amity Deep credits, 75 project applications, +100 GB, Team Radar, and Client Review Portals.",
        monthly: 1500,
        annual: 15000,
        stackable: false,
        storageBytes: 100_000_000_000
      },
      "suite-live": {
        id: "suite-live",
        name: "Live Suite",
        category: "suite",
        summary: "5% Live fee and 1,200 min video limits.",
        monthly: 1500,
        annual: 15000,
        stackable: false
      },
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
        minimum: "complete",
        suites: ["suite-creator"],
        title: "License Key API",
        description: "Auto-issued product license keys with activation caps."
      },
      {
        id: "client-review-portals",
        minimum: "complete",
        suites: ["suite-alloy"],
        title: "Client Review Portals",
        description: "Passcode-optional client review pages wired to Hub tasks and Workbench."
      },
      {
        id: "scheduled-posts",
        minimum: "complete",
        suites: ["suite-live"],
        title: "Scheduled Pulse posts",
        description: "Queue announcements and devlogs in advance."
      },
      {
        id: "glint-pass-included",
        minimum: "complete",
        playerPass: true,
        title: "Player Pass included",
        description: "Unmetered play on free Glint games, ad-free games and live streams, and live chat perks."
      }
    ]
  },
  membership: null,
  fullAccess: false,
  membershipSale: sale,
  glintPass: { available: true, monthly: 399, annual: 2999, status: { active: false } },
  amityAvailable: true,
  amityPacks: [
    { kind: "amity-pack-5", amount: 500, credits: 250 },
    { kind: "amity-pack-10", amount: 1000, credits: 600 }
  ],
  ...extra
});

const completeAnnualSale = {
  percent: 20,
  tiers: ["complete"],
  periods: ["annual"],
  firstPayment: { complete: { annual: 31200 } }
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
const planCard = (id: string) => host.querySelector(`#${id}`)!;
const annualToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Annual")
  ) as HTMLButtonElement;
const monthlyToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Monthly")
  ) as HTMLButtonElement;

it("describes sale scopes cleanly for Foundry Complete", () => {
  expect(saleScope({ tiers: ["complete"], periods: ["monthly", "annual"] })).toBe(
    "a new Foundry Complete membership, monthly or annual"
  );
  expect(saleScope({ tiers: ["complete"], periods: ["annual"] })).toBe(
    "a new Foundry Complete annual membership"
  );
  expect(saleScope({ tiers: ["complete"], periods: ["monthly"] })).toBe(
    "a new Foundry Complete monthly membership"
  );
});

it("computes exact modular monthly and annual break-even volumes", () => {
  const free = { monthly: 0, annual: 0, productCommissionBps: 1000 };
  const creatorSuite = { monthly: 1500, annual: 15000, productCommissionBps: 500 };
  const complete = { monthly: 3900, annual: 39000, productCommissionBps: 300 };
  expect(feeBreakEvenCents(free, creatorSuite, false)).toBe(30000);
  expect(feeBreakEvenCents(free, creatorSuite, true)).toBe(25000);
  expect(feeBreakEvenCents(creatorSuite, complete, false)).toBe(120000);
  expect(feeBreakEvenCents(creatorSuite, complete, true)).toBe(100000);
});

it("renders Free, Foundry Complete, all four modular suites, and +250 GB Storage with zero legacy SKUs", async () => {
  pricing.value = modularPricingData();
  await render();

  expect(planCard("foundry-free").textContent).toContain("10% flat");
  expect(planCard("foundry-free").textContent).toContain("5 GB");
  expect(planCard("foundry-free").textContent).toContain("120 min video");
  expect(planCard("foundry-free").textContent).toContain("15 applications");
  expect(planCard("foundry-free").textContent).toContain("25 Amity credits");

  expect(planCard("foundry-complete").textContent).toContain("3% flat");
  expect(planCard("foundry-complete").textContent).toContain("250 GB");
  expect(planCard("foundry-complete").textContent).toContain("3,600 min video");
  expect(planCard("foundry-complete").textContent).toContain("1,000 Amity credits");
  expect(planCard("foundry-complete").textContent).toContain("200 applications");

  expect(planCard("suite-creator").textContent).toContain("Creator Suite");
  expect(planCard("suite-creator").textContent).toContain("5% Commerce fee");
  expect(planCard("suite-creator").querySelector('button[data-target="suite-creator"]')).not.toBeNull();

  expect(planCard("suite-alloy").textContent).toContain("Alloy Suite");
  expect(planCard("suite-alloy").textContent).toContain("400 Amity credits/mo");
  expect(planCard("suite-alloy").querySelector('button[data-target="suite-alloy"]')).not.toBeNull();

  expect(planCard("suite-live").textContent).toContain("Live Suite");
  expect(planCard("suite-live").textContent).toContain("1,200 min stored video");
  expect(planCard("suite-live").querySelector('button[data-target="suite-live"]')).not.toBeNull();

  expect(planCard("player-pass").textContent).toContain("Player Pass");
  expect(planCard("player-pass").textContent).toContain("Ad-free games and live streams");
  expect(planCard("player-pass").textContent).toContain("$29.99");

  expect(planCard("addon-storage-250").textContent).toContain("+250 GB R2 Storage");
  expect(planCard("addon-storage-250").textContent).toContain("$100.00");
  expect(planCard("addon-storage-250").querySelector('button[data-target="addon-storage-250"]')).not.toBeNull();

  expect(planCard("amity-pack-5").textContent).toContain("250 Amity Credits");
  expect(planCard("amity-pack-5").textContent).toContain("$5.00");
  expect(planCard("amity-pack-5").querySelector('button[data-kind="amity-pack-5"]')).not.toBeNull();

  expect(planCard("amity-pack-10").textContent).toContain("600 Amity Credits");
  expect(planCard("amity-pack-10").textContent).toContain("$10.00");
  expect(planCard("amity-pack-10").querySelector('button[data-kind="amity-pack-10"]')).not.toBeNull();

  // Verify visual DOM order: Free Core -> Modular Suites -> Foundry Complete (never Complete at the top)
  const freeEl = planCard("foundry-free");
  const alloyEl = planCard("suite-alloy");
  const completeEl = planCard("foundry-complete");
  expect(Boolean(freeEl.compareDocumentPosition(alloyEl) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  expect(Boolean(alloyEl.compareDocumentPosition(completeEl) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

  const fullText = host.textContent || "";
  expect(fullText).not.toContain("Custom Plan");
  expect(fullText).not.toContain("Feature Pack");
  expect(fullText).not.toContain("Alloy Express");
  expect(fullText).not.toContain("Glint Pass");
  expect(fullText).not.toContain("$19.00");
  expect(fullText).not.toContain("0%-fee");
  expect(fullText).not.toContain("0% Foundry fee");
  expect(fullText).not.toContain("—");
});

it("defaults to Annual billing, supports Monthly toggle, applies sales accurately, and renders 6-column Feature Matrix inline", async () => {
  pricing.value = modularPricingData(completeAnnualSale);
  await render();

  expect(annualToggle().getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toContain(
    "20% off the first payment of a new Foundry Complete annual membership"
  );
  expect(planCard("foundry-complete").querySelector("s")?.textContent).toContain("$390.00");
  expect(planCard("foundry-complete").textContent).toContain("$312.00");

  await act(async () => monthlyToggle().click());
  expect(monthlyToggle().getAttribute("aria-pressed")).toBe("true");
  expect(planCard("foundry-complete").querySelector("s")).toBeNull();
  expect(planCard("addon-storage-250").textContent).toContain("$10.00");
  expect(host.querySelector(".commerce-fee-calculator")?.textContent).toContain("$300/mo");
  expect(host.querySelector(".commerce-fee-calculator")?.textContent).toContain("$1,200/mo");

  expect(host.querySelector(".commerce-compare-toggle")).toBeNull();
  const compareTable = host.querySelector(".commerce-wide-compare table");
  const tableText = compareTable?.textContent || "";
  expect(tableText).toContain("License Key API");
  expect(tableText).toContain("Client Review Portals");
  expect(tableText).toContain("Scheduled Pulse posts");
  expect(tableText).toContain("Player Pass");

  // Verify included/excluded cell markers and mobile plan labels for responsive card rendering.
  const firstRow = compareTable?.querySelector("tbody tr");
  const includedLabels = Array.from(
    firstRow?.querySelectorAll('td[data-included="true"] .commerce-compare-plan-label') || []
  ).map(el => el.textContent);
  expect(includedLabels).toEqual(["Free", "Alloy", "Live", "Player Pass", "Creator", "Complete"]);

  const rows = Array.from(compareTable?.querySelectorAll("tbody tr") || []);
  const licenseRow = rows.find(row => row.textContent?.includes("License Key API"));
  const licenseIncluded = Array.from(
    licenseRow?.querySelectorAll('td[data-included="true"] .commerce-compare-plan-label') || []
  ).map(el => el.textContent);
  expect(licenseIncluded).toEqual(["Creator", "Complete"]);
  expect(licenseRow?.querySelectorAll('td[data-included="false"]').length).toBe(4);
});

it("shows 50% first-year annual intro across Foundry Complete and all 3 paid suites (not Storage or Player Pass), never stacks, and exposes prorated annual upgrade", async () => {
  const introOffer = {
    eligible: true,
    percent: 50,
    tiers: ["complete"],
    addons: ["suite-creator", "suite-alloy", "suite-live"],
    firstPayment: { complete: 19500 },
    addonFirstPayment: {
      "suite-creator": 7500,
      "suite-alloy": 7500,
      "suite-live": 7500
    }
  };

  pricing.value = modularPricingData(null, { annualIntroOffer: introOffer });
  await render();
  expect(annualToggle().textContent).toContain("50% off 1st year");
  expect(host.querySelector(".commerce-annual-intro")?.textContent).toContain("Take 50% off your first yearly subscription");
  expect(host.textContent?.toLowerCase()).not.toContain("limited time");
  expect(host.textContent).not.toContain("—");

  expect(planCard("foundry-complete").querySelector("s")?.textContent).toContain("$390.00");
  expect(planCard("foundry-complete").textContent).toContain("$195.00");
  for (const suiteId of ["suite-creator", "suite-alloy", "suite-live"]) {
    expect(planCard(suiteId).querySelector("s")?.textContent).toContain("$150.00");
    expect(planCard(suiteId).textContent).toContain("$75.00");
  }
  // Storage and Player Pass remain full price
  expect(planCard("addon-storage-250").querySelector("s")).toBeNull();
  expect(planCard("addon-storage-250").textContent).toContain("$100.00");
  expect(planCard("player-pass").querySelector("s")).toBeNull();
  expect(planCard("player-pass").textContent).toContain("$29.99");

  // Never stacks with smaller Admin sale (50% wins over 20%), yields to larger Admin sale (60% wins over 50%)
  pricing.value = modularPricingData(completeAnnualSale, { annualIntroOffer: introOffer });
  await render();
  expect(planCard("foundry-complete").textContent).toContain("$195.00");
  expect(host.querySelector(".commerce-membership-sale")).toBeNull();

  pricing.value = modularPricingData(
    { percent: 60, tiers: ["complete"], periods: ["annual"], firstPayment: { complete: { annual: 15600 } } },
    { annualIntroOffer: introOffer }
  );
  await render();
  expect(planCard("foundry-complete").textContent).toContain("$156.00");

  // Active monthly Complete subscriber sees prorated AnnualUpgradeButton with 50% off and Included in Complete badges on suites
  person.value = { id: "p_monthly", handle: "dev" };
  pricing.value = modularPricingData(null, {
    annualIntroOffer: introOffer,
    membership: { tier: "complete", name: "Foundry Complete", premium: true, platformFeeBps: 300, plan: "monthly", status: "active" }
  });
  await render();
  expect(planCard("foundry-complete").querySelector('button[data-annual-upgrade="complete"]')?.textContent).toContain("50% off");
  expect(planCard("suite-creator").textContent).toContain("Included in Complete");
  expect(planCard("suite-alloy").textContent).toContain("Included in Complete");
  expect(planCard("suite-live").textContent).toContain("Included in Complete");

  // Already-claimed user sees standard annual pricing (no 50% intro banner)
  pricing.value = modularPricingData(null, {
    annualIntroOffer: { eligible: false, percent: 50, tiers: ["complete"], addons: ["suite-creator", "suite-alloy", "suite-live"], firstPayment: {}, addonFirstPayment: {} },
    membership: { tier: "complete", name: "Foundry Complete", premium: true, platformFeeBps: 300, plan: "monthly", status: "active" }
  });
  await render();
  expect(host.querySelector(".commerce-annual-intro")).toBeNull();
  expect(planCard("foundry-complete").querySelector("s")).toBeNull();
  expect(planCard("foundry-complete").querySelector('button[data-annual-upgrade="complete"]')?.textContent).not.toContain("50% off");
});
