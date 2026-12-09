import { OwnerResponsiveness } from "../member-tools/RecruitmentTools";
import { OwnerReliability } from "../member-tools/Reliability";
import { OverlapBar } from "../components/OverlapBar";
import { SuggestedPrep } from "../courses/SuggestedPrep";
import { RoleTrialSummary } from "../components/ScopedTrial";
import { SaveOpportunity } from "../member-tools/Organizer";
import { useRecruitment } from "../components/useRecruitment";
import { PageFrame } from "../components/PageFrame";
import "./foundry-details.css";
import { ScopedData } from "../app/data";
import { PassageLinks } from "../components/PassageLinks";
import { ShareRoleButton } from "../components/share-card/ShareCard";
import { InterestAction } from "../components/Interest";
import { RolePlanPanel, FitPanel, ProjectBidCost } from "../components/CollaborationExtras";
import { weeklyLabel, weeklySummary, roleDisciplines as displayedRoleDisciplines } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { useRef, useState, type FormEvent } from "react";
import { useBeforeUnload, useBlocker, useLocation, useParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import type { Project, Role } from "../domain/models";
import { compensationLabel } from "../domain/validation";
import { Badge, ErrorBox, Field, Modal, ProjectMedia, Tags } from "../components/ui";
import { TermsSummary } from "../components/ui/TermsSummary";
import { RecruitmentHistory } from "./RecruitmentHistory";

export function RoleDetail() {
  const { projectId, roleId } = useParams();
  const { data } = useApp();
  const r = data.roles.find(r => r.id === roleId && r.projectId === projectId);
  const p = data.projects.find(p => p.id === projectId);
  if (!r || !p) return <RecruitmentHistory projectId={projectId} roleId={roleId} />;
  return <RoleDetailBody project={p} role={r} />;
}

function RoleDetailBody({ project: p, role: r }: { project: Project; role: Role }) {
  const person = usePerson();
  const owner = useApp().data.profiles.find(profile => profile.id === p.ownerId);
  const recruitment = useRecruitment(p, r);
  const available = recruitment.apply;
  return (
    <PageFrame className="role-detail detail-page">
      <Link className="back-link" to={`/projects/${p.id}#roles`}>
        <ArrowLeft size={16} aria-hidden="true" />
        {p.name} / Roles
      </Link>
      <PassageLinks>
        <header className="role-identity">
          <div className="tags">
            {displayedRoleDisciplines(r).map(d => (
              <Badge key={d}>{enumLabel(d)}</Badge>
            ))}
            <Badge>{enumLabel(r.relationship)}</Badge>
            <Badge tone={available ? "active" : "neutral"}>{recruitment.label}</Badge>
          </div>
          <h1>{r.title}</h1>
          <p className="lede">
            {p.name} · {p.tagline}
          </p>
          <p className="role-proposition">{r.description}</p>
          <p className="role-decision-facts">
            {compensationLabel(r.compensation) || "Compensation unspecified"} ·{" "}
            {weeklyLabel(r.terms) || "Commitment unspecified"}
            {r.terms.duration ? ` · ${r.terms.duration}` : ""}
          </p>
          <div className="actions">
            <ShareRoleButton
              project={p}
              role={r}
              status={recruitment.label}
              tags={[
                ...displayedRoleDisciplines(r).map(d => enumLabel(d)),
                enumLabel(r.relationship)
              ]}
              facts={`${weeklyLabel(r.terms)} · ${compensationLabel(r.compensation)}`}
            />
          </div>
        </header>
        <div className="two-column">
          <div className="role-brief">
            <section className="detail-section role-responsibilities">
              <h2>What You’d Be Responsible For</h2>
              <p>{r.responsibilities}</p>
              <Tags items={r.skills} />
            </section>
            <RolePlanPanel projectId={p.id} roleId={r.id} />
            <OverlapBar
              mode="role"
              otherLabel="the project owner"
              otherId={p.ownerId}
              other={{
                window: owner?.workingWindow,
                weekly: r.terms,
                compensation: r.compensation.kinds
              }}
            />
            <SuggestedPrep ids={r.suggestedPrepIds} />
            <FitPanel roleId={r.id} personId={person?.id} />
            <section className="detail-section">
              <p className="eyebrow">Compensation & Expectations</p>
              <TermsSummary
                compensation={r.compensation}
                terms={r.terms}
                opportunities={r.opportunities}
              />
            </section>
            <RoleTrialSummary trial={r.trial} />
            <section className="detail-section">
              <h2>The Recruitment Process</h2>
              <ol className="process-list">
                <li>The owner reviews your relevant examples and working availability.</li>
                <li>
                  {r.trial
                    ? "The owner may offer this role's Scoped Trial first. Its work, hours and compensation are stated above."
                    : "You can discuss the scope in chat first. Any trial must list its own tasks and pay."}
                </li>
                <li>
                  If it's a fit, you'll get a written offer. Accept the latest version to join the
                  team.
                </li>
              </ol>
            </section>
            {recruitment.state === "bid" && (
              <section id="application" className="detail-section role-application-section">
                <h2>Your Application</h2>
                <ApplicationForm role={r} />
              </section>
            )}
          </div>
          <div className="role-aside">
            <aside
              className="application-panel"
              id={recruitment.state === "bid" ? "application-summary" : "application"}
            >
              <SaveOpportunity key={`${p.id}:${r.id}`} projectId={p.id} roleId={r.id} />
              <OwnerResponsiveness ownerId={p.ownerId} />
              <OwnerReliability ownerId={p.ownerId} />
              <h2>
                {recruitment.state === "bid" ? "Submit a Project Application" : recruitment.action}
              </h2>
              {p.demo && (
                <p className="small muted">
                  {
                    "Example project. Whether you can apply depends on this role's status and your account permissions."
                  }
                </p>
              )}
              {recruitment.state === "bid" ? (
                <a className="button full" href="#application">
                  Apply for role
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              ) : (
                <>
                  <p>{recruitment.reason}</p>
                  {recruitment.state === "interest" ? (
                    <InterestAction project={p} />
                  ) : (
                    recruitment.href && (
                      <Link className="button full" to={recruitment.href}>
                        {recruitment.action}
                        <ArrowRight size={18} />
                      </Link>
                    )
                  )}
                </>
              )}
            </aside>
            <section className="role-project-card" aria-labelledby="role-project-title">
              <h3 id="role-project-title">About the Project</h3>
              <ProjectMedia project={p} />
              {p.tagline && <p>{p.tagline}</p>}
              <Link className="text-link" to={`/projects/${p.id}`}>
                View project <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          </div>
        </div>
      </PassageLinks>
    </PageFrame>
  );
}

function ApplicationForm({ role }: { role: Role }) {
  return (
    <ScopedData scope="profile-edit" query={{ collection: "profile" }} wait>
      <ApplicationFields role={role} />
    </ScopedData>
  );
}
function ApplicationFields({ role }: { role: Role }) {
  const person = usePerson()!;
  const { services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const location = useLocation();
  const [message, setMessage] = useState("");
  const defaultAvailability = [weeklySummary(person), person.workingHours?.trim()]
    .filter(Boolean)
    .join(". ");
  const initialAvailability = useRef(defaultAvailability);
  const [availability, setAvailability] = useState(initialAvailability.current);
  const [portfolioIds, setPortfolioIds] = useState<string[]>(
    person.portfolio.slice(0, 1).map(p => p.id)
  );
  const initialPortfolioIds = useRef(portfolioIds);
  const submitted = useRef(false);
  const dirty =
    !!message ||
    availability !== initialAvailability.current ||
    JSON.stringify(portfolioIds) !== JSON.stringify(initialPortfolioIds.current);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !submitted.current && dirty && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(event => {
    if (dirty && !submitted.current) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  return (
    <>
      {blocker.state === "blocked" && (
        <Modal title="Leave Your Unsent Application?" onClose={() => blocker.reset()}>
          <p>
            Your application has not been submitted. Leaving this page discards the text you
            entered.
          </p>
          <div className="actions">
            <button className="button subtle" type="button" onClick={() => blocker.reset()}>
              Keep Writing
            </button>
            <button className="button danger" type="button" onClick={() => blocker.proceed()}>
              Leave Without Submitting
            </button>
          </div>
        </Modal>
      )}
      <form
        className="form-stack"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void task.run(async () => {
            const a = await services.recruitment.apply({
              roleId: role.id,
              message,
              availability,
              portfolioIds
            });
            submitted.current = true;
            navigate(`/workspace/applications/${a.id}`);
          }, "Project application submitted.");
        }}
      >
        <ProjectBidCost />
        <Field
          label="Your Written Approach"
          required
          hint="At least 40 characters. Refer to the existing work and explain how you would tackle this role."
        >
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            rows={6}
            required
            minLength={40}
            maxLength={5000}
            placeholder="Describe how you would approach this milestone…"
          />
        </Field>
        {person.portfolio.length > 0 ? (
          <fieldset>
            <legend>Relevant Work Samples (Optional)</legend>
            {person.portfolio.map(p => (
              <label className="check-row" key={p.id}>
                <input
                  type="checkbox"
                  checked={portfolioIds.includes(p.id)}
                  onChange={e =>
                    setPortfolioIds(ids =>
                      e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id)
                    )
                  }
                />
                <span>
                  {p.title}
                  <small>{p.description}</small>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="small muted">
            Work samples are optional. You can{" "}
            <Link
              className="text-link"
              to={`/workspace/settings?tab=portfolio&returnTo=${encodeURIComponent(location.pathname + location.search + (location.hash || "#application"))}`}
            >
              add a work sample later
            </Link>{" "}
            if you want.
          </p>
        )}
        <Field label="Working Availability" required>
          <textarea
            value={availability}
            onChange={e => setAvailability(e.target.value)}
            rows={3}
            minLength={8}
            placeholder="e.g., 8 to 10 hours/week, evenings and weekends (UTC-5)"
            required
          />
        </Field>
        <ErrorBox error={task.error} />
        <button className="button full" disabled={task.pending}>
          {controlLabel(
            <>
              Submit Application <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </>
  );
}
