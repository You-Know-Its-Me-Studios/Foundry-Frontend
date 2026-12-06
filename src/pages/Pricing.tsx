import { ArrowRight, Check } from "@/components/icons";
import { useEffect, useState, type CSSProperties } from "react";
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
import type { MembershipBenefits } from "../domain/expansion";
import { partnershipApi } from "../partnerships/api";
import { CREATOR_PARTNERSHIPS_FEATURE, useFeature } from "../platform/state";
import { SellerSavings } from "./MembershipWorkspace";
import "../foundry-commerce.css";
import "./pricing.css";

type TierId = "free" | "plus" | "pro";

/** "a new Pro annual membership", "a new Plus or Pro membership, monthly or annual", … */
export function saleScope(sale: { tiers: ("plus" | "pro")[]; periods: ("monthly" | "annual")[] }) {
  const plans = (["plus", "pro"] as const)
    .filter(tier => sale.tiers.includes(tier))
    .map(tier => (tier === "plus" ? "Plus" : "Pro"));
  const periods = (["monthly", "annual"] as const).filter(period => sale.periods.includes(period));
  const names = plans.join(" or ");
  return periods.length === 1
    ? `a new ${names} ${periods[0]} membership`
    : `a new ${names} membership, monthly or annual`;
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
  tiers,
  annual
}: {
  tiers: Record<TierId, MembershipBenefits>;
  annual: boolean;
}) {
  const [monthlySalesDollars, setMonthlySalesDollars] = useState(500);
  const salesCents = Math.max(0, Math.round(monthlySalesDollars * 100));
  const plusBreakEven = feeBreakEvenCents(tiers.free, tiers.plus, annual);
  const proVsPlusBreakEven = feeBreakEvenCents(tiers.plus, tiers.pro, annual);

  const plans = [tiers.free, tiers.plus, tiers.pro] as const;
  const freeFeeCents = Math.round((salesCents * tiers.free.productCommissionBps) / 10000);
  const rows = plans.map(plan => {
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
          <h2 id="fee-calculator-heading">See when Plus or Pro pays for itself</h2>
          <p className="muted">
            Enter your monthly paid sales across Marketplace products, courses, sessions, and Glint
            games. Stripe&apos;s card processing fees are not included.
          </p>
        </div>
        {(plusBreakEven !== null || proVsPlusBreakEven !== null) && (
          <p className="commerce-fee-breakeven" role="note">
            {plusBreakEven !== null && (
              <>
                <strong>Plus</strong> pays for itself at{" "}
                <strong>{wholeDollars(plusBreakEven)}/mo</strong> in sales
                {proVsPlusBreakEven !== null ? " · " : "."}
              </>
            )}
            {proVsPlusBreakEven !== null && (
              <>
                <strong>Pro</strong> costs less than Plus above{" "}
                <strong>{wholeDollars(proVsPlusBreakEven)}/mo</strong>.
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

      <div className="commerce-fee-results">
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

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const partnerships = useFeature(CREATOR_PARTNERSHIPS_FEATURE);
  const partnerLearning = useExpansion(`pricing:partner-learning:${partnerships}`, async () =>
    partnerships ? partnershipApi.catalog() : undefined
  );
  const [annual, setAnnual] = useState(false);
  const [selectedTier, setSelectedTier] = useState<TierId | null>(null);
  const [mobileLeft, setMobileLeft] = useState<TierId>("free");
  const [mobileRight, setMobileRight] = useState<TierId>("plus");
  const [mobileCompareOpen, setMobileCompareOpen] = useState(false);
  const person = usePerson();
  const [params] = useSearchParams();
  const location = useLocation();
  const requestedFeature = params.get("feature") || "";
  const p = state.data?.pricing;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const tiers = p?.memberships;
  const packs = state.data?.amityAvailable === false ? [] : (state.data?.amityPacks ?? []);
  const amityPending = state.data?.amityAvailable === false;
  const selectedPack = packs.find(pack => pack.kind === params.get("pack"))?.kind;
  const packReturn = (kind: string) => {
    const next = new URLSearchParams(params);
    next.set("pack", kind);
    return `${location.pathname}?${next}`;
  };
  useEffect(() => {
    if (selectedPack) document.getElementById(`amity-${selectedPack}`)?.scrollIntoView({ block: "center" });
  }, [selectedPack]);

  const sale =
    fullAccess || !(current && current.tier !== "free") ? state.data?.membershipSale : undefined;

  const allowance = (plan: MembershipBenefits) => [
    `${plan.introductions} project applications per month`,
    ...(plan.amityCredits > 0
      ? [
          plan.id === "free"
            ? `${plan.amityCredits.toLocaleString()} Amity AI credits per month (Fast mode, verified email${amityPending ? ", coming soon" : ""})`
            : `${plan.amityCredits.toLocaleString()} Amity AI credits per month (Fast & Deep modes${amityPending ? ", coming soon" : ""})`
        ]
      : []),
    `${plan.storageBytes / 1e9} GB shared storage across Foundry, Alloy, courses, Marketplace, and Glint`,
    plan.paidProducts === null
      ? "Unlimited active paid products (free items always unlimited)"
      : `${plan.paidProducts} active paid products (free items always unlimited)`,
    `${plan.productCommissionBps / 100}% Foundry fee on paid products, courses, sessions, and Glint games`
  ];

  const comparison =
    p?.featureMatrix?.filter(
      feature => feature.id !== "premium-learning" || partnerLearning.data?.available === true
    ) || [];

  const partnerLearningIncluded = comparison.some(feature => feature.id === "premium-learning");

  const tierHighlights = (plan: MembershipBenefits): { heading: string; items: string[] } => {
    if (plan.id === "free") {
      return {
        heading: "Included on Free",
        items: [
          "Full Alloy workspace (Pulse, Direct Messages, Hubs, Rooms, Kanban Boards, Workbench review, and Anchors)",
          "Business Card Studio: 6 luxury embossed & metallic templates, Custom Card Creator, custom logos, QR sharing, and 300-DPI PNG export",
          "Profiles, work samples, and PDF/Word resume export",
          "MCP server access for Claude Code, Cursor, and Codex"
        ]
      };
    }
    if (plan.id === "plus") {
      return {
        heading: "Everything in Free, plus",
        items: [
          "Dedicated portfolio publishing with custom domain and SSL",
          "Auto-generated live project presskit and Markdown fact sheet",
          "Try-in-Browser asset previews (3D turntable, audio loop waveform, texture & sprite inspector)",
          partnerLearningIncluded
            ? "Matching alerts, basic analytics, and included partner learning"
            : "Matching alerts and basic analytics"
        ]
      };
    }
    return {
      heading: "Everything in Plus, plus",
      items: [
        "Team chemistry, 24-hour timezone overlap, and skill bus-factor radar",
        "Provenance, Built With license clearance, and signed Studio Credit Roll exports",
        "Recruiting shortlists with 3-way candidate comparison and private notes",
        "Storefront bundles with Complete-the-Collection owned-item credit, discount codes, and scheduled sales",
        "366-day trend reporting, cohorts, repeat buyers, and CSV exports"
      ]
    };
  };

  const plusSavingsCents = tiers ? Math.max(0, tiers.plus.monthly * 12 - tiers.plus.annual) : 0;
  const proSavingsCents = tiers ? Math.max(0, tiers.pro.monthly * 12 - tiers.pro.annual) : 0;
  const exactSavingsSummary =
    plusSavingsCents > 0 && proSavingsCents > 0
      ? `Save ${wholeDollars(plusSavingsCents)}/yr on Plus · ${wholeDollars(proSavingsCents)}/yr on Pro`
      : plusSavingsCents > 0
        ? `Save ${wholeDollars(plusSavingsCents)}/year`
        : proSavingsCents > 0
          ? `Save ${wholeDollars(proSavingsCents)}/year`
          : undefined;

  const tierList = tiers ? ([tiers.free, tiers.plus, tiers.pro] as const) : [];
  const tierById = (id: TierId) =>
    tiers ? (id === "free" ? tiers.free : id === "plus" ? tiers.plus : tiers.pro) : undefined;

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
          value: (plan: MembershipBenefits) =>
            plan.id === "free"
              ? "$0 forever"
              : annual
                ? `${dollars(plan.annual)} / year (${dollars(Math.round(plan.annual / 12))}/mo)`
                : `${dollars(plan.monthly)} / month`
        },
        {
          id: "applications",
          label: "Project applications",
          value: (plan: MembershipBenefits) => `${plan.introductions} / month`
        },
        {
          id: "amity-credits",
          label: "Amity AI credits",
          value: (plan: MembershipBenefits) =>
            plan.amityCredits > 0
              ? `${plan.amityCredits.toLocaleString("en-US")} / month${amityPending ? " (coming soon)" : ""}`
              : "None"
        },
        {
          id: "storage",
          label: "Shared storage",
          note: "Foundry, Alloy, courses, Marketplace, and Glint",
          value: (plan: MembershipBenefits) => `${plan.storageBytes / 1e9} GB`
        },
        {
          id: "paid-products",
          label: "Active paid products",
          note: "Free products are always unlimited",
          value: (plan: MembershipBenefits) =>
            plan.paidProducts === null ? "Unlimited" : `${plan.paidProducts} active`
        },
        {
          id: "platform-fee",
          label: "Foundry platform fee",
          note: "Marketplace products, courses, sessions, and Glint games",
          value: (plan: MembershipBenefits) => `${plan.productCommissionBps / 100}%`
        }
      ]
    : [];

  // Plus carries the filled action until the visitor picks a plan themselves.
  const highlightedTier: TierId = selectedTier ?? "plus";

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
    if (
      !fullAccess &&
      current &&
      ["plus", "pro"].includes(current.tier) &&
      current.tier !== plan.id
    ) {
      return (
        <MembershipChangeButton
          tier={plan.id as "plus" | "pro"}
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

  const leftPlan = tierById(mobileLeft);
  const rightPlan = tierById(mobileRight);

  const billingPeriod =
    p && tiers ? (
      <div className="commerce-pricing-period">
        <div className="billing-toggle" role="group" aria-label="Billing period">
          <button
            type="button"
            className={!annual ? "selected" : ""}
            aria-pressed={!annual}
            onClick={() => setAnnual(false)}
          >
            Monthly
          </button>
          <button
            type="button"
            className={annual ? "selected" : ""}
            aria-pressed={annual}
            onClick={() => setAnnual(true)}
          >
            Annual
            {exactSavingsSummary && (
              <span className="commerce-pricing-save">{exactSavingsSummary}</span>
            )}
          </button>
        </div>
        <p className="muted">
          {annual
            ? "Pay once per year. Project applications and Amity AI credits renew monthly."
            : "Pay monthly. Cancel before your next renewal."}
        </p>
      </div>
    ) : undefined;

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Foundry memberships"
        body="One membership for Foundry, Alloy, courses, Marketplace, and Glint. Start free, and invite hired collaborators into your Project Hub at $0 per extra seat."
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
                  Your account has complimentary full access.{" "}
                  <Link to="/workspace/billing?tab=plan">Manage existing billing</Link>.
                </p>
              )}
              {current && current.tier !== "free" && (
                <p className="info-box">
                  {current.tier === "legacy"
                    ? "Your current plan stays at the same price with the same benefits."
                    : `Your Foundry ${current.tier === "pro" ? "Pro" : "Plus"} membership includes both Foundry and Alloy.`}{" "}
                  <Link to="/workspace/billing">Manage your membership</Link>. Plan changes keep
                  your current billing cycle and take effect at your next renewal.
                </p>
              )}
              {requestedFeature && p.featureMatrix?.find(row => row.id === requestedFeature) && (
                <p className="info-box">
                  {p.featureMatrix.find(row => row.id === requestedFeature)?.description}{" "}
                  <Link to={safeTaskReturn(params.get("returnTo"))}>Return to your task</Link>
                </p>
              )}
              {person && <UsageWarnings />}
              {sale && (
                <p className="commerce-membership-sale" role="note">
                  <strong>Membership sale:</strong> {sale.percent}% off the first payment of{" "}
                  {saleScope(sale)}. Renewals are at the regular price.
                </p>
              )}
            </div>
            <div className="commerce-pricing-grid membership-pricing-grid">
              {tierList.map(plan => {
                const regular = annual ? plan.annual : plan.monthly;
                const monthlyEquivalent =
                  annual && plan.id !== "free" ? Math.round(plan.annual / 12) : undefined;
                const yearlySavings =
                  annual && plan.id !== "free" ? plan.monthly * 12 - plan.annual : 0;
                const first =
                  sale && plan.id !== "free"
                    ? sale.firstPayment[plan.id as "plus" | "pro"]?.[annual ? "annual" : "monthly"]
                    : undefined;
                const isSelected = selectedTier === plan.id;
                return (
                  <section
                    className={`commerce-plan${isSelected ? " is-selected" : ""}`}
                    key={plan.id}
                    onClick={() => setSelectedTier(plan.id as TierId)}
                  >
                    <div className="commerce-plan-title">
                      <h2>{plan.name}</h2>
                      {current?.tier === plan.id && (
                        <span className="commerce-plan-badge">Current plan</span>
                      )}
                    </div>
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
                    ) : (
                      <>
                        <div className="commerce-plan-price">
                          {dollars(plan.id === "free" ? plan.monthly : regular)}
                          <small>
                            {plan.id === "free" ? "forever" : annual ? "/ year" : "/ month"}
                          </small>
                        </div>
                        {monthlyEquivalent !== undefined && (
                          <p className="commerce-plan-renewal">
                            {dollars(monthlyEquivalent)}/mo equivalent
                            {yearlySavings > 0 ? ` · Save ${wholeDollars(yearlySavings)}/year` : ""}
                          </p>
                        )}
                      </>
                    )}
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
            <p className="commerce-pricing-trust" role="note">
              {[
                "Powered by Stripe",
                "Direct payouts with no Foundry holds",
                "$0 per-seat fee for hired project collaborators",
                "Free products are always free to list",
                "Cancel anytime"
              ].map(point => (
                <span key={point}>
                  <Check size={14} aria-hidden="true" />
                  {point}
                </span>
              ))}
            </p>
            <SellerFeeCalculator tiers={tiers} annual={annual} />
            {person && <SellerSavings annual={annual} />}
            <section
              className={`commerce-comparison${mobileCompareOpen ? " is-mobile-open" : ""}`}
              aria-labelledby="compare-memberships-heading"
            >
              <div className="commerce-comparison-head">
                <h2 id="compare-memberships-heading">Compare Memberships</h2>
                {leftPlan && rightPlan && (
                  <button
                    type="button"
                    className="button subtle small commerce-mobile-compare-toggle"
                    aria-expanded={mobileCompareOpen}
                    onClick={() => setMobileCompareOpen(value => !value)}
                  >
                    {mobileCompareOpen ? "Hide table" : "Compare plans"}
                  </button>
                )}
              </div>
              {/* Narrow (<768px) 2-column plan comparator with explicit Compare Plus and Pro shortcut */}
              {leftPlan && rightPlan && mobileCompareOpen && (
                <div className="commerce-mobile-compare" aria-label="Compare two memberships">
                  <div className="commerce-mobile-compare-bar">
                    <label className="field">
                      <span>Plan A</span>
                      <select
                        aria-label="First plan to compare"
                        value={mobileLeft}
                        onChange={event => setMobileLeft(event.target.value as TierId)}
                      >
                        <option value="free">{tiers.free.name}</option>
                        <option value="plus">{tiers.plus.name}</option>
                        <option value="pro">{tiers.pro.name}</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Plan B</span>
                      <select
                        aria-label="Second plan to compare"
                        value={mobileRight}
                        onChange={event => setMobileRight(event.target.value as TierId)}
                      >
                        <option value="free">{tiers.free.name}</option>
                        <option value="plus">{tiers.plus.name}</option>
                        <option value="pro">{tiers.pro.name}</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => {
                        setMobileLeft("plus");
                        setMobileRight("pro");
                      }}
                    >
                      Compare Plus and Pro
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
                            <span className="commerce-compare-feature-title">{feature.title}</span>
                            {feature.description && (
                              <span className="commerce-compare-feature-desc">
                                {feature.description}
                              </span>
                            )}
                          </th>
                          {[leftPlan, rightPlan].map(plan => (
                            <td key={plan.id}>
                              {["free", "plus", "pro"].indexOf(plan.id) >=
                              ["free", "plus", "pro"].indexOf(feature.minimum) ? (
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
              {/* Wide (>=768px) semantic 3-column matrix: Free | Plus | Pro */}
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
                            {["free", "plus", "pro"].indexOf(plan.id) >=
                            ["free", "plus", "pro"].indexOf(feature.minimum) ? (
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
            </section>
            {packs.length > 0 && (
              <section className="commerce-amity-packs" aria-labelledby="amity-packs-title">
                <h2 id="amity-packs-title">Amity AI credit packs</h2>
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
                        One-time top-up for extra Amity AI replies across Alloy, Foundry, and Glint
                        Studio ({`$${(pack.amount / 100 / pack.credits).toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}/credit`}).
                        Credits never expire while Amity AI is active and are refunded pro-rata if
                        the service winds down.
                      </p>
                      <ul>
                        {[
                          `${pack.credits.toLocaleString("en-US")} Amity AI credits`,
                          "Used after your monthly credits",
                          "Fast mode on Free (verified email), Fast & Deep modes on Plus and Pro"
                        ].map(line => (
                          <li key={line}>
                            <Check size={16} aria-hidden="true" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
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
            <section className="commerce-commercial-copy" id="marketplace-plans">
              <h2>Pricing &amp; Billing FAQ</h2>
              <div className="commerce-pricing-faq">
                <details>
                  <summary>Can I publish free products on the Free plan?</summary>
                  <p>
                    Yes. Free storefronts and free products don't count toward your paid product
                    limit, and they don't require Stripe setup or identity verification.
                  </p>
                </details>
                <details>
                  <summary>Do collaborators I recruit need a paid plan?</summary>
                  <p>
                    No. When someone accepts an offer on your project, joins an active Scoped
                    Trial, or joins a Sprint team, they can collaborate inside that Project Hub in
                    Alloy on the Free plan at $0 per extra seat.
                  </p>
                </details>
                <details>
                  <summary>How do paid sales and payouts work?</summary>
                  <p>
                    Paid sales run as direct charges on your own Stripe Connected Account. Stripe
                    pays you on your own payout schedule; Foundry never holds your funds and only
                    takes its disclosed platform fee ({tiers.free.productCommissionBps / 100}% Free,{" "}
                    {tiers.plus.productCommissionBps / 100}% Plus,{" "}
                    {tiers.pro.productCommissionBps / 100}% Pro; {p.marketplaceFeeBps / 100}% on
                    cash work and services).
                  </p>
                </details>
                <details>
                  <summary>How does shared storage work?</summary>
                  <p>
                    Storage is shared across Foundry, Alloy, courses, Marketplace, and Glint. When
                    you publish a newer version of a Marketplace product and choose
                    Replace Previous Release, old files stop counting toward your storage limit.
                  </p>
                </details>
                <details>
                  <summary>What happens if I downgrade or cancel?</summary>
                  <p>
                    You keep your current plan until the end of your billing period. If your files
                    exceed the lower storage limit after that, a 30-day grace period starts: new
                    uploads pause while you can still view and download existing files, delete files
                    in My Files, or upgrade. After 30 days, older personal uploads are removed until
                    you're within your limit, as outlined in the Terms of Service. Completed buyer
                    deliveries and contract records are never removed.
                  </p>
                </details>
                <details>
                  <summary>How do project applications and Amity AI credits work?</summary>
                  <p>
                    A project application is only used when you submit a new project or role
                    proposal. Monthly applications refresh each billing period and do not roll over.
                    {amityPending
                      ? " Amity AI is currently in development and is not billed until live."
                      : ` Each Amity AI reply uses credits based on actual token usage at Anthropic's published API rates (1 credit = $0.01 of token usage), and failed replies cost nothing. Monthly credits reset each billing period and don't roll over. One-time credit packs${packs.length > 0 ? ` (${packs.map(pack => `${pack.credits.toLocaleString("en-US")} credits for ${dollars(pack.amount)}, covering ${dollars(pack.credits)} in API usage plus platform costs`).join(" or ")})` : ""} don't expire while Amity AI is active, and unused pack credits are refundable if the service shuts down.`}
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
