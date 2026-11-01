import { PageNavigation } from "../components/PageNavigation";
import { mergeView, useRelatedData } from "../app/data";
import { Link, useSearchParams } from "react-router-dom";
import { isDemoMode } from "../services/api";
import { useApp, usePerson } from "../app/state";
import {
  PageHead,
  Empty,
  Field,
  TermsSummary,
  Badge,
  ProjectMedia,
} from "../components/ui";
import { MultiSelect } from "../components/ProfileFeatures";
import { weeklyLabel } from "../domain/collaboration";
import { useExpansion, expansionServices } from "../app/expansion";
import { DataState, label } from "../components/ExpansionUI";
export function OpportunityComparison() {
  const { data: base } = useApp(),
    person = usePerson()!,
    [params, setParams] = useSearchParams();
  const selectedRecords = useRelatedData({ projectIds: params.get("projects")?.split(",").slice(0, 3).join(",") });
  const data = mergeView(base, selectedRecords.data),
    saved = data.projects.filter((p) =>
      data.saved.some((s) => s.kind === "project" && s.targetId === p.id),
    );
  const selected = (
    params.get("projects")?.split(",") || saved.slice(0, 3).map((p) => p.id)
  )
    .filter((id) => saved.some((p) => p.id === id))
    .slice(0, 3);
  return (
    <>
      <PageHead eyebrow="Saved Opportunities" title="Compare the Actual Work" />
      <MultiSelect
        label="Projects to Compare (Up to 3)"
        options={saved.map((p) => ({ value: p.id, label: p.name }))}
        value={selected}
        onChange={(v) => {
          const n = new URLSearchParams(params);
          n.set("projects", v.slice(-3).join(","));
          setParams(n);
        }}
        searchable
      />
      {!saved.length ? (
        <Empty
          title="Save Projects to Compare"
          body=""
          action={
            <Link className="button" to="/projects">
              Explore Projects
            </Link>
          }
        />
      ) : (
        <div className="opportunity-comparison">
          {selected.map((id) => {
            const p = saved.find((p) => p.id === id)!,
              roles = data.roles.filter((r) => r.projectId === id),
              role =
                roles.find((r) => r.id === params.get(`role-${id}`)) ||
                roles[0];
            return (
              <section className="comparison-column" key={id}>
                <ProjectMedia project={p} />
                <h2>
                  <Link to={`/projects/${id}`}>{p.name}</Link>
                </h2>
                <p>{p.completed}</p>
                <Badge>{p.recruitment}</Badge>
                {role ? (
                  <>
                    <Field label={`Opening in ${p.name}`}>
                      <select
                        value={role.id}
                        onChange={(e) => {
                          const n = new URLSearchParams(params);
                          n.set(`role-${id}`, e.target.value);
                          setParams(n);
                        }}
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <h3>Responsibilities</h3>
                    <p>{role.responsibilities}</p>
                    <p>
                      {weeklyLabel(role.terms)} · {role.terms.duration}
                    </p>
                    <TermsSummary
                      compensation={role.compensation}
                      terms={role.terms}
                      opportunities={role.opportunities}
                    />
                    <ComparisonPlan projectId={p.id} roleId={role.id} />
                    <Link
                      className="button subtle"
                      to={`/projects/${p.id}/roles/${role.id}`}
                    >
                      View Opening
                    </Link>
                  </>
                ) : (
                  <p>No openings are listed.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
function ComparisonPlan({
  projectId,
  roleId,
}: {
  projectId: string;
  roleId: string;
}) {
  const state = useExpansion(`comparison-plan:${roleId}`, () =>
    expansionServices.community.list("rolePlans", { projectId, pageSize: 30 }),
  );
  const plan = state.data?.items.find((p) => p.roleId === roleId);
  return plan ? (
    <div className="comparison-plan">
      <h3>First Contribution</h3>
      <p>{plan.firstDeliverable || "No first deliverable stated."}</p>
      {plan.mentoring && (
        <>
          <h3>Mentoring</h3>
          <p>{plan.supportAvailability}</p>
        </>
      )}
    </div>
  ) : null;
}
export function EngagementAnalytics() {
  const { data } = useApp(),
    person = usePerson()!,
    [params, setParams] = useSearchParams(),
    kind = params.get("kind") || "profile",
    target = params.get("target") || person.id;
  const page = Math.max(1, Number(params.get("daysPage")) || 1);
  const state = useExpansion(`analytics:${kind}:${target}:${page}`, async () => {
    let fullAccess = false;
    if (!isDemoMode) {
      const account = await expansionServices.commerce.account();
      fullAccess = account.entitlements.fullAccess === true;
      if (!account.entitlements.engagementAnalytics)
        return { access: false, days: [], fullAccess, totalDays: 0, page, pageSize: 90 };
    }
    return {
      ...(await expansionServices.analytics.read(kind, target, page)),
      access: true,
      fullAccess,
    };
  });
  const options = [
    { value: `profile:${person.id}`, label: "My Profile" },
    ...data.projects
      .filter((p) => p.ownerId === person.id)
      .map((p) => ({ value: `project:${p.id}`, label: p.name })),
  ];
  return (
    <>
      <PageHead
        eyebrow={state.data?.fullAccess ? "Full access" : "Plus"}
        title="Engagement Analytics"
      />
      <Field label="View">
        <select
          value={`${kind}:${target}`}
          onChange={(e) => {
            const [kind, target] = e.target.value.split(":");
            setParams({ kind, target });
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.access === false ? (
          <section className="panel">
            <h2>Included with Foundry Plus</h2>
            <p>
              Profile and project engagement reports are included with Plus.
            </p>
            <Link className="text-link" to="/pricing">
              View Plans & Availability
            </Link>
          </section>
        ) : (
          state.data && (
            <>
              <p className="small muted">
                Recorded member views; your own visits and demo activity are
                excluded from live reporting.
              </p>
              {state.data.days.length ? (
                <div className="analytics-days">
                  {state.data.days.map((d: any) => (
                    <div className="ledger-row" key={d._id}>
                      <span>{d._id}</span>
                      <strong>{d.views} Views</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty title="No Recorded Views Yet" body="" />
              )}
            </>
          )
        )}
        {state.data?.access && <PageNavigation page={state.data.page} pageSize={state.data.pageSize} total={state.data.totalDays} pending={state.loading} onPage={value => { const next = new URLSearchParams(params); value > 1 ? next.set("daysPage", String(value)) : next.delete("daysPage"); setParams(next); }} label="Analytics History" />}
      </DataState>
      <Link className="text-link" to="/pricing">
        Plans & Entitlements
      </Link>
    </>
  );
}
