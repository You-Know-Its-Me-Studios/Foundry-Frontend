import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { PageHead, Badge } from "../components/ui";
export function Pricing() {
  const state = useExpansion("pricing", () =>
      expansionServices.commerce.pricing(),
    ),
    [annual, setAnnual] = useState(false),
    person = usePerson();
  const p = state.data?.pricing,
    mode = state.data?.mode;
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
            <p className={mode === "demo" ? "demo-note" : "info-box"}>
              {mode === "demo"
                ? "Demo Pricing · Simulated Purchases"
                : !p.approved
                  ? "Proposed Pricing · Payments Inactive"
                  : "Current Pricing"}
            </p>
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
                  {p.plusIntroductions} introductions per subscription month,
                  including Free.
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
                  <li>
                    <Check />
                    Eligible Member Deals When Available
                  </li>
                </ul>
                <PurchaseButton
                  kind={annual ? "plus-annual" : "plus-monthly"}
                  title={
                    mode === "demo" ? "Try Plus in the Demo" : "Review Plus"
                  }
                />
                <p className="small muted">
                  {annual
                    ? "Annual billing; introductions are granted monthly."
                    : "Monthly renewal. Cancel from Billing."}
                </p>
              </section>
            </div>
            <section className="intro-pack panel">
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
            </section>
            <section className="pricing-details">
              <h2>When Credits Apply</h2>
              <dl>
                <div>
                  <dt>A New Proactive Introduction</dt>
                  <dd>
                    One credit after the invitation or introduction is created
                    successfully.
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
                The proposed platform fee is {p.marketplaceFeeBps / 100}% on
                eligible cash work, paid services and creator sales; voluntary
                project support uses {p.supportFeeBps / 100}%. Every checkout
                shows the accepted price and seller proceeds. No fee applies to
                promised equity or hypothetical future earnings.
              </p>
              <p className="small muted">
                Creator products are separate purchases unless explicitly
                included. Plus is a paid plan, not a certification.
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
    </div>
  );
}
