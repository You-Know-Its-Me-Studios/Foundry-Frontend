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

/** "a new Pro annual membership", "a new Plus or Pro membership, monthly or annual", … */
export function saleScope(sale: { tiers: ("plus" | "pro")[]; periods: ("monthly" | "annual")[] }) {
  const plans = (["plus", "pro"] as const).filter(tier => sale.tiers.includes(tier)).map(tier => (tier === "plus" ? "Plus" : "Pro"));
  const periods = (["monthly", "annual"] as const).filter(period => sale.periods.includes(period));
  const names = plans.join(" or ");
  return periods.length === 1 ? `a new ${names} ${periods[0]} membership` : `a new ${names} membership, monthly or annual`;
}

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  // The comparison lists partner learning only while Creator Partnerships are on, so only then is its catalog read.
  const partnerships = useFeature(CREATOR_PARTNERSHIPS_FEATURE);
  const partnerLearning = useExpansion(`pricing:partner-learning:${partnerships}`, async () =>
    partnerships ? partnershipApi.catalog() : undefined
  );
  const [annual, setAnnual] = useState(false);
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
  // A visitor who chose a pack before signing in returns here with that pack selected.
  const selectedPack = packs.find(pack => pack.kind === params.get("pack"))?.kind;
  const packReturn = (kind: string) => {
    const next = new URLSearchParams(params);
    next.set("pack", kind);
    return `${location.pathname}?${next}`;
  };
  useEffect(() => {
    if (selectedPack) document.getElementById(`amity-${selectedPack}`)?.scrollIntoView({ block: "center" });
  }, [selectedPack]);
  // The sale applies to new memberships, so members who manage an existing one see regular prices.
  // Complimentary full-access accounts see what visitors see.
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
  // Included partner learning is listed only once its catalog has courses to offer.
  const comparison =
    p?.featureMatrix?.filter(
      feature => feature.id !== "premium-learning" || partnerLearning.data?.available === true
    ) || [];
  // Rounded down from the published prices, so the badge never overstates the discount.
  const savings = tiers
    ? [tiers.plus, tiers.pro]
        .filter(plan => plan.monthly > 0)
        .map(plan => Math.floor((1 - plan.annual / (plan.monthly * 12)) * 100))
    : [];
  const bestSavings = Math.max(0, ...savings);
  const annualSavings =
    bestSavings > 0
      ? `${savings.every(value => value === bestSavings) ? "Save" : "Save up to"} ${bestSavings}%`
      : undefined;
  return (
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Foundry + Alloy memberships"
        body="Participate for free. Add AI and insights with Plus, or recruiting, management and selling tools with Pro."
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
                  : `Your ${current.tier.toUpperCase()} membership includes both apps.`}{" "}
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
                {sale.firstMonthOnly ? (
                  <>
                    <strong>Early-bird launch offer:</strong> {sale.percent}% off the first month of{" "}
                    {saleScope(sale)}. On an annual plan, that is{" "}
                    {sale.percent}% off one month’s share of the yearly price. Renewals are at the
                    regular price.
                  </>
                ) : (
                  <>
                    <strong>Membership sale:</strong> {sale.percent}% off the first payment of{" "}
                    {saleScope(sale)}. Renewals are at the regular price.
                  </>
                )}
              </p>
            )}
            <div className="commerce-pricing-period">
              <div className="billing-toggle" role="group" aria-label="Billing period">
                <button
                  className={!annual ? "selected" : ""}
                  aria-pressed={!annual}
                  onClick={() => setAnnual(false)}
                >
                  Monthly
                </button>
                <button
                  className={annual ? "selected" : ""}
                  aria-pressed={annual}
                  onClick={() => setAnnual(true)}
                >
                  Annual
                  {annualSavings && <span className="commerce-pricing-save">{annualSavings}</span>}
                </button>
              </div>
              <p className="muted">
                {annual
                  ? "Pay once per year. Project applications and Amity AI credits are issued monthly."
                  : "Pay monthly. Cancel before your next renewal."}
              </p>
            </div>
            <div className="commerce-pricing-grid membership-pricing-grid">
              {[tiers.free, tiers.plus, tiers.pro].map(plan => {
                const regular = annual ? plan.annual : plan.monthly;
                const monthlyEquivalent = annual && plan.id !== "free" ? Math.round(plan.annual / 12) : undefined;
                const yearlySavings = annual && plan.id !== "free" ? plan.monthly * 12 - plan.annual : 0;
                const first =
                  sale && plan.id !== "free"
                    ? sale.firstPayment[plan.id as "plus" | "pro"]?.[annual ? "annual" : "monthly"]
                    : undefined;
                return (
                  <section
                    className="commerce-plan"
                    key={plan.id}
                  >
                    <div className="commerce-plan-title">
                      <h2>{plan.name}</h2>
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
                            {yearlySavings > 0 ? ` · saves ${dollars(yearlySavings)}/year` : ""}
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
                    {plan.id === "free" ? (
                      <Link className="button subtle" to={person ? "/workspace" : "/register"}>
                        {person ? "Your Workspace" : "Create a Free Account"}
                        <ArrowRight size={17} />
                      </Link>
                    ) : !fullAccess &&
                      current &&
                      ["plus", "pro"].includes(current.tier) &&
                      current.tier !== plan.id ? (
                      <MembershipChangeButton
                        tier={plan.id as "plus" | "pro"}
                        returnTo={safeTaskReturn(params.get("returnTo"))}
                      />
                    ) : fullAccess || (current && current.tier !== "free") ? (
                      <Link className="button subtle" to="/workspace/billing?tab=plan">
                        Manage Membership
                        <ArrowRight size={17} />
                      </Link>
                    ) : (
                      <PurchaseButton
                        kind={annual ? "plus-annual" : "plus-monthly"}
                        targetId={plan.id}
                        title={`Choose ${plan.name}`}
                        className={plan.id === "plus" ? "button" : "button subtle"}
                      />
                    )}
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
            {comparison.length ? (
              <section className="commerce-comparison">
                <h2>Compare Memberships</h2>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Membership comparison"
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Included Features</th>
                        {[tiers.free, tiers.plus, tiers.pro].map(plan => (
                          <th scope="col" key={plan.id}>
                            {plan.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.map(feature => (
                        <tr key={feature.id}>
                          <th scope="row">{feature.title}</th>
                          {[tiers.free, tiers.plus, tiers.pro].map(plan => (
                            <td key={plan.id}>
                              {["free", "plus", "pro"].indexOf(plan.id) >=
                              ["free", "plus", "pro"].indexOf(feature.minimum) ? (
                                <>
                                  <Check size={18} aria-hidden="true" />
                                  <span className="sr-only">Included</span>
                                </>
                              ) : (
                                <span aria-label="Not included">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
            {packs.length > 0 && (
              <section className="commerce-amity-packs" aria-labelledby="amity-packs-title">
                <h2 id="amity-packs-title">Amity AI credit packs</h2>
                <div
                  className="commerce-pricing-grid membership-pricing-grid"
                  style={{ "--pack-columns": packs.length } as CSSProperties}
                >
                  {packs.map(pack => (
                    <section
                      className={`commerce-plan${pack.kind === selectedPack ? " featured" : ""}`}
                      id={`amity-${pack.kind}`}
                      key={pack.kind}
                    >
                      <div className="commerce-plan-title">
                        <h3>{pack.credits.toLocaleString("en-US")} Credits</h3>
                        {pack.kind === selectedPack && <span className="commerce-plan-badge">Selected</span>}
                      </div>
                      <div className="commerce-plan-price">
                        {dollars(pack.amount)}
                        <small>one time</small>
                      </div>
                      <p className="commerce-plan-purpose">One-time purchase. Credits never expire.</p>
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
                        title="Buy"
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
              <h2>Pricing & Billing FAQ</h2>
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
                    stored files exceed the lower tier, existing files stay readable and exportable
                    while new uploads pause until you free space or upgrade. Foundry never deletes
                    your uploads automatically, and existing buyer deliveries stay safe.
                  </p>
                </details>
                <details>
                  <summary>How do project applications and Amity AI credits work?</summary>
                  <p>
                    A project application is only used when you submit a new project or role
                    proposal. Monthly applications refresh each billing period and do not roll over.
                    {amityPending
                      ? " Alloy's Amity AI assistant is currently in development and is not billed until live."
                      : ` Monthly Amity AI credits refresh each billing period and do not roll over. One-time Amity AI credit packs${packs.length > 0 ? ` (${packs.map(pack => `${pack.credits.toLocaleString("en-US")} credits for ${dollars(pack.amount)}`).join(" or ")})` : ""} never expire.`}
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
