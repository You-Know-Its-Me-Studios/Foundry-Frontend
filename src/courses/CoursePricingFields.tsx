import { Link } from "react-router-dom";
import { Field } from "../components/ui";
import { MoneyInput } from "../components/ExpansionUI";
import type { Course } from "../domain/courses";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";
export function CoursePricingFields({ data, change, options, error, course }: EditorFields & { course: Course }) {
  const license = options.reuse.find(item => item.id === data.reuse);
  return <div className="form-stack"><h2>Pricing &amp; Permissions</h2>
    <div className="form-grid"><div data-course-path="pricing.mode"><Field label="Course Access" error={error("pricing.mode")}><select disabled={!!course.firstPublishedAt} value={data.pricing.mode} onChange={event => change(current => ({ ...current, pricing: { ...current.pricing, mode: event.target.value as "free" | "paid", amount: event.target.value === "free" ? 0 : current.pricing.amount } }))}><option value="free">Free</option><option value="paid">One-Time Purchase</option></select></Field></div>
      {data.pricing.mode === "paid" && <div data-course-path="pricing.amount"><Field label="Regular Price (USD)" error={error("pricing.amount")}><MoneyInput disabled={!!course.firstPublishedAt} value={{ amount: data.pricing.amount, currency: "usd" }} onChange={value => change(current => ({ ...current, pricing: { ...current.pricing, amount: value.amount } }))} /></Field></div>}
    </div>
    {data.pricing.mode === "paid" && <p className="small muted">For a seller-backed paid Course, <Link className="text-link" to="/workspace/billing#creator-payments">review Creator Payments in Billing &amp; Introductions</Link> before publication. The server checks current eligibility and payment readiness; valid no-charge access follows its own requirements.</p>}
    <div data-course-path="reuse"><Field label="Supplied Code and Asset Reuse" error={error("reuse")}><select value={data.reuse} onChange={event => change(current => ({ ...current, reuse: event.target.value as typeof current.reuse }))}>{options.reuse.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}</select></Field></div>
    {license && <section className="course-license"><h3>{license.title}</h3><p>{license.text}</p></section>}
    <TextField label="Required Attribution (If Applicable)" path="attribution" value={data.attribution} area change={attribution => change(current => ({ ...current, attribution }))} error={error("attribution")} />
    <CheckField required label="I have the rights to distribute all included media, code, projects and files." path="rightsAttested" checked={data.rightsAttested} change={rightsAttested => change(current => ({ ...current, rightsAttested }))} error={error("rightsAttested")} />
  </div>;
}
