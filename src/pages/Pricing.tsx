import { ArrowRight, Check } from "@/components/icons";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { expansionServices, useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { AnnualUpgradeButton, MembershipChangeButton, UsageWarnings, safeTaskReturn } from "../components/MembershipTools";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import type { CatalogTier, MembershipBenefits } from "../domain/expansion";
import { glintUrl } from "../domain/origins";
import { SellerSavings } from "./MembershipWorkspace";
import "../foundry-commerce.css";
import "./pricing.css";

type PaidTierId = Exclude<CatalogTier, "free">;
const TIER_LABELS: Record<PaidTierId, string> = { pro: "Pro", studio: "Studio", plus: "Plus", solo: "Solo", creator: "Creator" };

/** "a new Studio annual membership", "a new Pro or Studio membership, monthly or annual", ... */
export function saleScope(sale: { tiers: PaidTierId[]; periods: ("monthly" | "annual")[] }) {
  const order: PaidTierId[] = ["pro", "studio", "plus", "solo", "creator"];
  const plans = order.filter(tier => sale.tiers.includes(tier)).map(tier => TIER_LABELS[tier]);
  const periods = (["monthly", "annual"] as const).filter(period => sale.periods.includes(period));
  const names = plans.length <= 2 ? plans.join(" or ") : `${plans.slice(0, -1).join(", ")} or ${plans.at(-1)}`;
  return periods.length === 1 ? `a new ${names} ${periods[0]} membership` : `a new ${names} membership, monthly or annual`;
}

const wholeDollars = (cents: number) =>
  cents % 100 === 0 ? `$${(cents / 100).toLocaleString("en-US")}` : dollars(cents);

/** Monthly sales in cents where upgrading from `from` to `to` breaks even on platform fee savings alone. */
export function feeBreakEvenCents(
  from: Pick<MembershipBenefits, "monthly" | "annual" | "productCommissionBps">,
  to: Pick<MembershipBenefits, "monthly" | "annual" | "productCommissionBps">,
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

function featureIncludedInPlan(plan: MembershipBenefits, feature: { id: string; minimum: string }) {
  if (Array.isArray(plan.features) && plan.features.length > 0) return plan.features.includes(feature.id);
  const order = ["free", "pro", "studio"];
  const pIdx = order.indexOf(plan.id), fIdx = order.indexOf(feature.minimum);
  return pIdx >= 0 && fIdx >= 0 ? pIdx >= fIdx : plan.id === "studio" || feature.minimum === "free";
}

const VIDEO_TIER_ALLOWANCE: Record<string, string> = {
  free: "120 min stored video (20 min max upload, 14-day stream replays)",
  pro: "1,200 min stored video (120 min max upload, 90-day stream replays)",
  studio: "3,600 min stored video (240 min max upload, permanent stream replays)"
};

const planAllowance = (plan: MembershipBenefits) => [
  `${plan.productCommissionBps / 100}% sales fee on paid items (zero per-sale surcharge)`,
  "Free playtesting options (no Foundry cut on paid bounties)",
  `${storageLabel(plan.storageBytes)} shared cloud storage`,
  VIDEO_TIER_ALLOWANCE[plan.id] || VIDEO_TIER_ALLOWANCE.pro,
  `${plan.introductions} project applications per month (2x rollover)`,
  "$0 per collaborator seat in Projects and Alloy Hubs"
];

const PLAN_HIGHLIGHTS: Record<string, { heading: string; items: string[] }> = {
  free: {
    heading: "Included",
    items: [
      "Glint browser game hosting, Game Jams, and your own Creator Channel",
      "Free playtesting options, private test invites, and basic store stats",
      "Public profile, ID verification badge, 3D business card, and resume builder",
      "Package X-Ray ZIP scans, GitHub project import, link hub, and press kit",
      "Alloy team hubs with rooms, Kanban boards, file reviews, and Foundry MCP",
      "Client invoices, security audit exports, timed contractor access, and split tracking"
    ]
  },
  pro: {
    heading: "Added in Pro",
    items: [
      "Unmetered play on free Glint browser games (Glint Pass included)",
      "Custom-domain portfolio, signed NDA tracking, inquiry leads, and link analytics",
      "Storefront bundles, discount codes, 3D/audio/sprite previews, and License Key API",
      "Webhooks, 12-month exportable store and game analytics, scheduled posts, and test alerts"
    ]
  },
  studio: {
    heading: "Added in Studio",
    items: [
      "Team timezone overlap and single-person coverage tracking",
      "Asset license clearance checks for releases and signed team credit rolls",
      "Private client and publisher review pages linked to hub tasks and file reviews",
      "3% platform fee on Marketplace products, courses, and Glint games"
    ]
  }
};

function SellerFeeCalculator({ plans, annual }: { plans: MembershipBenefits[]; annual: boolean }) {
  const [monthlySalesDollars, setMonthlySalesDollars] = useState(500);
  const salesCents = Math.max(0, Math.round(monthlySalesDollars * 100));
  const freePlan = plans.find(p => p.id === "free") || plans[0];
  const proPlan = plans.find(p => p.id === "pro" || p.id === "plus");
  const studioPlan = plans.find(p => p.id === "studio");
  const proBreakEven = freePlan && proPlan ? feeBreakEvenCents(freePlan, proPlan, annual) : null;
  const studioBreakEven = proPlan && studioPlan ? feeBreakEvenCents(proPlan, studioPlan, annual) : null;
  const freeFeeCents = Math.round((salesCents * (freePlan?.productCommissionBps ?? 1000)) / 10000);
  const rows = plans.map(plan => {
    const monthlyPlanCents = plan.id === "free" ? 0 : annual ? Math.round(plan.annual / 12) : plan.monthly;
    const feeCents = Math.round((salesCents * plan.productCommissionBps) / 10000);
    const totalCents = monthlyPlanCents + feeCents;
    return { plan, monthlyPlanCents, feeCents, totalCents, savingsVsFreeCents: freeFeeCents - totalCents };
  });
  const lowestTotal = Math.min(...rows.map(row => row.totalCents));

  return (
    <section className="commerce-fee-calculator" aria-labelledby="fee-calculator-heading">
      <div className="commerce-fee-calculator-head">
        <div>
          <h2 id="fee-calculator-heading">Fee break-even calculator</h2>
          <p className="muted">
            Monthly paid sales across Marketplace products, courses, and Glint games. Stripe card processing fees are separate.
          </p>
        </div>
        {(proBreakEven !== null || studioBreakEven !== null) && (
          <p className="commerce-fee-breakeven" role="note">
            {proPlan && proBreakEven !== null && (
              <>
                <strong>{proPlan.name}</strong> breaks even vs Free at <strong>{wholeDollars(proBreakEven)}/mo</strong>
                {studioPlan && studioBreakEven !== null ? " · " : "."}
              </>
            )}
            {studioPlan && proPlan && studioBreakEven !== null && (
              <><strong>{studioPlan.name}</strong> beats {proPlan.name} above <strong>{wholeDollars(studioBreakEven)}/mo</strong>.</>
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
        {rows.map(({ plan, monthlyPlanCents, feeCents, totalCents, savingsVsFreeCents }) => {
          const isLowest = totalCents === lowestTotal;
          return (
            <article key={plan.id} className={`commerce-fee-card${isLowest ? " is-best" : ""}`}>
              <div className="commerce-fee-card-head">
                <h3>{plan.name}</h3>
                {isLowest && <span className="commerce-plan-badge">Lowest total cost</span>}
              </div>
              <dl className="commerce-fee-breakdown">
                <div className="commerce-fee-total"><dt>Total Foundry cost</dt><dd>{dollars(totalCents)}/mo</dd></div>
                <div><dt>Platform fee ({plan.productCommissionBps / 100}%)</dt><dd>{dollars(feeCents)}/mo</dd></div>
                <div><dt>{annual && plan.id !== "free" ? "Membership (annual eq.)" : "Membership"}</dt><dd>{dollars(monthlyPlanCents)}/mo</dd></div>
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

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const [params, setParams] = useSearchParams();
  const planParam = params.get("plan");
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
  const glintPassInfo = state.data?.glintPass;
  const storageAddon = p?.recurringAddons?.["addon-storage-250"];
  const rawSale = state.data?.membershipSale;
  const annualIntro = state.data?.annualIntroOffer;
  const isActiveMonthly =
    !!current &&
    !fullAccess &&
    current.tier !== "free" &&
    current.plan === "monthly" &&
    current.status === "active";
  const sale =
    fullAccess || !(current && current.tier !== "free")
      ? rawSale
      : isActiveMonthly && rawSale?.periods.includes("annual")
        ? { ...rawSale, periods: ["annual" as const] }
        : undefined;
  const showAnnualIntro =
    !!annualIntro?.eligible &&
    !fullAccess &&
    !(current && current.plan === "annual");
  const showSaleBanner =
    !!sale &&
    (!showAnnualIntro ||
      sale.periods.includes("monthly") ||
      sale.percent > (annualIntro?.percent ?? 0));
  const tierList = useMemo(
    () =>
      !tiers
        ? []
        : (tiers.pro && tiers.studio ? [tiers.free, tiers.pro, tiers.studio] : [tiers.free, tiers.plus, tiers.pro, tiers.studio]).filter(
            (item): item is MembershipBenefits => Boolean(item)
          ),
    [tiers]
  );

  const selectBillingPeriod = (nextAnnual: boolean) => {
    setAnnual(nextAnnual);
    if (params.has("interval")) {
      const next = new URLSearchParams(params);
      next.set("interval", nextAnnual ? "year" : "month");
      setParams(next, { replace: true });
    }
  };

  const renderPlanAction = (plan: MembershipBenefits) => {
    if (plan.id === "free") {
      return (
        <Link className="button subtle" to={person ? "/workspace" : "/register?app=foundry"}>
          {person ? "Open Workspace" : "Create Account"} <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    if (isActiveMonthly && annual && (plan.id === "pro" || plan.id === "studio")) {
      return (
        <AnnualUpgradeButton
          tier={plan.id}
          currentTier={current.tier}
          eligibleForIntro={Boolean(annualIntro?.eligible)}
          className={plan.id === "pro" || planParam === plan.id ? "button" : "button subtle"}
          onUpgraded={() => void state.refresh()}
        />
      );
    }
    if (fullAccess || (current && current.tier === plan.id)) {
      return (
        <Link className="button subtle" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowRight size={17} aria-hidden="true" />
        </Link>
      );
    }
    if (current && current.tier !== "free" && current.tier !== plan.id) {
      return <MembershipChangeButton tier={plan.id as PaidTierId} returnTo={safeTaskReturn(params.get("returnTo"))} />;
    }
    return (
      <PurchaseButton
        kind={annual ? "plus-annual" : "plus-monthly"}
        targetId={plan.id}
        title={`Choose ${plan.name}`}
        className={plan.id === "pro" || planParam === plan.id ? "button" : "button subtle"}
      />
    );
  };

  const featureMatrix = p?.featureMatrix || [];
  const requestedFeatureDef = requestedFeature ? featureMatrix.find(item => item.id === requestedFeature) : undefined;
  const billingPeriod = p && tiers && (
    <div className="commerce-pricing-period">
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button type="button" className={!annual ? "selected" : ""} aria-pressed={!annual} onClick={() => selectBillingPeriod(false)}>Monthly</button>
        <button type="button" className={annual ? "selected" : ""} aria-pressed={annual} onClick={() => selectBillingPeriod(true)}>
          Annual{" "}
          <span className="commerce-pricing-save">
            {showAnnualIntro ? `${annualIntro!.percent}% off 1st year` : "Save 2 months"}
          </span>
        </button>
      </div>
      <p className="muted">
        {annual
          ? showAnnualIntro
            ? "Take 50% off your first yearly subscription on Pro or Studio. Renews at standard annual rates."
            : "Billed yearly (2 months free). Cancel before renewal."
          : "Billed monthly. Cancel before renewal."}
      </p>
    </div>
  );

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Pricing"
        body="Plans and fees."
        actions={billingPeriod || undefined}
      />
      <DataState
        variant="page"
        loading={state.loading}
        hasData={!!tiers}
        error={state.error || (!state.loading && state.data && !tiers ? new Error("Membership pricing is temporarily unavailable. Please retry.") : undefined)}
        retry={() => void state.refresh()}
      >
        {p && tiers && (
          <>
            <div className="pricing-notices">
              {person && <UsageWarnings />}
              {fullAccess && (
                <p className="info-box">Your account has full Studio access, including Glint Pass. <Link to="/workspace/billing?tab=plan">Manage billing</Link>.</p>
              )}
              {current && current.tier !== "free" && !fullAccess && (
                <p className="info-box">You are on <strong>{current.name || current.tier}</strong>{current.plan ? ` (${current.plan})` : ""} (Glint Pass included). <Link to="/workspace/billing">Manage your membership</Link>.</p>
              )}
              {showAnnualIntro && (
                <p className="info-box commerce-annual-intro">
                  <strong>Take {annualIntro!.percent}% off your first yearly subscription</strong> on Pro or Studio.{" "}
                  {isActiveMonthly
                    ? "Switch to annual now and any unused time from your current month is automatically prorated off your upgrade."
                    : "Applies automatically at checkout for your first year, then renews at standard annual rates."}
                </p>
              )}
              {showSaleBanner && sale && <p className="info-box commerce-membership-sale"><strong>{sale.percent}% off</strong> the first payment of {saleScope(sale)}.</p>}
              {requestedFeatureDef && <p className="info-box"><strong>{requestedFeatureDef.title}:</strong> {requestedFeatureDef.description}</p>}
            </div>

            <div className="commerce-pricing-grid membership-pricing-grid">
              {tierList.map(plan => {
                const regular = annual ? plan.annual : plan.monthly;
                const monthlyEq = annual && plan.id !== "free" ? Math.round(plan.annual / 12) : undefined;
                const adminSaleAmount =
                  plan.id !== "free" && sale?.firstPayment
                    ? sale.firstPayment[plan.id as PaidTierId]?.[annual ? "annual" : "monthly"]
                    : undefined;
                const introAmount =
                  annual && showAnnualIntro && (plan.id === "pro" || plan.id === "studio")
                    ? annualIntro?.firstPayment?.[plan.id]
                    : undefined;
                // Never stack discounts: show the single lowest first-payment price (highest discount).
                const discountedCandidates = [adminSaleAmount, introAmount].filter(
                  (v): v is number => typeof v === "number" && v < regular
                );
                const saleAmount = discountedCandidates.length
                  ? Math.min(...discountedCandidates)
                  : undefined;
                const isCurrent = current?.tier === plan.id;
                const isHighlighted = planParam === plan.id || (!planParam && plan.id === "pro");
                const highlights = PLAN_HIGHLIGHTS[plan.id] || PLAN_HIGHLIGHTS.pro;
                return (
                  <section key={plan.id} className={`commerce-plan${isHighlighted ? " is-featured" : ""}${isCurrent ? " is-current" : ""}`}>
                    <div className="commerce-plan-title">
                      <h2>{plan.name}</h2>
                      {isCurrent ? <span className="commerce-plan-badge">Current plan</span> : plan.id === "pro" ? <span className="commerce-plan-badge">Most common</span> : null}
                    </div>
                    <div className="commerce-plan-pricing">
                      {saleAmount !== undefined && saleAmount < regular ? (
                        <>
                          <div className="commerce-plan-price"><s>{dollars(regular)}</s> {dollars(saleAmount)}<small>{annual ? "/ first year" : "/ first month"}</small></div>
                          <p className="commerce-plan-renewal">Then {dollars(regular)} {annual ? "/ year" : "/ month"}</p>
                        </>
                      ) : annual && plan.id !== "free" && monthlyEq !== undefined ? (
                        <>
                          <div className="commerce-plan-price">{dollars(monthlyEq)}<small>/ mo</small></div>
                          <p className="commerce-plan-renewal">Billed {dollars(regular)}/year (save 2 months)</p>
                        </>
                      ) : (
                        <div className="commerce-plan-price">{dollars(plan.id === "free" ? 0 : regular)}<small>/ month</small></div>
                      )}
                    </div>
                    {plan.purpose && <p className="commerce-plan-purpose">{plan.purpose}</p>}
                    <div className="commerce-plan-features">
                      <ul>{planAllowance(plan).map(item => <li key={item}><Check size={16} aria-hidden="true" /><span>{item}</span></li>)}</ul>
                      <div className="commerce-plan-unlocks">
                        <p className="commerce-plan-section-label">{highlights.heading}</p>
                        <ul>{highlights.items.map(item => <li key={item}><Check size={16} aria-hidden="true" /><span>{item}</span></li>)}</ul>
                      </div>
                    </div>
                    {renderPlanAction(plan)}
                  </section>
                );
              })}
            </div>

            <section className="passes-section" aria-labelledby="standalone-addons-heading">
              <div className="passes-section-head">
                <h2 id="standalone-addons-heading">Storage &amp; Glint Pass</h2>
                <p className="muted">Available separately from membership plans.</p>
              </div>
              <div className="commerce-pricing-grid membership-pricing-grid is-two-col">
                <section className="commerce-plan" id="addon-storage-250">
                  <div className="commerce-plan-title">
                    <h3>{storageAddon?.name || "+250 GB R2 Storage"}</h3>
                    <span className="commerce-plan-badge">Stackable</span>
                  </div>
                  <div className="commerce-plan-price">
                    {dollars(annual ? (storageAddon?.annual ?? 10000) : (storageAddon?.monthly ?? 1000))}
                    <small>{annual ? "/ year" : "/ month"}</small>
                  </div>
                  <p className="commerce-plan-purpose">
                    {storageAddon?.summary || "250 GB of shared Cloudflare R2 storage for Marketplace releases, Glint builds, courses, and Alloy files. Stack multiple blocks."}
                  </p>
                  <PurchaseButton kind={annual ? "addon-annual" : "addon-monthly"} targetId="addon-storage-250" title="Add +250 GB Storage" className="button subtle" />
                </section>
                <section className="commerce-plan" id="standalone-glint-pass">
                  <div className="commerce-plan-title">
                    <h3>Glint Pass</h3>
                    <span className="commerce-plan-badge">
                      {glintPassInfo?.status?.includedVia ? `Included via ${glintPassInfo.status.includedVia}` : glintPassInfo?.status?.active ? "Active" : "Included in Pro & Studio"}
                    </span>
                  </div>
                  <div className="commerce-plan-price">
                    {dollars(annual ? (glintPassInfo?.annual ?? 2999) : (glintPassInfo?.monthly ?? 399))}
                    <small>{annual ? "/ year" : "/ month"}</small>
                  </div>
                  <p className="commerce-plan-purpose">
                    Unmetered browser play on free Glint games plus a live PASS badge in Code with Me and Showdowns chat. Included in Pro and Studio; a standalone Glint Pass cancels automatically when you upgrade.
                  </p>
                  <Link className="button subtle" to={glintUrl("/glint-pass")}>
                    {glintPassInfo?.status?.active ? "Open Glint Pass" : "View Glint Pass"} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </section>
              </div>
            </section>

            <SellerFeeCalculator plans={tierList} annual={annual} />
            {person && <SellerSavings annual={annual} />}

            {featureMatrix.length > 0 && (
              <section className={`commerce-comparison${compareOpen ? " is-open is-mobile-open" : ""}`} aria-labelledby="compare-memberships-heading">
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
                          {tierList.map(plan => (
                            <th scope="col" key={plan.id}>{plan.name}</th>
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
                            {tierList.map(plan => (
                              <td key={plan.id}>
                                {featureIncludedInPlan(plan, feature) ? (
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
