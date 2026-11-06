import { UsageWarnings } from "./MembershipTools";
import { PageNavigation } from "./PageNavigation";
import { FoundryRichText } from "./FoundryRichText";
import { mergeView } from "../app/data";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { isLocalMockMode, isDemoMode } from "../services/api";
import { weeklyLabel } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { Badge, DateLabel, ErrorBox, Field, Pending } from "./ui";
import { MultiSelect } from "./ProfileFeatures";
import { LinkedRecords, label, recordPath } from "./ExpansionUI";
export function useIntroductionCost(recipientId?: string) {
  const person = usePerson();
  return useExpansion(`intro-cost:${recipientId}:${person?.id}`, async () =>
    person && recipientId && !isLocalMockMode
      ? expansionServices.commerce.introduction(recipientId)
      : undefined,
  );
}
export function IntroductionCost({
  state,
}: {
  state: ReturnType<typeof useIntroductionCost>;
}) {
  if (isLocalMockMode) return null;
  if (state.error && !state.data)
    return (
      <div>
        <ErrorBox error={state.error} />
        <button
          type="button"
          className="text-link"
          onClick={() => void state.refresh()}
        >
          Retry Allowance
        </button>
      </div>
    );
  if (state.loading)
    return (
      <p className="small muted" role="status">
        Checking Introduction Allowance…
      </p>
    );
  if (!state.data) return null;
  return (
    <div className="introduction-cost">
      <UsageWarnings metric="introductions" />
      <ErrorBox error={state.error} />
      <strong>
        {state.data.fullAccess
          ? "Full access · Introductions included"
          : state.data.cost
            ? `${state.data.cost} Introduction Credit`
            : "No Credits · Existing Relationship"}
      </strong>
      {!state.data.unlimited && <span>{state.data.remaining} Remaining</span>}
      {!state.data.unlimited && state.data.cost > state.data.remaining && (
        <Link to="/workspace/billing">
          Review Introductions or Memberships
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}
export function RolePlanPanel({
  projectId,
  roleId,
}: {
  projectId: string;
  roleId: string;
}) {
  const { data: base } = useApp(),
    person = usePerson(),
    task = useTask();
  const state = useExpansion(`role-plan:${roleId}`, async () =>
    isLocalMockMode
      ? undefined
      : expansionServices.community.list("rolePlans", {
          projectId,
          pageSize: 30,
        }),
  );
  const data = mergeView(base, state.data?.related);
  if (isLocalMockMode) return null;
  const plan = state.data?.items.find((p) => p.roleId === roleId) as any,
    owner =
      data.projects.find((p) => p.id === projectId)?.ownerId === person?.id;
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
      <FoundryRichText text={plan.firstDeliverable || "Discuss the first deliverable before accepting."} />
      {plan.milestoneId && (
        <p className="small">
          Milestone:{" "}
          {data.milestones.find((m) => m.id === plan.milestoneId)?.title}
        </p>
      )}
      {plan.mentoring && (
        <>
          <h3>Mentoring</h3>
          <p>
            {data.profiles.find((p) => p.id === plan.mentorId)?.name ||
              "Named Mentor"}{" "}
            · {plan.mentorConfirmed ? "Confirmed" : "Awaiting Confirmation"}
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
                  await expansionServices.community.action(
                    "rolePlans",
                    plan.id,
                    "confirm-mentor",
                  );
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
          {plan.requirements.map((r: any, i: number) => (
            <div key={i}>
              <p><strong>{r.name}</strong> · {r.provided ? "Provided" : "Required"}{" "}
                · Usage Costs: {label(r.costPayer)}</p>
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
              <Link className="text-link" to={`/learning/${id}`}>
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
export function FitPanel({
  roleId,
  personId,
}: {
  roleId: string;
  personId?: string;
}) {
  const state = useExpansion(`fit:${roleId}:${personId}`, async () =>
    personId && !isLocalMockMode
      ? expansionServices.collaboration.fit(roleId, personId)
      : undefined,
  );
  if (isLocalMockMode || !personId || !state.data) return null;
  const f = state.data;
  return (
    <details className="fit-panel">
      <summary>Declared Fit & Open Questions</summary>
      <dl>
        <dt>Relevant Declared Skills</dt>
        <dd>
          {f.skills
            .filter((s: any) => s.declared)
            .map((s: any) => s.skill)
            .join(", ") || "No Exact Skill Matches Stated"}
        </dd>
        <dt>Skills to Discuss</dt>
        <dd>
          {f.skills
            .filter((s: any) => !s.declared)
            .map((s: any) => s.skill)
            .join(", ") || "None From This Role's Skill List"}
        </dd>
        <dt>Weekly Commitment</dt>
        <dd>
          {weeklyLabel(f.personHours)} / Role: {weeklyLabel(f.roleHours)}
          <span>
            {" "}
            ·{" "}
            {f.weeklyOverlap === null
              ? "Confirm the Working Range"
              : f.weeklyOverlap
                ? "Ranges Overlap"
                : "Ranges Differ"}
          </span>
        </dd>
        <dt>Compensation Preferences</dt>
        <dd>
          {f.compensation.map((c: any) => (
            <span className="fit-term" key={c.kind}>
              {enumLabel(c.kind)} ·{" "}
              {c.acceptable ? "Listed as Acceptable" : "Discuss Terms"}
            </span>
          ))}
        </dd>
      </dl>
      {f.evidence.length > 0 && (
        <div>
          <h3>Portfolio Evidence</h3>
          {f.evidence.slice(0, 3).map((e: any) => (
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
    </details>
  );
}
export function ProjectExtras({ projectId }: { projectId: string }) {
  if (isLocalMockMode) return null;
  return (
    <>
      <LinkedRecords kind="contributions" projectId={projectId} />
      <LinkedRecords kind="wrapUps" projectId={projectId} />
      <LinkedRecords kind="products" projectId={projectId} />
      <LinkedRecords kind="sessions" projectId={projectId} />
      <LinkedRecords kind="support" projectId={projectId} />
    </>
  );
}
export function ProfileExtras({ personId }: { personId: string }) {
  if (isLocalMockMode) return null;
  return (
    <>
      <LinkedRecords kind="contributions" ownerId={personId} />
      <LinkedRecords kind="references" subjectId={personId} />
      <LinkedRecords kind="resources" ownerId={personId} />
      <LinkedRecords kind="products" ownerId={personId} />
      {!isDemoMode ? (
        <PublishedPortfolioLink personId={personId} />
      ) : (
        <p>
          <Link className="text-link" to={`/portfolio/${personId}`}>
            Selected Portfolio
            <ArrowRight size={16} />
          </Link>
        </p>
      )}
    </>
  );
}
function PublishedPortfolioLink({ personId }: { personId: string }) {
  const person = usePerson();
  const state = useExpansion(`profile-portfolio:${personId}`, () =>
    expansionServices.community.list("portfolios", {
      ownerId: personId,
      pageSize: 10,
    }),
  );
  const published = state.data?.items.find(
    (site: any) =>
      site.state === "published" && site.publishingActive !== false,
  );
  if (published)
    return (
      <p>
        <Link className="text-link" to={`/portfolio/${personId}`}>
          View Portfolio
          <ArrowRight size={16} />
        </Link>
      </p>
    );
  return person?.id === personId ? (
    <p>
      <Link className="text-link" to="/workspace/settings?tab=portfolio">
        Edit Work Samples
      </Link>
    </p>
  ) : null;
}
export function ApplicationFeedback({
  applicationId,
  owner,
}: {
  applicationId: string;
  owner: boolean;
}) {
  const [resourcePage, setResourcePage] = useState(1);
  const state = useExpansion(
      `application-feedback:${applicationId}`,
      async () =>
        isLocalMockMode
          ? undefined
          : expansionServices.collaboration.feedback(applicationId),
    ),
    resources = useExpansion(`feedback-resource-options:${resourcePage}`, async () =>
      isLocalMockMode
        ? undefined
        : expansionServices.community.list("resources", { page: resourcePage, pageSize: 20 }),
      { enabled: owner && !isLocalMockMode },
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
  if (isLocalMockMode) return null;
  return (
    <section className="panel application-feedback">
      <h2>Application Feedback</h2>
      {state.data ? (
        <>
          <p className="preserve-lines">{state.data.text}</p>
          {state.data.resourceIds.map((id: string) => (
            <p key={id}>
              <Link className="text-link" to={`/learning/${id}`}>
                Suggested Resource
                <ArrowRight size={14} />
              </Link>
            </p>
          ))}
        </>
      ) : !owner ? (
        <p>No feedback has been shared.</p>
      ) : null}
      {owner && (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await expansionServices.collaboration.saveFeedback(
                applicationId,
                text,
                selected,
              );
              await state.refresh();
            });
          }}
        >
          <Field label="Feedback to the Applicant">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
              minLength={15}
              rows={4}
            />
          </Field>
          <MultiSelect
            label="Suggested Resources or Practice Briefs"
            options={(resources.data?.items || [])
              .filter((r) => r.state === "published")
              .map((r) => ({ value: r.id, label: r.title }))}
            value={selected}
            onChange={setSelected}
            searchable
          />
          <ErrorBox error={resources.error} />
          {resources.data && <PageNavigation {...resources.data} pending={resources.loading} onPage={setResourcePage} label="Suggested Resource Choices" />}
          <ErrorBox error={task.error} />
          <button className="button subtle" disabled={task.pending}>
            {task.pending ? <Pending /> : "Share Feedback"}
          </button>
        </form>
      )}
    </section>
  );
}
