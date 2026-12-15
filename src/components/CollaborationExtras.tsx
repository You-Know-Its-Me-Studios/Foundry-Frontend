import { UsageWarnings } from "./MembershipTools";
import { PageNavigation } from "./PageNavigation";
import { FoundryRichText } from "./FoundryRichText";
import { mergeView } from "../app/data";
import { useEffect, useState } from "react";
import { Link } from "./ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";

import { weeklyLabel } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { DateLabel, ErrorBox, Field } from "./ui";
import { MultiSelect } from "./ProfileMultiSelect";
import { LinkedRecords, label, recordPath } from "./ExpansionUI";
import { InlineLoader } from "./loading/Loaders";
export function useProjectBidBalance(enabled = true) {
  const person = usePerson();
  return useExpansion(`project-bid-balance:${person?.id}:${enabled}`, async () =>
    person && enabled ? expansionServices.commerce.projectBids() : undefined
  );
}
export function ProjectBidCost() {
  const state = useProjectBidBalance();

  if (state.error) return <ErrorBox error={state.error} retry={() => void state.refresh()} />;
  if (!state.data)
    return (
      <p>
        <InlineLoader status label="Loading application allowance…" />
      </p>
    );
  if (state.data.unlimited) return null;
  return (
    <div className="project-bid-cost">
      <UsageWarnings metric="project-bids" />
      <strong>1 project application on successful submission</strong>
      <span>
        {" "}
        · {state.data.remaining}{" "}
        {state.data.remaining === 1 ? "application" : "applications"} remaining
      </span>
      <p>
        Failed submissions and retries don't count against your limit. Edits, replies, negotiations,
        and messages don't use extra applications.
      </p>
      {state.data.remaining < 1 && (
        <Link to="/workspace/billing">Check your application limit and plans</Link>
      )}
    </div>
  );
}
export function RolePlanPanel({ projectId, roleId }: { projectId: string; roleId: string }) {
  const { data: base } = useApp(),
    person = usePerson(),
    task = useTask();
  const state = useExpansion(`role-plan:${roleId}`, async () =>
    expansionServices.community.list("rolePlans", {
          projectId,
          pageSize: 30
        })
  );
  const data = mergeView(base, state.data?.related);

  const plan = state.data?.items.find(p => p.roleId === roleId),
    owner = data.projects.find(p => p.id === projectId)?.ownerId === person?.id;
  if (!plan)
    return owner ? (
      <p>
        <Link
          className="text-link"
          to={`/workspace/editor/rolePlans/new?projectId=${projectId}&roleId=${roleId}`}
        >
          First Contribution, Working Setup & Screening
          <ArrowRight size={16} />
        </Link>
      </p>
    ) : null;
  return (
    <section className="detail-section role-plan-summary">
      <h2>First Contribution</h2>
      <FoundryRichText
        text={plan.firstDeliverable || "Discuss the first deliverable before accepting."}
      />
      {plan.milestoneId && (
        <p className="small">
          Milestone: {data.milestones.find(m => m.id === plan.milestoneId)?.title}
        </p>
      )}
      {plan.mentoring && (
        <>
          <h3>Mentoring</h3>
          <p>
            {data.profiles.find(p => p.id === plan.mentorId)?.name || "Named Mentor"} ·{" "}
            {plan.mentorConfirmed ? "Confirmed" : "Awaiting Confirmation"}
          </p>
          {plan.startingAbility && <FoundryRichText text={plan.startingAbility} />}
          {plan.supportAvailability && <FoundryRichText text={plan.supportAvailability} />}
          {plan.objectives.length > 0 && (
            <ul>
              {plan.objectives.map((o: string, i: number) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          )}
          {person?.id === plan.mentorId && !plan.mentorConfirmed && (
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await expansionServices.community.action("rolePlans", plan.id, "confirm-mentor");
                  await state.refresh();
                })
              }
            >
              Confirm Mentoring Commitment
            </button>
          )}
        </>
      )}
      {plan.requirements.length > 0 && (
        <>
          <h3>Working Setup</h3>
          {plan.requirements.map((r, i) => (
            <div key={i}>
              <p>
                <strong>{r.name}</strong> · {r.provided ? "Provided" : "Required"} · Usage Costs:{" "}
                {label(r.costPayer)}
              </p>
              {r.details && <FoundryRichText text={r.details} />}
            </div>
          ))}
        </>
      )}
      {plan.learningIds.length > 0 && (
        <>
          <h3>Onboarding Resources</h3>
          {plan.learningIds.map((id: string) => (
            <p key={id}>
              <Link className="text-link" to={recordPath("resources", id)}>
                Open Resource
                <ArrowUpRight size={14} />
              </Link>
            </p>
          ))}
        </>
      )}
      {plan.reconfirmedAt && (
        <p className="small muted">
          Opening Reconfirmed <DateLabel value={plan.reconfirmedAt} />
        </p>
      )}
      <Link className="text-link" to={recordPath("rolePlans", plan.id)}>
        Contribution Plan{owner ? " & Screening" : ""}
        <ArrowRight size={16} />
      </Link>
      <ErrorBox error={task.error} />
    </section>
  );
}
export function FitPanel({ roleId, personId }: { roleId: string; personId?: string }) {
  const state = useExpansion(`fit:${roleId}:${personId}`, async () =>
    personId ? expansionServices.collaboration.fit(roleId, personId) : undefined
  );
  if (!personId || !state.data) return null;
  const f = state.data;
  const matchedSkills = f.skills.filter(s => s.declared).map(s => s.skill);
  const missingSkills = f.skills.filter(s => !s.declared).map(s => s.skill);
  const hasMeaningfulFit =
    matchedSkills.length > 0 ||
    f.weeklyOverlap !== null ||
    f.compensation.some(c => c.acceptable) ||
    f.evidence.length > 0;
  if (!hasMeaningfulFit) return null;
  return (
    <section className="detail-section role-section-card fit-panel">
      <h2>Role Fit</h2>
      <dl className="fit-panel-dl">
        {matchedSkills.length > 0 && (
          <div>
            <dt>Matching Skills</dt>
            <dd>{matchedSkills.join(", ")}</dd>
          </div>
        )}
        {missingSkills.length > 0 && matchedSkills.length > 0 && (
          <div>
            <dt>Skills to Discuss</dt>
            <dd>{missingSkills.join(", ")}</dd>
          </div>
        )}
        {f.weeklyOverlap !== null && (
          <div>
            <dt>Weekly Commitment</dt>
            <dd>
              {weeklyLabel(f.personHours)} / Role: {weeklyLabel(f.roleHours)} ·{" "}
              {f.weeklyOverlap ? "Ranges Overlap" : "Ranges Differ"}
            </dd>
          </div>
        )}
        {f.compensation.length > 0 && (
          <div>
            <dt>Compensation Preferences</dt>
            <dd>
              {f.compensation.map(c => (
                <span className="fit-term" key={c.kind}>
                  {enumLabel(c.kind)} · {c.acceptable ? "Matches preferences" : "Discuss Terms"}
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>
      {f.evidence.length > 0 && (
        <div>
          <h3>Portfolio Evidence</h3>
          {f.evidence.slice(0, 3).map(e => (
            <p key={e.id}>
              {e.url ? (
                <a href={e.url} target="_blank" rel="noreferrer">
                  {e.title}
                  <ArrowUpRight size={14} />
                </a>
              ) : (
                e.title
              )}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
export function ProjectExtras({ projectId }: { projectId: string }) {

  return (
    <>
      <LinkedRecords kind="contributions" projectId={projectId} />
      <LinkedRecords kind="wrapUps" projectId={projectId} />
    </>
  );
}
export function ProfileExtras({ personId }: { personId: string }) {

  return (
    <>
      <LinkedRecords kind="contributions" ownerId={personId} />
      <LinkedRecords kind="references" subjectId={personId} />
      <LinkedRecords kind="resources" ownerId={personId} />
    </>
  );
}
export function ApplicationFeedback({
  applicationId,
  owner
}: {
  applicationId: string;
  owner: boolean;
}) {
  const [resourcePage, setResourcePage] = useState(1);
  const state = useExpansion(`application-feedback:${applicationId}`, async () =>
      expansionServices.collaboration.feedback(applicationId)
    ),
    resources = useExpansion(
      `feedback-resource-options:${resourcePage}`,
      async () =>
        expansionServices.community.list("resources", { page: resourcePage, pageSize: 20 }),
      { enabled: owner }
    ),
    task = useTask(),
    [text, setText] = useState(""),
    [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    if (state.data) {
      setText(state.data.text);
      setSelected(state.data.resourceIds);
    }
  }, [state.data]);

  return (
    <section className="panel application-feedback">
      <h2>Application Feedback</h2>
      {state.data ? (
        <>
          <p className="preserve-lines">{state.data.text}</p>
          {state.data.resourceIds.map((id: string) => (
            <p key={id}>
              <Link className="text-link" to={recordPath("resources", id)}>
                Suggested Resource
                <ArrowRight size={14} />
              </Link>
            </p>
          ))}
        </>
      ) : !owner ? (
        <p>No feedback yet.</p>
      ) : null}
      {owner && (
        <form
          className="form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(async () => {
              await expansionServices.collaboration.saveFeedback(applicationId, text, selected);
              await state.refresh();
            });
          }}
        >
          <Field label="Feedback to the Applicant">
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              required
              minLength={15}
              rows={4}
            />
          </Field>
          <MultiSelect
            label="Suggested Resources or Practice Briefs"
            options={(resources.data?.items || [])
              .filter(r => r.state === "published")
              .map(r => ({ value: r.id, label: r.title }))}
            value={selected}
            onChange={setSelected}
            searchable
          />
          <ErrorBox error={resources.error} />
          {resources.data && (
            <PageNavigation
              {...resources.data}
              pending={resources.loading}
              onPage={setResourcePage}
              label="Suggested Resource Choices"
            />
          )}
          <ErrorBox error={task.error} />
          <button className="button subtle" disabled={task.pending}>
            {"Share Feedback"}
          </button>
        </form>
      )}
    </section>
  );
}
