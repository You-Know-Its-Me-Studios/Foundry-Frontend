import { ArrowRight, Check } from "@/components/icons";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { expansionServices, useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { AnnualUpgradeButton, UsageWarnings } from "../components/MembershipTools";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import type {
  ActiveTier,
  CatalogTier,
  MembershipBenefits,
  PricingConfig,
  SuiteAddonId
} from "../domain/expansion";
import { glintUrl } from "../domain/origins";
import { SellerSavings } from "./MembershipWorkspace";
import "../foundry-commerce.css";
import "./pricing.css";

type PaidTierId = Exclude<CatalogTier, "free">;
const TIER_LABELS: Record<PaidTierId, string> = { complete: "Foundry Complete" };
const SUITE_ORDER: SuiteAddonId[] = ["suite-creator", "suite-alloy", "suite-live"];

/** "a new Foundry Complete annual membership", "a new Foundry Complete membership, monthly or annual", ... */
export function saleScope(sale: { tiers: PaidTierId[]; periods: ("monthly" | "annual")[] }) {
  const order: PaidTierId[] = ["complete"];
  const plans = order.filter(tier => sale.tiers.includes(tier)).map(tier => TIER_LABELS[tier]);
  const periods = (["monthly", "annual"] as const).filter(period => sale.periods.includes(period));
  const names = plans.length <= 2 ? plans.join(" or ") : `${plans.slice(0, -1).join(", ")} or ${plans.at(-1)}`;
  return periods.length === 1 ? `a new ${names} ${periods[0]} membership` : `a new ${names} membership, monthly or annual`;
}

const wholeDollars = (cents: number) =>
  cents % 100 === 0 ? `$${(cents / 100).toLocaleString("en-US")}` : dollars(cents);

export type FeeOption = {
  id: string;
  name: string;
  monthly: number;
  annual: number;
  productCommissionBps: number;
};

/** Monthly sales in cents where upgrading from `from` to `to` breaks even on platform fee savings alone. */
export function feeBreakEvenCents(
  from: Pick<FeeOption, "monthly" | "annual" | "productCommissionBps">,
  to: Pick<FeeOption, "monthly" | "annual" | "productCommissionBps">,
  annual: boolean
): number | null {
  const spreadBps = from.productCommissionBps - to.productCommissionBps;
  if (spreadBps <= 0) return null;
  const deltaCostCents = annual ? to.annual - from.annual : to.monthly - from.monthly;
  if (deltaCostCents <= 0) return 0;
  return annual ? Math.ceil((deltaCostCents * 10000) / (12 * spreadBps)) : Math.ceil((deltaCostCents * 10000) / spreadBps);
}

const storageLabel = (bytes: number) => {
  const gb = Math.round(bytes / 1e9);
  return gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 === 0 ? 0 : 1)} TB` : `${gb} GB`;
};

const CORE_PLAN_ALLOWANCE = (plan: MembershipBenefits) =>
  plan.id === "free"
    ? [
        `${plan.productCommissionBps / 100}% fee across Commerce and Live monetization (zero per-sale surcharge)`,
        "Free playtesting options (no Foundry cut on paid bounties)",
        `${storageLabel(plan.storageBytes)} shared cloud storage`,
        "120 min stored video (20 min max upload, 3h live streams, 14-day replays)",
        `${plan.introductions} monthly project applications (2x rollover) and ${plan.amityCredits} monthly Amity credits (Fast mode)`,
        "$0 per collaborator seat in Projects and Alloy Hubs"
      ]
    : [
        `${plan.productCommissionBps / 100}% fee across Commerce and Live monetization (zero per-sale surcharge)`,
        "Includes Creator Suite, Alloy Suite, Live Suite, and Player Pass",
        `${storageLabel(plan.storageBytes)} shared cloud storage`,
        "3,600 min stored video (240 min max upload, 12h live streams, permanent replays)",
        `${plan.introductions} monthly project applications (2x rollover) and ${plan.amityCredits.toLocaleString("en-US")} monthly Amity credits (Fast & Deep)`,
        "$0 per collaborator seat in Projects and Alloy Hubs"
      ];

const CORE_PLAN_HIGHLIGHTS: Record<ActiveTier, { heading: string; items: string[] }> = {
  free: {
    heading: "Included in Free",
    items: [
      "Glint browser game hosting, Game Jams, and 5h/mo verified free play",
      "Creator Channel, Code with Me, Showdowns, and Micro-Sprints",
      "Public profile, ID verification badge, 3D business card, and resume builder",
      "Package X-Ray ZIP scans, Proofline, basic link hub, and Live Presskit",
      "Alloy Hubs with rooms, Kanban boards, Workbench review, and 50+ MCP tools",
      "Client invoices, security audit exports, timed contractor access, and split tracking"
    ]
  },
  complete: {
    heading: "Everything across all four suites",
    items: [
      "Creator Suite: white-label custom-domain portfolio, NDA Vault, License Key API, webhooks, Glint Telemetry",
      "Alloy Suite: Amity Deep mode & Studio Memory, MCP power tools, Team Radar, Credit Rolls, Client Review Portals",
      "Live Suite: 3,600 min video, 12h live streams, permanent replays, Scheduled Posts, 12-month analytics",
      "Player Pass included; overlapping individual suites and standalone Player Pass stop renewing automatically"
    ]
  }
};

const SUITE_DETAILS: Record<
  SuiteAddonId,
  {
    badge: string;
    purpose: string;
    items: string[];
  }
> = {
  "suite-creator": {
    badge: "5% Commerce fee",
    purpose: "Lower Commerce fees plus professional storefront, portfolio, and release tooling.",
    items: [
      "5% fee on Marketplace, Courses, and paid Glint games (down from 10%)",
      "+100 GB shared Cloudflare R2 storage",
      "Custom-domain white-label portfolio, Hire Me leads, and NDA Vault",
      "Link-in-Bio click analytics and matching project alerts",
      "Storefront bundles, discount codes, interactive previews, and License Key API",
      "Signed webhooks, 12-month exportable analytics, and Glint Telemetry"
    ]
  },
  "suite-alloy": {
    badge: "Teams & AI",
    purpose: "Deeper Amity AI, higher application volume, and studio review workflows.",
    items: [
      "400 monthly Amity AI credits with Fast & Deep modes and Studio Memory",
      "75 monthly project applications (2x rollover)",
      "+100 GB shared Cloudflare R2 storage",
      "MCP power tools (Studio Memory injection and release-note drafting)",
      "Team Radar timezone overlap and single-person coverage tracking",
      "Project license clearance, signed Credit Rolls, and Client Review Portals"
    ]
  },
  "suite-live": {
    badge: "5% Live fee",
    purpose: "Higher video and streaming limits with lower fees on audience monetization.",
    items: [
      "5% fee on tips, memberships, gifted subs, pitch boosts, Showdowns, video tickets, and Micro-Sprints",
      "1,200 min stored video (up from 120 min on Free)",
      "120 min max video upload and 8h live stream sessions",
      "90-day live stream replay retention",
      "Scheduled Pulse and channel posts",
      "12-month exportable creator analytics"
    ]
  }
};

const PLAYER_PASS_ITEMS = [
  "Unlimited browser play on every free Glint game",
  "Ad-free video and live stream viewing",
  "Live PASS badge and chat perks in Code with Me and Showdowns",
  "Included in Foundry Complete (standalone pass stops renewing on upgrade)"
];

type CompareColumn = "free" | SuiteAddonId | "player-pass" | "complete";

function featureIncludedInColumn(
  feature: NonNullable<PricingConfig["featureMatrix"]>[number],
  column: CompareColumn
): boolean {
  if (column === "free") return feature.minimum === "free";
  if (column === "complete") return true;
  if (column === "player-pass") return feature.minimum === "free" || Boolean(feature.playerPass);
  return feature.minimum === "free" || Boolean(feature.suites?.includes(column));
}

function SellerFeeCalculator({
  freePlan,
  creatorSuite,
  completePlan,
  annual
}: {
  freePlan: MembershipBenefits;
  creatorSuite?: { name: string; monthly: number; annual: number; commerceCommissionBps?: number | null };
  completePlan?: MembershipBenefits;
  annual: boolean;
}) {
  const [monthlySalesDollars, setMonthlySalesDollars] = useState(500);
  const salesCents = Math.max(0, Math.round(monthlySalesDollars * 100));

  const options: FeeOption[] = [
    {
      id: "free",
      name: freePlan.name || "Free",
      monthly: 0,
      annual: 0,
      productCommissionBps: freePlan.productCommissionBps ?? 1000
    },
    ...(creatorSuite
      ? [
          {
            id: "suite-creator",
            name: creatorSuite.name || "Creator Suite",
            monthly: creatorSuite.monthly,
            annual: creatorSuite.annual,
            productCommissionBps: creatorSuite.commerceCommissionBps ?? 500
          }
        ]
      : []),
    ...(completePlan
      ? [
          {
            id: "complete",
            name: completePlan.name || "Foundry Complete",
            monthly: completePlan.monthly,
            annual: completePlan.annual,
            productCommissionBps: completePlan.productCommissionBps ?? 300
          }
        ]
      : [])
  ];

  const freeOpt = options[0];
  const creatorOpt = options.find(opt => opt.id === "suite-creator");
  const completeOpt = options.find(opt => opt.id === "complete");
  const creatorBreakEven = creatorOpt ? feeBreakEvenCents(freeOpt, creatorOpt, annual) : null;
  const completeBreakEven = creatorOpt && completeOpt ? feeBreakEvenCents(creatorOpt, completeOpt, annual) : null;
  const freeFeeCents = Math.round((salesCents * freeOpt.productCommissionBps) / 10000);

  const rows = options.map(opt => {
    const monthlyPlanCents = opt.id === "free" ? 0 : annual ? Math.round(opt.annual / 12) : opt.monthly;
    const feeCents = Math.round((salesCents * opt.productCommissionBps) / 10000);
    const totalCents = monthlyPlanCents + feeCents;
    return { opt, monthlyPlanCents, feeCents, totalCents, savingsVsFreeCents: freeFeeCents - totalCents };
  });
  const lowestTotal = Math.min(...rows.map(row => row.totalCents));

  return (
    <section className="commerce-fee-calculator" aria-labelledby="fee-calculator-heading">
      <div className="commerce-fee-calculator-head">
        <div>
          <h2 id="fee-calculator-heading">Fee break-even calculator</h2>
          <p className="muted">
            Monthly paid sales across Marketplace products, courses, and Glint games. Live Suite follows the same 10% to 5% break-even curve for live tips, memberships, and tickets. Stripe card processing fees are separate.
          </p>
        </div>
        {(creatorBreakEven !== null || completeBreakEven !== null) && (
          <p className="commerce-fee-breakeven" role="note">
            {creatorOpt && creatorBreakEven !== null && (
              <>
                <strong>{creatorOpt.name}</strong> breaks even vs Free at <strong>{wholeDollars(creatorBreakEven)}/mo</strong>
                {completeOpt && completeBreakEven !== null ? " · " : "."}
              </>
            )}
            {completeOpt && creatorOpt && completeBreakEven !== null && (
              <>
                <strong>{completeOpt.name}</strong> beats {creatorOpt.name} above{" "}
                <strong>{wholeDollars(completeBreakEven)}/mo</strong>.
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
            onChange={e => setMonthlySalesDollars(Number(e.target.value))}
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
              onChange={e => {
                const parsed = Number(e.target.value);
                setMonthlySalesDollars(Number.isFinite(parsed) ? Math.max(0, Math.min(100000, Math.round(parsed))) : 0);
              }}
            />
          </label>
        </div>
      </div>
      <div className="commerce-fee-results">
        {rows.map(({ opt, monthlyPlanCents, feeCents, totalCents, savingsVsFreeCents }) => {
          const isLowest = totalCents === lowestTotal;
          return (
            <article key={opt.id} className={`commerce-fee-card${isLowest ? " is-best" : ""}`}>
              <div className="commerce-fee-card-head">
                <h3>{opt.name}</h3>
                {isLowest && <span className="commerce-plan-badge">Lowest total cost</span>}
              </div>
              <dl className="commerce-fee-breakdown">
                <div className="commerce-fee-total">
                  <dt>Total Foundry cost</dt>
                  <dd>{dollars(totalCents)}/mo</dd>
                </div>
                <div>
                  <dt>Platform fee ({opt.productCommissionBps / 100}%)</dt>
                  <dd>{dollars(feeCents)}/mo</dd>
                </div>
                <div>
                  <dt>{annual && opt.id !== "free" ? "Subscription (annual eq.)" : "Subscription"}</dt>
                  <dd>{dollars(monthlyPlanCents)}/mo</dd>
                </div>
              </dl>
              {opt.id !== "free" && (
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

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const [params, setParams] = useSearchParams();
  const planParam = params.get("plan");
  const suiteParam = params.get("suite");
  const intervalParam = params.get("interval");
  const requestedFeature = params.get("feature") || "";
  const [annual, setAnnual] = useState(() => intervalParam !== "month");
  const [compareOpen, setCompareOpen] = useState(false);
  const person = usePerson();

  useEffect(() => {
    if (intervalParam === "month") setAnnual(false);
    else if (intervalParam === "year") setAnnual(true);
  }, [intervalParam]);

  const p = state.data?.pricing;
  const tiers = p?.memberships;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const hasComplete = fullAccess || current?.tier === "complete";
  const activeSuiteIds = new Set<SuiteAddonId>((current?.activeSuiteIds || []) as SuiteAddonId[]);
  const glintPassInfo = state.data?.glintPass;
  const suites = p?.suites;
  const storageAddon = p?.recurringAddons?.["addon-storage-250"];
  const rawSale = state.data?.membershipSale;
  const annualIntro = state.data?.annualIntroOffer;

  const isActiveMonthlyComplete =
    !!current &&
    !fullAccess &&
    current.tier === "complete" &&
    current.plan === "monthly" &&
    current.status === "active";

  const sale =
    fullAccess || current?.tier !== "complete"
      ? rawSale
      : isActiveMonthlyComplete && rawSale?.periods.includes("annual")
        ? { ...rawSale, periods: ["annual" as const] }
        : undefined;

  const showAnnualIntro =
    !!annualIntro?.eligible &&
    !fullAccess &&
    !(current && current.tier === "complete" && current.plan === "annual");

  const showSaleBanner =
    !!sale &&
    (!showAnnualIntro ||
      sale.periods.includes("monthly") ||
      sale.percent > (annualIntro?.percent ?? 0));

  const corePlans = [tiers?.free, tiers?.complete].filter(
    (item): item is MembershipBenefits => Boolean(item)
  );
  const suiteList = SUITE_ORDER.map(id => suites?.[id] || p?.recurringAddons?.[id]).filter(
    (item): item is NonNullable<NonNullable<PricingConfig["suites"]>[SuiteAddonId]> => Boolean(item)
  );

  const selectBillingPeriod = (nextAnnual: boolean) => {
    setAnnual(nextAnnual);
    if (params.has("interval")) {
      const next = new URLSearchParams(params);
      next.set("interval", nextAnnual ? "year" : "month");
      setParams(next, { replace: true });
    }
  };

  const renderCorePlanAction = (plan: MembershipBenefits) => {
    if (plan.id === "free") {
      return (
        <Link className="button subtle" to={person ? "/workspace" : "/register?app=foundry"}>
          {person ? "Open Workspace" : "Create Account"} <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    if (isActiveMonthlyComplete && annual) {
      return (
        <AnnualUpgradeButton
          tier="complete"
          currentTier="complete"
          eligibleForIntro={Boolean(annualIntro?.eligible)}
          className="button"
          onUpgraded={() => void state.refresh()}
        />
      );
    }
    if (hasComplete) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    return (
      <PurchaseButton
        kind={annual ? "plus-annual" : "plus-monthly"}
        targetId="complete"
        title={`Choose ${plan.name}`}
        className="button"
      />
    );
  };

  const renderSuiteAction = (suiteId: SuiteAddonId, suiteName: string) => {
    if (hasComplete) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Included in Complete <ArrowRight size={16} aria-hidden="true" />
        </Link>
      );
    }
    if (activeSuiteIds.has(suiteId)) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Manage Suite <ArrowRight size={16} aria-hidden="true" />
        </Link>
      );
    }
    return (
      <PurchaseButton
        kind={annual ? "addon-annual" : "addon-monthly"}
        targetId={suiteId}
        title={`Add ${suiteName}`}
        className={suiteParam === suiteId ? "button" : "button subtle"}
      />
    );
  };

  const featureMatrix = p?.featureMatrix || [];
  const requestedFeatureDef = requestedFeature ? featureMatrix.find(item => item.id === requestedFeature) : undefined;
  const activeSuiteNames = SUITE_ORDER.filter(id => activeSuiteIds.has(id)).map(
    id => suites?.[id]?.name || p?.recurringAddons?.[id]?.name || id
  );

  const billingPeriod = p && tiers && (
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
          Annual{" "}
          <span className="commerce-pricing-save">
            {showAnnualIntro ? `${annualIntro!.percent}% off 1st year` : "Save 2 months"}
          </span>
        </button>
      </div>
      <p className="muted">
        {annual
          ? showAnnualIntro
            ? "Take 50% off your first yearly subscription on any paid suite or Foundry Complete. Renews at standard annual rates."
            : "Billed yearly (2 months free). Cancel before renewal."
          : "Billed monthly. Cancel before renewal."}
      </p>
    </div>
  );

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Pricing"
        body="Start free across the core platform. Add only the suites you need, or bundle all four in Foundry Complete."
        actions={billingPeriod || undefined}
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
              {person && <UsageWarnings />}
              {fullAccess && (
                <p className="info-box">
                  Your account has full Foundry Complete access, including all four suites and Player Pass.{" "}
                  <Link to="/workspace/billing?tab=plan">Manage billing</Link>.
                </p>
              )}
              {current && current.tier === "complete" && !fullAccess && (
                <p className="info-box">
                  You are on <strong>{current.name || "Foundry Complete"}</strong>
                  {current.plan ? ` (${current.plan})` : ""}. All four suites and Player Pass are included.{" "}
                  <Link to="/workspace/billing">Manage your membership</Link>.
                </p>
              )}
              {current && current.tier === "free" && !fullAccess && activeSuiteNames.length > 0 && (
                <p className="info-box">
                  Active suites: <strong>{activeSuiteNames.join(", ")}</strong>.{" "}
                  <Link to="/workspace/billing?tab=plan">Manage suites and billing</Link>.
                </p>
              )}
              {showAnnualIntro && (
                <p className="info-box commerce-annual-intro">
                  <strong>Take {annualIntro!.percent}% off your first yearly subscription</strong> on Creator Suite,
                  Alloy Suite, Live Suite, or Foundry Complete.{" "}
                  {isActiveMonthlyComplete
                    ? "Switch to annual now and any unused time from your current month is automatically prorated off your upgrade."
                    : "Applies automatically at checkout for your first year, then renews at standard annual rates."}
                </p>
              )}
              {showSaleBanner && sale && (
                <p className="info-box commerce-membership-sale">
                  <strong>{sale.percent}% off</strong> the first payment of {saleScope(sale)}.
                </p>
              )}
              {requestedFeatureDef && (
                <p className="info-box">
                  <strong>{requestedFeatureDef.title}:</strong> {requestedFeatureDef.description}
                </p>
              )}
            </div>

            <div className="commerce-pricing-grid membership-pricing-grid is-two-col">
              {corePlans.map(plan => {
                const regular = annual ? plan.annual : plan.monthly;
                const monthlyEq = annual && plan.id !== "free" ? Math.round(plan.annual / 12) : undefined;
                const adminSaleAmount =
                  plan.id === "complete" && sale?.firstPayment
                    ? sale.firstPayment.complete?.[annual ? "annual" : "monthly"]
                    : undefined;
                const introAmount =
                  annual && showAnnualIntro && plan.id === "complete"
                    ? annualIntro?.firstPayment?.complete
                    : undefined;
                const discountedCandidates = [adminSaleAmount, introAmount].filter(
                  (v): v is number => typeof v === "number" && v < regular
                );
                const saleAmount = discountedCandidates.length ? Math.min(...discountedCandidates) : undefined;
                const isCurrent =
                  (plan.id === "complete" && hasComplete) ||
                  (plan.id === "free" && Boolean(current) && !hasComplete);
                const isHighlighted = planParam === plan.id || (!planParam && !suiteParam && plan.id === "complete");
                const highlights = CORE_PLAN_HIGHLIGHTS[plan.id as ActiveTier] || CORE_PLAN_HIGHLIGHTS.free;

                return (
                  <section
                    key={plan.id}
                    id={plan.id === "complete" ? "foundry-complete" : "foundry-free"}
                    className={`commerce-plan${isHighlighted ? " is-featured" : ""}${isCurrent ? " is-current" : ""}`}
                  >
                    <div className="commerce-plan-title">
                      <h2>{plan.name}</h2>
                      {isCurrent ? (
                        <span className="commerce-plan-badge">Current plan</span>
                      ) : plan.id === "complete" ? (
                        <span className="commerce-plan-badge">Best value · All 4 suites</span>
                      ) : (
                        <span className="commerce-plan-badge">Core platform</span>
                      )}
                    </div>
                    <div className="commerce-plan-pricing">
                      {saleAmount !== undefined && saleAmount < regular ? (
                        <>
                          <div className="commerce-plan-price">
                            <s>{dollars(regular)}</s> {dollars(saleAmount)}
                            <small>{annual ? "/ first year" : "/ first month"}</small>
                          </div>
                          <p className="commerce-plan-renewal">
                            Then {dollars(regular)} {annual ? "/ year" : "/ month"}
                          </p>
                        </>
                      ) : annual && plan.id !== "free" && monthlyEq !== undefined ? (
                        <>
                          <div className="commerce-plan-price">
                            {dollars(monthlyEq)}
                            <small>/ mo</small>
                          </div>
                          <p className="commerce-plan-renewal">Billed {dollars(regular)}/year (save 2 months)</p>
                        </>
                      ) : (
                        <div className="commerce-plan-price">
                          {dollars(plan.id === "free" ? 0 : regular)}
                          <small>/ month</small>
                        </div>
                      )}
                    </div>
                    {plan.purpose && <p className="commerce-plan-purpose">{plan.purpose}</p>}
                    <div className="commerce-plan-features">
                      <ul>
                        {CORE_PLAN_ALLOWANCE(plan).map(item => (
                          <li key={item}>
                            <Check size={16} aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="commerce-plan-unlocks">
                        <p className="commerce-plan-section-label">{highlights.heading}</p>
                        <ul>
                          {highlights.items.map(item => (
                            <li key={item}>
                              <Check size={16} aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    {renderCorePlanAction(plan)}
                  </section>
                );
              })}
            </div>

            <section className="passes-section" aria-labelledby="modular-suites-heading">
              <div className="passes-section-head">
                <h2 id="modular-suites-heading">Modular Suites</h2>
                <p className="muted">
                  Add only the suites you use on top of Free. Every suite connects across your profile, storefront, Alloy Hubs, and Live channel. Individual suites stop renewing automatically if you upgrade to Foundry Complete.
                </p>
              </div>
              <div className="commerce-pricing-grid membership-pricing-grid is-four-col">
                {suiteList.map(suite => {
                  const suiteId = suite.id as SuiteAddonId;
                  const details = SUITE_DETAILS[suiteId];
                  const regular = annual ? suite.annual : suite.monthly;
                  const monthlyEq = annual ? Math.round(suite.annual / 12) : undefined;
                  const introAmount =
                    annual && showAnnualIntro ? annualIntro?.addonFirstPayment?.[suiteId] : undefined;
                  const saleAmount =
                    typeof introAmount === "number" && introAmount < regular ? introAmount : undefined;
                  const isActive = activeSuiteIds.has(suiteId);
                  const isSelected = suiteParam === suiteId;

                  return (
                    <section
                      key={suiteId}
                      id={suiteId}
                      className={`commerce-plan${isSelected ? " is-selected is-featured" : ""}${isActive || hasComplete ? " is-current" : ""}`}
                    >
                      <div className="commerce-plan-title">
                        <h3>{suite.name}</h3>
                        <span className="commerce-plan-badge">
                          {hasComplete ? "Included in Complete" : isActive ? "Active" : details.badge}
                        </span>
                      </div>
                      <div className="commerce-plan-pricing">
                        {saleAmount !== undefined ? (
                          <>
                            <div className="commerce-plan-price">
                              <s>{dollars(regular)}</s> {dollars(saleAmount)}
                              <small>/ first year</small>
                            </div>
                            <p className="commerce-plan-renewal">Then {dollars(regular)} / year</p>
                          </>
                        ) : annual && monthlyEq !== undefined ? (
                          <>
                            <div className="commerce-plan-price">
                              {dollars(monthlyEq)}
                              <small>/ mo</small>
                            </div>
                            <p className="commerce-plan-renewal">Billed {dollars(regular)}/year (save 2 months)</p>
                          </>
                        ) : (
                          <div className="commerce-plan-price">
                            {dollars(regular)}
                            <small>/ month</small>
                          </div>
                        )}
                      </div>
                      <p className="commerce-plan-purpose">{details.purpose}</p>
                      <div className="commerce-plan-features">
                        <ul>
                          {details.items.map(item => (
                            <li key={item}>
                              <Check size={16} aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      {renderSuiteAction(suiteId, suite.name)}
                    </section>
                  );
                })}

                <section
                  className={`commerce-plan${suiteParam === "player-pass" ? " is-selected is-featured" : ""}${glintPassInfo?.status?.active ? " is-current" : ""}`}
                  id="player-pass"
                >
                  <div className="commerce-plan-title">
                    <h3>Player Pass</h3>
                    <span className="commerce-plan-badge">
                      {glintPassInfo?.status?.includedVia
                        ? `Included via ${glintPassInfo.status.includedVia}`
                        : glintPassInfo?.status?.active
                          ? "Active"
                          : "Included in Complete"}
                    </span>
                  </div>
                  <div className="commerce-plan-pricing">
                    <div className="commerce-plan-price">
                      {dollars(annual ? (glintPassInfo?.annual ?? 2999) : (glintPassInfo?.monthly ?? 399))}
                      <small>{annual ? "/ year" : "/ month"}</small>
                    </div>
                    <p className="commerce-plan-renewal">Standard rate · cancel anytime</p>
                  </div>
                  <p className="commerce-plan-purpose">
                    Unmetered browser play on free Glint games plus ad-free video and live chat perks.
                  </p>
                  <div className="commerce-plan-features">
                    <ul>
                      {PLAYER_PASS_ITEMS.map(item => (
                        <li key={item}>
                          <Check size={16} aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link className="button subtle" to={glintUrl("/glint-pass")}>
                    {glintPassInfo?.status?.active ? "Open Player Pass" : "View Player Pass"}{" "}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </section>
              </div>
            </section>

            <section className="passes-section" id="storage-addon" aria-labelledby="standalone-addons-heading">
              <div className="passes-section-head">
                <h2 id="standalone-addons-heading">Extra Storage</h2>
                <p className="muted">
                  Stack shared Cloudflare R2 storage blocks on Free, any suite, or Foundry Complete.
                </p>
              </div>
              <section className="commerce-plan pricing-storage-card" id="addon-storage-250">
                <div className="pricing-storage-main">
                  <div className="commerce-plan-title">
                    <h3>{storageAddon?.name || "+250 GB R2 Storage"}</h3>
                    <span className="commerce-plan-badge">Stackable</span>
                  </div>
                  <p className="commerce-plan-purpose">
                    {storageAddon?.summary ||
                      "250 GB of shared Cloudflare R2 storage for Marketplace releases, Glint builds, courses, and Alloy files. Stack multiple blocks."}
                  </p>
                </div>
                <div className="pricing-storage-cta">
                  <div className="commerce-plan-price">
                    {dollars(annual ? (storageAddon?.annual ?? 10000) : (storageAddon?.monthly ?? 1000))}
                    <small>{annual ? "/ year" : "/ month"}</small>
                  </div>
                  <PurchaseButton
                    kind={annual ? "addon-annual" : "addon-monthly"}
                    targetId="addon-storage-250"
                    title="Add +250 GB Storage"
                    className="button subtle"
                  />
                </div>
              </section>
            </section>

            {tiers.free && (
              <SellerFeeCalculator
                freePlan={tiers.free}
                creatorSuite={suites?.["suite-creator"]}
                completePlan={tiers.complete}
                annual={annual}
              />
            )}
            {person && <SellerSavings annual={annual} />}

            {featureMatrix.length > 0 && (
              <section
                className={`commerce-comparison${compareOpen ? " is-open is-mobile-open" : ""}`}
                aria-labelledby="compare-memberships-heading"
              >
                <div className="commerce-comparison-head">
                  <h2 id="compare-memberships-heading">Feature comparison</h2>
                  <button
                    type="button"
                    className="button subtle small commerce-compare-toggle"
                    aria-expanded={compareOpen}
                    aria-controls="pricing-feature-comparison"
                    onClick={() => setCompareOpen(value => !value)}
                  >
                    {compareOpen ? "Hide comparison" : "Compare all features"}
                  </button>
                </div>
                {compareOpen && (
                  <div id="pricing-feature-comparison" className="commerce-wide-compare">
                    <table className="commerce-compare-table">
                      <thead>
                        <tr>
                          <th scope="col">Feature</th>
                          <th scope="col">Free</th>
                          <th scope="col">Creator</th>
                          <th scope="col">Alloy</th>
                          <th scope="col">Live</th>
                          <th scope="col">Player Pass</th>
                          <th scope="col">Complete</th>
                        </tr>
                      </thead>
                      <tbody>
                        {featureMatrix.map(feature => (
                          <tr key={feature.id}>
                            <th scope="row">
                              <span className="commerce-compare-feature-title">{feature.title}</span>
                              <span className="commerce-compare-feature-desc">{feature.description}</span>
                            </th>
                            {(
                              ["free", "suite-creator", "suite-alloy", "suite-live", "player-pass", "complete"] as const
                            ).map(col => (
                              <td key={col}>
                                {featureIncludedInColumn(feature, col) ? (
                                  <Check size={16} aria-label="Included" />
                                ) : (
                                  <span className="muted" aria-label="Not included">-</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
