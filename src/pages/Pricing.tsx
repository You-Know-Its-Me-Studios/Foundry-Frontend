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
  return cents % 100 === 0 ? `$${cents / 100}` : dollars(cents);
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
    `${plan.storageBytes / 1e9} GB shared storage across Foundry, Alloy, courses and marketplace`,
    plan.paidProducts === null
      ? "Unlimited active paid marketplace products"
      : `${plan.paidProducts} active paid marketplace products`,
    `${plan.productCommissionBps / 100}% Foundry platform fee`
  ];

  const comparison =
    p?.featureMatrix?.filter(
      feature => feature.id !== "premium-learning" || partnerLearning.data?.available === true
    ) || [];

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

  const coreRows = tiers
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
          value: (plan: MembershipBenefits) => `${plan.storageBytes / 1e9} GB`
        },
        {
          id: "paid-products",
          label: "Active paid products",
          value: (plan: MembershipBenefits) =>
            plan.paidProducts === null ? "Unlimited" : `${plan.paidProducts} active`
        },
        {
          id: "platform-fee",
          label: "Foundry platform fee",
          value: (plan: MembershipBenefits) => `${plan.productCommissionBps / 100}%`
        }
      ]
    : [];

  const renderPlanAction = (plan: MembershipBenefits) => {
    const isChosen = selectedTier === plan.id;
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

  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Foundry memberships"
        body="Participate and publish free work on Free. Add Foundry Plus or Foundry Pro when your team, Alloy workspace, or storefront grows."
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
            {fullAccess && (
              <p className="info-box">
                Your account has complimentary full access.{" "}
                <Link to="/workspace/billing?tab=plan">Manage existing billing</Link>.
              </p>
            )}
            {current && current.tier !== "free" && (
              <p className="info-box">
                {current.tier === "legacy"
                  ? "Your existing subscription keeps its agreed price and benefits."
                  : `Your Foundry ${current.tier === "pro" ? "Pro" : "Plus"} membership includes both Foundry and Alloy.`}{" "}
                <Link to="/workspace/billing">Manage your membership</Link>. Tier changes keep your
                current billing interval and begin at the next confirmed renewal.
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
                    <ul>
                      {allowance(plan).map(feature => (
                        <li key={feature}>
                          <Check size={17} aria-hidden="true" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    {renderPlanAction(plan)}
                  </section>
                );
              })}
            </div>
            <p className="commerce-pricing-trust" role="note">
              <span>Powered by Stripe</span>
              <span>Direct payouts with no Foundry holds</span>
              <span>Free products are always free to list</span>
              <span>Cancel anytime</span>
            </p>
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
                          <th scope="row">{row.label}</th>
                          <td>{row.value(leftPlan)}</td>
                          <td>{row.value(rightPlan)}</td>
                        </tr>
                      ))}
                      {comparison.map(feature => (
                        <tr key={feature.id}>
                          <th scope="row">{feature.title}</th>
                          {[leftPlan, rightPlan].map(plan => (
                            <td key={plan.id}>
                              {["free", "plus", "pro"].indexOf(plan.id) >=
                              ["free", "plus", "pro"].indexOf(feature.minimum) ? (
                                <>
                                  <Check size={18} aria-hidden="true" />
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
                        <th scope="row">{row.label}</th>
                        {tierList.map(plan => (
                          <td key={plan.id}>{row.value(plan)}</td>
                        ))}
                      </tr>
                    ))}
                    {comparison.map(feature => (
                      <tr key={feature.id}>
                        <th scope="row">{feature.title}</th>
                        {tierList.map(plan => (
                          <td key={plan.id}>
                            {["free", "plus", "pro"].indexOf(plan.id) >=
                            ["free", "plus", "pro"].indexOf(feature.minimum) ? (
                              <>
                                <Check size={18} aria-hidden="true" />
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
                        One-time purchase ({`$${(pack.amount / 100 / pack.credits).toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}/credit`}
                        {" "}· covers {dollars(pack.credits)} of Anthropic API token processing plus platform overhead). Credits never expire while operating; unused paid pack credits are refundable if Amity AI winds down.
                      </p>
                      <ul>
                        {[
                          `${pack.credits.toLocaleString("en-US")} Amity AI credits`,
                          "Used after your monthly credits",
                          "Fast mode on Free (verified email), Fast & Deep modes on Plus and Pro"
                        ].map(line => (
                          <li key={line}>
                            <Check size={17} aria-hidden="true" />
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
            {person && <SellerSavings annual={annual} />}
            <section className="commerce-commercial-copy" id="marketplace-plans">
              <h2>Pricing &amp; Billing FAQ</h2>
              <div className="commerce-pricing-faq">
                <details>
                  <summary>Can I publish free products on the Free plan?</summary>
                  <p>
                    Yes. Free storefronts and genuinely free products do not count toward your paid
                    product limit and do not require Stripe onboarding or identity verification.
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
                    Storage is shared across Foundry, Alloy, Courses, and the Marketplace. When you
                    publish a newer version of a Marketplace product and choose Replace Previous
                    Release, old files stop counting toward your storage limit.
                  </p>
                </details>
                <details>
                  <summary>What happens if I downgrade or cancel?</summary>
                  <p>
                    You keep your current plan until the end of your paid billing period. If your
                    stored files exceed the lower storage limit when that plan ends, a 30-day grace
                    period begins: new uploads pause while existing files stay readable and
                    exportable, and you can choose which files to keep in My Files, download them,
                    or upgrade. After the 30-day grace period, excess personal uploads are removed
                    oldest first until storage fits your limit (as detailed in the Terms of
                    Service). Completed buyer deliveries and contract records are always protected.
                  </p>
                </details>
                <details>
                  <summary>How do project applications and Amity AI credits work?</summary>
                  <p>
                    A project application is only used when you submit a new project or role
                    proposal. Monthly applications refresh each billing period and do not roll over.
                    {amityPending
                      ? " Amity AI is currently in development and is not billed until live."
                      : ` Each Amity AI reply deducts credits for actual token usage at Anthropic's published API rates (1 credit = $0.01 of provider token processing), and failed replies cost nothing. Monthly included credits refresh each billing period and do not roll over. One-time credit packs${packs.length > 0 ? ` (${packs.map(pack => `${pack.credits.toLocaleString("en-US")} credits for ${dollars(pack.amount)}, covering ${dollars(pack.credits)} of API processing plus platform overhead`).join(" or ")})` : ""} never expire while operating and are refundable for unused balances if Amity AI winds down.`}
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
