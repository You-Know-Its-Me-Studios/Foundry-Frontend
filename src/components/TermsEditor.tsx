import { useState } from "react";
import { WeeklyEditor } from "./CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { COMPENSATION_KINDS } from "../domain/validation";
import type { CollaborationTerms, Compensation } from "../domain/models";
import { Field } from "./ui";
export function CompensationEditor({
  value,
  onChange,
}: {
  value: Compensation;
  onChange: (value: Compensation) => void;
}) {
  const c = value;
  const set = (key: keyof Compensation, v: unknown) =>
    onChange({ ...c, [key]: v });
  const text = (key: keyof Compensation, label: string, hint?: string) => (
    <Field label={label} required hint={hint}>
      <input
        value={String(c[key] ?? "")}
        onChange={(e) => set(key, e.target.value)}
        required
      />
    </Field>
  );
  const num = (key: keyof Compensation, label: string, max?: number) => (
    <Field label={label} required>
      <input
        type="number"
        step="0.01"
        value={c[key] === undefined ? "" : Number(c[key])}
        max={max}
        onChange={(e) =>
          set(key, e.target.value === "" ? undefined : Number(e.target.value))
        }
        required
      />
    </Field>
  );
  return (
    <div className="compensation-editor">
      <fieldset>
        <legend>
          Compensation Categories <span className="required">*</span>
        </legend>
        <p className="small muted">Unpaid must stand alone.</p>
        <div className="option-grid">
          {COMPENSATION_KINDS.map((k) => (
            <label
              className={`choice-chip ${c.kinds.includes(k) ? "selected" : ""}`}
              key={enumLabel(k)}
            >
              <input
                type="checkbox"
                checked={c.kinds.includes(k)}
                onChange={(e) =>
                  onChange({
                    ...c,
                    kinds: e.target.checked
                      ? [...c.kinds, k]
                      : c.kinds.filter((x) => x !== k),
                  })
                }
              />
              {enumLabel(k)}
            </label>
          ))}
        </div>
      </fieldset>
      {(c.kinds.includes("cash") || c.kinds.includes("deferred cash")) && (
        <Field label="Currency" required>
          <select
            value={c.currency}
            onChange={(e) => set("currency", e.target.value)}
          >
            {["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR"].map((x) => (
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
          <Field label="Rate Basis" required>
            <select
              value={c.cashBasis || ""}
              onChange={(e) => set("cashBasis", e.target.value)}
              required
            >
              <option value="">Choose a Rate Basis</option>
              {[
                "hourly",
                "fixed fee",
                "milestone",
                "retainer",
                "salary",
                "task bounty",
              ].map((x) => (
                <option value={x} key={x}>
                  {enumLabel(x)}
                </option>
              ))}
            </select>
          </Field>
          {text(
            "paymentSchedule",
            "Payment schedule",
            "State when invoices or milestones are paid.",
          )}
        </section>
      )}
      {c.kinds.includes("revenue share") && (
        <section className="form-subsection">
          <h4>Contingent Revenue Share</h4>
          {num("revenuePercent", "Revenue percentage", 100)}
          {text("revenueBasis", "Revenue calculation basis")}
          {text(
            "revenueDeductions",
            "Allowed deductions",
            "Write “None” if there are no deductions.",
          )}
          {text("revenueDuration", "Share duration")}
        </section>
      )}
      {c.kinds.includes("profit share") && (
        <section className="form-subsection">
          <h4>Contingent Profit Share</h4>
          {num("profitPercent", "Profit percentage", 100)}
          {text(
            "profitExpenses",
            "Defined expense basis",
            "Specify the expenses deducted before calculating the share.",
          )}
        </section>
      )}
      {c.kinds.includes("equity") && (
        <section className="form-subsection">
          <h4>Proposed Equity</h4>
          {num("equityPercent", "Equity percentage", 100)}
          {text(
            "vesting",
            "Proposed vesting conditions",
            "State duration, cliff, conditions and any formation dependency.",
          )}
        </section>
      )}
      {c.kinds.includes("deferred cash") && (
        <section className="form-subsection">
          <h4>Conditional Cash</h4>
          {num("deferredAmount", "Deferred amount")}
          {text(
            "deferredTrigger",
            "Payment date or triggering condition",
            "State whether payment depends on funding, release or another event.",
          )}
        </section>
      )}
      {c.kinds.includes("skill exchange") && (
        <section className="form-subsection">
          <h4>Reciprocal Work</h4>
          {text("exchangeScope", "Contribution scope")}
          {text("reciprocalObligations", "Reciprocal obligations")}
        </section>
      )}
      {c.kinds.includes("unpaid") && (
        <section className="form-subsection">
          <h4>Unpaid Collaboration</h4>
          <p className="small muted">
            No cash, share or equity is included in this category.
          </p>
          {text("unpaidCredit", "Proposed credit and portfolio permission")}
        </section>
      )}
      <label className="check-row">
        <input
          type="checkbox"
          checked={c.negotiable}
          onChange={(e) => set("negotiable", e.target.checked)}
        />
        <span>Negotiable</span>
      </label>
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
  onOverrideChange,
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
          <div className="form-row">
            <WeeklyEditor
              value={weeklyOf(value)}
              onChange={(weeklyCommitment) =>
                onChange({
                  ...value,
                  weeklyCommitment,
                  hours: weeklyCommitment.max ?? 0,
                })
              }
            />
            <Field label="Expected Duration" required>
              <input
                value={value.duration}
                onChange={(e) => set("duration", e.target.value)}
                required
                placeholder="e.g. 6 weeks"
              />
            </Field>
          </div>
          <Field label="Deliverables" required>
            <textarea
              rows={3}
              value={value.deliverables}
              onChange={(e) => set("deliverables", e.target.value)}
              required
            />
          </Field>
          <Field label="Review Process" required>
            <textarea
              rows={2}
              value={value.review}
              onChange={(e) => set("review", e.target.value)}
              required
            />
          </Field>
        </>
      )}
      {full && ownershipDefaults && (
        <label className="check-row">
          <input
            type="checkbox"
            checked={overrides}
            onChange={(e) => {
              setOverrides(e.target.checked);
              onOverrideChange?.(e.target.checked);
              if (!e.target.checked)
                onChange({
                  ...value,
                  ...Object.fromEntries(
                    [
                      "ownership",
                      "portfolioUse",
                      "credit",
                      "access",
                      "departure",
                    ].map((k) => [
                      k,
                      ownershipDefaults[k as keyof CollaborationTerms],
                    ]),
                  ),
                });
            }}
          />
          <span>Use Different Ownership & Access Terms for This Role</span>
        </label>
      )}
      {full && overrides && (
        <details
          className="terms-editor-details"
          open={principlesOnly || undefined}
        >
          <summary>Contribution Ownership, Credit, Access & Departure</summary>
          {(
            [
              ["ownership", "Contribution ownership"],
              ["portfolioUse", "Permitted portfolio use"],
              ["credit", "Credit"],
              ["access", "Access to project materials"],
              ["departure", "When someone leaves"],
            ] as const
          ).map(([k, label]) => (
            <Field key={k} label={label} required>
              <textarea
                rows={3}
                value={value[k]}
                onChange={(e) => set(k, e.target.value)}
                required
              />
            </Field>
          ))}
        </details>
      )}
    </div>
  );
}
