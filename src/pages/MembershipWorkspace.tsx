import "./foundry-workspace.css";
import { lazy, Suspense, useState } from "react";
import { useExpansion } from "../app/expansion";
import { dollars } from "../components/ExpansionUI";
import { PageHead } from "../components/ui";
import { tool } from "../components/MembershipTools";
import { PageLoader } from "../components/loading/Loaders";
import "../foundry-commerce.css";

type SavingsReport = {
  productSales: number;
  note: string;
  comparisons: {
    tier: string;
    name?: string;
    feeReduction: number;
    additionalSubscription: number;
    difference: number;
    saves: boolean;
    fullCharge: number;
    annual: boolean;
  }[];
};

const CreatorInsights = lazy(() =>
  import("../creator-insights/CreatorInsights").then(module => ({
    default: module.CreatorAnalytics
  }))
);

export function MembershipAnalytics() {
  // Creator Insights places its Refresh and Export actions in this heading.
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  return (
    <div className="analytics-page">
      <PageHead
        variant="operational"
        title="Analytics"
        actions={<div className="actions" ref={setActions} />}
      />
      <Suspense fallback={<PageLoader label="Loading creator insights…" />}>
        <CreatorInsights actionsTarget={actions} />
      </Suspense>
    </div>
  );
}

export function SellerSavings({ annual }: { annual: boolean }) {
  const state = useExpansion(`seller-savings:${annual}`, () =>
    tool<SavingsReport>(`/savings?annual=${annual}`)
  );
  if (!state.data || !state.data.productSales) return null;
  return (
    <section className="commerce-commercial-copy">
      <h2>Your platform fee comparison</h2>
      <p>Last 30 days: {dollars(state.data.productSales)} in paid product sales.</p>
      {state.data.comparisons.map(row => (
        <p key={row.tier}>
          {row.name || row.tier.toUpperCase()}: {dollars(row.feeReduction)} less in platform fees on that sales
          volume, minus {dollars(row.additionalSubscription)} additional monthly-equivalent
          membership cost.{" "}
          {row.saves
            ? `Potential net saving: ${dollars(row.difference)}.`
            : "This sales volume does not cover the additional membership cost."}{" "}
          {row.annual
            ? `Annual charge: ${dollars(row.fullCharge)}, paid once.`
            : `Monthly charge: ${dollars(row.fullCharge)}.`}
        </p>
      ))}
      <p className="small muted">{state.data.note}</p>
    </section>
  );
}
