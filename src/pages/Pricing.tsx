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
type SystemSuiteKey = SuiteAddonId | "player-pass";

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

const FREE_CORE_SPECS = (plan: MembershipBenefits) => [
  {
    label: "Platform fee",
    value: `${plan.productCommissionBps / 100}% flat`,
    note: "Commerce & Live · no per-sale surcharge"
  },
  {
    label: "Cloud & video",
    value: `${storageLabel(plan.storageBytes)} · 120 min video`,
    note: "20-min max upload · 3h live streams · 14-day replays"
  },
  {
    label: "Project applications & Amity AI",
    value: `${plan.introductions} applications · ${plan.amityCredits} Amity credits`,
    note: "Monthly allowances · 2x application rollover · Amity AI Fast mode"
  },
  {
    label: "Team seats",
    value: "$0 / seat",
    note: "Unlimited collaborators in Projects & Alloy"
  }
];

const FREE_CORE_PILLS = [
  "Glint browser hosting & Jams",
  "5h/mo verified free play",
  "Alloy Hubs, Kanban & Workbench",
  "50+ free MCP tools",
  "Free playtesting options (no Foundry cut)",
  "Package X-Ray & Proofline",
  "Creator Channel & Showdowns",
  "3D Business Card, Resume & Presskit"
];

type SuiteCardMeta = {
  id: SystemSuiteKey;
  step: string;
  stage: string;
  name: string;
  tagline: string;
  connects: string;
  items: string[];
};

const FLYWHEEL_SUITES: SuiteCardMeta[] = [
  {
    id: "suite-alloy",
    step: "01",
    stage: "Build",
    name: "Alloy Suite",
    tagline: "Scale team reviews, AI depth, and hiring.",
    connects: "Feeds finished builds into Live & Glint",
    items: [
      "400 Amity credits/mo (Fast & Deep + Studio Memory)",
      "75 monthly project applications (2x rollover)",
      "+100 GB shared Cloudflare R2 storage",
      "MCP power tools & Team Radar coverage",
      "License clearance, Credit Rolls & Client Review Portals"
    ]
  },
  {
    id: "suite-live",
    step: "02",
    stage: "Stream",
    name: "Live Suite",
    tagline: "Grow an audience and keep more of live payouts.",
    connects: "Turns viewers into Glint players & testers",
    items: [
      "5% Live fee on tips, memberships, tickets & Showdowns",
      "1,200 min stored video (up from 120 min)",
      "120m max uploads & 8h live stream sessions",
      "90-day live stream replay retention",
      "Scheduled posts & 12-month creator analytics"
    ]
  },
  {
    id: "player-pass",
    step: "03",
    stage: "Play",
    name: "Player Pass",
    tagline: "Unlimited play on free Glint games with no ads on games or live streams.",
    connects: "Builds active players & community proof",
    items: [
      "Unlimited browser play on every free Glint game",
      "Ad-free games and live streams",
      "Live PASS badge & chat perks in Code with Me",
      "Included automatically in Foundry Complete"
    ]
  },
  {
    id: "suite-creator",
    step: "04",
    stage: "Sell",
    name: "Creator Suite",
    tagline: "Cut Commerce fees in half and run a pro storefront.",
    connects: "Connects sales, telemetry, and buyer feedback back to Alloy",
    items: [
      "5% Commerce fee on Marketplace, Courses & Glint",
      "+100 GB shared Cloudflare R2 storage",
      "Custom-domain portfolio, NDA Vault & Hire Me leads",
      "Storefront bundles, discounts & interactive previews",
      "License Key API, webhooks, analytics & Glint Telemetry"
    ]
  }
];

const COMPLETE_UPGRADES = (plan: MembershipBenefits) => [
  {
    label: "Lowest platform fee",
    value: `${plan.productCommissionBps / 100}% flat`,
    note: "Across BOTH Commerce and Live monetization"
  },
  {
    label: "Shared R2 storage",
    value: storageLabel(plan.storageBytes),
    note: "Covers builds, courses, assets, and Hub files"
  },
  {
    label: "Video & streaming",
    value: "3,600 min video",
    note: "240-min max upload · 12h live streams · permanent replays"
  },
  {
    label: "Amity AI & project applications",
    value: `${plan.amityCredits.toLocaleString("en-US")} Amity credits · ${plan.introductions} applications`,
    note: "Monthly allowances · Fast & Deep modes · 2x application rollover"
  }
];

