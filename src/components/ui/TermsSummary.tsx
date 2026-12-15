import { OpportunitySummary } from "../ProfileFeatures";
import type { CollaborationTerms, Compensation, Opportunity } from "../../domain/models";
import { compensationLabel } from "../../domain/validation";
import { weeklyLabel } from "../../domain/collaboration";

export function TermsSummary({
  compensation,
  terms,
  opportunities = []
}: {
  compensation: Compensation;
  terms: CollaborationTerms;
  opportunities?: Opportunity[];
}) {
  const c = compensation;
  return (
    <div className="terms-summary">
      <h3>{compensationLabel(c)}</h3>
      <div className="tags">
        <span>{c.kinds.includes("cash") ? "Guaranteed Cash Included" : "No Guaranteed Cash"}</span>
        {c.negotiable && <span>Stated terms negotiable</span>}
      </div>
      <dl>
        {c.kinds.includes("cash") && (
          <>
            <dt>Cash Schedule</dt>
            <dd>{c.paymentSchedule}</dd>
          </>
        )}
        {c.kinds.includes("revenue share") && (
          <>
            <dt>Revenue Basis</dt>
            <dd>{c.revenueBasis}</dd>
            <dt>Deductions</dt>
            <dd>{c.revenueDeductions}</dd>
            <dt>Share Duration</dt>
            <dd>{c.revenueDuration}</dd>
          </>
        )}
        {c.kinds.includes("profit share") && (
          <>
            <dt>Profit Expense Basis</dt>
            <dd>{c.profitExpenses}</dd>
          </>
        )}
        {c.kinds.includes("equity") && (
          <>
            <dt>Proposed Vesting</dt>
            <dd>{c.vesting}</dd>
          </>
        )}
        {c.kinds.includes("deferred cash") && (
          <>
            <dt>Conditional Payment</dt>
            <dd>{c.deferredTrigger}</dd>
          </>
        )}
        {c.kinds.includes("skill exchange") && (
          <>
            <dt>Your Scope</dt>
            <dd>{c.exchangeScope}</dd>
            <dt>In Return</dt>
            <dd>{c.reciprocalObligations}</dd>
          </>
        )}
        {c.kinds.includes("unpaid") && (
          <>
            <dt>Unpaid Contribution & Credit</dt>
            <dd>{c.unpaidCredit}</dd>
          </>
        )}
        <dt>Commitment</dt>
        <dd>
          {weeklyLabel(terms)} · {terms.duration}
        </dd>
        <dt>Deliverables</dt>
        <dd>{terms.deliverables}</dd>
        <dt>Review Process</dt>
        <dd>{terms.review}</dd>
      </dl>
      <div className="terms-principles">
        <h4>Ownership, Credit &amp; Departure</h4>
        <dl>
          {(["ownership", "portfolioUse", "credit", "access", "departure"] as const)
            .filter(k => Boolean(terms[k]))
            .map(k => (
              <div key={k}>
                <dt>
                  {k === "portfolioUse" ? "Portfolio Use" : k.charAt(0).toUpperCase() + k.slice(1)}
                </dt>
                <dd>{terms[k]}</dd>
              </div>
            ))}
        </dl>
      </div>
      <OpportunitySummary items={opportunities} />
    </div>
  );
}
