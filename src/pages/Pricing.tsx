import { ArrowRight, Check } from "@/components/icons";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { expansionServices, useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import {
  MembershipChangeButton,
  UsageWarnings,
  safeTaskReturn
} from "../components/MembershipTools";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import type {
  CatalogTier,
  CustomPlanConfig,
  FeaturePackId,
  MembershipBenefits,
  OneTimePassKind,
  RecurringAddonId
} from "../domain/expansion";
import { glintUrl } from "../domain/origins";
import { partnershipApi } from "../partnerships/api";
import { CREATOR_PARTNERSHIPS_FEATURE, useFeature } from "../platform/state";
import { SellerSavings } from "./MembershipWorkspace";
import "../foundry-commerce.css";
import "./pricing.css";

type DisplayTierId = CatalogTier;
type PricingTab = "roles" | "custom" | "passes";

const TIER_LABELS: Record<Exclude<CatalogTier, "free">, string> = {
  solo: "Solo",
  creator: "Creator",
  studio: "Studio",
  plus: "Plus",
  pro: "Pro"
};

/** "a new Studio annual membership", "a new Plus or Pro membership, monthly or annual", ... */
export function saleScope(sale: {
  tiers: Exclude<CatalogTier, "free">[];
  periods: ("monthly" | "annual")[];
}) {
  const order: Exclude<CatalogTier, "free">[] = ["solo", "creator", "studio", "plus", "pro"];
  const plans = order
    .filter(tier => sale.tiers.includes(tier))
    .map(tier => TIER_LABELS[tier]);
  const periods = (["monthly", "annual"] as const).filter(period => sale.periods.includes(period));
  const names =
    plans.length <= 2
      ? plans.join(" or ")
      : `${plans.slice(0, -1).join(", ")} or ${plans.at(-1)}`;
  return periods.length === 1
    ? `a new ${names} ${periods[0]} membership`
    : `a new ${names} membership, monthly or annual`;
}

function featureIncludedInPlan(
  plan: MembershipBenefits,
  feature: { id: string; minimum: string }
) {
  if (Array.isArray(plan.features) && plan.features.length > 0) {
    return plan.features.includes(feature.id);
  }
  const tierOrder = ["free", "solo", "creator", "studio"];
  const pPersona = tierOrder.indexOf(plan.id);
  const fPersona = tierOrder.indexOf(feature.minimum);
  if (pPersona >= 0 && fPersona >= 0) return pPersona >= fPersona;
  const legacyOrder = ["free", "plus", "pro"];
  const pIdx = legacyOrder.indexOf(plan.id);
  const fIdx = legacyOrder.indexOf(feature.minimum);
  if (pIdx >= 0 && fIdx >= 0) return pIdx >= fIdx;
  return plan.id === "studio" || plan.id === "pro" || feature.minimum === "free";
}

function wholeDollars(cents: number) {
  return cents % 100 === 0 ? `$${(cents / 100).toLocaleString("en-US")}` : dollars(cents);
}

/** Monthly sales in cents where upgrading from `from` to `to` breaks even purely on platform fee savings. */
export function feeBreakEvenCents(
  from: Pick<MembershipBenefits, "monthly" | "annual" | "productCommissionBps">,
  to: Pick<MembershipBenefits, "monthly" | "annual" | "productCommissionBps">,
  annual: boolean
): number | null {
  const spreadBps = from.productCommissionBps - to.productCommissionBps;
  if (spreadBps <= 0) return null;
  const deltaCostCents = annual ? to.annual - from.annual : to.monthly - from.monthly;
  if (deltaCostCents <= 0) return 0;
  return annual
    ? Math.ceil((deltaCostCents * 10000) / (12 * spreadBps))
    : Math.ceil((deltaCostCents * 10000) / spreadBps);
}

function SellerFeeCalculator({
  plans,
  annual
}: {
  plans: MembershipBenefits[];
  annual: boolean;
}) {
  const [monthlySalesDollars, setMonthlySalesDollars] = useState(500);
  const salesCents = Math.max(0, Math.round(monthlySalesDollars * 100));
  const freePlan = plans.find(p => p.id === "free") || plans[0];
  const midSeller = plans.find(p => p.id === "creator" || p.id === "plus");
  const topSeller = plans.find(p => p.id === "studio" || p.id === "pro");
  const sellerPlans = (plans.length ? plans : [freePlan, midSeller, topSeller]).filter(
    Boolean
  ) as MembershipBenefits[];
  const midBreakEven = midSeller ? feeBreakEvenCents(freePlan, midSeller, annual) : null;
  const topVsMidBreakEven =
    midSeller && topSeller ? feeBreakEvenCents(midSeller, topSeller, annual) : null;

  const freeFeeCents = Math.round((salesCents * freePlan.productCommissionBps) / 10000);
  const rows = sellerPlans.map(plan => {
    const monthlyPlanCents =
      plan.id === "free" ? 0 : annual ? Math.round(plan.annual / 12) : plan.monthly;
    const feeCents = Math.round((salesCents * plan.productCommissionBps) / 10000);
    const totalCents = monthlyPlanCents + feeCents;
    const savingsVsFreeCents = freeFeeCents - totalCents;
    return {
      plan,
      monthlyPlanCents,
      feeCents,
      totalCents,
      savingsVsFreeCents
    };
  });
  const lowestTotal = Math.min(...rows.map(row => row.totalCents));

  return (
    <section className="commerce-fee-calculator" aria-labelledby="fee-calculator-heading">
      <div className="commerce-fee-calculator-head">
        <div>
          <h2 id="fee-calculator-heading">See when lower platform fees pay for your plan</h2>
          <p className="muted">
            Enter your monthly paid sales across Marketplace products, courses, sessions, and Glint
            games. Stripe&apos;s card processing fees are separate.
          </p>
        </div>
        {(midBreakEven !== null || topVsMidBreakEven !== null) && (
          <p className="commerce-fee-breakeven" role="note">
            {midSeller && midBreakEven !== null && (
              <>
                <strong>{midSeller.name}</strong> pays for itself at{" "}
                <strong>{wholeDollars(midBreakEven)}/mo</strong> in sales
                {topSeller && topVsMidBreakEven !== null ? " · " : "."}
              </>
            )}
            {topSeller && midSeller && topVsMidBreakEven !== null && (
              <>
                <strong>{topSeller.name}</strong> costs less than {midSeller.name} above{" "}
                <strong>{wholeDollars(topVsMidBreakEven)}/mo</strong>.
              </>
            )}
          </p>
        )}
      </div>

      <div className="commerce-fee-controls">
        <label className="commerce-fee-slider-label" htmlFor="pricing-sales-range">
          <span>Estimated monthly sales</span>
          <strong>${monthlySalesDollars.toLocaleString("en-US")}/mo</strong>
        </label>
        <div className="commerce-fee-inputs">
          <input
            id="pricing-sales-range"
            type="range"
            min={0}
            max={3000}
            step={20}
            value={Math.min(3000, monthlySalesDollars)}
            aria-label="Estimated monthly sales slider"
            onChange={event => setMonthlySalesDollars(Number(event.target.value))}
          />
          <label className="commerce-fee-number">
            <span className="sr-only">Estimated monthly sales in USD</span>
            <span aria-hidden="true">$</span>
            <input
              type="number"
              min={0}
              max={100000}
              step={10}
              value={monthlySalesDollars}
              onChange={event => {
                const parsed = Number(event.target.value);
                setMonthlySalesDollars(
                  Number.isFinite(parsed) ? Math.max(0, Math.min(100000, Math.round(parsed))) : 0
                );
              }}
            />
          </label>
        </div>
      </div>

      <div className={`commerce-fee-results${rows.length === 4 ? " is-four-col" : ""}`}>
        {rows.map(({ plan, monthlyPlanCents, feeCents, totalCents, savingsVsFreeCents }) => {
          const isLowest = totalCents === lowestTotal;
          return (
            <article
              key={plan.id}
              className={`commerce-fee-card${isLowest ? " is-best" : ""}`}
            >
              <div className="commerce-fee-card-head">
                <h3>{plan.name}</h3>
                {isLowest && <span className="commerce-plan-badge">Lowest total cost</span>}
              </div>
              <dl className="commerce-fee-breakdown">
                <div className="commerce-fee-total">
                  <dt>Total Foundry cost</dt>
                  <dd>{dollars(totalCents)}/mo</dd>
                </div>
                <div>
                  <dt>Platform fee ({plan.productCommissionBps / 100}%)</dt>
                  <dd>{dollars(feeCents)}/mo</dd>
                </div>
                <div>
                  <dt>{annual && plan.id !== "free" ? "Membership (annual eq.)" : "Membership"}</dt>
                  <dd>{dollars(monthlyPlanCents)}/mo</dd>
                </div>
              </dl>
              {plan.id !== "free" && (
                <p className="commerce-fee-net">
                  {savingsVsFreeCents > 0
                    ? `Saves ${dollars(savingsVsFreeCents)}/mo vs Free in fees alone.`
                    : `Net ${dollars(Math.abs(savingsVsFreeCents))}/mo after fee savings.`}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

const DEFAULT_CUSTOM_PLAN: CustomPlanConfig = {
  packs: ["pack-portfolio"],
  storageTier: "none",
  amityTier: "none",
  includeAlloyExpress: false,
  includeGlintPass: false
};

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const partnerships = useFeature(CREATOR_PARTNERSHIPS_FEATURE);
  const partnerLearning = useExpansion(`pricing:partner-learning:${partnerships}`, async () =>
    partnerships ? partnershipApi.catalog() : undefined
  );
  const [params, setParams] = useSearchParams();
  const planParam = params.get("plan");
  const intervalParam = params.get("interval");
  const requestedPass = params.get("pass") || "";
  const requestedAddon = params.get("addon") || "";
  const initialTab: PricingTab =
    params.get("tab") === "custom" || planParam === "custom"
      ? "custom"
      : params.get("tab") === "passes" || params.has("pack") || params.has("pass") || params.has("addon")
        ? "passes"
        : "roles";
  const [activeTab, setActiveTab] = useState<PricingTab>(initialTab);
  const [annual, setAnnual] = useState(() => intervalParam !== "month");
  const [selectedTier, setSelectedTier] = useState<DisplayTierId | null>(() =>
    planParam && ["free", "solo", "creator", "studio", "plus", "pro"].includes(planParam)
      ? (planParam as DisplayTierId)
      : null
  );
  const [customPlan, setCustomPlan] = useState<CustomPlanConfig>(DEFAULT_CUSTOM_PLAN);
  const [compareOpen, setCompareOpen] = useState(false);
  const person = usePerson();
  const location = useLocation();
  const requestedFeature = params.get("feature") || "";
  const p = state.data?.pricing;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const tiers = p?.memberships;
  const packs = state.data?.amityAvailable === false ? [] : (state.data?.amityPacks ?? []);
  const amityPending = state.data?.amityAvailable === false;
  const selectedPack = packs.find(pack => pack.kind === params.get("pack"))?.kind;
  const glintPassInfo = state.data?.glintPass;

  const hasPersonaTiers = Boolean(tiers?.solo && tiers?.creator && tiers?.studio);
  const tierList: MembershipBenefits[] = useMemo(() => {
    if (!tiers) return [];
    if (tiers.solo && tiers.creator && tiers.studio) {
      return [tiers.free, tiers.solo, tiers.creator, tiers.studio];
    }
    return [tiers.free, tiers.plus, tiers.pro].filter(Boolean) as MembershipBenefits[];
  }, [tiers]);

  const [mobileLeft, setMobileLeft] = useState<DisplayTierId>("free");
  const [mobileRight, setMobileRight] = useState<DisplayTierId>(hasPersonaTiers ? "creator" : "plus");

  useEffect(() => {
    if (hasPersonaTiers && (mobileRight === "plus" || mobileRight === "pro")) {
      setMobileRight("creator");
    }
  }, [hasPersonaTiers, mobileRight]);

  useEffect(() => {
    if (intervalParam === "month") setAnnual(false);
    else if (intervalParam === "year") setAnnual(true);
  }, [intervalParam]);

  useEffect(() => {
    if (!planParam) return;
    if (planParam === "custom") {
      setActiveTab("custom");
    } else if (["free", "solo", "creator", "studio", "plus", "pro"].includes(planParam)) {
      setSelectedTier(planParam as DisplayTierId);
      setActiveTab("roles");
    }
  }, [planParam]);

  const selectBillingPeriod = (nextAnnual: boolean) => {
    setAnnual(nextAnnual);
    if (params.has("interval")) {
      const next = new URLSearchParams(params);
      next.set("interval", nextAnnual ? "year" : "month");
      setParams(next, { replace: true });
    }
  };

  const selectTab = (nextTab: PricingTab) => {
    setActiveTab(nextTab);
    const next = new URLSearchParams(params);
    if (nextTab === "roles") next.delete("tab");
    else next.set("tab", nextTab);
    setParams(next, { replace: true });
  };

  const packReturn = (kind: string) => {
    const next = new URLSearchParams(params);
    next.set("pack", kind);
    next.set("tab", "passes");
    return `${location.pathname}?${next}`;
  };

  useEffect(() => {
    if (selectedPack) {
      setActiveTab("passes");
      document.getElementById(`amity-${selectedPack}`)?.scrollIntoView({ block: "center" });
    } else if (requestedPass) {
      setActiveTab("passes");
      document.getElementById(`pass-${requestedPass}`)?.scrollIntoView({ block: "center" });
    } else if (requestedAddon) {
      setActiveTab("passes");
      document.getElementById(`addon-${requestedAddon}`)?.scrollIntoView({ block: "center" });
    }
  }, [selectedPack, requestedPass, requestedAddon]);

  const sale =
    fullAccess || !(current && current.tier !== "free") ? state.data?.membershipSale : undefined;

  const featurePacks = p?.featurePacks;
  const recurringAddons = p?.recurringAddons;
  const oneTimePasses = p?.oneTimePasses;

  // Live Custom Plan calculation matching server buildCustomPlan()
  const customCalc = useMemo(() => {
    let monthly = 0;
    let annualTotal = 0;
    let bids = 10;
    let amity = 25;
    let storageGb = 5;
    let feeBps = 1000;
    let paidProducts: number | null = null;
    const chosenItems: { id: string; name: string; monthly: number; annual: number }[] = [];
    const hasGameDevPack = customPlan.packs.includes("pack-gamedev");

    for (const packId of customPlan.packs) {
      const def = featurePacks?.[packId];
      if (!def) continue;
      monthly += def.monthly;
      annualTotal += def.annual;
      chosenItems.push({ id: def.id, name: def.name, monthly: def.monthly, annual: def.annual });
      if (def.introductions && def.introductions > bids) bids = def.introductions;
      if (def.productCommissionBps !== undefined) feeBps = Math.min(feeBps, def.productCommissionBps);
      if (def.paidProducts === null) paidProducts = null;
      else if (typeof def.paidProducts === "number" && paidProducts !== null)
        paidProducts = Math.max(paidProducts, def.paidProducts);
    }
    if (customPlan.storageTier !== "none") {
      const addon = recurringAddons?.[`addon-storage-${customPlan.storageTier}` as RecurringAddonId];
      if (addon) {
        monthly += addon.monthly;
        annualTotal += addon.annual;
        storageGb += Math.round(addon.storageBytes / 1e9);
        chosenItems.push({ id: addon.id, name: addon.name, monthly: addon.monthly, annual: addon.annual });
      }
    }
    if (customPlan.amityTier !== "none") {
      const addon = recurringAddons?.[`addon-amity-${customPlan.amityTier}` as RecurringAddonId];
      if (addon) {
        monthly += addon.monthly;
        annualTotal += addon.annual;
        amity = addon.amityCredits;
        chosenItems.push({ id: addon.id, name: addon.name, monthly: addon.monthly, annual: addon.annual });
      }
    }
    if (customPlan.includeAlloyExpress) {
      const addon = recurringAddons?.["addon-alloy-express"];
      if (addon) {
        monthly += addon.monthly;
        annualTotal += addon.annual;
        chosenItems.push({ id: addon.id, name: addon.name, monthly: addon.monthly, annual: addon.annual });
      }
    }
    if (customPlan.includeGlintPass && !hasGameDevPack) {
      monthly += 399;
      annualTotal += 2999;
      chosenItems.push({ id: "glint-pass", name: "Glint Pass", monthly: 399, annual: 2999 });
    }
    const studioMonthly = p?.customPlanCap?.studioMonthly ?? 3900;
    const nudgeThreshold = p?.customPlanCap?.nudgeThresholdMonthly ?? 3500;
    const activeTotal = annual ? annualTotal : monthly;
    const creatorThreshold = annual
      ? (tiers?.creator?.annual ?? 24000)
      : (tiers?.creator?.monthly ?? 2400);
    const soloThreshold = annual
      ? (tiers?.solo?.annual ?? 15000)
      : (tiers?.solo?.monthly ?? 1500);
    const onlySoloCompatible =
      !customPlan.packs.includes("pack-storefront") &&
      !customPlan.packs.includes("pack-gamedev") &&
      !customPlan.packs.includes("pack-team") &&
      customPlan.storageTier !== "250" &&
      customPlan.storageTier !== "1000" &&
      customPlan.amityTier !== "1000";

    const suggestStudio = monthly >= nudgeThreshold;
    const suggestCreator =
      !suggestStudio &&
      !customPlan.packs.includes("pack-team") &&
      (customPlan.packs.includes("pack-storefront") || customPlan.packs.includes("pack-gamedev")) &&
      activeTotal >= creatorThreshold;
    const suggestSolo =
      !suggestStudio &&
      !suggestCreator &&
      onlySoloCompatible &&
      activeTotal >= soloThreshold;

    return {
      monthly,
      annual: annualTotal,
      bids,
      amity,
      storageGb,
      feeBps,
      paidProducts,
      chosenItems,
      hasGameDevPack,
      suggestStudio,
      suggestCreator,
      suggestSolo,
      studioMonthly
    };
  }, [annual, customPlan, featurePacks, recurringAddons, p?.customPlanCap, tiers?.creator, tiers?.solo]);

  const togglePack = (packId: FeaturePackId) => {
    setCustomPlan(prev => ({
      ...prev,
      packs: prev.packs.includes(packId)
        ? prev.packs.filter(id => id !== packId)
        : [...prev.packs, packId]
    }));
  };

  const allowance = (plan: MembershipBenefits) => [
    `${plan.introductions} project applications per month (unused bids roll over up to ${plan.introductions * 2})`,
    ...(plan.amityCredits > 0
      ? [
          plan.id === "free"
            ? `${plan.amityCredits.toLocaleString()} Amity AI credits per month (Fast mode, verified email${amityPending ? ", coming soon" : ""})`
            : `${plan.amityCredits.toLocaleString()} Amity AI credits per month (Fast & Deep modes${amityPending ? ", coming soon" : ""})`
        ]
      : []),
    `${plan.storageBytes / 1e9} GB shared storage across Foundry, Alloy, courses, Marketplace, and Glint`,
    plan.paidProducts === null
      ? "Unlimited active paid & free products (bounded only by storage)"
      : `${plan.paidProducts} active paid products (free items always unlimited)`,
    `${plan.productCommissionBps / 100}% Foundry fee on paid products, courses, sessions, and Glint games`
  ];

  const comparison =
    p?.featureMatrix?.filter(
      feature => feature.id !== "premium-learning" || partnerLearning.data?.available === true
    ) || [];

  const partnerLearningIncluded = comparison.some(feature => feature.id === "premium-learning");

  const tierBadge = (plan: MembershipBenefits): string | null => {
    if (current?.tier === plan.id) return "Current plan";
    if (plan.id === "creator") return "Most popular";
    if (plan.id === "studio") return "All-Access";
    return null;
  };

  const tierIdentity = (plan: MembershipBenefits): string => {
    if (plan.id === "free") return "Start building, shipping & playing";
    if (plan.id === "solo") return "Solo devs, artists & freelancers";
    if (plan.id === "creator") return "Sellers, course authors & indie game devs";
    if (plan.id === "studio") return "Teams, agencies & full-stack studios";
    if (plan.id === "plus") return "Solo builders & creators";
    return "Teams & studios";
  };

  const tierHighlights = (plan: MembershipBenefits): { heading: string; items: string[] } => {
    if (plan.id === "free") {
      return {
        heading: "Included free forever",
        items: [
          "Full Alloy workspace (Pulse, DMs, Hubs, Rooms, Kanban, Workbench & Anchors)",
          "Business Card Studio: interactive front/back canvas editor, starter templates, logos, live QR & 300-DPI PDF/PNG",
          "Profiles, work samples, Scoped Trials & PDF/Word resume export",
          "13 zero-auth /mcp/public tools & 50+ free MCP tools for Claude Code, Cursor & Codex (Hive context, Kanban locks, Capsules, Glint & Marketplace)"
        ]
      };
    }
    if (plan.id === "solo") {
      return {
        heading: "Built for solo craft & freelancing",
        items: [
          "Glint Pass included ($3.99/mo value: unlimited free browser games)",
          "White-label custom-domain portfolio, NDA password vaults & Hire Me lead form",
          "Custom Link-in-Bio Hub with click analytics + Freelance Proposal & View-Receipt Kit",
          "Alloy Express (250 MB uploads, Hub branding, scheduled Pulse posts) + Matching Alerts",
          partnerLearningIncluded
            ? "Amity Studio Memory, MCP power tools (Studio Memory & AI release-note drafting) & partner learning"
            : "Amity Studio Memory & MCP power tools (Studio Memory & AI release-note drafting)"
        ]
      };
    }
    if (plan.id === "creator") {
      return {
        heading: "Everything in Solo, plus",
        items: [
          "Storefront bundles, Complete-the-Collection credit, discount codes & scheduled sales",
          "License Key API, Signed Outbound Webhooks & stable/beta release channels",
          "Try-in-Browser 3D/audio/sprite previews, checkout order bumps & pre-launch waitlists",
          "Live Presskit, Private Playtest Vault -> Alloy Kanban, Glint Telemetry & 1 free Game Jam/qtr",
          "366-day trend reports & CSV exports for bookkeeping"
        ]
      };
    }
    if (plan.id === "studio") {
      return {
        heading: "Everything in Creator, plus",
        items: [
          "Timezone & Skill Overlap Radar + Publisher License & Credits Reports",
          "External Client & Publisher Review Portals (Workbench + Kanban + weekly digests)",
          "Custom Storefront & Course Domain with SSL & white-label receipts",
          "Automated buyer PDF/asset watermarking for books, guides & asset packs",
          "Unlimited Glint Game Jam hosting + Verified Identity Badge included",
          "Optional Extra Studio Team Seats (+$9/mo each on one consolidated bill)"
        ]
      };
    }
    if (plan.id === "plus") {
      return {
        heading: "Everything in Free, plus",
        items: [
          "Glint Pass included ($3.99/mo value) + Custom-domain portfolio & Live presskit",
          "Storefront bundles, discounts, scheduled sales, Signed Webhooks & Try-in-Browser previews",
          "Matching alerts, analytics & 366-day CSV exports"
        ]
      };
    }
    return {
      heading: "Everything in Plus, plus",
      items: [
        "Team chemistry, 24-hour timezone overlap & skill bus-factor radar",
        "Provenance, Built With license clearance & signed Studio Credit Roll exports",
        "Recruiting shortlists, External Client Review Portals & Outbound Webhooks"
      ]
    };
  };

  const annualSavingsSummary = useMemo(() => {
    if (!tiers) return undefined;
    const soloSave = tiers.solo ? Math.max(0, tiers.solo.monthly * 12 - tiers.solo.annual) : 0;
    const studioSave = tiers.studio
      ? Math.max(0, tiers.studio.monthly * 12 - tiers.studio.annual)
      : tiers.pro
        ? Math.max(0, tiers.pro.monthly * 12 - tiers.pro.annual)
        : 0;
    if (soloSave > 0 && studioSave > 0) {
      return `2 months free (save ${wholeDollars(soloSave)} to ${wholeDollars(studioSave)}/yr)`;
    }
    const plusSave = tiers.plus ? Math.max(0, tiers.plus.monthly * 12 - tiers.plus.annual) : 0;
    if (plusSave > 0 && studioSave > 0) {
      return `Save ${wholeDollars(plusSave)}/yr on Plus · ${wholeDollars(studioSave)}/yr on Pro`;
    }
    return studioSave > 0 ? `Save ${wholeDollars(studioSave)}/year` : undefined;
  }, [tiers]);

  const tierById = (id: DisplayTierId) => tiers?.[id];

  const coreRows: {
    id: string;
    label: string;
    note?: string;
    value: (plan: MembershipBenefits) => string;
  }[] = tiers
    ? [
        {
          id: "billing-rate",
          label: annual ? "Annual total" : "Monthly rate",
          value: plan =>
            plan.id === "free"
              ? "$0 forever"
              : annual
                ? `${dollars(plan.annual)} / year (${dollars(Math.round(plan.annual / 12))}/mo)`
                : `${dollars(plan.monthly)} / month`
        },
        {
          id: "applications",
          label: "Project applications",
          note: "Unused monthly bids roll over up to 2x",
          value: plan => `${plan.introductions} / month (up to ${plan.introductions * 2} rolled)`
        },
        {
          id: "amity-credits",
          label: "Amity AI credits",
          value: plan =>
            plan.amityCredits > 0
              ? `${plan.amityCredits.toLocaleString("en-US")} / month${amityPending ? " (coming soon)" : ""}`
              : "None"
        },
        {
          id: "storage",
          label: "Shared storage",
          note: "Foundry, Alloy, courses, Marketplace & Glint",
          value: plan => `${plan.storageBytes / 1e9} GB`
        },
        {
          id: "paid-products",
          label: "Active paid products",
          note: "Free products are always unlimited",
          value: plan => (plan.paidProducts === null ? "Unlimited" : `${plan.paidProducts} active`)
        },
        {
          id: "platform-fee",
          label: "Foundry platform fee",
          note: "Marketplace products, courses, sessions & Glint games",
          value: plan => `${plan.productCommissionBps / 100}%`
        }
      ]
    : [];

  const requestedFeatureDef = useMemo(
    () =>
      requestedFeature ? p?.featureMatrix?.find(row => row.id === requestedFeature) : undefined,
    [p?.featureMatrix, requestedFeature]
  );

  const featureUnlockTier = useMemo<DisplayTierId | null>(() => {
    if (!requestedFeature || !tiers) return null;
    if (requestedFeatureDef) {
      const includedTier = tierList.find(plan => featureIncludedInPlan(plan, requestedFeatureDef));
      if (includedTier) return includedTier.id as DisplayTierId;
      const min = requestedFeatureDef.minimum;
      if (min === "solo" || min === "creator" || min === "studio" || min === "plus" || min === "pro") {
        if (tiers[min]) return min;
      }
    }
    if (["project-bids", "introductions", "storage", "amity"].includes(requestedFeature)) {
      return hasPersonaTiers ? "solo" : "plus";
    }
    if (requestedFeature === "products") {
      return hasPersonaTiers ? "creator" : "plus";
    }
    return null;
  }, [requestedFeature, requestedFeatureDef, tiers, tierList, hasPersonaTiers]);

  const matchingPack = useMemo(() => {
    if (!requestedFeature || !featurePacks) return undefined;
    if (requestedFeatureDef?.pack && featurePacks[requestedFeatureDef.pack]) {
      return featurePacks[requestedFeatureDef.pack];
    }
    return Object.values(featurePacks).find(pack => pack.features.includes(requestedFeature));
  }, [requestedFeature, requestedFeatureDef, featurePacks]);

  const highlightedTier: DisplayTierId =
    selectedTier ?? featureUnlockTier ?? (hasPersonaTiers ? "creator" : "plus");
  const featureUnlockPlan = featureUnlockTier ? tierById(featureUnlockTier) : undefined;
  const hasStudioAccess = fullAccess || current?.tier === "studio" || current?.tier === "pro";

  const renderPlanAction = (plan: MembershipBenefits) => {
    const isChosen = highlightedTier === plan.id;
    if (plan.id === "free") {
      return (
        <Link
          className={isChosen ? "button" : "button subtle"}
          to={person ? "/workspace" : "/register"}
        >
          {person ? "Your Workspace" : "Continue free"}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    const paidTiers = ["solo", "creator", "studio", "plus", "pro"];
    if (
      !fullAccess &&
      current &&
      paidTiers.includes(current.tier) &&
      current.tier !== plan.id
    ) {
      return (
        <MembershipChangeButton
          tier={plan.id as "solo" | "creator" | "studio" | "plus" | "pro"}
          returnTo={safeTaskReturn(params.get("returnTo"))}
        />
      );
    }
    if (fullAccess || (current && current.tier !== "free")) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Manage Membership
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    return (
      <PurchaseButton
        kind={annual ? "plus-annual" : "plus-monthly"}
        targetId={plan.id}
        title={`Choose ${plan.name}`}
        className={isChosen ? "button" : "button subtle"}
      />
    );
  };

  const leftPlan = tierById(mobileLeft) || tierList[0];
  const rightPlan = tierById(mobileRight) || tierList[1];

  const billingPeriod =
    p && tiers ? (
      <div className="commerce-pricing-period">
        <div className="billing-toggle" role="group" aria-label="Billing period">
          <button
            type="button"
            className={!annual ? "selected" : ""}
            aria-pressed={!annual}
            onClick={() => selectBillingPeriod(false)}
          >
            Monthly
          </button>
          <button
            type="button"
            className={annual ? "selected" : ""}
            aria-pressed={annual}
            onClick={() => selectBillingPeriod(true)}
          >
            Annual
            <span className="commerce-pricing-save">Save 2 months</span>
          </button>
        </div>
        <p className="muted">
          {annual
            ? annualSavingsSummary
              ? `Billed yearly (${annualSavingsSummary}). Applications and Amity AI credits renew monthly.`
              : "Pay once per year (2 months free). Applications and Amity AI credits renew monthly."
            : "Pay monthly. Cancel anytime before your next renewal."}
        </p>
      </div>
    ) : undefined;

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Plans & Pricing"
        body="One account across Foundry, Alloy, Marketplace, courses, and Glint. Paid plans include Glint Pass, and project collaborators join Hubs at $0 per seat."
        actions={billingPeriod}
      />
      <DataState
        variant="page"
        loading={state.loading}
        hasData={!!tiers}
        error={
          state.error ||
          (!state.loading && state.data && !tiers
            ? new Error("Membership pricing is temporarily unavailable. Please retry.")
            : undefined)
        }
        retry={() => void state.refresh()}
      >
        {p && tiers && (
          <>
            <div className="pricing-notices">
              {fullAccess && (
                <p className="info-box">
                  Your account has complimentary full access (including Glint Pass and all Studio
                  tools). <Link to="/workspace/billing?tab=plan">Manage existing billing</Link>.
                </p>
              )}
              {current && current.tier !== "free" && (
                <p className="info-box">
                  {current.tier === "legacy"
                    ? "Your current plan stays at the same price with the same benefits."
                    : `You are on ${current.name || current.tier} (Glint Pass included).`}{" "}
                  <Link to="/workspace/billing">Manage your membership</Link>. Plan changes keep
                  your billing cycle and apply at your next renewal.
                </p>
              )}
              {person &&
                planParam &&
                planParam !== "custom" &&
                tierById(planParam as DisplayTierId) &&
                !fullAccess &&
                (!current || current.tier === "free") && (
                  <p className="info-box">
                    Your {tierById(planParam as DisplayTierId)?.name} (
                    {annual ? "Annual" : "Monthly"}) selection is ready below.
                  </p>
                )}
              {requestedFeature && requestedFeatureDef && (
                <div className="info-box pricing-feature-banner" role="region" aria-label="Requested feature unlock">
                  <div className="pricing-feature-banner-copy">
                    <strong>Unlock {requestedFeatureDef.title}</strong>
                    <p>{requestedFeatureDef.description}</p>
                  </div>
                  <div className="pricing-feature-banner-actions">
                    {featureUnlockPlan && featureUnlockPlan.id !== "free" && (
                      fullAccess || (current && current.tier === featureUnlockPlan.id) ? (
                        <Link className="button small" to={safeTaskReturn(params.get("returnTo"))}>
                          Return to your task
                        </Link>
                      ) : current && ["solo", "creator", "studio", "plus", "pro"].includes(current.tier) ? (
                        <MembershipChangeButton
                          tier={featureUnlockPlan.id as "solo" | "creator" | "studio" | "plus" | "pro"}
                          returnTo={safeTaskReturn(params.get("returnTo"))}
                        />
                      ) : (
                        <PurchaseButton
                          kind={annual ? "plus-annual" : "plus-monthly"}
                          targetId={featureUnlockPlan.id}
                          title={`Unlock with ${featureUnlockPlan.name}`}
                          className="button small"
                        />
                      )
                    )}
                    {matchingPack && (
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() => {
                          setCustomPlan({
                            ...DEFAULT_CUSTOM_PLAN,
                            packs: [matchingPack.id]
                          });
                          selectTab("custom");
                        }}
                      >
                        Or get just this pack with Custom Plan (
                        {wholeDollars(
                          annual ? Math.round(matchingPack.annual / 12) : matchingPack.monthly
                        )}
                        /mo)
                      </button>
                    )}
                    {params.get("returnTo") && (
                      <Link className="text-link" to={safeTaskReturn(params.get("returnTo"))}>
                        Return to your task
                      </Link>
                    )}
                  </div>
                </div>
              )}
              {person && <UsageWarnings />}
              {sale && (
                <p className="commerce-membership-sale" role="note">
                  <strong>Membership sale:</strong> {sale.percent}% off the first payment of{" "}
                  {saleScope(sale)}. Renewals are at the regular price.
                </p>
              )}
            </div>

            {/* Clean 3-mode switcher: Plans by Role | Build a Custom Plan | Passes & Top-Ups */}
            <nav className="pricing-mode-bar" role="tablist" aria-label="Pricing view">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "roles"}
                className={activeTab === "roles" ? "is-active" : ""}
                onClick={() => selectTab("roles")}
              >
                <span>Plans by Role</span>
                <small>Free, Solo, Creator &amp; Studio</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "custom"}
                className={activeTab === "custom" ? "is-active" : ""}
                onClick={() => selectTab("custom")}
              >
                <span>Build a Custom Plan</span>
                <small>Pick only the packs you want</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "passes"}
                className={activeTab === "passes" ? "is-active" : ""}
                onClick={() => selectTab("passes")}
              >
                <span>Standalone Passes &amp; Top-Ups</span>
                <small>Glint Pass, Storage, Credits &amp; Sprints</small>
              </button>
            </nav>

            {activeTab === "roles" && (
              <>
                <div
                  className={`commerce-pricing-grid membership-pricing-grid${tierList.length === 4 ? " is-four-col" : ""}`}
                >
                  {tierList.map(plan => {
                    const regular = annual ? plan.annual : plan.monthly;
                    const monthlyEquivalent =
                      annual && plan.id !== "free" ? Math.round(plan.annual / 12) : undefined;
                    const yearlySavings =
                      annual && plan.id !== "free" ? plan.monthly * 12 - plan.annual : 0;
                    const first =
                      sale && plan.id !== "free"
                        ? sale.firstPayment[plan.id as Exclude<CatalogTier, "free">]?.[
                            annual ? "annual" : "monthly"
                          ]
                        : undefined;
                    const isSelected =
                      selectedTier === plan.id ||
                      (!selectedTier && featureUnlockTier === plan.id);
                    const badge = tierBadge(plan);
                    return (
                      <section
                        className={`commerce-plan${isSelected ? " is-selected" : ""}${plan.id === highlightedTier ? " is-featured" : ""}`}
                        key={plan.id}
                        onClick={() => setSelectedTier(plan.id as DisplayTierId)}
                      >
                        <div className="commerce-plan-header">
                          <div className="commerce-plan-title">
                            <h2>{plan.name}</h2>
                            {badge && <span className="commerce-plan-badge">{badge}</span>}
                          </div>
                          <p className="commerce-plan-role-sub">{tierIdentity(plan)}</p>
                        </div>
                        <div className="commerce-plan-price-block">
                          {first !== undefined ? (
                            <>
                              <div className="commerce-plan-price">
                                <s className="commerce-plan-regular">
                                  <span className="sr-only">Regular price </span>
                                  {dollars(regular)}
                                </s>
                                {dollars(first)}
                                <small>{annual ? "first year" : "first month"}</small>
                              </div>
                              <p className="commerce-plan-renewal">
                                Then {dollars(regular)} {annual ? "/ year" : "/ month"}
                              </p>
                            </>
                          ) : annual && plan.id !== "free" && monthlyEquivalent !== undefined ? (
                            <>
                              <div className="commerce-plan-price">
                                {dollars(monthlyEquivalent)}
                                <small>/ mo</small>
                                {yearlySavings > 0 && (
                                  <span className="commerce-plan-save-badge">Save 2 months</span>
                                )}
                              </div>
                              <p className="commerce-plan-renewal">
                                Billed {dollars(regular)}/year
                                {yearlySavings > 0
                                  ? ` (save ${wholeDollars(yearlySavings)}/yr)`
                                  : ""}
                              </p>
                            </>
                          ) : (
                            <div className="commerce-plan-price">
                              {dollars(plan.id === "free" ? plan.monthly : regular)}
                              <small>{plan.id === "free" ? "forever" : "/ month"}</small>
                            </div>
                          )}
                        </div>
                        <p className="commerce-plan-purpose">{plan.purpose}</p>
                        <div className="commerce-plan-features">
                          <ul>
                            {allowance(plan).map(feature => (
                              <li key={feature}>
                                <Check size={16} aria-hidden="true" />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="commerce-plan-unlocks">
                            <p className="commerce-plan-section-label">
                              {tierHighlights(plan).heading}
                            </p>
                            <ul>
                              {tierHighlights(plan).items.map(item => (
                                <li key={item}>
                                  <Check size={16} aria-hidden="true" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        {renderPlanAction(plan)}
                      </section>
                    );
                  })}
                </div>

                {/* Quick bridge for hybrid/single-need users */}
                <div className="pricing-bridge-bar">
                  <div>
                    <strong>Need individual modules or standalone passes?</strong>
                    <p className="muted">
                      Combine 1 to 4 Feature Packs from {annual ? "$90/yr" : "$9/mo"}, or add Glint Pass (
                      {annual ? "$29.99/yr" : "$3.99/mo"}), storage ({annual ? "$39.90/yr" : "$3.99/mo"}),
                      or burst passes without a full plan.
                    </p>
                  </div>
                  <div className="pricing-bridge-actions">
                    <button
                      type="button"
                      className="button subtle"
                      onClick={() => selectTab("custom")}
                    >
                      Build a Custom Plan
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="button subtle"
                      onClick={() => selectTab("passes")}
                    >
                      Standalone Passes
                    </button>
                  </div>
                </div>

                <p className="commerce-pricing-trust" role="note">
                  {[
                    "Powered by Stripe",
                    "Direct payouts with no Foundry holds",
                    "Glint Pass included free on every paid plan",
                    "$0 per-seat fee for project collaborators",
                    "Free products & Business Card Studio always free",
                    "Cancel anytime"
                  ].map(point => (
                    <span key={point}>
                      <Check size={14} aria-hidden="true" />
                      {point}
                    </span>
                  ))}
                </p>

                <SellerFeeCalculator plans={tierList} annual={annual} />
                {person && <SellerSavings annual={annual} />}

                <section
                  className={`commerce-comparison${compareOpen ? " is-open is-mobile-open" : ""}`}
                  aria-labelledby="compare-memberships-heading"
                >
                  <div className="commerce-comparison-head">
                    <div>
                      <h2 id="compare-memberships-heading">Compare Memberships</h2>
                    </div>
                    <button
                      type="button"
                      className="button subtle small commerce-compare-toggle"
                      aria-expanded={compareOpen}
                      aria-controls="pricing-feature-comparison"
                      onClick={() => setCompareOpen(value => !value)}
                    >
                      {compareOpen ? "Hide feature comparison" : "Compare all features"}
                    </button>
                  </div>
                  {compareOpen && (
                    <div id="pricing-feature-comparison">
                      {leftPlan && rightPlan && (
                        <div className="commerce-mobile-compare" aria-label="Compare two memberships">
                          <div className="commerce-mobile-compare-bar">
                            <label className="field">
                              <span>Plan A</span>
                              <select
                                aria-label="First plan to compare"
                                value={mobileLeft}
                                onChange={event => setMobileLeft(event.target.value as DisplayTierId)}
                              >
                                {tierList.map(plan => (
                                  <option key={plan.id} value={plan.id}>
                                    {plan.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="field">
                              <span>Plan B</span>
                              <select
                                aria-label="Second plan to compare"
                                value={mobileRight}
                                onChange={event => setMobileRight(event.target.value as DisplayTierId)}
                              >
                                {tierList.map(plan => (
                                  <option key={plan.id} value={plan.id}>
                                    {plan.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              type="button"
                              className="button subtle small"
                              onClick={() => {
                                if (hasPersonaTiers) {
                                  setMobileLeft("creator");
                                  setMobileRight("studio");
                                } else {
                                  setMobileLeft("plus");
                                  setMobileRight("pro");
                                }
                              }}
                            >
                              {hasPersonaTiers ? "Compare Creator & Studio" : "Compare Plus & Pro"}
                            </button>
                          </div>
                          <table className="commerce-compare-table">
                            <thead>
                              <tr>
                                <th scope="col">Feature</th>
                                <th scope="col">{leftPlan.name}</th>
                                <th scope="col">{rightPlan.name}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {coreRows.map(row => (
                                <tr key={row.id}>
                                  <th scope="row">
                                    <span className="commerce-compare-feature-title">{row.label}</span>
                                    {row.note && (
                                      <span className="commerce-compare-feature-desc">{row.note}</span>
                                    )}
                                  </th>
                                  <td>{row.value(leftPlan)}</td>
                                  <td>{row.value(rightPlan)}</td>
                                </tr>
                              ))}
                              {comparison.map(feature => (
                                <tr key={feature.id}>
                                  <th scope="row">
                                    <span className="commerce-compare-feature-title">
                                      {feature.title}
                                    </span>
                                    {feature.description && (
                                      <span className="commerce-compare-feature-desc">
                                        {feature.description}
                                      </span>
                                    )}
                                  </th>
                                  {[leftPlan, rightPlan].map(plan => (
                                    <td key={plan.id}>
                                      {featureIncludedInPlan(plan, feature) ? (
                                        <>
                                          <Check size={16} aria-hidden="true" />
                                          <span className="sr-only">Included</span>
                                        </>
                                      ) : (
                                        <span aria-label="Not included">-</span>
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <div
                        className="table-scroll commerce-wide-compare"
                        tabIndex={0}
                        role="region"
                        aria-label="Membership comparison"
                      >
                        <table className="commerce-compare-table">
                          <thead>
                            <tr>
                              <th scope="col">Included Features</th>
                              {tierList.map(plan => (
                                <th scope="col" key={plan.id}>
                                  {plan.name}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {coreRows.map(row => (
                              <tr key={row.id}>
                                <th scope="row">
                                  <span className="commerce-compare-feature-title">{row.label}</span>
                                  {row.note && (
                                    <span className="commerce-compare-feature-desc">{row.note}</span>
                                  )}
                                </th>
                                {tierList.map(plan => (
                                  <td key={plan.id}>{row.value(plan)}</td>
                                ))}
                              </tr>
                            ))}
                            {comparison.map(feature => (
                              <tr key={feature.id}>
                                <th scope="row">
                                  <span className="commerce-compare-feature-title">{feature.title}</span>
                                  {feature.description && (
                                    <span className="commerce-compare-feature-desc">
                                      {feature.description}
                                    </span>
                                  )}
                                </th>
                                {tierList.map(plan => (
                                  <td key={plan.id}>
                                    {featureIncludedInPlan(plan, feature) ? (
                                      <>
                                        <Check size={16} aria-hidden="true" />
                                        <span className="sr-only">Included</span>
                                      </>
                                    ) : (
                                      <span aria-label="Not included">-</span>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === "custom" && featurePacks && (
              <section className="custom-plan-builder" aria-labelledby="custom-builder-heading">
                <div className="custom-plan-left">
                  <div className="custom-plan-section">
                    <h2 id="custom-builder-heading">1. Choose your Feature Packs</h2>
                    <p className="muted">
                      Select the modules you need. Free Foundry, Alloy, and Business Card Studio
                      tools remain included.
                    </p>
                    <div className="custom-pack-grid">
                      {(Object.keys(featurePacks) as FeaturePackId[]).map(packId => {
                        const pack = featurePacks[packId];
                        const active = customPlan.packs.includes(packId);
                        const price = annual ? pack.annual : pack.monthly;
                        return (
                          <button
                            type="button"
                            key={pack.id}
                            aria-pressed={active}
                            className={`custom-pack-card${active ? " is-selected" : ""}`}
                            onClick={() => togglePack(pack.id)}
                          >
                            <div className="custom-pack-head">
                              <strong>{pack.name}</strong>
                              <span className="custom-pack-price">
                                {dollars(price)}
                                <small>{annual ? "/yr" : "/mo"}</small>
                              </span>
                            </div>
                            <p>{pack.tagline}</p>
                            <span className="custom-pack-check">
                              {active ? "Selected" : "+ Add pack"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="custom-plan-section">
                    <h2>2. Tune capacity &amp; workspace perks</h2>
                    <div className="custom-capacity-grid">
                      <div className="custom-capacity-box">
                        <label htmlFor="custom-storage-select">
                          <strong>Extra Shared R2 Storage</strong>
                          <span className="muted">Base Free includes 5 GB</span>
                        </label>
                        <select
                          id="custom-storage-select"
                          value={customPlan.storageTier}
                          onChange={e =>
                            setCustomPlan(prev => ({
                              ...prev,
                              storageTier: e.target.value as CustomPlanConfig["storageTier"]
                            }))
                          }
                        >
                          <option value="none">No extra storage (5 GB total)</option>
                          <option value="50">
                            +50 GB ({annual ? "$39/yr" : "$3.99/mo"})
                          </option>
                          <option value="250">
                            +250 GB ({annual ? "$119/yr" : "$11.99/mo"})
                          </option>
                          <option value="1000">
                            +1 TB ({annual ? "$299/yr" : "$29.99/mo"})
                          </option>
                        </select>
                      </div>

                      <div className="custom-capacity-box">
                        <label htmlFor="custom-amity-select">
                          <strong>Monthly Amity AI (Fast &amp; Deep + Studio Memory)</strong>
                          <span className="muted">Base Free includes 25 Fast credits</span>
                        </label>
                        <select
                          id="custom-amity-select"
                          value={customPlan.amityTier}
                          onChange={e =>
                            setCustomPlan(prev => ({
                              ...prev,
                              amityTier: e.target.value as CustomPlanConfig["amityTier"]
                            }))
                          }
                        >
                          <option value="none">Keep 25 Fast credits/mo ($0)</option>
                          <option value="400">
                            400 Fast &amp; Deep credits ({annual ? "$70/yr" : "$7/mo"})
                          </option>
                          <option value="1000">
                            1,000 Fast &amp; Deep credits ({annual ? "$150/yr" : "$15/mo"})
                          </option>
                        </select>
                      </div>

                      <label className="custom-toggle-row">
                        <input
                          type="checkbox"
                          checked={customPlan.includeAlloyExpress}
                          onChange={e =>
                            setCustomPlan(prev => ({
                              ...prev,
                              includeAlloyExpress: e.target.checked
                            }))
                          }
                        />
                        <div>
                          <strong>
                            Alloy Express Pass ({annual ? "$49/yr" : "$5.99/mo"})
                          </strong>
                          <span className="muted">
                            250 MB Alloy uploads, Hub vanity slug &amp; banner, custom reactions,
                            scheduled Pulse posts
                          </span>
                        </div>
                      </label>

                      <label className="custom-toggle-row">
                        <input
                          type="checkbox"
                          checked={customCalc.hasGameDevPack || customPlan.includeGlintPass}
                          disabled={customCalc.hasGameDevPack}
                          onChange={e =>
                            setCustomPlan(prev => ({
                              ...prev,
                              includeGlintPass: e.target.checked
                            }))
                          }
                        />
                        <div>
                          <strong>
                            Glint Pass{" "}
                            {customCalc.hasGameDevPack
                              ? "(Included free in Game Dev Pack)"
                              : `(${annual ? "$29.99/yr" : "$3.99/mo"})`}
                          </strong>
                          <span className="muted">
                            Unlimited free browser game time on Glint
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                <aside className="custom-plan-summary" aria-label="Custom plan summary">
                  <h3>Your Custom Plan</h3>
                  <div className="commerce-plan-price">
                    {dollars(annual ? customCalc.annual : customCalc.monthly)}
                    <small>{annual ? "/ year" : "/ month"}</small>
                  </div>
                  {customCalc.suggestStudio && tiers.studio && (
                    <div className="custom-autocap-banner">
                      <strong>Better value with Studio</strong>
                      <p>
                        Your custom selection is{" "}
                        {dollars(annual ? customCalc.annual : customCalc.monthly)}
                        {annual ? "/yr" : "/mo"}. <strong>Studio</strong> is{" "}
                        {dollars(annual ? tiers.studio.annual : tiers.studio.monthly)}
                        {annual ? "/yr" : "/mo"} and unlocks ALL 4 packs, 3% fees, 250 GB storage,
                        1,000 Amity credits, Custom Storefront Domain &amp; Watermarking.
                      </p>
                      <button
                        type="button"
                        className="button small"
                        onClick={() => {
                          setSelectedTier("studio");
                          selectTab("roles");
                        }}
                      >
                        Switch to Studio ({dollars(annual ? tiers.studio.annual : tiers.studio.monthly)})
                      </button>
                    </div>
                  )}
                  {!customCalc.suggestStudio && customCalc.suggestCreator && tiers.creator && (
                    <div className="custom-autocap-banner">
                      <strong>
                        {(annual ? customCalc.annual : customCalc.monthly) >
                        (annual ? tiers.creator.annual : tiers.creator.monthly)
                          ? "Save with Creator"
                          : "Get more with Creator"}{" "}
                        ({dollars(annual ? tiers.creator.annual : tiers.creator.monthly)}
                        {annual ? "/yr" : "/mo"})
                      </strong>
                      <p>
                        Creator includes everything in Solo plus Storefront, Game Dev, Glint Pass,
                        100 GB storage, and 400 Deep Amity credits for{" "}
                        {dollars(annual ? tiers.creator.annual : tiers.creator.monthly)}
                        {annual ? "/yr" : "/mo"}.
                      </p>
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() => {
                          setSelectedTier("creator");
                          selectTab("roles");
                        }}
                      >
                        View Creator
                      </button>
                    </div>
                  )}
                  {!customCalc.suggestStudio && customCalc.suggestSolo && tiers.solo && (
                    <div className="custom-autocap-banner">
                      <strong>
                        {(annual ? customCalc.annual : customCalc.monthly) >
                        (annual ? tiers.solo.annual : tiers.solo.monthly)
                          ? "Save with Solo"
                          : "Get more with Solo"}{" "}
                        ({dollars(annual ? tiers.solo.annual : tiers.solo.monthly)}
                        {annual ? "/yr" : "/mo"})
                      </strong>
                      <p>
                        Solo includes the Portfolio Pack, Glint Pass, Alloy Express, 50 GB
                        storage, and 300 Deep Amity credits for{" "}
                        {dollars(annual ? tiers.solo.annual : tiers.solo.monthly)}
                        {annual ? "/yr" : "/mo"}.
                      </p>
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() => {
                          setSelectedTier("solo");
                          selectTab("roles");
                        }}
                      >
                        View Solo
                      </button>
                    </div>
                  )}

                  <ul className="custom-summary-lines">
                    {customCalc.chosenItems.length === 0 ? (
                      <li className="muted">Select at least one pack or capacity option.</li>
                    ) : (
                      customCalc.chosenItems.map(item => (
                        <li key={item.id}>
                          <span>{item.name}</span>
                          <strong>{dollars(annual ? item.annual : item.monthly)}</strong>
                        </li>
                      ))
                    )}
                  </ul>

                  <dl className="custom-summary-specs">
                    <div>
                      <dt>Shared storage</dt>
                      <dd>{customCalc.storageGb} GB</dd>
                    </div>
                    <div>
                      <dt>Amity AI credits</dt>
                      <dd>{customCalc.amity.toLocaleString()}/mo</dd>
                    </div>
                    <div>
                      <dt>Project bids</dt>
                      <dd>{customCalc.bids}/mo</dd>
                    </div>
                    <div>
                      <dt>Platform fee</dt>
                      <dd>{customCalc.feeBps / 100}%</dd>
                    </div>
                    <div>
                      <dt>Paid products</dt>
                      <dd>{customCalc.paidProducts ?? "Unlimited"}</dd>
                    </div>
                  </dl>

                  {customCalc.chosenItems.length > 0 && (
                    fullAccess || (current && current.tier !== "free") ? (
                      <Link className="button subtle full" to="/workspace/billing?tab=plan">
                        Manage Current Plan in Billing
                      </Link>
                    ) : (
                      <PurchaseButton
                        kind={annual ? "custom-annual" : "custom-monthly"}
                        customPlan={customPlan}
                        title={`Start Custom Plan · ${dollars(annual ? customCalc.annual : customCalc.monthly)}${annual ? "/yr" : "/mo"}`}
                        className="button full"
                      />
                    )
                  )}
                </aside>
              </section>
            )}

            {activeTab === "passes" && (
              <div className="passes-showcase">
                {/* Glint Pass Standalone + Included Callout */}
                <section className="passes-section" aria-labelledby="passes-glint-heading">
                  <div className="passes-section-head">
                    <h2 id="passes-glint-heading">Glint Pass (Standalone Gamer Pass)</h2>
                    <p className="muted">
                      Standalone unlimited free browser game play on Glint at{" "}
                      {dollars(annual ? (glintPassInfo?.annual ?? 2999) : (glintPassInfo?.monthly ?? 399))}
                      {annual ? "/yr" : "/mo"}. Included at no extra charge on Solo, Creator, and Studio.
                    </p>
                  </div>
                  <div className="commerce-pricing-grid membership-pricing-grid">
                    <section className="commerce-plan">
                      <div className="commerce-plan-title">
                        <h3>Glint Pass</h3>
                        {glintPassInfo?.status?.includedVia ? (
                          <span className="commerce-plan-badge">
                            Included via {glintPassInfo.status.includedVia}
                          </span>
                        ) : glintPassInfo?.status?.active ? (
                          <span className="commerce-plan-badge">Active</span>
                        ) : (
                          <span className="commerce-plan-badge">Standalone</span>
                        )}
                      </div>
                      <div className="commerce-plan-price">
                        {dollars(annual ? (glintPassInfo?.annual ?? 2999) : (glintPassInfo?.monthly ?? 399))}
                        <small>{annual ? "/ year" : "/ month"}</small>
                      </div>
                      <p className="commerce-plan-purpose">
                        Unlimited time on every free browser game on Glint with cloud saves,
                        achievements, and leaderboards. Paid games remain separate purchases.
                      </p>
                      <a
                        className="button subtle"
                        href={glintUrl("/glint-pass")}
                      >
                        {glintPassInfo?.status?.active ? "Open Glint Pass" : "Get Glint Pass on Glint"}
                        <ArrowRight size={16} aria-hidden="true" />
                      </a>
                    </section>
                  </div>
                </section>

                {/* One-Time Burst Passes & Top-Ups */}
                {oneTimePasses && (
                  <section className="passes-section" aria-labelledby="passes-burst-heading">
                    <div className="passes-section-head">
                      <h2 id="passes-burst-heading">One-Time Burst Passes &amp; Bid Top-Ups</h2>
                      <p className="muted">
                        One-time passes that never renew: launch and hiring sprints, extra project
                        bids, Game Jam hosting, and ID verification.
                      </p>
                    </div>
                    <div className="commerce-pricing-grid membership-pricing-grid">
                      {(Object.keys(oneTimePasses) as OneTimePassKind[]).map(kind => {
                        const pass = oneTimePasses[kind];
                        const passKey = pass.kind || kind;
                        const isSelectedPass = requestedPass === passKey;
                        return (
                          <section
                            className={`commerce-plan${isSelectedPass ? " is-selected" : ""}`}
                            id={`pass-${passKey}`}
                            key={passKey}
                          >
                            <div className="commerce-plan-title">
                              <h3>{pass.name}</h3>
                              <span className="commerce-plan-badge">
                                {isSelectedPass
                                  ? "Selected"
                                  : pass.durationDays
                                    ? `${pass.durationDays}-day burst`
                                    : pass.permanent
                                      ? "Permanent"
                                      : "One-time"}
                              </span>
                            </div>
                            <div className="commerce-plan-price">
                              {dollars(pass.amount)}
                              <small>one time</small>
                            </div>
                            <p className="commerce-plan-purpose">{pass.summary}</p>
                            <PurchaseButton
                              kind={pass.kind}
                              title={`Buy · ${dollars(pass.amount)}`}
                              className={isSelectedPass ? "button" : "button subtle"}
                            />
                          </section>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Stackable Recurring Add-Ons */}
                {recurringAddons && (
                  <section className="passes-section" aria-labelledby="passes-addons-heading">
                    <div className="passes-section-head">
                      <h2 id="passes-addons-heading">
                        Stackable Storage, Amity AI, Alloy Express &amp; Studio Seats
                      </h2>
                      <p className="muted">
                        Layer extra Cloudflare R2 storage, recurring Amity AI credits, Alloy
                        Express, or Extra Studio Team Seats onto Free or any paid plan.
                      </p>
                    </div>
                    <div className="commerce-pricing-grid membership-pricing-grid">
                      {(Object.keys(recurringAddons) as RecurringAddonId[]).map(addonId => {
                        const addon = recurringAddons[addonId];
                        const price = annual ? addon.annual : addon.monthly;
                        const isSelectedAddon = requestedAddon === addon.id;
                        const requiresStudio = Boolean(
                          addon.requiresStudioOwner || addon.id === "addon-studio-seat"
                        );
                        return (
                          <section
                            className={`commerce-plan${isSelectedAddon ? " is-selected" : ""}`}
                            id={`addon-${addon.id}`}
                            key={addon.id}
                          >
                            <div className="commerce-plan-title">
                              <h3>{addon.name}</h3>
                              <span className="commerce-plan-badge">
                                {requiresStudio && !hasStudioAccess
                                  ? "Studio plan"
                                  : isSelectedAddon
                                    ? "Selected"
                                    : addon.stackable
                                      ? "Stackable"
                                      : "Standalone"}
                              </span>
                            </div>
                            <div className="commerce-plan-price">
                              {dollars(price)}
                              <small>{annual ? "/ year" : "/ month"}</small>
                            </div>
                            <p className="commerce-plan-purpose">{addon.summary}</p>
                            {requiresStudio && !hasStudioAccess ? (
                              <div className="addon-gated-action">
                                <button
                                  type="button"
                                  className="button subtle"
                                  disabled
                                  aria-disabled="true"
                                >
                                  Requires Studio plan
                                </button>
                                <p className="small muted">
                                  Available with an active Studio membership.{" "}
                                  <button
                                    type="button"
                                    className="text-link"
                                    onClick={() => {
                                      setSelectedTier("studio");
                                      selectTab("roles");
                                    }}
                                  >
                                    View Studio plan
                                  </button>
                                </p>
                              </div>
                            ) : (
                              <PurchaseButton
                                kind={annual ? "addon-annual" : "addon-monthly"}
                                targetId={addon.id}
                                title={`Add · ${dollars(price)}${annual ? "/yr" : "/mo"}`}
                                className={isSelectedAddon ? "button" : "button subtle"}
                              />
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* One-Time Amity Credit Packs */}
                {packs.length > 0 && (
                  <section className="commerce-amity-packs" aria-labelledby="amity-packs-title">
                    <h2 id="amity-packs-title">Amity AI Credit Packs (Never Expire)</h2>
                    <div
                      className="commerce-pricing-grid membership-pricing-grid"
                      style={{ "--pack-columns": packs.length } as CSSProperties}
                    >
                      {packs.map(pack => (
                        <section
                          className={`commerce-plan${pack.kind === selectedPack ? " is-selected" : ""}`}
                          id={`amity-${pack.kind}`}
                          key={pack.kind}
                        >
                          <div className="commerce-plan-title">
                            <h3>{pack.credits.toLocaleString("en-US")} Credits</h3>
                            {pack.kind === selectedPack && (
                              <span className="commerce-plan-badge">Selected</span>
                            )}
                          </div>
                          <div className="commerce-plan-price">
                            {dollars(pack.amount)}
                            <small>one time</small>
                          </div>
                          <p className="commerce-plan-purpose">
                            One-time top-up for extra Amity AI replies across Alloy, Foundry, and
                            Glint Studio (
                            {`$${(pack.amount / 100 / pack.credits).toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}/credit`}
                            ). Credits never expire while Amity AI is active; if Amity AI is
                            discontinued, unused purchased credits are refunded pro-rata.
                          </p>
                          <PurchaseButton
                            kind={pack.kind}
                            title={`Buy ${pack.credits.toLocaleString("en-US")} credits · ${dollars(pack.amount)}`}
                            className={pack.kind === selectedPack ? "button" : "button subtle"}
                            next={packReturn(pack.kind)}
                          />
                        </section>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            <section className="commerce-commercial-copy" id="marketplace-plans">
              <h2>Pricing &amp; Billing FAQ</h2>
              <div className="commerce-pricing-faq">
                <details>
                  <summary>Is Glint Pass still sold on its own if I only want to game?</summary>
                  <p>
                    Yes. Glint Pass stays completely standalone at $3.99/mo ($29.99/yr) on Glint for
                    players who just want unlimited free browser games. Every paid Foundry plan
                    (Solo, Creator, Studio, or the Game Dev Pack) also includes Glint Pass at no
                    extra charge and automatically turns off any overlapping standalone Glint Pass
                    renewal so you never pay twice.
                  </p>
                </details>
                <details>
                  <summary>Can I publish free products or use Business Card Studio on Free?</summary>
                  <p>
                    Yes. Free storefronts, free products, and the full unbranded Business Card
                    Studio (all 6 luxury templates, Custom Card Creator, custom logos, QR sharing,
                    and 300-DPI PNG export) are free on every tier.
                  </p>
                </details>
                <details>
                  <summary>Do collaborators I recruit need a paid plan?</summary>
                  <p>
                    No. Collaborators invited into your Project Hub, Scoped Trial, or Sprint team
                    work inside Alloy on the Free plan at $0 per extra seat. Optional Extra Studio
                    Team Seats (+$9/mo) are only if you want one consolidated company bill that also
                    gives teammates personal Solo perks and extra pooled Amity credits and storage.
                  </p>
                </details>
                <details>
                  <summary>How do paid sales and payouts work?</summary>
                  <p>
                    Paid sales run as direct charges on your own Stripe Connected Account. Stripe
                    pays you directly on your own payout schedule; Foundry never holds your funds
                    and only takes its disclosed platform fee ({tiers.free.productCommissionBps / 100}%
                    Free,{" "}
                    {tiers.solo
                      ? `${tiers.solo.productCommissionBps / 100}% Solo, `
                      : ""}
                    {(tiers.creator || tiers.plus)?.productCommissionBps
                      ? `${((tiers.creator || tiers.plus)!.productCommissionBps) / 100}% ${tiers.creator ? "Creator" : "Plus"}`
                      : "5% Creator"}
                    ,{" "}
                    {(tiers.studio || tiers.pro)?.productCommissionBps
                      ? `${((tiers.studio || tiers.pro)!.productCommissionBps) / 100}% ${tiers.studio ? "Studio" : "Pro"}`
                      : "3% Studio"}
                    ; {p.marketplaceFeeBps / 100}% on cash work and services).
                  </p>
                </details>
                <details>
                  <summary>How do Custom Plans and Burst Passes work?</summary>
                  <p>
                    Custom Plans bundle 1 to 4 Feature Packs and optional capacity into a single
                    monthly or annual subscription. If your mix approaches $39/mo, Foundry shows you
                    the automatic Studio All-Access savings option so you never overpay. One-time
                    Burst Passes (14-Day Launch Sprint, 30-Day Hiring Sprint, Game Jam Host Pass,
                    and Bid Top-Up Packs) never auto-renew.
                  </p>
                </details>
              </div>
            </section>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