type CompareColumn = "free" | SuiteAddonId | "player-pass" | "complete";

const COMPARE_COLUMNS: readonly { id: CompareColumn; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "suite-alloy", label: "Alloy" },
  { id: "suite-live", label: "Live" },
  { id: "player-pass", label: "Player Pass" },
  { id: "suite-creator", label: "Creator" },
  { id: "complete", label: "Complete" }
];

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
            Monthly paid sales across Marketplace, Courses, and Glint games (Live Suite uses the same 10% to 5% break-even curve for live monetization). Stripe card processing is separate.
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
  const packParam = params.get("pack");
  const intervalParam = params.get("interval");
  const requestedFeature = params.get("feature") || "";
  const [annual, setAnnual] = useState(() => intervalParam !== "month");
  const [focusedSuite, setFocusedSuite] = useState<SystemSuiteKey | null>(null);
  const person = usePerson();

  useEffect(() => {
    if (intervalParam === "month") setAnnual(false);
    else if (intervalParam === "year") setAnnual(true);
  }, [intervalParam]);

  const p = state.data?.pricing;
  const tiers = p?.memberships;
  const freePlan = tiers?.free;
  const completePlan = tiers?.complete;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const hasComplete = fullAccess || current?.tier === "complete";
  const activeSuiteIds = new Set<SuiteAddonId>((current?.activeSuiteIds || []) as SuiteAddonId[]);
  const glintPassInfo = state.data?.glintPass;
  const suites = p?.suites;
  const storageAddon = p?.recurringAddons?.["addon-storage-250"];
  const amityPacks = state.data?.amityPacks?.length
    ? state.data.amityPacks
    : state.data?.amityAvailable === false
      ? []
      : ([
          { kind: "amity-pack-5" as const, amount: 500, credits: 250 },
          { kind: "amity-pack-10" as const, amount: 1000, credits: 600 }
        ] as const);
  const amityPackRefunds = state.data?.amityPackRefunds;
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

  const selectBillingPeriod = (nextAnnual: boolean) => {
    setAnnual(nextAnnual);
    if (params.has("interval")) {
      const next = new URLSearchParams(params);
      next.set("interval", nextAnnual ? "year" : "month");
      setParams(next, { replace: true });
    }
  };

  const renderCompleteAction = () => {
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
        title={`Choose ${completePlan?.name || "Foundry Complete"}`}
        className="button"
      />
    );
  };

  const renderSuiteAction = (suiteId: SuiteAddonId, suiteName: string) => {
    if (hasComplete) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Included in Complete <ArrowRight size={15} aria-hidden="true" />
        </Link>
      );
    }
    if (activeSuiteIds.has(suiteId)) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Manage Suite <ArrowRight size={15} aria-hidden="true" />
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
  const activeSuiteNames = (["suite-alloy", "suite-live", "suite-creator"] as SuiteAddonId[])
    .filter(id => activeSuiteIds.has(id))
    .map(id => suites?.[id]?.name || p?.recurringAddons?.[id]?.name || id);

  const completeRegular = completePlan ? (annual ? completePlan.annual : completePlan.monthly) : 0;
  const completeMonthlyEq = completePlan && annual ? Math.round(completePlan.annual / 12) : undefined;
  const completeAdminSale =
    sale?.firstPayment?.complete?.[annual ? "annual" : "monthly"];
  const completeIntro =
    annual && showAnnualIntro ? annualIntro?.firstPayment?.complete : undefined;
  const completeDiscountCandidates = [completeAdminSale, completeIntro].filter(
    (v): v is number => typeof v === "number" && v < completeRegular
  );
  const completeSaleAmount = completeDiscountCandidates.length
    ? Math.min(...completeDiscountCandidates)
    : undefined;

  // Individual 4-suite sum vs Complete bundle savings
  const separateMonthlySum =
    (suites?.["suite-creator"]?.monthly ?? 1500) +
    (suites?.["suite-alloy"]?.monthly ?? 1500) +
    (suites?.["suite-live"]?.monthly ?? 1500) +
    (glintPassInfo?.monthly ?? 399);
  const separateAnnualSum =
    (suites?.["suite-creator"]?.annual ?? 15000) +
    (suites?.["suite-alloy"]?.annual ?? 15000) +
    (suites?.["suite-live"]?.annual ?? 15000) +
    (glintPassInfo?.annual ?? 2999);
  const bundleSavingsCents = completePlan
    ? annual
      ? Math.max(0, separateAnnualSum - completePlan.annual)
      : Math.max(0, separateMonthlySum - completePlan.monthly)
    : 0;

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
            ? "50% off your first year on any paid suite or Foundry Complete."
            : "Billed yearly (2 months free). Cancel before renewal."
          : "Billed monthly. Cancel before renewal."}
      </p>
    </div>
  );

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Pricing"
        body="Start on the Free core. Add only the suites you use, or bundle all four."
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
        {p && freePlan && completePlan && (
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
                    ? "Switch to annual now and unused time from your current month is prorated automatically."
                    : "Applies automatically at checkout for year one, then renews at standard annual rates."}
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

            {/* LAYER 1: FREE CORE FOUNDATION */}
            <div className="pricing-system">
              <section
                id="foundry-free"
                aria-labelledby="foundry-free-heading"
                className={`pricing-core-card${planParam === "free" ? " is-selected" : ""}${Boolean(current) && !hasComplete ? " is-current" : ""}`}
              >
                <div className="pricing-core-left">
                  <div className="pricing-layer-eyebrow">
                    <span>Layer 1 · Foundation</span>
                    {Boolean(current) && !hasComplete ? (
                      <span className="commerce-plan-badge">Current plan</span>
                    ) : (
                      <span className="commerce-plan-badge">Included for everyone</span>
                    )}
                  </div>
                  <div className="pricing-core-title-row">
                    <h2 id="foundry-free-heading">{freePlan.name}</h2>
                    <div className="pricing-core-price">
                      <strong>$0</strong>
                      <small>/ forever</small>
                    </div>
                  </div>
                  <p className="pricing-core-sub">
                    One account across Foundry, Alloy, UX Testing, and Glint. Start building and shipping with zero per-seat fees.
                  </p>
                  <div className="pricing-core-cta">
                    <Link className="button subtle" to={person ? "/workspace" : "/register?app=foundry"}>
                      {person ? "Open Workspace" : "Create Free Account"} <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="pricing-core-right">
                  <dl className="pricing-stat-grid">
                    {FREE_CORE_SPECS(freePlan).map(spec => (
                      <div key={spec.label} className="pricing-stat-cell">
                        <dt>{spec.label}</dt>
                        <dd>{spec.value}</dd>
                        <span>{spec.note}</span>
                      </div>
                    ))}
                  </dl>
                  <ul className="pricing-pill-list" aria-label="Included in Free core">
                    {FREE_CORE_PILLS.map(item => (
                      <li key={item}>
                        <Check size={14} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* VISUAL SYSTEM CONNECTOR: FREE CORE -> 4 SUITES */}
              <div className="pricing-system-connector" aria-hidden="true">
                <span className="pricing-connector-stem" />
                <span className="pricing-connector-label">Extends the Free core · each suite feeds the next</span>
                <span className="pricing-connector-stem" />
                <span className="pricing-connector-rail" />
              </div>

              {/* LAYER 2: 4 INTERLOCKING MODULAR SUITES */}
              <section className="pricing-suites-band" aria-labelledby="modular-suites-heading">
                <div className="pricing-suites-head">
                  <div>
                    <p className="pricing-layer-kicker">Layer 2 · Modular Suites</p>
                    <h2 id="modular-suites-heading">Add only the stages you need</h2>
                  </div>
                  <ol className="pricing-flywheel-bar" aria-label="Foundry flywheel stages">
                    {FLYWHEEL_SUITES.map((suite, idx) => {
                      const active = focusedSuite === suite.id || suiteParam === suite.id;
                      return (
                        <li key={suite.id}>
                          <a
                            href={`#${suite.id}`}
                            className={`pricing-flywheel-pill${active ? " is-active" : ""}`}
                            onMouseEnter={() => setFocusedSuite(suite.id)}
                            onMouseLeave={() => setFocusedSuite(null)}
                          >
                            <span className="pricing-flywheel-num">{suite.step}</span>
                            <span>{suite.stage}</span>
                          </a>
                          {idx < FLYWHEEL_SUITES.length - 1 && (
                            <ArrowRight size={13} className="pricing-flywheel-arrow" aria-hidden="true" />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="pricing-suites-grid">
                  {FLYWHEEL_SUITES.map(meta => {
                    const isPlayerPass = meta.id === "player-pass";
                    const suiteData = !isPlayerPass
                      ? suites?.[meta.id as SuiteAddonId] || p?.recurringAddons?.[meta.id as SuiteAddonId]
                      : undefined;
                    const monthlyCents = isPlayerPass
                      ? (glintPassInfo?.monthly ?? 399)
                      : (suiteData?.monthly ?? 1500);
                    const annualCents = isPlayerPass
                      ? (glintPassInfo?.annual ?? 2999)
                      : (suiteData?.annual ?? 15000);
                    const regular = annual ? annualCents : monthlyCents;
                    const monthlyEq = annual ? Math.round(annualCents / 12) : undefined;
                    const introAmount =
                      !isPlayerPass && annual && showAnnualIntro
                        ? annualIntro?.addonFirstPayment?.[meta.id as SuiteAddonId]
                        : undefined;
                    const saleAmount =
                      typeof introAmount === "number" && introAmount < regular ? introAmount : undefined;

                    const isIncluded = isPlayerPass
                      ? Boolean(glintPassInfo?.status?.includedVia) || hasComplete
                      : hasComplete;
                    const isActive = isPlayerPass
                      ? Boolean(glintPassInfo?.status?.active) && !isIncluded
                      : activeSuiteIds.has(meta.id as SuiteAddonId);
                    const isHighlighted =
                      suiteParam === meta.id || focusedSuite === meta.id;

                    const statusBadge = isIncluded
                      ? "Included"
                      : isActive
                        ? "Active"
                        : null;

                    return (
                      <section
                        key={meta.id}
                        id={meta.id}
                        className={`pricing-suite-card${isHighlighted ? " is-highlighted" : ""}${isIncluded || isActive ? " is-owned" : ""}`}
                        onMouseEnter={() => setFocusedSuite(meta.id)}
                        onMouseLeave={() => setFocusedSuite(null)}
                      >
                        <div className="pricing-suite-meta">
                          <span className="pricing-suite-stage">
                            <strong>{meta.step}</strong> · {meta.stage}
                          </span>
                          {statusBadge && <span className="commerce-plan-badge">{statusBadge}</span>}
                        </div>

                        <h3 className="pricing-suite-name">{suiteData?.name || meta.name}</h3>

                        <div className="pricing-suite-price-wrap">
                          {saleAmount !== undefined ? (
                            <>
                              <div className="pricing-suite-price">
                                <s>{dollars(regular)}</s> <strong>{dollars(saleAmount)}</strong>
                                <small>/ 1st yr</small>
                              </div>
                              <p className="pricing-suite-renewal">Then {dollars(regular)}/year</p>
                            </>
                          ) : annual && monthlyEq !== undefined ? (
                            <>
                              <div className="pricing-suite-price">
                                <strong>{dollars(monthlyEq)}</strong>
                                <small>/ mo</small>
                              </div>
                              <p className="pricing-suite-renewal">
                                {isPlayerPass
                                  ? `Billed ${dollars(regular)}/year · standard rate`
                                  : `Billed ${dollars(regular)}/year (save 2 months)`}
                              </p>
                            </>
                          ) : (
                            <>
                              <div className="pricing-suite-price">
                                <strong>{dollars(regular)}</strong>
                                <small>/ mo</small>
                              </div>
                              <p className="pricing-suite-renewal">
                                {isPlayerPass ? "Standard rate · cancel anytime" : "Billed monthly · cancel anytime"}
                              </p>
                            </>
                          )}
                        </div>

                        <p className="pricing-suite-tagline">{meta.tagline}</p>

                        <ul className="pricing-suite-list">
                          {meta.items.map(item => (
                            <li key={item}>
                              <Check size={15} aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="pricing-suite-handoff">
                          <ArrowRight size={13} aria-hidden="true" />
                          <span>{meta.connects}</span>
                        </p>

                        <div className="pricing-suite-action">
                          {isPlayerPass ? (
                            <Link className="button subtle" to={glintUrl("/glint-pass")}>
                              {glintPassInfo?.status?.active ? "Open Player Pass" : "View Player Pass"}{" "}
                              <ArrowRight size={15} aria-hidden="true" />
                            </Link>
                          ) : (
                            renderSuiteAction(meta.id as SuiteAddonId, suiteData?.name || meta.name)
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </section>

              {/* VISUAL SYSTEM CONNECTOR: 4 SUITES -> FOUNDRY COMPLETE BUNDLE */}
              <div className="pricing-system-connector is-bundle" aria-hidden="true">
                <span className="pricing-connector-rail" />
                <span className="pricing-connector-stem" />
                <span className="pricing-connector-label">
                  Using 3 or more suites? Bundle all four and drop every fee to 3%
                </span>
                <span className="pricing-connector-stem" />
              </div>

              {/* LAYER 3: FOUNDRY COMPLETE BUNDLE (BELOW SUITES) */}
              <section
                id="foundry-complete"
                aria-labelledby="foundry-complete-heading"
                className={`pricing-complete-card${planParam === "complete" ? " is-selected" : ""}${hasComplete ? " is-current" : ""}`}
              >
                <div className="pricing-complete-left">
                  <div className="pricing-layer-eyebrow">
                    <span>Layer 3 · All-in Bundle</span>
                    {hasComplete ? (
                      <span className="commerce-plan-badge">Current plan</span>
                    ) : bundleSavingsCents > 0 ? (
                      <span className="commerce-plan-badge is-gold">
                        Save {dollars(bundleSavingsCents)}/{annual ? "yr" : "mo"} vs separate
                      </span>
                    ) : (
                      <span className="commerce-plan-badge is-gold">All 4 suites</span>
                    )}
                  </div>

                  <h2 id="foundry-complete-heading">{completePlan.name}</h2>

                  <div className="pricing-complete-price-wrap">
                    {completeSaleAmount !== undefined && completeSaleAmount < completeRegular ? (
                      <>
                        <div className="pricing-complete-price">
                          <s>{dollars(completeRegular)}</s> <strong>{dollars(completeSaleAmount)}</strong>
                          <small>{annual ? "/ first year" : "/ first month"}</small>
                        </div>
                        <p className="pricing-suite-renewal">
                          Then {dollars(completeRegular)} {annual ? "/ year" : "/ month"}
                        </p>
                      </>
                    ) : annual && completeMonthlyEq !== undefined ? (
                      <>
                        <div className="pricing-complete-price">
                          <strong>{dollars(completeMonthlyEq)}</strong>
                          <small>/ mo</small>
                        </div>
                        <p className="pricing-suite-renewal">
                          Billed {dollars(completeRegular)}/year (save 2 months)
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="pricing-complete-price">
                          <strong>{dollars(completeRegular)}</strong>
                          <small>/ month</small>
                        </div>
                        <p className="pricing-suite-renewal">Billed monthly · cancel before renewal</p>
                      </>
                    )}
                  </div>

                  <p className="pricing-complete-sub">
                    Every suite unlocked together with our lowest 3% fee across Commerce and Live. Overlapping suite and Player Pass renewals stop automatically.
                  </p>

                  <div className="pricing-complete-cta">{renderCompleteAction()}</div>
                </div>

                <div className="pricing-complete-right">
                  <div className="pricing-included-suites" aria-label="Suites included in Foundry Complete">
                    {FLYWHEEL_SUITES.map(suite => (
                      <span key={suite.id} className="pricing-included-chip">
                        <Check size={14} aria-hidden="true" />
                        {suite.name}
                      </span>
                    ))}
                  </div>
                  <dl className="pricing-stat-grid">
                    {COMPLETE_UPGRADES(completePlan).map(spec => (
                      <div key={spec.label} className="pricing-stat-cell">
                        <dt>{spec.label}</dt>
                        <dd>{spec.value}</dd>
                        <span>{spec.note}</span>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>
            </div>

            {/* UTILITY BAND: STACKABLE STORAGE & AMITY AI CREDIT PACKS */}
            <section className="pricing-addons-band" id="storage-addon" aria-labelledby="standalone-addons-heading">
              <div className="pricing-addons-head">
                <div>
                  <p className="pricing-layer-kicker">Usage Add-Ons &amp; Top-Ups</p>
                  <h2 id="standalone-addons-heading">Extra Storage &amp; Amity AI Credit Packs</h2>
                </div>
                <p className="muted">
                  Available on Free, any suite, or Foundry Complete. Credit packs never expire.
                </p>
              </div>
              <div className={`pricing-addons-grid${amityPacks.length > 0 ? " has-packs" : ""}`} id="amity-packs">
                <section id="addon-storage-250" className="pricing-addon-card">
                  <div className="pricing-suite-meta">
                    <span className="pricing-suite-stage">Storage</span>
                    <span className="commerce-plan-badge">Stackable</span>
                  </div>
                  <h3>{storageAddon?.name || "+250 GB R2 Storage"}</h3>
                  <div className="pricing-addon-price">
                    <strong>{dollars(annual ? (storageAddon?.annual ?? 10000) : (storageAddon?.monthly ?? 1000))}</strong>
                    <small>{annual ? "/ year" : "/ month"}</small>
                  </div>
                  <p className="pricing-addon-desc">
                    Shared Cloudflare R2 storage for Marketplace releases, Glint builds, courses, and Alloy files. Stack multiple blocks.
                  </p>
                  <div className="pricing-suite-action">
                    <PurchaseButton
                      kind={annual ? "addon-annual" : "addon-monthly"}
                      targetId="addon-storage-250"
                      title="Add +250 GB Storage"
                      className="button subtle"
                    />
                  </div>
                </section>

                {amityPacks.map(pack => (
                  <section
                    key={pack.kind}
                    id={pack.kind}
                    className={`pricing-addon-card${packParam === pack.kind ? " is-highlighted" : ""}`}
                  >
                    <div className="pricing-suite-meta">
                      <span className="pricing-suite-stage">Amity AI</span>
                      <span className="commerce-plan-badge">One-time · Never expires</span>
                    </div>
                    <h3>{pack.credits.toLocaleString("en-US")} Amity Credits</h3>
                    <div className="pricing-addon-price">
                      <strong>{dollars(pack.amount)}</strong>
                      <small>one-time</small>
                    </div>
                    <p className="pricing-addon-desc">
                      Top up your Amity AI wallet anytime. Pack credits spend only after your included monthly credits run out.
                    </p>
                    <div className="pricing-suite-action">
                      <PurchaseButton
                        kind={pack.kind}
                        title={`Buy ${pack.credits.toLocaleString("en-US")} Credits`}
                        className={packParam === pack.kind ? "button" : "button subtle"}
                      />
                    </div>
                  </section>
                ))}
              </div>
              {amityPacks.length > 0 && amityPackRefunds && (
                <p className="pricing-addons-footnote muted">{amityPackRefunds}</p>
              )}
            </section>

            <SellerFeeCalculator
              freePlan={freePlan}
              creatorSuite={suites?.["suite-creator"]}
              completePlan={completePlan}
              annual={annual}
            />
            {person && <SellerSavings annual={annual} />}

            {featureMatrix.length > 0 && (
              <section
                className="commerce-comparison"
                aria-labelledby="compare-memberships-heading"
              >
                <div className="commerce-comparison-head">
                  <h2 id="compare-memberships-heading">Feature comparison</h2>
                </div>
                <div id="pricing-feature-comparison" className="commerce-wide-compare">
                  <table className="commerce-compare-table">
                    <thead>
                      <tr>
                        <th scope="col">Feature</th>
                        {COMPARE_COLUMNS.map(col => (
                          <th key={col.id} scope="col">
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {featureMatrix.map(feature => (
                        <tr key={feature.id}>
                          <th scope="row">
                            <span className="commerce-compare-feature-title">{feature.title}</span>
                            <span className="commerce-compare-feature-desc">{feature.description}</span>
                          </th>
                          {COMPARE_COLUMNS.map(col => {
                            const included = featureIncludedInColumn(feature, col.id);
                            return (
                              <td key={col.id} data-included={included ? "true" : "false"}>
                                {included ? (
                                  <span className="commerce-compare-cell is-included">
                                    <Check size={16} aria-hidden="true" />
                                    <span className="commerce-compare-plan-label">{col.label}</span>
                                    <span className="sr-only">Included</span>
                                  </span>
                                ) : (
                                  <span className="commerce-compare-cell is-excluded">
                                    <span className="muted" aria-hidden="true">
                                      -
                                    </span>
                                    <span className="sr-only">Not included</span>
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
