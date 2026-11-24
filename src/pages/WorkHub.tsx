import { LearningEmpty } from "../courses/LearningEmpty";
import { FoundryHubCard } from "../components/FoundryHubCard";
import { mergeView, useRelatedData } from "../app/data";
import { PageNavigation } from "../components/PageNavigation";
import { ResourceBundles } from "../components/ResourceBundles";
import { CreatorPartnership } from "../partnerships/CreatorPartnership";
import { CREATOR_PARTNERSHIPS_FEATURE, useFeature } from "../platform/state";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { useApp, usePerson, useWorkspaceSummary } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, CommunityMap, Crew } from "../domain/expansion";
import { Badge, DateLabel, Empty, Field, PageHead } from "../components/ui";
import { DataState, label, recordPath } from "../components/ExpansionUI";
import { LearningActivity } from "../courses/LearningActivity";
const titles: Partial<Record<CommunityKind, string>> = {
  resources: "Your Resources",
  sessions: "Sessions & Challenges",
  submissions: "Practice Work",
  crews: "Hubs",
  contributions: "Project Credits",
  references: "Owner References",
  engagements: "Paid Engagements",
  rolePlans: "Recruitment Plans",
  wrapUps: "Project Wrap-Ups",
  sponsorships: "Sponsor Proposals",
  campaigns: "Promotions"
};
const actions: Partial<Record<CommunityKind, string>> = {
  resources: "Create Resource",
  sessions: "Host a Session",
  submissions: "Find a Practice Brief",
  crews: "Create a Hub",
  contributions: "Record a Contribution",
  references: "Write an Owner Reference",
  engagements: "Propose Paid Work",
  rolePlans: "Create Recruitment Plan",
  wrapUps: "Write a Wrap-Up",
  sponsorships: "Propose a Sponsorship",
  campaigns: "Create a Promotion"
};
const projectKinds: CommunityKind[] = [
  "contributions",
  "references",
  "engagements",
  "rolePlans",
  "wrapUps"
];
type WorkHubProps = {
  creator?: boolean;
  section?: "teams" | "project" | "commercial";
  projectId?: string;
};
export function WorkHub(props: WorkHubProps) {
  const [params] = useSearchParams(),
    tab = params.get("tab");
  return !props.creator &&
    !props.section &&
    (!tab || ["courses", "sessions", "submissions"].includes(tab)) ? (
    <LearningActivity />
  ) : (
    <LegacyWorkHub {...props} />
  );
}
function LegacyWorkHub({
  creator = false,
  section,
  projectId: givenProject
}: {
  creator?: boolean;
  section?: "teams" | "project" | "commercial";
  projectId?: string;
}) {
  const [params, setParams] = useSearchParams(),
    person = usePerson()!,
    partnerships = useFeature(CREATOR_PARTNERSHIPS_FEATURE),
    { workspace } = useWorkspaceSummary(),
    { data: app } = useApp(),
    route = useParams();
  const projectId = givenProject || route.projectId || params.get("projectId") || undefined,
    legacy = params.get("tab") as CommunityKind;
  const tabs: CommunityKind[] =
    section === "commercial"
      ? ["campaigns", "sponsorships"]
      : section === "teams"
        ? ["crews"]
        : section === "project"
          ? projectKinds
          : creator
            ? ["resources"]
            : ["sessions", "submissions"];
  const kind = tabs.includes(legacy) ? legacy : tabs[0];
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const relatedProject = useRelatedData({ projectIds: projectId });
  const context = mergeView(app, relatedProject.data);
  const state = useExpansion(`workhub:${person.id}:${kind}:${projectId}:${page}`, () =>
    expansionServices.community.list(kind, {
      mine: true,
      projectId,
      page,
      pageSize: 20
    })
  );
  if (creator && legacy && legacy !== "resources" && section !== "commercial") {
    if (["campaigns", "sponsorships"].includes(legacy)) return <WorkHub section="commercial" />;
    if (legacy === "crews") return <Navigate replace to="/workspace/teams" />;
    if (legacy === "products")
      return (
        <Navigate
          replace
          to={
            !!workspace?.managedStoreCount
              ? "/workspace/storefront?tab=products"
              : "/marketplace/sell"
          }
        />
      );
    if (legacy === "portfolios") return <Navigate replace to="/workspace/publishing" />;
    if (legacy === "alerts") return <Navigate replace to="/workspace/saved?tab=searches" />;
    if (projectKinds.includes(legacy))
      return (
        <Navigate
          replace
          to={
            projectId
              ? `/manage/${projectId}/work?tab=${legacy}`
              : `/workspace/projects?activity=${legacy}`
          }
        />
      );
  }
  if (!creator && !section && legacy && projectKinds.includes(legacy))
    return (
      <Navigate
        replace
        to={
          projectId
            ? `/manage/${projectId}/work?tab=${legacy}`
            : `/workspace/projects?activity=${legacy}`
        }
      />
    );
  if (!creator && !section && ["campaigns", "sponsorships"].includes(legacy))
    return <WorkHub section="commercial" />;
  if (!creator && !section && legacy === "alerts")
    return <Navigate replace to="/workspace/saved?tab=searches" />;
  if (!creator && !section && legacy === "crews") return <Navigate replace to="/workspace/teams" />;
  const contextProject = context.projects.find(p => p.id === projectId),
    ownsProject = contextProject?.ownerId === person.id;
  const canCreate =
    section !== "project" ||
    (kind === "references"
      ? !ownsProject
      : !["rolePlans", "wrapUps"].includes(kind) || ownsProject);
  const create =
    kind === "submissions"
      ? "/learning/resources?kind=example"
      : `/workspace/editor/${kind}/new?${projectId ? `projectId=${projectId}&` : ""}returnTo=${encodeURIComponent(section === "project" ? `/manage/${projectId}/work?tab=${kind}` : section === "teams" ? "/workspace/teams" : section === "commercial" ? `/workspace/creator?tab=${kind}` : creator ? "/workspace/creator" : `/workspace/learning?tab=${kind}`)}`;
  return (
    <>
      <PageHead
        variant="operational"
        title={
          section === "commercial"
            ? "Promotions & Sponsorships"
            : section === "project"
              ? titles[kind]!
              : section === "teams"
                ? "Hubs"
                : creator
                  ? "Your Content"
                  : "Learning Activity"
        }
        actions={
          canCreate || !section ? (
            <div className="actions">
              {!section && (
                <Link
                  className="button subtle"
                  to={creator ? "/workspace/store" : "/workspace/learning/courses"}
                >
                  {creator ? "My Store" : "My Courses"}
                </Link>
              )}
              {canCreate && (
              <Link className={`button${section === "teams" ? "" : " subtle"}`} to={create}>
                {actions[kind]}
              </Link>
              )}
              {canCreate && kind === "sessions" && (
                <Link className="button subtle" to={`${create}&sessionType=challenge`}>
                  Create a Challenge
                </Link>
              )}
            </div>
          ) : undefined
        }
      />
      {creator && !section && (workspace?.counts.promotions || workspace?.counts.sponsorships) ? (
        <Link className="text-link" to="/workspace/creator?tab=campaigns">
          Promotions & Sponsorships
        </Link>
      ) : null}
      {creator && !section && partnerships && <CreatorPartnership />}
      {creator && kind === "resources" && <ResourceBundles />}
      {section === "teams" && (
        <p>
          Keep a Hub together across projects, with shared membership and individual credits. You
          can join projects without creating one.
        </p>
      )}
      {section === "project" ? (
        <Field label="Project Activity">
          <select value={kind} onChange={e => setParams({ tab: e.target.value })}>
            {tabs.map(t => (
              <option key={t} value={t}>
                {titles[t]}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        tabs.length > 1 && (
          <nav
            className="tab-bar"
            aria-label={
              section === "commercial" ? "Promotions & Sponsorships" : "Learning Activity"
            }
          >
            {tabs.map(t => (
              <button
                key={t}
                className={kind === t ? "active" : ""}
                aria-pressed={kind === t}
                onClick={() => setParams({ tab: t })}
              >
                {titles[t]}
              </button>
            ))}
          </nav>
        )
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.items.length ? (
            ["resources", "sessions", "submissions"].includes(kind) ? (
              <LearningEmpty
                title={
                  kind === "resources"
                    ? "No resources created yet."
                    : kind === "sessions"
                      ? "No session or challenge activity yet."
                      : "No practice work yet."
                }
                filtered={!!params.get("q")?.trim()}
                pageEmpty={state.data.total > 0}
              />
            ) : (
              <Empty
                title={`No ${titles[kind]} Yet`}
                body={
                  !canCreate
                    ? kind === "references"
                      ? "Collaborators can write references about the project owner."
                      : "This activity is managed by the project owner."
                    : "Your saved drafts and previous activity stay here."
                }
                action={
                  <Link className="button" to={!canCreate ? `/manage/${projectId}/team` : create}>
                    {!canCreate ? "View the Team" : actions[kind]}
                  </Link>
                }
              />
            )
          ) : (
            <div className={section === "teams" ? "foundry-hub-list" : "managed-records"}>
              {state.data.items.map((r: CommunityMap[CommunityKind]) =>
                section === "teams" ? (
                  <FoundryHubCard key={r.id} hub={r as Crew} editable={r.ownerId === person.id} />
                ) : (
                  <article className="managed-record" key={r.id}>
                    <div>
                      <Badge>{label(r.state)}</Badge>
                      <h2>
                        <Link to={recordPath(kind, r.id)}>{r.title}</Link>
                      </h2>
                      {r.summary && <p>{r.summary}</p>}
                      <DateLabel value={r.updatedAt} />
                    </div>
                    <div className="actions">
                      <Link className="text-link" to={recordPath(kind, r.id)}>
                        Open
                      </Link>
                      {r.ownerId === person.id && (
                        <Link
                          className="button subtle"
                          to={`/workspace/editor/${kind}/${r.id}?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
                        >
                          Edit
                        </Link>
                      )}
                    </div>
                  </article>
                )
              )}
            </div>
          ))}
        {state.data && (
          <PageNavigation {...state.data} pending={state.loading} onPage={selectPage} />
        )}
      </DataState>
      {section === "teams" && (
        <p className="hub-workspace-footnote">
          Project membership and individual contribution credit remain separate.
        </p>
      )}
    </>
  );
}
