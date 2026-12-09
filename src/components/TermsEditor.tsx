import { useState } from "react";
import { WeeklyEditor } from "./CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { COMPENSATION_KINDS } from "../domain/validation";
import type { CollaborationTerms, Compensation, CompensationKind } from "../domain/models";
import { Field } from "./ui";

export function CompensationEditor({
  value,
  onChange
}: {
  value: Compensation;
  onChange: (value: Compensation) => void;
}) {
  const c = value;
  const set = (key: keyof Compensation, v: unknown) => onChange({ ...c, [key]: v });
  const primaryKind = c.kinds[0] || "";
  const text = (key: keyof Compensation, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input value={String(c[key] ?? "")} onChange={e => set(key, e.target.value)} />
    </Field>
  );
  const num = (key: keyof Compensation, label: string, max?: number) => (
    <Field label={label}>
      <input
        type="number"
        step="0.01"
        value={c[key] === undefined ? "" : Number(c[key])}
        max={max}
        onChange={e => set(key, e.target.value === "" ? undefined : Number(e.target.value))}
      />
    </Field>
  );
  return (
    <div className="compensation-editor">
      <div className="form-row">
        <Field label="Compensation Type" required>
          <select
            value={primaryKind}
            required
            onChange={e => {
              const next = e.target.value as CompensationKind | "";
              if (!next) {
                onChange({ ...c, kinds: [] });
                return;
              }
              if (next === "unpaid") {
                onChange({ ...c, kinds: ["unpaid"] });
                return;
              }
              const others = c.kinds.filter(k => k !== "unpaid" && k !== next);
              onChange({ ...c, kinds: [next, ...others] });
            }}
          >
            <option value="">Choose compensation type</option>
            {COMPENSATION_KINDS.map(k => (
              <option value={k} key={k}>
                {enumLabel(k)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Compensation Terms (1 Line)"
          required
          hint="State the rate, split, or credit clearly (e.g., $60/hr paid biweekly, 15% net rev-share, or hobby credit)."
        >
          <input
            value={c.summary ?? ""}
            maxLength={240}
            required
            placeholder="e.g., $50/hr paid biweekly, or 15% net revenue share"
            onChange={e => set("summary", e.target.value)}
          />
        </Field>
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={c.negotiable}
          onChange={e => set("negotiable", e.target.checked)}
        />
        <span>Negotiable</span>
      </label>
      <details className="terms-editor-details">
        <summary>Optional Structured Compensation Breakdown</summary>
        <div className="form-stack" style={{ marginTop: 10 }}>
          <fieldset>
            <legend>Additional Compensation Categories</legend>
            <p className="small muted">Unpaid cannot be combined with other categories.</p>
            <div className="option-grid">
              {[...COMPENSATION_KINDS]
                .sort((a, b) =>
                  enumLabel(a).localeCompare(enumLabel(b), undefined, {
                    sensitivity: "base",
                    numeric: true
                  })
                )
                .map(k => (
                  <label
                    className={`choice-chip ${c.kinds.includes(k) ? "selected" : ""}`}
                    key={enumLabel(k)}
                  >
                    <input
                      type="checkbox"
                      checked={c.kinds.includes(k)}
                      onChange={e =>
                        onChange({
                          ...c,
                          kinds: e.target.checked
                            ? k === "unpaid"
                              ? ["unpaid"]
                              : [...c.kinds.filter(x => x !== "unpaid"), k]
                            : c.kinds.filter(x => x !== k)
                        })
                      }
                    />
                    {enumLabel(k)}
                  </label>
                ))}
            </div>
          </fieldset>
          {(c.kinds.includes("cash") || c.kinds.includes("deferred cash")) && (
            <Field label="Currency">
              <select value={c.currency} onChange={e => set("currency", e.target.value)}>
                {["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR"].map(x => (
                  <option value={x} key={x}>
                    {enumLabel(x)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {c.kinds.includes("cash") && (
            <section className="form-subsection">
              <h4>Guaranteed Cash</h4>
              <div className="form-row">
                {num("cashMin", "Minimum cash amount")}
                {num("cashMax", "Maximum cash amount")}
              </div>
              <Field label="Rate Basis">
                <select
                  value={c.cashBasis || ""}
                  onChange={e => set("cashBasis", e.target.value)}
                >
                  <option value="">Choose a Rate Basis</option>
                  {["hourly", "fixed fee", "milestone", "retainer", "salary", "task bounty"].map(
                    x => (
                      <option value={x} key={x}>
                        {enumLabel(x)}
                      </option>
                    )
                  )}
                </select>
              </Field>
              {text("paymentSchedule", "Payment schedule")}
            </section>
          )}
          {c.kinds.includes("revenue share") && (
            <section className="form-subsection">
              <h4>Revenue Share</h4>
              {num("revenuePercent", "Revenue percentage", 100)}
              {text("revenueBasis", "Revenue calculation basis")}
              {text("revenueDeductions", "Allowed deductions")}
              {text("revenueDuration", "Share duration")}
            </section>
          )}
          {c.kinds.includes("profit share") && (
            <section className="form-subsection">
              <h4>Profit Share</h4>
              {num("profitPercent", "Profit percentage", 100)}
              {text("profitExpenses", "Defined expense basis")}
            </section>
          )}
          {c.kinds.includes("equity") && (
            <section className="form-subsection">
              <h4>Equity</h4>
              {num("equityPercent", "Equity percentage", 100)}
              {text("vesting", "Proposed vesting conditions")}
            </section>
          )}
          {c.kinds.includes("deferred cash") && (
            <section className="form-subsection">
              <h4>Deferred Cash</h4>
              {num("deferredAmount", "Deferred amount")}
              {text("deferredTrigger", "Payment date or triggering condition")}
            </section>
          )}
          {c.kinds.includes("skill exchange") && (
            <section className="form-subsection">
              <h4>Skill Exchange</h4>
              {text("exchangeScope", "Contribution scope")}
              {text("reciprocalObligations", "Reciprocal obligations")}
            </section>
          )}
          {c.kinds.includes("unpaid") && (
            <section className="form-subsection">
              <h4>Unpaid Collaboration</h4>
              {text("unpaidCredit", "Proposed credit and portfolio permission")}
            </section>
          )}
        </div>
      </details>
    </div>
  );
}

export function TermsEditor({
  value,
  onChange,
  full = true,
  principlesOnly = false,
  ownershipDefaults,
  ownershipOverride,
  onOverrideChange
}: {
  value: CollaborationTerms;
  onChange: (value: CollaborationTerms) => void;
  full?: boolean;
  principlesOnly?: boolean;
  ownershipDefaults?: CollaborationTerms;
  ownershipOverride?: boolean;
  onOverrideChange?: (value: boolean) => void;
}) {
  const [overrides, setOverrides] = useState(() => ownershipOverride !== false);
  const set = (key: keyof CollaborationTerms, v: string | number) =>
    onChange({ ...value, [key]: v });
  return (
    <div className="terms-editor">
      {!principlesOnly && (
        <>
          <WeeklyEditor
            value={weeklyOf(value)}
            onChange={weeklyCommitment =>
              onChange({
                ...value,
                weeklyCommitment,
                hours: weeklyCommitment.max ?? 0
              })
            }
          />
          {full && (
            <>
              <Field label="Expected Duration">
                <input
                  value={value.duration}
                  onChange={e => set("duration", e.target.value)}
                  placeholder="e.g. 6 weeks"
                />
              </Field>
              <Field label="Deliverables">
                <textarea
                  rows={3}
                  value={value.deliverables}
                  onChange={e => set("deliverables", e.target.value)}
                />
              </Field>
              <Field label="Review Process">
                <textarea
                  rows={2}
                  value={value.review}
                  onChange={e => set("review", e.target.value)}
                />
              </Field>
            </>
          )}
        </>
      )}
      {full && ownershipDefaults && (
        <label className="check-row">
          <input
            type="checkbox"
            checked={overrides}
            onChange={e => {
              setOverrides(e.target.checked);
              onOverrideChange?.(e.target.checked);
              if (!e.target.checked)
                onChange({
                  ...value,
                  ...Object.fromEntries(
                    ["ownership", "portfolioUse", "credit", "access", "departure"].map(k => [
                      k,
                      ownershipDefaults[k as keyof CollaborationTerms]
                    ])
                  )
                });
            }}
          />
          <span>Use Different Ownership &amp; Access Terms for This Role</span>
        </label>
      )}
      {full && overrides && (
        <details className="terms-editor-details" open={principlesOnly || undefined}>
          <summary>Contribution Ownership, Credit, Access &amp; Departure (Quiet Defaults)</summary>
          {(
            [
              ["ownership", "Contribution ownership"],
              ["portfolioUse", "Permitted portfolio use"],
              ["credit", "Credit"],
              ["access", "Access to project materials"],
              ["departure", "When someone leaves"]
            ] as const
          ).map(([k, label]) => (
            <Field key={k} label={label}>
              <textarea rows={3} value={value[k]} onChange={e => set(k, e.target.value)} />
            </Field>
          ))}
        </details>
      )}
    </div>
  );
}
