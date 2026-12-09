import { useState } from "react";
import { LearningEmpty } from "../courses/LearningEmpty";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ListingMigrationModal } from "../components/ListingMigrationModal";
import { mergeView, useRelatedData } from "../app/data";
import { PageNavigation } from "../components/PageNavigation";
import { ResourceBundles } from "../components/ResourceBundles";
import { CreatorPartnership } from "../partnerships/CreatorPartnership";
import { CREATOR_PARTNERSHIPS_FEATURE, useFeature } from "../platform/state";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { useApp, usePerson, useWorkspaceSummary } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, CommunityMap } from "../domain/expansion";
import { Badge, DateLabel, Empty, Field, PageHead } from "../components/ui";
import { DataState, dollars, label, recordPath } from "../components/ExpansionUI";
import { ArrowLeft, BookmarkSimple, File, FileText, GameController, GraduationCap, Plus, ShoppingBag } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { LearningActivity } from "../courses/LearningActivity";
import "./foundry-creator.css";
const titles: Partial<Record<CommunityKind, string>> = {
  resources: "Your Resources",
  sessions: "Sessions & Challenges",
  submissions: "Practice Work",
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
  section?: "project" | "commercial";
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
export function CreatorResourcesSection() {
  const [params, setParams] = useSearchParams(),
    person = usePerson()!,
    partnerships = useFeature(CREATOR_PARTNERSHIPS_FEATURE),
    { workspace } = useWorkspaceSummary();
  const [status, setStatus] = useState<"all" | "published" | "draft">("all");
  const [query, setQuery] = useState("");
  const [migrating, setMigrating] = useState<{ id: string; title: string }>();
  const page = Math.max(1, Number(params.get("resourcePage")) || 1);
  const selectPage = (value: number) => {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      value > 1 ? next.set("resourcePage", String(value)) : next.delete("resourcePage");
      return next;
    });
  };
  const state = useExpansion(`workhub:${person.id}:resources:undefined:${page}`, () =>
    expansionServices.community.list("resources", {
      mine: true,
      page,
      pageSize: 20
    })
  );
  const returnTo = encodeURIComponent("/workspace/store?tab=resources");
  const createHref = `/workspace/editor/resources/new?returnTo=${returnTo}`;
  const hasLegacyCommercial = !!(workspace?.counts.promotions || workspace?.counts.sponsorships);
  const needle = query.trim().toLowerCase();
  const resources = (state.data?.items || []).filter(r => {
    if (status === "published" && r.state !== "published") return false;
    if (status === "draft" && r.state === "published") return false;
    if (needle) {
      const hay = `${r.title || ""} ${r.summary || ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  return (
    <div className="creator-resources-section">
      <div className="commerce-products-toolbar">
        <div className="commerce-filter-pills" role="group" aria-label="Resource Status">
          {(
            [
              ["all", "All"],
              ["published", "Published"],
              ["draft", "Drafts"]
            ] as const
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              className={status === value ? "active" : ""}
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
            >
              {text}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="commerce-products-search"
          value={query}
          placeholder="Search resources"
          aria-label="Search Resources"
          onChange={e => setQuery(e.target.value)}
        />
        <Link className="button" to={createHref}>
          <Plus size={18} aria-hidden="true" />
          New Resource
        </Link>
      </div>
      {hasLegacyCommercial && (
        <div className="actions">
          <Link className="text-link" to="/workspace/creator?tab=campaigns">
            Promotions &amp; Sponsorships
          </Link>
        </div>
      )}
      {partnerships && <CreatorPartnership />}
      <ResourceBundles />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!resources.length ? (
            <LearningEmpty
              title="No resources created yet."
              matching="No matching resources"
              filtered={status !== "all" || !!needle}
              pageEmpty={status === "all" && !needle && state.data.total > 0}
            />
          ) : (
            <div className="commerce-studio-products">
              {resources.map((r: CommunityMap["resources"]) => {
                const editHref = `/workspace/editor/resources/${r.id}?returnTo=${returnTo}`;
                const priceText =
                  r.access === "free" || !r.price?.amount ? "Free" : dollars(r.price.amount);
                const subtitle = [
                  r.format ? label(r.format) : undefined,
                  r.difficulty ? label(r.difficulty) : undefined,
                  r.summary
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <article className="commerce-studio-product" key={r.id}>
                    {r.thumbnailMediaId || r.thumbnail ? (
                      <ResponsiveMedia
                        mediaId={r.thumbnailMediaId}
                        media={r.thumbnail}
                        alt=""
                        imageWidth={256}
                        sizes="112px"
                      />
                    ) : (
                      <div className="commerce-studio-product-fallback" aria-hidden="true">
                        <FileText size={28} />
                      </div>
                    )}
                    <div>
                      <h3>
                        <Link to={r.ownerId === person.id ? editHref : recordPath("resources", r.id)}>
                          {r.title}
                        </Link>
                      </h3>
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                    <div>
                      <strong>{priceText}</strong>
                    </div>
                    <span className="commerce-release-label">
                      <DateLabel value={r.updatedAt} />
                    </span>
                    <Badge tone={r.state === "published" ? "commerce-published" : "neutral"}>
                      {label(r.state)}
                    </Badge>
                    <div className="actions">
                      {r.ownerId === person.id && (
                        <Link className="text-link" to={editHref}>
                          Edit
                        </Link>
                      )}
                      <Link
                        className="text-link commerce-quiet-link"
                        to={recordPath("resources", r.id)}
                      >
                        Open
                      </Link>
                      {r.ownerId === person.id && (
                        <button
                          type="button"
                          className="text-link commerce-quiet-link"
                          onClick={() => setMigrating({ id: r.id, title: r.title })}
                        >
                          Move
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ))}
        {state.data && (
          <PageNavigation {...state.data} pending={state.loading} onPage={selectPage} />
        )}
      </DataState>
      {migrating && (
        <ListingMigrationModal
          sourceKind="resource"
          sourceId={migrating.id}
          sourceTitle={migrating.title}
          onClose={() => setMigrating(undefined)}
          onMigrated={() => void state.refresh()}
        />
      )}
    </div>
  );
}

function LegacyWorkHub({
  creator = false,
  section,
  projectId: givenProject
}: {
  creator?: boolean;
  section?: "project" | "commercial";
  projectId?: string;
}) {
  const [params, setParams] = useSearchParams(),
    person = usePerson()!,
    { workspace } = useWorkspaceSummary(),
    { data: app } = useApp(),
    route = useParams();
  const projectId = givenProject || route.projectId || params.get("projectId") || undefined,
    legacy = params.get("tab") as CommunityKind;
  const tabs: CommunityKind[] =
    section === "commercial"
      ? ["campaigns", "sponsorships"]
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
  if (creator && section !== "commercial") {
    if (["campaigns", "sponsorships"].includes(legacy)) return <WorkHub section="commercial" />;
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
    if (legacy && projectKinds.includes(legacy))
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
    return <Navigate replace to="/workspace/store?tab=resources" />;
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
      : `/workspace/editor/${kind}/new?${projectId ? `projectId=${projectId}&` : ""}returnTo=${encodeURIComponent(section === "project" ? `/manage/${projectId}/work?tab=${kind}` : section === "commercial" ? `/workspace/creator?tab=${kind}` : creator ? "/workspace/creator" : `/workspace/learning?tab=${kind}`)}`;
  return (
    <>
      <PageHead
        variant="operational"
        title={
          section === "commercial"
            ? "Promotions & Sponsorships"
            : section === "project"
              ? titles[kind]!
              : creator
                ? "Your Content"
                : "Learning Activity"
        }
        actions={
          canCreate || (!section && !creator) ? (
            <div className="actions">
              {!section && !creator && (
                <Link className="button subtle" to="/workspace/learning/courses">
                  My Courses
                </Link>
              )}
              {canCreate && (
              <Link className="button subtle" to={create}>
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
      {section === "commercial" && (
        <Link className="back-link" to="/workspace/store?tab=resources">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to My Store
        </Link>
      )}
      {!creator && !section && (
        <SurfaceHubBar
          label="Library"
          ariaLabel="Library surfaces"
          items={[
            { label: "Products", to: "/workspace/library", Icon: ShoppingBag },
            { label: "Courses", to: "/workspace/learning?tab=courses", active: true, Icon: GraduationCap },
            { label: "Glint Games", to: "/workspace/library?collection=glint", Icon: GameController },
            { label: "Bookmarks", to: "/workspace/saved", Icon: BookmarkSimple },
            { label: "My Files", to: "/workspace/files", Icon: File }
          ]}
        />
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
            className={!creator && !section ? "sub-filter-pills" : "tab-bar"}
            aria-label={
              section === "commercial" ? "Promotions & Sponsorships" : "Learning Activity"
            }
          >
            {tabs.map(t => (
              <button
                key={t}
                type="button"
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
                    : "Saved drafts and past items will appear here."
                }
                action={
                  <Link className="button" to={!canCreate ? `/manage/${projectId}/team` : create}>
                    {!canCreate ? "View the Team" : actions[kind]}
                  </Link>
                }
              />
            )
          ) : (
            <div className="managed-records">
              {state.data.items.map((r: CommunityMap[CommunityKind]) =>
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
              )}
            </div>
          ))}
        {state.data && (
          <PageNavigation {...state.data} pending={state.loading} onPage={selectPage} />
        )}
      </DataState>
    </>
  );
}
