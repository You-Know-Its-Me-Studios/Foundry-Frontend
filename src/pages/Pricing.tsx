import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ShieldCheck,
  UserPlus,
  ChatCircle,
  UsersThree,
} from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { Badge } from "../components/ui";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { marketplaceServices as market } from "../services/marketplace";
import { money } from "../components/MarketplaceUI";
import type { ReactNode } from "react";

function Plan({
  title,
  amount,
  period,
  description,
  features,
  action,
  status,
  featured = false,
}: {
  title: string;
  amount: string;
  period?: string;
  description?: string;
  features: string[];
  action?: ReactNode;
  status?: string;
  featured?: boolean;
}) {
  return (
    <section className={`commerce-plan${featured ? " featured" : ""}`}>
      <div className="commerce-plan-title">
        <h2>{title}</h2>
        {status && <Badge>{status}</Badge>}
      </div>
      <div className="commerce-plan-price">
        {amount}
        {period && <small>{period}</small>}
      </div>
      {description && <p>{description}</p>}
      <ul>
        {features.map((feature) => (
          <li key={feature}>
            <Check size={17} aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      {action}
    </section>
  );
}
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
    <PageFrame className="pricing-page commerce-pricing-page">
      <BrowseHeader
        title="Plans & Pricing"
        body="Applications, replies and existing collaborations stay free."
      />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            {mode === "demo" && (
              <p className="demo-note">Demo Pricing · Simulated Purchases</p>
            )}
            {fullAccess && (
              <section className="commerce-access-banner">
                <ShieldCheck size={24} />
                <strong>Your Account Has Full Access</strong>
                <p>Paid Foundry features and introductions are included.</p>
                <Link className="text-link" to="/workspace/billing">
                  View Billing & Introductions <ArrowRight size={17} />
                </Link>
              </section>
            )}
            <div className="commerce-pricing-period">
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
            <div className="commerce-pricing-grid">
              <Plan
                title="Foundry Plus"
                amount={dollars(annual ? p.plusAnnual : p.plusMonthly)}
                period={annual ? "/ year" : "/ month"}
                featured
                status={fullAccess ? "Included" : undefined}
                description={
                  annual
                    ? "Annual billing; introductions are granted monthly."
                    : "Monthly renewal. Cancel from Billing."
                }
                features={[
                  `${p.plusIntroductions} introductions per subscription month`,
                  "Saved Matching Alerts",
                  "Profile and Project Engagement Analytics",
                  "Curated Public Portfolio Publishing",
                  "Designated Foundry Premium Resources",
                ]}
                action={
                  fullAccess ? (
                    <Link className="button subtle" to="/workspace/billing">
                      View Billing & Introductions <ArrowRight size={17} />
                    </Link>
                  ) : (
                    <PurchaseButton
                      kind={annual ? "plus-annual" : "plus-monthly"}
                      title={
                        mode === "demo" ? "Try Plus in the Demo" : "Review Plus"
                      }
                      className="button"
                    />
                  )
                }
              />
              <Plan
                title="Free"
                amount="$0"
                period="forever"
                description="No payment card required."
                features={[
                  `${p.freeIntroductions} introductions per calendar month`,
                  "Project and People Discovery",
                  "Applications and Conversations",
                  "Professional Profile and Portfolio Evidence",
                  "Standard Screening Templates",
                  "Project Credits and Community Feedback",
                ]}
                action={
                  <Link
                    className="button subtle"
                    to={person ? "/workspace" : "/register"}
                  >
                    {person ? "Your Workspace" : "Create an Account"}
                    <ArrowRight size={17} />
                  </Link>
                }
              />
            </div>
            {!fullAccess && (
              <section className="commerce-credit-pack panel">
                <div>
                  <h2>Additional Introductions</h2>
                  <p>
                    {p.packCredits} credits · {dollars(p.packPrice)} once ·
                    Purchased credits do not expire.
                  </p>
                </div>
                <PurchaseButton
                  kind="introductions"
                  title="Review Credit Pack"
                  className="button subtle"
                />
              </section>
            )}
            <section className="commerce-credit-rules">
              <h2>When Credits Apply</h2>
              <dl>
                <div>
                  <UserPlus size={26} />
                  <dt>A New Proactive Introduction</dt>
                  <dd>
                    {fullAccess
                      ? "Included with your full access; no credit is used."
                      : "One credit after the invitation or introduction is created successfully."}
                  </dd>
                </div>
                <div>
                  <ChatCircle size={26} />
                  <dt>Applications and Replies</dt>
                  <dd>
                    Free, including conversations that follow an application.
                  </dd>
                </div>
                <div>
                  <UsersThree size={26} />
                  <dt>Existing Collaborations</dt>
                  <dd>Ongoing communication stays free.</dd>
                </div>
              </dl>
            </section>
          </>
        )}
      </DataState>
      <section id="marketplace-plans" className="market-section">
        <h2>Marketplace Seller Plans</h2>
        <DataState
          loading={marketplace.loading}
          hasData={marketplace.data !== undefined}
          error={marketplace.error}
          retry={() => void marketplace.refresh()}
        >
          {marketplace.data && (
            <>
              <p className="muted">
                Separate from Foundry Plus. Free-only products do not use
                paid-release slots.
              </p>
              <div className="commerce-seller-plan-grid">
                {Object.entries(marketplace.data.pricing.plans).map(
                  ([id, plan]) => (
                    <Plan
                      key={id}
                      title={plan.name}
                      amount={money(plan.monthly)}
                      period={plan.monthly > 0 ? "/ month" : undefined}
                      features={[
                        `${plan.allowance === null ? "Unlimited" : plan.allowance} New Paid Products / Subscription Year`,
                        `${plan.commissionBps / 100}% Commission on the Entire Paid Catalog`,
                      ]}
                    />
                  ),
                )}
              </div>
              <p className="small muted">
                Extra Slots: {money(marketplace.data.pricing.extraSlotPrice)}{" "}
                Each · Unused Purchases Do Not Expire
              </p>
              <p className="small muted">
                Annual allowances follow the original subscription anniversary.
                Processing costs and applicable tax are separate. Paid benefits
                end after cancellation’s paid period; listings stay available
                under Standard.
              </p>
              <Link className="button subtle" to="/marketplace/sell">
                Start Selling <ArrowRight size={17} />
              </Link>
            </>
          )}
        </DataState>
      </section>
      {p && (
        <section className="commerce-commercial-copy">
          <h2>Paid Work and Products</h2>
          <p>
            The fee on eligible cash work and paid services is{" "}
            {p.marketplaceFeeBps / 100}%. Voluntary project support uses{" "}
            {p.supportFeeBps / 100}%. Marketplace commission follows the seller
            plan above. Every checkout shows the accepted price and seller
            proceeds. No fee applies to promised equity or hypothetical future
            earnings.
          </p>
          <p>
            Creator products are separate purchases unless explicitly included.
          </p>
          <div className="actions">
            <Link className="text-link" to="/learning">
              Explore Free Learning <ArrowRight size={16} />
            </Link>
            <Link className="text-link" to="/help">
              Help & Billing Questions <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}
    </PageFrame>
  );
}
