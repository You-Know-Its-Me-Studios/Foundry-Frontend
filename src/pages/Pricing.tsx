import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import type { MembershipBenefits } from "../domain/expansion";

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const [annual, setAnnual] = useState(false);
  const person = usePerson();
  const p = state.data?.pricing;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const tiers = p?.memberships;
  const allowance = (plan: MembershipBenefits) => [
    `${plan.introductions} new proactive introductions per ${plan.id === "free" ? "calendar" : "subscription"} month`,
    plan.fluxCredits === 0 ? `${plan.fluxActions} included Flux actions and ${plan.fluxCredits} Flux credits · Upgrade to Plus or Pro for Flux` : `${plan.fluxCredits.toLocaleString()} Flux credits per subscription month`,
    `${plan.storageBytes / 1e9} GB of stored uploads across Foundry and Alloy`,
    plan.paidProducts === null ? "Unlimited active paid marketplace products" : `${plan.paidProducts} active paid marketplace products`,
    `${plan.productCommissionBps / 100}% commission on paid product sales`,
  ];
  return <PageFrame className="pricing-page commerce-pricing-page">
    <BrowseHeader title="Foundry + Alloy memberships" body="One membership includes both Foundry and Alloy. Choose the capacity you need." />
    <DataState loading={state.loading} hasData={!!tiers} error={state.error || (!state.loading && state.data && !tiers ? new Error("Membership pricing is temporarily unavailable. Please retry.") : undefined)} retry={() => void state.refresh()}>
      {p && tiers && <>
        {state.data?.mode === "demo" && <p className="demo-note">Demo pricing · Simulated purchases</p>}
        {fullAccess && <p className="info-box">Your account has complimentary full access. <Link to="/workspace/billing">Manage existing billing</Link>.</p>}
        {current && current.tier !== "free" && <p className="info-box">{current.tier === "legacy" ? "Your existing subscription keeps its agreed price and benefits." : `Your ${current.tier.toUpperCase()} membership includes both apps.`} <Link to="/workspace/billing">Manage your membership</Link>. A second membership will not be opened alongside an existing paid term.</p>}
        <div className="commerce-pricing-period">
          <div className="billing-toggle" role="group" aria-label="Billing period">
            <button className={!annual ? "selected" : ""} aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
            <button className={annual ? "selected" : ""} aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button>
          </div>
          <p className="muted">{annual ? "Pay once per year. Introductions and Flux credits are issued monthly." : "Pay monthly. Cancel before your next renewal."}</p>
        </div>
        <div className="commerce-pricing-grid membership-pricing-grid">
          {([tiers.free, tiers.plus, tiers.pro]).map(plan => {
            const features = [...allowance(plan), ...(plan.id === "free" ? [
              "People and project discovery", "Basic profiles and work samples", "Applications, replies and ongoing conversations", "Basic Alloy messaging and Hub participation", "Standard screening templates", "Free learning resources",
            ] : plan.id === "plus" ? ["Everything in Free", "Saved matching alerts", "Profile and project engagement analytics", "Dedicated portfolio publishing with custom-domain support", "Premium resources included with Foundry Plus"] : ["Everything in Plus"])];
            return <section className={`commerce-plan${plan.id === "plus" ? " featured" : ""}`} key={plan.id}>
              <div className="commerce-plan-title"><h2>{plan.name}</h2></div>
              <div className="commerce-plan-price">{dollars(plan.id === "free" ? plan.monthly : annual ? plan.annual : plan.monthly)}<small>{plan.id === "free" ? "forever" : annual ? "/ year" : "/ month"}</small></div>
              <p>Foundry and Alloy included.</p>
              <ul>{features.map(feature => <li key={feature}><Check size={17} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
              {plan.id === "free" ? <Link className="button subtle" to={person ? "/workspace" : "/register"}>{person ? "Your workspace" : "Create a free account"}<ArrowRight size={17} /></Link>
                : fullAccess || current && current.tier !== "free" ? <Link className="button subtle" to="/workspace/billing">Manage membership<ArrowRight size={17} /></Link>
                : <PurchaseButton kind={annual ? "plus-annual" : "plus-monthly"} targetId={plan.id} title={`Review ${plan.name}`} className={plan.id === "plus" ? "button" : "button subtle"} />}
            </section>;
          })}
        </div>
        <section className="commerce-commercial-copy" id="marketplace-plans">
          <h2>What the allowances cover</h2>
          <p>Introductions apply only when you make a new proactive contact. Applications, replies, and existing conversations stay free. Free allowances reset each calendar month in UTC; paid allowances follow your monthly subscription anniversary, including annual memberships. Unused included introductions and Flux credits do not roll over.</p>
          <p>Storage is one quota for your Foundry, Alloy, course, and marketplace uploads, including retained versions and generated variants. Products you bought and platform-owned files do not count. Free products do not use paid-product capacity.</p>
          <p>A downgrade never deletes files, unpublishes existing products, or removes buyers’ access. New uploads and new paid listings are blocked while you are over the relevant quota.</p>
        </section>
        <section className="commerce-commercial-copy">
          <h2>Commission and separate purchases</h2>
          <p>Product commission follows the seller’s membership: {tiers.free.productCommissionBps / 100}% on Free, {tiers.plus.productCommissionBps / 100}% on Plus, and {tiers.pro.productCommissionBps / 100}% on Pro. The separate fee on eligible cash work and services remains {p.marketplaceFeeBps / 100}%; voluntary support remains {p.supportFeeBps / 100}%. Processing costs and applicable taxes are separate and shown at checkout.</p>
          <p>Existing subscriptions keep their legacy terms. Purchased introduction and Flux packs keep their existing balances and nonexpiring terms. Creator products and paid learning are separate purchases unless explicitly included.</p>
          <div className="actions"><Link className="text-link" to="/workspace/billing">Billing and introductions<ArrowRight size={16} /></Link><Link className="text-link" to="/alloy/flux">Flux balance<ArrowRight size={16} /></Link><Link className="text-link" to="/learning">Free learning<ArrowRight size={16} /></Link></div>
        </section>
      </>}
    </DataState>
  </PageFrame>;
}
