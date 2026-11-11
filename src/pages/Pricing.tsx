import { useSearchParams } from "react-router-dom";
import { SellerSavings } from "./MembershipWorkspace";
import { UsageWarnings, safeTaskReturn, MembershipChangeButton } from "../components/MembershipTools";
import { useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
import { DataState, PurchaseButton, dollars } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import type { MembershipBenefits } from "../domain/expansion";
import { partnershipApi } from "../partnerships/api";

const pricingFeatureCopy: Record<string, string[]> = {
  participation: [
    "Profiles and work samples",
    "People and project discovery",
    "Applications, replies and ongoing recruitment conversations",
    "Project chat after an accepted offer and confirmed membership",
    "Opportunity folders, notes and follow-up dates",
    "Convert Profile to Resume (PDF and Word)",
    "Project import from GitHub or Markdown",
    "Shareable live recruitment cards",
    "Recruitment response indicators",
    "Free learning resources and standard screening templates",
    "Marketplace buying and selling",
  ],
  "saved-searches": ["Saved people and project searches"],
  alloy: ["Full Alloy access"],
  flux: ["Flux AI assistance"],
  "matching-alerts": ["Matching alerts for saved people and project searches"],
  "basic-analytics": ["Profile, project and storefront analytics"],
  "portfolio-publishing": ["Portfolio publishing with custom domains"],
  "premium-learning": ["Partner courses and resources individually included for paid Plus and Pro members"],
  "recruiting-shortlists": ["Recruiting shortlists, candidate comparisons and private notes"],
  "workspace-templates": ["Reusable templates for roles, screening questions, boards, tasks and checklists"],
  "advanced-reporting": ["Date-filtered recruitment and storefront reports, trends, period comparisons and CSV exports"],
  "storefront-promotions": ["Product bundles, discount codes and scheduled sales"],
};
/** Partner learning is described from the current catalog, so it is never advertised as
 * an active benefit while nothing is included, and becomes accurate as content is added. */
const partnerLearningCopy = (catalog?: { courses: number; resources: number; available: boolean }) => !catalog ? pricingFeatureCopy["premium-learning"]
  : catalog.available ? [`${catalog.courses} partner ${catalog.courses === 1 ? "course" : "courses"} and ${catalog.resources} ${catalog.resources === 1 ? "resource" : "resources"} currently included for paid Plus and Pro members`, "Free courses stay free; other paid courses and resources remain separate purchases"]
  : ["No partner content is included yet. Approved partner courses and resources are added for paid Plus and Pro members as they become available", "Free courses stay free; paid courses and resources remain separate purchases"];

export function Pricing() {
  const state = useExpansion("pricing", () => expansionServices.commerce.pricing());
  const partnerLearning = useExpansion("pricing:partner-learning", () => partnershipApi.catalog());
  const [annual, setAnnual] = useState(false);
  const person = usePerson();
  const [params] = useSearchParams();
  const requestedFeature = params.get("feature") || "";
  const p = state.data?.pricing;
  const current = person ? state.data?.membership : null;
  const fullAccess = !!person && state.data?.fullAccess === true;
  const tiers = p?.memberships;
  const allowance = (plan: MembershipBenefits) => [
    `${plan.introductions} project bids per ${plan.id === "free" ? "calendar" : "subscription"} month`,
    ...(plan.fluxCredits > 0 ? [`${plan.fluxCredits.toLocaleString()} Flux credits per subscription month`] : []),
    `${plan.storageBytes / 1e9} GB shared storage across Foundry, Alloy, courses and marketplace`,
    plan.paidProducts === null ? "Unlimited active paid marketplace products" : `${plan.paidProducts} active paid marketplace products`,
    `${plan.productCommissionBps / 100}% Foundry platform fee`,
  ];
  return <PageFrame className="pricing-page commerce-pricing-page">
    <BrowseHeader title="Foundry + Alloy memberships" body="Participate for free. Add AI and insights with Plus, or recruiting, management and selling tools with Pro." />
    <DataState loading={state.loading} hasData={!!tiers} error={state.error || (!state.loading && state.data && !tiers ? new Error("Membership pricing is temporarily unavailable. Please retry.") : undefined)} retry={() => void state.refresh()}>
      {p && tiers && <>

        {fullAccess && <p className="info-box">Your account has complimentary full access. <Link to="/workspace/billing?tab=plan">Manage existing billing</Link>.</p>}
        {current && current.tier !== "free" && <p className="info-box">{current.tier === "legacy" ? "Your existing subscription keeps its agreed price and benefits." : `Your ${current.tier.toUpperCase()} membership includes both apps.`} <Link to="/workspace/billing">Manage your membership</Link>. Tier changes keep your current billing interval and begin at the next confirmed renewal.</p>}
        {requestedFeature && p.featureMatrix?.find(row => row.id === requestedFeature) && <p className="info-box">{p.featureMatrix.find(row => row.id === requestedFeature)?.description} <Link to={safeTaskReturn(params.get("returnTo"))}>Return to your task</Link></p>}
        {person && <UsageWarnings />}
        <div className="commerce-pricing-period">
          <div className="billing-toggle" role="group" aria-label="Billing period">
            <button className={!annual ? "selected" : ""} aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
            <button className={annual ? "selected" : ""} aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button>
          </div>
          <p className="muted">{annual ? "Pay once per year. Project Bids and Flux credits are issued monthly." : "Pay monthly. Cancel before your next renewal."}</p>
        </div>
        <div className="commerce-pricing-grid membership-pricing-grid">
          {([tiers.free, tiers.plus, tiers.pro]).map(plan => {
            return <section className={`commerce-plan${plan.id === "plus" ? " featured" : ""}`} key={plan.id}>
              <div className="commerce-plan-title"><h2>{plan.name}</h2></div>
              <div className="commerce-plan-price">{dollars(plan.id === "free" ? plan.monthly : annual ? plan.annual : plan.monthly)}<small>{plan.id === "free" ? "forever" : annual ? "/ year" : "/ month"}</small></div>
              <h3>{plan.purpose}</h3>
              <ul>{allowance(plan).map(feature => <li key={feature}><Check size={17} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
              {plan.id === "free" ? <Link className="button subtle" to={person ? "/workspace" : "/register"}>{person ? "Your workspace" : "Create a free account"}<ArrowRight size={17} /></Link>
                : !fullAccess && current && ["plus", "pro"].includes(current.tier) && current.tier !== plan.id ? <MembershipChangeButton tier={plan.id as "plus" | "pro"} returnTo={safeTaskReturn(params.get("returnTo"))} />
                : fullAccess || current && current.tier !== "free" ? <Link className="button subtle" to="/workspace/billing?tab=plan">Manage Membership<ArrowRight size={17} /></Link>
                : <PurchaseButton kind={annual ? "plus-annual" : "plus-monthly"} targetId={plan.id} title={`Review ${plan.name}`} className={plan.id === "plus" ? "button" : "button subtle"} />}
            </section>;
          })}
        </div>
        {p.featureMatrix?.length ? <section className="commerce-comparison"><h2>Compare Memberships</h2><div className="table-scroll" tabIndex={0} role="region" aria-label="Membership comparison"><table><thead><tr><th scope="col">Included Features</th>{[tiers.free,tiers.plus,tiers.pro].map(plan=><th scope="col" key={plan.id}>{plan.name}</th>)}</tr></thead><tbody>{p.featureMatrix.map(feature=><tr key={feature.id}><th scope="row">{feature.title}</th>{[tiers.free,tiers.plus,tiers.pro].map(plan=><td key={plan.id}>{feature.id === "premium-learning" && plan.id !== "free" && partnerLearning.data && !partnerLearning.data.available ? <span>Not yet available</span> : ["free","plus","pro"].indexOf(plan.id)>=["free","plus","pro"].indexOf(feature.minimum) ? <><Check size={18} aria-hidden="true"/><span className="sr-only">Included</span></> : <span aria-label="Not included">—</span>}</td>)}</tr>)}</tbody></table></div><dl className="commerce-feature-details">{p.featureMatrix.map(feature=><div key={feature.id}><dt>{feature.title}</dt><dd>{(feature.id === "premium-learning" ? partnerLearningCopy(partnerLearning.data) : pricingFeatureCopy[feature.id] || [feature.description]).join(" · ")}</dd></div>)}</dl></section> : null}
        {person && <SellerSavings annual={annual} />}
        <section className="commerce-commercial-copy" id="marketplace-plans">
          <h2>What the allowances cover</h2>
          <p>Only a successful new project or role proposal consumes one project bid. Editing, replies, negotiation and messaging consume no additional project bids. Free allowances reset each calendar month in UTC; paid allowances follow your monthly subscription anniversary, including annual memberships. Unused included project bids and Flux credits do not roll over.</p>
          <p>Storage is one quota for your Foundry, Alloy, course, and marketplace uploads, including retained versions and generated variants. Products you bought and platform-owned files do not count. Free products do not use paid-product capacity.</p>
          <p>After your paid entitlement ends, excess personal uploads have a 30-day grace period. My Files shows the deadline and removal schedule. Select files to keep, download or delete them, or restore capacity. Excess eligible uploads are then deleted oldest first; excess paid listings become inactive. Required buyer deliveries and historical records are preserved.</p>
        </section>
        <section className="commerce-commercial-copy">
          <h2>Platform Fees and Separate Purchases</h2>
          <p>The Foundry platform fee is deducted from each paid product sale for operating the platform and providing its current hosting and delivery services: {tiers.free.productCommissionBps / 100}% on Free, {tiers.plus.productCommissionBps / 100}% on Plus, and {tiers.pro.productCommissionBps / 100}% on Pro. The separate fee on eligible cash work and services remains {p.marketplaceFeeBps / 100}%. Processing costs and applicable taxes are separate and shown at checkout.</p>
          <p>Existing subscriptions keep their legacy terms. Purchased project bid and Flux packs keep their existing balances and nonexpiring terms. Creator products and paid learning are separate purchases unless explicitly included.</p>
          <div className="actions"><Link className="text-link" to="/workspace/billing">Billing and project bids<ArrowRight size={16} /></Link><Link className="text-link" to="/alloy/flux/billing">Flux balance<ArrowRight size={16} /></Link><Link className="text-link" to="/learning">Free learning<ArrowRight size={16} /></Link></div>
        </section>
      </>}
    </DataState>
  </PageFrame>;
}

