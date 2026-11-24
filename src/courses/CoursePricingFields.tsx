import { Link } from "../components/ApplicationNavigation";
import { Field } from "../components/ui";
import { MoneyInput } from "../components/ExpansionUI";
import { expansionServices, useExpansion } from "../app/expansion";
import type { Course } from "../domain/courses";
import type { EditorFields } from "./CourseEditorFields";

export function CoursePricingFields({
  data,
  change,
  options,
  error,
  course
}: EditorFields & { course: Course }) {
  const license = options.reuse.find(item => item.id === data.reuse);
  const paid = data.pricing.mode === "paid";
  const feeBps = useExpansion("pricing", () => expansionServices.commerce.pricing(), {
    enabled: paid
  }).data?.membership?.platformFeeBps;
  return (
    <section className="course-publish-access" aria-labelledby="course-access-heading">
      <h2 id="course-access-heading">Pricing, License &amp; Confirmations</h2>
      <p className="muted">
        {course.state === "published"
          ? "The published version is visible in Learning. These draft edits are visible only to you."
          : "This draft is private. Publishing makes its course page visible in Learning."}
      </p>
      <div className="course-access-fields">
        <div data-course-path="pricing.mode" className="course-access-cards" role="radiogroup" aria-label="Learner Access">
          {(
            [
              ["free", "Free Course", "Anyone can enroll. No payout setup."],
              ["paid", "Paid Course", "A one-time purchase. Needs verified payouts."]
            ] as const
          ).map(([mode, label, hint]) => (
            <label key={mode} className="course-access-card" data-selected={data.pricing.mode === mode}>
              <input
                type="radio"
                name="course-access"
                checked={data.pricing.mode === mode}
                disabled={!!course.firstPublishedAt}
                onChange={() =>
                  change(current => ({
                    ...current,
                    pricing: {
                      ...current.pricing,
                      mode,
                      amount: mode === "free" ? 0 : current.pricing.amount
                    }
                  }))
                }
              />
              <strong>{label}</strong>
              <span>{hint}</span>
            </label>
          ))}
          {error("pricing.mode") && <small className="field-error">{error("pricing.mode")}</small>}
        </div>
        {paid && (
          <div data-course-path="pricing.amount">
            <Field required label="Price (USD)" error={error("pricing.amount")}>
              <MoneyInput
                required
                disabled={!!course.firstPublishedAt}
                value={{ amount: data.pricing.amount, currency: "usd" }}
                onChange={value =>
                  change(current => ({
                    ...current,
                    pricing: { ...current.pricing, amount: value.amount }
                  }))
                }
              />
            </Field>
          </div>
        )}
      </div>
      <p className="small muted">
        {paid ? (
          <>
            Learners purchase access before opening the course.
            {feeBps !== undefined &&
              ` Your current membership's ${feeBps / 100}% Foundry platform fee is deducted from each sale; payment processing and applicable taxes are separate.`}{" "}
            <Link className="text-link" to="/workspace/billing?tab=creator">
              Creator Payments setup
            </Link>
          </>
        ) : (
          "Eligible learners can enroll without a purchase."
        )}
        {course.firstPublishedAt &&
          " Access type and regular price are fixed after first publication."}
      </p>
      <div data-course-path="reuse">
        <Field required label="Permissions for Supplied Code & Assets" error={error("reuse")}>
          <select
            aria-required="true"
            value={data.reuse}
            onChange={event =>
              change(current => ({ ...current, reuse: event.target.value as typeof current.reuse }))
            }
          >
            {options.reuse.map(option => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {license && (
        <details className="course-permissions-summary">
          <summary>View License Terms</summary>
          <p className="small muted preserve-lines">{license.text}</p>
        </details>
      )}
      <div data-course-path="attribution">
        <Field
          label="Attribution (Optional)"
          error={error("attribution")}
          hint="Credit to include when reusing the supplied materials."
        >
          <textarea
            rows={2}
            value={data.attribution}
            onChange={event => change(current => ({ ...current, attribution: event.target.value }))}
          />
        </Field>
      </div>
    </section>
  );
}
