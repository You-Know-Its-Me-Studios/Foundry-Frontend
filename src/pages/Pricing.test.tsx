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
  PurchaseButton: ({ title, className }: { title: string; className?: string }) =>
    createElement("button", { className }, title),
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
const render = (initialEntry = "/pricing") =>
  act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [initialEntry] },
        createElement(Pricing)
      )
    )
  );
const card = (name: string) => [...host.querySelectorAll(".commerce-plan")].find(section => section.querySelector("h2")?.textContent === name)!;
// The Annual button also shows the annual saving.
const annualToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Annual")
  ) as HTMLButtonElement;
const monthlyToggle = () =>
  [...host.querySelectorAll('[aria-label="Billing period"] button')].find(button =>
    button.textContent?.startsWith("Monthly")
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

it("defaults to Annual billing with Save 2 months badge and discounts only covered plans and periods", async () => {
  pricing.value = data(proAnnual);
  await render();
  expect(annualToggle().getAttribute("aria-pressed")).toBe("true");
  expect(annualToggle().textContent).toContain("Save 2 months");
  expect(host.querySelector(".commerce-membership-sale")?.textContent).toContain("20% off the first payment of a new Pro annual membership");
  // Annual is default, so Pro annual discount applies right away while Plus is undiscounted.
  expect(card("PRO").querySelector("s")?.textContent).toContain("$390.00");
  expect(card("PRO").textContent).toContain("$312.00");
  expect(card("PLUS").querySelector("s")).toBeNull();
  // Switching to Monthly removes the annual-only discount.
  await act(async () => monthlyToggle().click());
  expect(monthlyToggle().getAttribute("aria-pressed")).toBe("true");
  expect(card("PRO").querySelector("s")).toBeNull();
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

it("collapses the full feature comparison matrix behind Compare all features and expands on click", async () => {
  pricing.value = data(null);
  await render();
  expect(host.querySelector(".commerce-wide-compare table")).toBeNull();
  expect(host.querySelector(".commerce-mobile-compare")).toBeNull();
  const toggle = host.querySelector(".commerce-compare-toggle") as HTMLButtonElement;
  expect(toggle?.textContent).toBe("Compare all features");
  await act(async () => toggle.click());
  expect(host.querySelector(".commerce-wide-compare table")).not.toBeNull();
  expect(host.querySelector(".commerce-mobile-compare table")).not.toBeNull();
  expect(toggle.textContent).toBe("Hide feature comparison");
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
      minimum: "free",
      title: "Alloy workspace access",
      description: "Pulse, direct and group messages, Hubs, Kanban Boards, and Workbench review."
    }
  ] as never;
  pricing.value = base;
  await render();

  expect(card("FREE").textContent).toContain("Full Alloy workspace");
  expect(card("FREE").textContent).toContain("13 zero-auth /mcp/public tools & 50+ free MCP tools for Claude Code, Cursor & Codex");
  expect(host.textContent).not.toMatch(/affiliate/i);
  expect(card("PLUS").textContent).toContain("Glint Pass included");
  expect(card("PLUS").textContent).toContain("Custom-domain portfolio");
  expect(card("PLUS").textContent).toContain("Storefront bundles");
  expect(card("PRO").textContent).toContain("Team chemistry");
  expect(card("PRO").textContent).toContain("External Client Review Portals");

  const toggle = host.querySelector(".commerce-compare-toggle") as HTMLButtonElement;
  await act(async () => toggle.click());
  const desktopTable = host.querySelector(".commerce-wide-compare table")!;
  expect(desktopTable.textContent).toContain(
    "Pulse, direct and group messages, Hubs, Kanban Boards, and Workbench review."
  );

  // Default is Annual; break-even figures reflect annual rates first, then monthly after toggling.
  const calculator = host.querySelector(".commerce-fee-calculator")!;
  expect(calculator.textContent).toContain("$316.67/mo");
  expect(calculator.textContent).toContain("$833.34/mo");

  await act(async () => monthlyToggle().click());
  expect(calculator.textContent).toContain("$380/mo");
  expect(calculator.textContent).toContain("$1,000/mo");
  // Default $500/mo sales: Free=$50, Plus=$44 ($19 + $25), Pro=$54 ($39 + $15) => Plus is lowest.
  const bestMonthly = calculator.querySelector(".commerce-fee-card.is-best")!;
  expect(bestMonthly.textContent).toContain("PLUS");
});

it("uses outcome-focused copy on Amity credit pack cards without wholesale API cost phrasing", async () => {
  pricing.value = data(null, {
    amityAvailable: true,
    amityPacks: [{ kind: "amity-pack-5", amount: 500, credits: 250 }]
  });
  await render();
  const passesTab = [...host.querySelectorAll('[role="tab"]')].find(tab =>
    tab.textContent?.includes("Standalone Passes")
  ) as HTMLButtonElement;
  await act(async () => passesTab.click());
  const packCard = host.querySelector("#amity-amity-pack-5")!;
  expect(packCard.textContent).toContain("One-time top-up for extra Amity AI replies");
  expect(packCard.textContent).toContain("$0.02/credit");
  expect(packCard.textContent).toContain("refunded pro-rata");
  expect(packCard.textContent).not.toContain("Anthropic API token processing");
  expect(packCard.textContent).not.toContain("platform overhead");
});

it("renders Option C persona tiers, Custom Plan Builder with Studio auto-cap, and standalone Glint Pass showcase", async () => {
  pricing.value = {
    pricing: {
      memberships: {
        free: plan("free", 0, 0, 1000),
        solo: { ...plan("solo", 1500, 15000, 800), name: "Solo", amityCredits: 300, storageBytes: 50e9 },
        creator: { ...plan("creator", 2400, 24000, 500), name: "Creator", amityCredits: 600, storageBytes: 150e9 },
        studio: { ...plan("studio", 3900, 39000, 300), name: "Studio", amityCredits: 1200, storageBytes: 500e9 },
        plus: plan("plus", 1900, 19000, 500),
        pro: plan("pro", 3900, 39000, 300)
      },
      marketplaceFeeBps: 1000,
      featureMatrix: [],
      featurePacks: {
        "pack-portfolio": { id: "pack-portfolio", name: "Portfolio & Client Pack", tagline: "White-label portfolio", monthly: 900, annual: 9000, features: ["portfolio-publishing"] },
        "pack-storefront": { id: "pack-storefront", name: "Storefront & Seller Pack", tagline: "5% fee + promotions", monthly: 1200, annual: 12000, features: ["storefront-promotions"], productCommissionBps: 500 },
        "pack-gamedev": { id: "pack-gamedev", name: "Game Dev & Glint Pack", tagline: "Glint Pass + telemetry", monthly: 900, annual: 9000, features: ["glint-pass-included"] },
        "pack-team": { id: "pack-team", name: "Team & Studio Pack", tagline: "Team radar + portals", monthly: 1400, annual: 14000, features: ["team-radar"] }
      },
      recurringAddons: {
        "addon-alloy-express": { id: "addon-alloy-express", name: "Alloy Express Pass", summary: "250 MB uploads", monthly: 599, annual: 5990, category: "alloy", stackable: false }
      },
      oneTimePasses: {
        "bid-pack-15": { kind: "bid-pack-15", name: "15 Project Bids Pack", summary: "Never expire", amount: 499, category: "bids", bids: 15 },
        "pass-launch-sprint": { kind: "pass-launch-sprint", name: "14-Day Launch Sprint Pass", summary: "Burst pass", amount: 1499, category: "sprint", durationDays: 14 }
      }
    },
    membership: null,
    fullAccess: false,
    glintPass: { monthly: 399, annual: 2999, status: { active: false } }
  };
  await render();

  // 4 Persona cards shown on Roles tab
  expect(card("FREE")).toBeTruthy();
  expect(card("Solo")).toBeTruthy();
  expect(card("Creator")).toBeTruthy();
  expect(card("Studio")).toBeTruthy();
  expect(card("Solo").textContent).toContain("Glint Pass included");

  // Fee calculator also renders all 4 tiers including Solo
  const feeCards = [...host.querySelectorAll(".commerce-fee-card")];
  expect(feeCards.length).toBe(4);
  expect(feeCards.map(el => el.querySelector("h3")?.textContent)).toEqual([
    "FREE",
    "Solo",
    "Creator",
    "Studio"
  ]);

  // Bridge copy reflects all 4 Feature Packs (not 1 to 3).
  expect(host.textContent).toContain("Combine 1 to 4 Feature Packs");
  expect(host.textContent).not.toContain("1 to 3 Feature Packs");

  // Switch to Custom Plan Builder (Annual is default).
  const customTab = [...host.querySelectorAll('[role="tab"]')].find(tab =>
    tab.textContent?.includes("Build a Custom Plan")
  ) as HTMLButtonElement;
  await act(async () => customTab.click());
  const packButtons = [...host.querySelectorAll("button.custom-pack-card")] as HTMLButtonElement[];
  expect(packButtons.length).toBe(4);
  // Portfolio ($90/yr) + Storefront ($120/yr) = $210/yr < Creator ($240/yr): must NOT show a false "Save with Creator" banner.
  await act(async () => {
    packButtons[1].click();
  });
  expect(host.querySelector(".custom-autocap-banner")).toBeNull();

  // Adding Game Dev ($90/yr) => $300/yr > Creator ($240/yr): shows Creator savings using the active annual rate.
  await act(async () => {
    packButtons[2].click();
  });
  const creatorBanner = host.querySelector(".custom-autocap-banner")?.textContent || "";
  expect(creatorBanner).toContain("Save with Creator ($240.00/yr)");
  expect(creatorBanner).not.toContain("$24/mo");

  // Removing Game Dev and adding Team ($140/yr) => $350/yr ($35/mo) triggers Studio Auto-Cap without false "unlimited products" claim.
  await act(async () => {
    packButtons[2].click();
    packButtons[3].click();
  });
  const studioBanner = host.querySelector(".custom-autocap-banner")?.textContent || "";
  expect(studioBanner).toContain("Studio");
  expect(studioBanner).not.toContain("unlimited products");

  // Switch to Standalone Passes & Top-Ups tab: Glint Pass subhead matches active Annual rate ($29.99/yr), then $3.99/mo in Monthly.
  const passesTab = [...host.querySelectorAll('[role="tab"]')].find(tab =>
    tab.textContent?.includes("Standalone Passes")
  ) as HTMLButtonElement;
  await act(async () => passesTab.click());
  expect(host.textContent).toContain("Glint Pass (Standalone Gamer Pass)");
  expect(host.textContent).toContain("on Glint at $29.99/yr");
  expect(host.textContent).not.toContain("on Glint at $3.99/mo");
  await act(async () => monthlyToggle().click());
  expect(host.textContent).toContain("on Glint at $3.99/mo");
  expect(host.textContent).toContain("15 Project Bids Pack");
  expect(host.textContent).toContain("14-Day Launch Sprint Pass");
  expect(host.textContent).not.toContain("Peecho");
  expect(host.textContent).not.toContain("NFC");
});

it("deep-links ?feature=<id> to the exact unlocking tier with Custom Plan pack option, gates Studio seats, fixes FAQ fees, and restores ?plan & ?interval", async () => {
  const personaData = (membership: unknown = null, fullAccess = false) => ({
    pricing: {
      memberships: {
        free: plan("free", 0, 0, 1000),
        solo: {
          ...plan("solo", 1500, 15000, 800),
          name: "Solo",
          amityCredits: 300,
          storageBytes: 50e9,
          features: ["nda-portfolio-vault", "link-in-bio-hub"]
        },
        creator: {
          ...plan("creator", 2400, 24000, 500),
          name: "Creator",
          amityCredits: 400,
          storageBytes: 100e9,
          features: ["nda-portfolio-vault", "link-in-bio-hub", "private-playtests"]
        },
        studio: {
          ...plan("studio", 3900, 39000, 300),
          name: "Studio",
          amityCredits: 1000,
          storageBytes: 250e9,
          features: ["nda-portfolio-vault", "link-in-bio-hub", "private-playtests", "client-review-portals"]
        }
      },
      marketplaceFeeBps: 1000,
      featureMatrix: [
        {
          id: "nda-portfolio-vault",
          minimum: "solo",
          pack: "pack-portfolio",
          title: "Password-protected NDA portfolio vaults",
          description: "Gate confidential client work behind a passcode."
        },
        {
          id: "client-review-portals",
          minimum: "studio",
          pack: "pack-team",
          title: "External client & publisher review portals",
          description: "Share passcode-gated review links."
        }
      ],
      featurePacks: {
        "pack-portfolio": {
          id: "pack-portfolio",
          name: "Portfolio & Freelance Pack",
          tagline: "White-label portfolio",
          monthly: 900,
          annual: 9000,
          features: ["nda-portfolio-vault"]
        },
        "pack-team": {
          id: "pack-team",
          name: "Team & Client Ops Pack",
          tagline: "Client review portals",
          monthly: 1400,
          annual: 14000,
          features: ["client-review-portals"]
        }
      },
      recurringAddons: {
        "addon-studio-seat": {
          id: "addon-studio-seat",
          name: "Extra Studio Team Seat",
          summary: "Add a studio seat",
          monthly: 900,
          annual: 9000,
          category: "seats",
          stackable: true,
          requiresStudioOwner: true
        }
      }
    },
    membership,
    fullAccess
  });

  // 1. ?feature=nda-portfolio-vault highlights Solo and offers Portfolio Pack in Custom Plan
  pricing.value = personaData();
  await render("/pricing?feature=nda-portfolio-vault&returnTo=/workspace/publishing");
  expect(card("Solo").className).toContain("is-selected");
  expect(card("Creator").className).not.toContain("is-selected");
  const banner = host.querySelector(".pricing-feature-banner")!;
  expect(banner.textContent).toContain("Unlock with Solo");
  expect(banner.textContent).toContain("Or get just this pack with Custom Plan");
  // FAQ fees match catalog (10% Free, 8% Solo, 5% Creator, 3% Studio; not "10% Free & Solo")
  const faq = host.querySelector("#marketplace-plans")!;
  expect(faq.textContent).toContain("10% Free, 8% Solo, 5% Creator, 3% Studio");
  expect(faq.textContent).not.toContain("Free & Solo");

  // 2. Non-Studio user sees disabled "Requires Studio plan" on addon-studio-seat
  const passesTab = [...host.querySelectorAll('[role="tab"]')].find(tab =>
    tab.textContent?.includes("Standalone Passes")
  ) as HTMLButtonElement;
  await act(async () => passesTab.click());
  const seatCard = host.querySelector("#addon-addon-studio-seat")!;
  const gatedBtn = seatCard.querySelector("button[disabled]") as HTMLButtonElement;
  expect(gatedBtn?.textContent).toBe("Requires Studio plan");

  // 3. Returning with ?plan=solo&interval=month auto-applies Monthly + Solo selection
  await act(async () => root.unmount());
  root = createRoot(host);
  pricing.value = personaData({ tier: "studio", name: "Studio" });
  person.value = { id: "studio-owner" };
  await render("/pricing?plan=solo&interval=month");
  expect(monthlyToggle().getAttribute("aria-pressed")).toBe("true");
  expect(card("Solo").className).toContain("is-selected");

  // Studio owner sees active purchase button for addon-studio-seat
  const passesTab2 = [...host.querySelectorAll('[role="tab"]')].find(tab =>
    tab.textContent?.includes("Standalone Passes")
  ) as HTMLButtonElement;
  await act(async () => passesTab2.click());
  const seatCardStudio = host.querySelector("#addon-addon-studio-seat")!;
  expect(seatCardStudio.querySelector("button[disabled]")).toBeNull();
  expect(seatCardStudio.textContent).toContain("Add · $9.00/mo");
});
