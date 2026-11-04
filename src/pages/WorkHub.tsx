import { FoundryHubCard } from "../components/FoundryHubCard";
import { mergeView, useRelatedData } from "../app/data";
import { PageNavigation } from "../components/PageNavigation";
import { ResourceBundles } from "../components/ResourceBundles";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind } from "../domain/expansion";
import { Badge, DateLabel, Empty, Field, PageHead } from "../components/ui";
import { DataState, label, recordPath } from "../components/ExpansionUI";
import { LearningActivity } from "../courses/LearningActivity";
const titles: Partial<Record<CommunityKind, string>> = {
  resources: "Your Resources",
  sessions: "Sessions & Challenges",
  reviews: "Feedback Activity",
  submissions: "Practice Work",
  crews: "Hubs",
  contributions: "Project Credits",
  references: "Owner References",
  engagements: "Paid Engagements",
  rolePlans: "Recruitment Plans",
  support: "Project Funding",
  wrapUps: "Project Wrap-Ups",
  sponsorships: "Sponsor Proposals",
  campaigns: "Promotions",
};
const actions: Partial<Record<CommunityKind, string>> = {
  resources: "Create Resource",
  sessions: "Host a Session",
  reviews: "Request Feedback in Alloy",
  submissions: "Find a Practice Brief",
  crews: "Create a Hub",
  contributions: "Record a Contribution",
  references: "Write an Owner Reference",
  engagements: "Propose Paid Work",
  rolePlans: "Create Recruitment Plan",
  support: "Add a Funding Purpose",
  wrapUps: "Write a Wrap-Up",
  sponsorships: "Propose a Sponsorship",
  campaigns: "Create a Promotion",
};
const projectKinds: CommunityKind[] = [
  "contributions",
  "references",
  "engagements",
  "rolePlans",
  "support",
  "wrapUps",
];
type WorkHubProps = { creator?: boolean; section?: "teams" | "project" | "commercial"; projectId?: string };
export function WorkHub(props: WorkHubProps) {
  const [params] = useSearchParams(), tab = params.get("tab");
  return !props.creator && !props.section && (!tab || ["courses", "sessions", "reviews", "submissions"].includes(tab)) ? <LearningActivity /> : <LegacyWorkHub {...props} />;
}
function LegacyWorkHub({
  creator = false,
  section,
  projectId: givenProject,
}: {
  creator?: boolean;
  section?: "teams" | "project" | "commercial";
  projectId?: string;
}) {
  const [params, setParams] = useSearchParams(),
    person = usePerson()!,
    { workspace, data: app } = useApp(),
    route = useParams();
  const projectId =
      givenProject || route.projectId || params.get("projectId") || undefined,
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
            : ["sessions", "reviews", "submissions"];
  const kind = tabs.includes(legacy) ? legacy : tabs[0];
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
  const relatedProject = useRelatedData({ projectIds: projectId });
  const context = mergeView(app, relatedProject.data);
  const state = useExpansion(`workhub:${person.id}:${kind}:${projectId}:${page}`, () =>
    expansionServices.community.list(kind, {
      mine: true,
      projectId,
      page,
      pageSize: 20,
    }),
  );
  if (creator && legacy && legacy !== "resources" && section !== "commercial") {
    if (["campaigns", "sponsorships"].includes(legacy))
      return <WorkHub section="commercial" />;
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
    if (legacy === "portfolios")
      return <Navigate replace to="/workspace/publishing" />;
    if (legacy === "alerts")
      return <Navigate replace to="/workspace/searches" />;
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
    return <Navigate replace to="/workspace/searches" />;
  if (!creator && !section && legacy === "crews")
    return <Navigate replace to="/workspace/teams" />;
  const contextProject = context.projects.find((p) => p.id === projectId),
    ownsProject = contextProject?.ownerId === person.id;
  const canCreate =
    section !== "project" ||
    (kind === "references"
      ? !ownsProject
      : !["rolePlans", "support", "wrapUps"].includes(kind) || ownsProject);
  const create =
    kind === "reviews" ? "/alloy/messages" : kind === "submissions"
      ? "/learning/resources?kind=practice"
      : `/workspace/editor/${kind}/new?${projectId ? `projectId=${projectId}&` : ""}returnTo=${encodeURIComponent(section === "project" ? `/manage/${projectId}/work?tab=${kind}` : section === "teams" ? "/workspace/teams" : section === "commercial" ? `/workspace/creator?tab=${kind}` : creator ? "/workspace/creator" : `/workspace/learning?tab=${kind}`)}`;
  return (
    <>
      {!section && <div className="actions"><Link className="button subtle" to={creator ? "/workspace/courses" : "/workspace/learning/courses"}>{creator ? "Manage Courses" : "My Courses"}</Link></div>}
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
          canCreate ? (
            <div className="actions">
              <Link className={`button${section === "teams" ? "" : " subtle"}`} to={create} target={kind === "reviews" ? "_blank" : undefined} rel={kind === "reviews" ? "noopener noreferrer" : undefined}>
                {actions[kind]}
              </Link>
              {kind === "sessions" && (
                <Link
                  className="button subtle"
                  to={`${create}&sessionType=challenge`}
                >
                  Create a Challenge
                </Link>
              )}
            </div>
          ) : undefined
        }
      />
      {kind === "reviews" && <p className="small muted">Opens Alloy Direct Messages in a new tab. Sign in to Alloy if needed; this Foundry page stays open. No feedback request is sent automatically.</p>}
      {creator &&
      !section &&
      (workspace?.counts.promotions || workspace?.counts.sponsorships) ? (
        <Link className="text-link" to="/workspace/creator?tab=campaigns">
          Promotions & Sponsorships
        </Link>
      ) : null}
      {creator && kind === "resources" && <ResourceBundles />}
      {section === "teams" && (
        <p>
          Keep a Hub together across projects, with shared membership
          and individual credits. You can join projects without creating one.
        </p>
      )}
      {section === "project" ? (
        <Field label="Project Activity">
          <select
            value={kind}
            onChange={(e) => setParams({ tab: e.target.value })}
          >
            {tabs.map((t) => (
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
              section === "commercial"
                ? "Promotions & Sponsorships"
                : "Learning Activity"
            }
          >
            {tabs.map((t) => (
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
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.items.length ? (
            <Empty
              title={
                kind === "sessions"
                  ? "No Session or Challenge Activity Yet"
                  : kind === "submissions"
                    ? "No Practice Work Yet"
                    : kind === "resources"
                      ? "No Resources Started Yet"
                      : `No ${titles[kind]} Yet`
              }
              body={
                !canCreate
                  ? kind === "references"
                    ? "Collaborators can write references about the project owner."
                    : "This activity is managed by the project owner."
                  : kind === "sessions"
                    ? "Sessions and challenges you host or join appear here."
                    : kind === "submissions"
                      ? "Choose a practice brief and submit your work from its page."
                      : kind === "resources"
                        ? "Draft a guide, template, workflow or project breakdown."
                        : "Your saved drafts and previous activity stay here."
              }
              action={
                <>
                <Link
                  className="button"
                  to={
                    !canCreate
                      ? `/manage/${projectId}/team`
                      : kind === "sessions"
                        ? "/learning/sessions"
                        : kind === "reviews"
                          ? "/learning/reviews"
                          : create
                  }
                >
                  {!canCreate
                    ? "View the Team"
                    : kind === "sessions"
                        ? "Explore Sessions"
                      : kind === "reviews"
                        ? "Explore Feedback Requests"
                        : actions[kind]}
                </Link>
                {canCreate && kind === "sessions" && <Link className="button subtle" to="/learning/challenges">Explore Challenges</Link>}
                </>
              }
            />
          ) : (
            <div className={section === "teams" ? "foundry-hub-list" : "managed-records"}>
              {state.data.items.map((r: any) => section === "teams" ? <FoundryHubCard key={r.id} hub={r} editable={r.ownerId === person.id} /> : (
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
              ))}
            </div>
          ))}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={selectPage} />}
      </DataState>
      {section === "teams" && <p className="hub-workspace-footnote">Project membership and individual contribution credit remain separate.</p>}
    </>
  );
}
