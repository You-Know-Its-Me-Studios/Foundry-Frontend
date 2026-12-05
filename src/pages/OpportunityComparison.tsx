import { SaveOpportunity } from "../member-tools/Organizer";
import { FoundryRichText } from "../components/FoundryRichText";
import { mergeView, useRelatedData } from "../app/data";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { PageHead, Empty, Field, Badge, ProjectMedia } from "../components/ui";
import { TermsSummary } from "../components/ui/TermsSummary";
import { MultiSelect } from "../components/ProfileMultiSelect";
import { weeklyLabel, recruitmentPolicy } from "../domain/collaboration";
import { useExpansion, expansionServices } from "../app/expansion";
import { ArrowRight } from "@/components/icons";
import "./foundry-workspace.css";
export function OpportunityComparison() {
  const { data: base } = useApp(),
    [params, setParams] = useSearchParams();
  const selectedRecords = useRelatedData({
    projectIds: params.get("projects")?.split(",").slice(0, 3).join(",")
  });
  const data = mergeView(base, selectedRecords.data),
    saved = data.projects.filter(p =>
      data.saved.some(s => s.kind === "project" && s.targetId === p.id)
    );
  const selected = (params.get("projects")?.split(",") || saved.slice(0, 3).map(p => p.id))
    .filter(id => saved.some(p => p.id === id))
    .slice(0, 3);
  return (
    <div className="compare-page">
      <PageHead variant="operational" eyebrow="Saved Opportunities" title="Compare Saved Projects" />
      <MultiSelect
        label="Projects to Compare (Up to 3)"
        options={saved.map(p => ({ value: p.id, label: p.name }))}
        value={selected}
        onChange={v => {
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
          {selected.map(id => {
            const p = saved.find(p => p.id === id)!,
              roles = data.roles.filter(r => r.projectId === id),
              role = roles.find(r => r.id === params.get(`role-${id}`)) || roles[0];
            return (
              <section className="comparison-column" key={id}>
                <ProjectMedia project={p} />
                <h2>
                  <Link to={`/projects/${id}`}>{p.name}</Link>
                </h2>
                <Badge>
                  {
                    recruitmentPolicy(
                      p,
                      role,
                      role
                        ? (selectedRecords.data?.counts?.[`role:${role.id}`] ??
                            data.memberships.filter(member => member.roleId === role.id).length)
                        : 0
                    ).label
                  }
                </Badge>
                {role ? (
                  <>
                    <Field label={`Role in ${p.name}`}>
                      <select
                        value={role.id}
                        onChange={e => {
                          const n = new URLSearchParams(params);
                          n.set(`role-${id}`, e.target.value);
                          setParams(n);
                        }}
                      >
                        {roles.map(r => (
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
                    <SaveOpportunity key={`${p.id}:${role.id}`} projectId={p.id} roleId={role.id} />
                    <Link
                      className="text-link"
                      to={`/projects/${p.id}/roles/${role.id}#application`}
                    >
                      View Recruitment
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </>
                ) : (
                  <p>No roles are listed.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
function ComparisonPlan({ projectId, roleId }: { projectId: string; roleId: string }) {
  const state = useExpansion(`comparison-plan:${roleId}`, () =>
    expansionServices.community.list("rolePlans", { projectId, pageSize: 30 })
  );
  const plan = state.data?.items.find(p => p.roleId === roleId);
  return plan ? (
    <div className="comparison-plan">
      <h3>First Contribution</h3>
      <FoundryRichText text={plan.firstDeliverable || "No first deliverable stated."} />
      {plan.mentoring && (
        <>
          <h3>Mentoring</h3>
          <FoundryRichText text={plan.supportAvailability} />
        </>
      )}
    </div>
  ) : null;
}
