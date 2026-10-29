import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { PageHead, Badge } from "../components/ui";
import { marketplaceServices as market } from "../services/marketplace";
import { money } from "../components/MarketplaceUI";
export function Pricing() {
  const state = useExpansion("pricing", () =>
      expansionServices.commerce.pricing(),
    ),
    [annual, setAnnual] = useState(false),
    person = usePerson();
  const p = state.data?.pricing,
    mode = state.data?.mode,
    fullAccess = !!person && state.data?.fullAccess === true;
  const marketplace = useExpansion("public-market-pricing", () =>
    market.configuration(),
  );
  return (
    <div className="container section expansion-page pricing-page">
      <PageHead
        eyebrow="Membership & Introductions"
        title="Plans & Pricing"
        body="Applications, replies and existing collaborations stay free."
      />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            {mode === "demo" && (
              <p className="demo-note">Demo Pricing · Simulated Purchases</p>
            )}
            {fullAccess && (
              <section className="panel">
                <h2>Full access</h2>
                <p>Your Foundry features and introductions are included. You do not need a Plus subscription or credit pack.</p>
                <Link className="text-link" to="/workspace/billing">Your Access & Billing</Link>
              </section>
            )}
            <div className="pricing-columns">
              <section className="plan-column">
                <p className="eyebrow">Free</p>
                <h2>$0</h2>
                <p>
                  {p.freeIntroductions} new introductions per calendar month.
                </p>
                <ul className="benefit-list">
                  <li>
                    <Check />
                    Project and People Discovery
                  </li>
                  <li>
                    <Check />
                    Applications and Conversations
                  </li>
                  <li>
                    <Check />
                    Professional Profile and Portfolio Evidence
                  </li>
                  <li>
                    <Check />
                    Standard Screening Templates
                  </li>
                  <li>
                    <Check />
                    Project Credits and Community Feedback
                  </li>
                </ul>
                <Link
                  className="button subtle full"
                  to={person ? "/workspace" : "/register"}
                >
                  {person ? "Your Workspace" : "Create an Account"}
                  <ArrowRight size={17} />
                </Link>
                <p className="small muted">No payment card required.</p>
              </section>
              <section className="plan-column plus-plan">
                <div className="section-heading">
                  <p className="eyebrow">Foundry Plus</p>
                  <div
                    className="billing-toggle"
                    role="group"
                    aria-label="Billing Period"
                  >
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
                    </button>
                  </div>
                </div>
                <h2>
                  {dollars(annual ? p.plusAnnual : p.plusMonthly)}
                  <span> / {annual ? "Year" : "Month"}</span>
                </h2>
                <p>
                  A total of {p.plusIntroductions} introductions per subscription month.
                </p>
                <ul className="benefit-list">
                  <li>
                    <Check />
                    Saved Matching Alerts
                  </li>
                  <li>
                    <Check />
                    Profile and Project Engagement Analytics
                  </li>
                  <li>
                    <Check />
                    Curated Public Portfolio Publishing
                  </li>
                  <li>
                    <Check />
                    Designated Foundry Premium Resources
                  </li>
                </ul>
                {fullAccess ? (
                  <p className="info-box">Included with your full access.</p>
                ) : <PurchaseButton
                  kind={annual ? "plus-annual" : "plus-monthly"}
                  title={
                    mode === "demo" ? "Try Plus in the Demo" : "Review Plus"
                  }
                />}
                {!fullAccess && <p className="small muted">
                  {annual
                    ? "Annual billing; introductions are granted monthly."
                    : "Monthly renewal. Cancel from Billing."}
                </p>}
              </section>
            </div>
            {!fullAccess && <section className="intro-pack panel">
              <div>
                <p className="eyebrow">Additional Introductions</p>
                <h2>
                  {dollars(p.packPrice)} for {p.packCredits}
                </h2>
                <p>
                  Purchased credits do not expire. Included allowances are used
                  first.
                </p>
              </div>
              <PurchaseButton kind="introductions" title="Review Credit Pack" />
            </section>}
            <section className="pricing-details">
              <h2>When Credits Apply</h2>
              <dl>
                <div>
                  <dt>A New Proactive Introduction</dt>
                  <dd>
                    {fullAccess
                      ? "Included with your full access; no credit is used."
                      : "One credit after the invitation or introduction is created successfully."}
                  </dd>
                </div>
                <div>
                  <dt>Applications and Replies</dt>
                  <dd>
                    Free, including conversations that follow an application.
                  </dd>
                </div>
                <div>
                  <dt>Existing Collaborations</dt>
                  <dd>Ongoing communication stays free.</dd>
                </div>
              </dl>
              <h2>Paid Work and Products</h2>
              <p>
                The fee on eligible cash work and paid services is{" "}
                {p.marketplaceFeeBps / 100}%. Voluntary project support uses{" "}
                {p.supportFeeBps / 100}%. Marketplace commission follows the
                seller plan below. Every checkout shows the accepted price and
                seller proceeds. No fee applies to promised equity or
                hypothetical future earnings.
              </p>
              <p className="small muted">
                Creator products are separate purchases unless explicitly
                included.
              </p>
              <div className="actions">
                <Link className="text-link" to="/learning">
                  Explore Free Learning
                  <ArrowRight size={16} />
                </Link>
                <Link className="text-link" to="/help">
                  Help & Billing Questions
                  <ArrowRight size={16} />
                </Link>
              </div>
            </section>
          </>
        )}
      </DataState>
      <section id="marketplace-plans" className="market-section">
        <h2>Marketplace Seller Plans</h2>
        <DataState
          loading={marketplace.loading}
          error={marketplace.error}
          retry={() => void marketplace.refresh()}
        >
          {marketplace.data && (
            <>
              <p>
                Separate from Foundry Plus. Free-only products do not use
                paid-release slots.
              </p>
              <div className="market-plan-grid">
                {Object.entries(marketplace.data.pricing.plans).map(
                  ([id, plan]) => (
                    <article className="panel" key={id}>
                      <h3>{plan.name}</h3>
                      <strong>
                        {money(plan.monthly)}
                        {plan.monthly > 0 ? " / Month" : ""}
                      </strong>
                      <p>
                        {plan.allowance === null ? "Unlimited" : plan.allowance}{" "}
                        New Paid Products / Subscription Year
                      </p>
                      <p>
                        {plan.commissionBps / 100}% Commission on the Entire
                        Paid Catalog
                      </p>
                    </article>
                  ),
                )}
              </div>
              <p>
                Extra Slots: {money(marketplace.data.pricing.extraSlotPrice)}{" "}
                Each · Unused Purchases Do Not Expire
              </p>
              <p>
                Annual allowances follow the original subscription anniversary.
                Processing costs and applicable tax are separate. Paid benefits
                end after cancellation’s paid period; listings stay available
                under Standard.
              </p>
              <Link className="button subtle" to="/marketplace/sell">
                Start Selling
              </Link>
            </>
          )}
        </DataState>
      </section>
    </div>
  );
}
