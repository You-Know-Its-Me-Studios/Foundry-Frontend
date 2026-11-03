import { BentoPricing } from "@/components/ui/bento-pricing";
import { Button, buttonVariants } from "@/components/ui/button";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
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
    <PageFrame className="pricing-page">
      <BrowseHeader
        title="Plans & Pricing"
        body="Applications, replies and existing collaborations stay free."
      />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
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
                <h2>Full Access</h2>
                <p>Your Foundry features and introductions are included. You do not need a Plus subscription or credit pack.</p>
                <Link className="text-link" to="/workspace/billing">Your Access & Billing</Link>
              </section>
            )}
            <div className="actions end">
              <div className="billing-toggle" role="group" aria-label="Billing Period">
                <button className={!annual ? "selected" : ""} aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
                <button className={annual ? "selected" : ""} aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button>
              </div>
            </div>
            <BentoPricing plans={[
              {
                id: "plus", titleBadge: "Foundry Plus", featured: true,
                priceLabel: dollars(annual ? p.plusAnnual : p.plusMonthly),
                priceSuffix: annual ? "/year" : "/month",
                description: annual ? "Annual billing; introductions are granted monthly." : "Monthly renewal. Cancel from Billing.",
                status: fullAccess ? "Included" : undefined,
                features: [
                  `${p.plusIntroductions} introductions per subscription month`,
                  "Saved Matching Alerts",
                  "Profile and Project Engagement Analytics",
                  "Curated Public Portfolio Publishing",
                  "Designated Foundry Premium Resources",
                ],
                action: fullAccess ? <Button asChild variant="outline"><Link to="/workspace/billing">Your Billing</Link></Button> : <PurchaseButton kind={annual ? "plus-annual" : "plus-monthly"} title={mode === "demo" ? "Try Plus in the Demo" : "Review Plus"} className={buttonVariants()} />,
              },
              {
                id: "free", titleBadge: "Free", priceLabel: "$0",
                features: [
                  `${p.freeIntroductions} introductions per calendar month`,
                  "Project and People Discovery", "Applications and Conversations",
                  "Professional Profile and Portfolio Evidence", "Standard Screening Templates",
                  "Project Credits and Community Feedback",
                ],
                action: <Button asChild variant="outline"><Link to={person ? "/workspace" : "/register"}>{person ? "Your Workspace" : "Create an Account"}<ArrowRight size={17} /></Link></Button>,
                footer: "No payment card required.",
              },
              ...(!fullAccess ? [{
                id: "introductions", titleBadge: "Additional Introductions", priceLabel: dollars(p.packPrice), priceSuffix: "once",
                features: [`${p.packCredits} introduction credits`, "Purchased credits do not expire", "Included allowances are used first"],
                action: <PurchaseButton kind="introductions" title="Review Credit Pack" className={buttonVariants({ variant: "outline" })} />,
              }] : []),
            ]} />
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
          loading={marketplace.loading} hasData={marketplace.data !== undefined}
          error={marketplace.error}
          retry={() => void marketplace.refresh()}
        >
          {marketplace.data && (
            <>
              <p>
                Separate from Foundry Plus. Free-only products do not use
                paid-release slots.
              </p>
              <BentoPricing plans={Object.entries(marketplace.data.pricing.plans).map(([id, plan], index) => ({
                id, titleBadge: plan.name, featured: index === 0,
                priceLabel: money(plan.monthly), priceSuffix: plan.monthly > 0 ? "/month" : undefined,
                features: [
                  `${plan.allowance === null ? "Unlimited" : plan.allowance} New Paid Products / Subscription Year`,
                  `${plan.commissionBps / 100}% Commission on the Entire Paid Catalog`,
                ],
              }))} />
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
    </PageFrame>
  );
}
