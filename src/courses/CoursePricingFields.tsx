import { Link } from "react-router-dom";
import { Field } from "../components/ui";
import { MoneyInput } from "../components/ExpansionUI";
import type { Course } from "../domain/courses";
import { TextField, type EditorFields } from "./CourseEditorFields";
export function CoursePricingFields({ data, change, options, error, course }: EditorFields & { course: Course }) {
  const license = options.reuse.find(item => item.id === data.reuse);
  return <div className="course-pricing-form form-stack"><header className="course-area-heading"><div><h2>Pricing &amp; Access</h2><p>Choose course access and how learners may reuse the supplied materials. Saving changes does not publish them or change the version learners currently see.</p></div></header>
    <section className="course-authoring-section form-stack"><h3>Course Access</h3>
    <div className="form-grid"><div data-course-path="pricing.mode"><Field required label="Course Access" error={error("pricing.mode")}><select required disabled={!!course.firstPublishedAt} value={data.pricing.mode} onChange={event => change(current => ({ ...current, pricing: { ...current.pricing, mode: event.target.value as "free" | "paid", amount: event.target.value === "free" ? 0 : current.pricing.amount } }))}><option value="free">Free</option><option value="paid">One-Time Purchase</option></select></Field></div>
      {data.pricing.mode === "paid" && <div data-course-path="pricing.amount"><Field required label="Regular Price (USD)" error={error("pricing.amount")}><MoneyInput required disabled={!!course.firstPublishedAt} value={{ amount: data.pricing.amount, currency: "usd" }} onChange={value => change(current => ({ ...current, pricing: { ...current.pricing, amount: value.amount } }))} /></Field></div>}
    </div>
    <p className="small muted">{data.pricing.mode === "free" ? "Published free courses appear in Learning and let eligible learners enroll without a purchase." : "Published paid courses show their price in Learning and use the purchase flow to grant learner access."}</p>
    {course.firstPublishedAt && <p className="small muted">The access type and regular price are fixed after first publication. Manage temporary sales from Course Management.</p>}
    {data.pricing.mode === "paid" && <p className="small muted">Check your <Link className="text-link" to="/workspace/billing#creator-payments">Creator Payments setup</Link> before publishing a paid course.</p>}
    </section>
    <section className="course-authoring-section form-stack"><h3>Material Permissions</h3>
    <div data-course-path="reuse"><Field required label="Supplied Code and Asset Reuse" error={error("reuse")}><select required value={data.reuse} onChange={event => change(current => ({ ...current, reuse: event.target.value as typeof current.reuse }))}>{options.reuse.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}</select></Field></div>
    {license && <section className="course-license"><h3>{license.title}</h3><p>{license.text}</p></section>}
    <TextField label="Required Attribution (If Applicable)" path="attribution" value={data.attribution} area change={attribution => change(current => ({ ...current, attribution }))} error={error("attribution")} />
    </section>
  </div>;
}
