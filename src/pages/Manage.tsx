import { RecruitmentCardTools } from "../member-tools/RecruitmentTools";
import { FoundryRichText } from "../components/FoundryRichText";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import "./foundry-creator.css";
import { SectionNavigation } from "../components/SectionNavigation";
import {
  ProjectTeamLifecycle,
  ProjectMembershipHistory,
  RemoveProjectMember
} from "../components/ProjectMembership";
import { useRouteData } from "../app/data";
import { openAlloyConversation } from "../alloy/navigation";
import { WorkHub } from "./WorkHub";
import { RecruitmentFields } from "../components/CollaborationFields";
import { InterestList } from "../components/Interest";
import type { Project } from "../domain/models";
import {
  weeklyLabel,
  roleDisciplines as displayedRoleDisciplines,
  recruitmentPolicy
} from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { lazy, Suspense, useState } from "react";
import { useParams } from "react-router-dom";
import { PageLoader } from "../components/loading/Loaders";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChatCircle,
  CheckCircle,
  PencilSimple,
  Plus
} from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { alloyPath } from "../domain/origins";
import { request } from "../services/api";
import type { CollaborationTerms, Milestone, ProgressUpdate } from "../domain/models";
import {
  Avatar,
  Badge,
  Confirm,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  PageHead,
  RequireSession,
  ProjectMedia,
  Unavailable
} from "../components/ui";
import { TermsEditor } from "../components/TermsEditor";
import { Freshness } from "../components/CollaborationUtilities";
import { profilePath } from "../domain/profile-path";
import { endOfLocalDay } from "../domain/working-time";
import { ProjectHubLink } from "../components/ProjectHubLink";
import { recordPath } from "../components/ExpansionUI";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";

const TeamRadarPanel = lazy(() =>
  import("./ProjectStudioTools").then(module => ({ default: module.TeamRadarPanel }))
);
const ProjectRoadmapSharingTools = lazy(() =>
  import("./ProjectStudioTools").then(module => ({ default: module.ProjectRoadmapSharingTools }))
);
const ProjectClearancePanel = lazy(() =>
  import("./ProjectStudioTools").then(module => ({ default: module.ProjectClearancePanel }))
);
const ProjectContractorGrantsPanel = lazy(() =>
  import("./ProjectStudioTools").then(module => ({ default: module.ProjectContractorGrantsPanel }))
);

export function Manage() {
  return (
    <RequireSession>
      <ProjectManagement />
    </RequireSession>
  );
}
function ProjectManagement() {
  const { counts, refresh } = useRouteData();
  const { projectId, tab = "overview" } = useParams();
  const { data, services } = useApp();
  const person = usePerson()!;
  const task = useTask();
  const p = data.projects.find(p => p.id === projectId);
  const [confirm, setConfirm] = useState<"pause" | "archive" | "delete">();
  const navigate = useNavigate();
  const owner = Boolean(p && p.ownerId === person.id);
  const member = Boolean(
    p && data.memberships.some(m => m.projectId === p.id && m.profileId === person.id)
  );
  const projectHub = useExpansion(
    `project-hub:${p?.id || ""}`,
    () =>
      request<{ hub: { id: string; name: string } | null }>(
        `/alloy/projects/${encodeURIComponent(p!.id)}/hub`
      ),
    { enabled: Boolean(p?.id && (owner || member)) }
  );
  if (!p) return <Unavailable label="Project Workspace" />;
  if (!owner && !member)
    return (
      <div className="container narrow section">
        <Empty
          title="Team Access Required"
          body="The project workspace is available to its owner and accepted team members."
          action={
            <Link className="button" to={`/projects/${p.id}`}>
              View Public Project
            </Link>
          }
        />
      </div>
    );
  const roles = data.roles.filter(r => r.projectId === p.id);
  const applications = data.applications.filter(a => a.projectId === p.id);
  const team = data.memberships.filter(m => m.projectId === p.id);
  const activeAppCount =
    counts?.activeApplications ??
    applications.filter(a => ["submitted", "shortlisted", "offered"].includes(a.status)).length;
  const statusLabel =
    p.status === "draft"
      ? "Draft"
      : p.status === "archived"
        ? "Archived"
        : enumLabel(p.recruitment);
  const manageRail = (
    <AssetActionRail
      eyebrow={owner ? "Project" : "Team Workspace"}
      ariaLabel="Project summary and actions"
      status={
        <Badge tone={p.recruitment === "active" ? "active" : "neutral"}>{statusLabel}</Badge>
      }
      summary={[
        { label: "Roles", value: roles.length },
        { label: "Team", value: counts?.memberships ?? team.length },
        { label: "Active Apps", value: activeAppCount },
        { label: "Next Milestone", value: p.nextMilestone || "Not set" }
      ]}
      actions={
        <>
          {owner && (
            <Link className="button" to={`/projects/${p.id}/edit`}>
              <PencilSimple size={16} aria-hidden="true" />
              {controlLabel(p.status === "draft" ? "Resume draft" : "Edit project")}
            </Link>
          )}
          <ProjectHubLink projectId={p.id} />
          {owner && !projectHub.loading && projectHub.data !== undefined && !projectHub.data.hub && (
            <Link
              className="button subtle"
              to={alloyPath(
                `/alloy/communities/new?projectId=${encodeURIComponent(p.id)}&name=${encodeURIComponent(p.name)}`
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Launch Team Hub
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          )}
          {owner && p.status === "published" && (
            <Link
              className="button subtle"
              to={`/workspace/editor/campaigns/new?targetKind=project&targetId=${p.id}&returnTo=${encodeURIComponent(`/manage/${p.id}`)}`}
            >
              Promote Project
            </Link>
          )}
          <Link className="button subtle" to={`/projects/${p.id}`}>
            View Public Project <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </>
      }
    />
  );
  return (
    <PageFrame className="foundry-page foundry-management">
      <Link className="back-link" to="/workspace/projects">
        <ArrowLeft size={16} />
        Projects
      </Link>
      <header className="management-project-header">
        {(p.coverMediaId || (p.cover && (p.preview === "image" || p.preview === "product"))) && (
          <div className="management-project-media">
            <ProjectMedia project={p} />
          </div>
        )}
        <PageHead
          variant="operational"
          eyebrow={owner ? "Project Management" : "Team Workspace"}
          title={p.name}
          body={p.tagline}
        />
      </header>
      <AssetEditorShell rail={manageRail}>
      <SectionNavigation
        label="Project Management"
        value={
          tab === "recruitment" || tab === "team"
            ? "team"
            : tab === "updates" || tab === "milestones" || tab === "roadmap"
              ? "milestones"
              : tab === "work" || tab === "terms"
                ? "terms"
                : tab
        }
        items={[
          { value: "overview", href: `/manage/${p.id}/overview`, label: "Overview" },
          { value: "team", href: `/manage/${p.id}/team`, label: "Hiring & Team" },
          { value: "milestones", href: `/manage/${p.id}/milestones`, label: "Roadmap & Sharing" },
          { value: "terms", href: `/manage/${p.id}/terms`, label: "Terms & Clearance" },
          ...(owner ? [{ value: "settings", href: `/manage/${p.id}/settings`, label: "Settings" }] : [])
        ]}
      />
      {tab === "work" ? (
        <div className="form-stack">
          <div className="sub-filter-pills" role="group" aria-label="Terms and clearance views">
            <Link className="" to={`/manage/${p.id}/terms`}>
              Terms &amp; Clearance
            </Link>
            <Link className="active" to={`/manage/${p.id}/work`}>
              Contributions &amp; Wrap-Ups
            </Link>
          </div>
          <WorkHub section="project" projectId={p.id} />
        </div>
      ) : tab === "overview" ? (
        <>
          <div className="management-overview">
            <section className="panel">
              <p className="eyebrow">Next Milestone</p>
              <h2>{p.nextMilestone || "Set Your Next Milestone"}</h2>
              <div className="actions">
                <Link className="text-link" to={`/manage/${p.id}/milestones`}>
                  Manage Milestones <ArrowRight size={16} />
                </Link>
              </div>
            </section>
            <div className="management-stats">
              <Link className="management-stat" to={`/manage/${p.id}/recruitment`}>
                <span>Roles</span>
                <strong>{roles.length}</strong>
              </Link>
              <Link className="management-stat" to={`/manage/${p.id}/team`}>
                <span>Team Members</span>
                <strong>{counts?.memberships ?? team.length}</strong>
              </Link>
              <Link className="management-stat" to={`/manage/${p.id}/recruitment`}>
                <span>Active Applications</span>
                <strong>
                  {counts?.activeApplications ??
                    applications.filter(a =>
                      ["submitted", "shortlisted", "offered"].includes(a.status)
                    ).length}
                </strong>
              </Link>
            </div>
          </div>
          <section className="panel">
            <h2>Current Project Scope</h2>
            <p>{p.overview || "Add an overview in the project editor."}</p>
            <div className="tags">
              {p.stack.map(s => (
                <Badge key={s}>{s}</Badge>
              ))}
              <Badge>{enumLabel(p.funding)}</Badge>
            </div>
          </section>
          <div className="management-activity-grid">
            <section className="panel">
              <div className="section-heading">
                <h2>Recent Updates</h2>
                <Link className="text-link" to={`/manage/${p.id}/updates`}>
                  All Updates
                  <ArrowRight size={16} />
                </Link>
              </div>
              {data.updates
                .filter(
                  update => update.projectId === p.id && (owner || update.status === "published")
                )
                .slice(0, 2)
                .map(update => (
                  <article className="management-update" key={update.id}>
                    <h3>{update.title}</h3>
                    <DateLabel value={update.createdAt} />
                    <p>{update.body}</p>
                  </article>
                ))}
              {!data.updates.some(
                update => update.projectId === p.id && (owner || update.status === "published")
              ) && <p className="muted">No project updates yet.</p>}
            </section>
            <aside className="panel">
              <h2>Project Activity</h2> <Freshness projectId={p.id} />
              <div className="actions">
                <Link
                  className="text-link"
                  to={`/workspace/editor/contributions/new?projectId=${p.id}`}
                >
                  Submit a Contribution
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {owner && (
                  <Link
                    className="text-link"
                    to={`/workspace/editor/wrapUps/new?projectId=${p.id}`}
                  >
                    Write a Project Wrap-Up
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
                {!owner && (
                  <Link
                    className="text-link"
                    to={`/workspace/editor/references/new?projectId=${p.id}`}
                  >
                    Write an Owner Reference
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </aside>
          </div>
        </>
      ) : tab === "recruitment" ? (
        <>
          <div className="sub-filter-pills" role="group" aria-label="Hiring and team views">
            <Link className="" to={`/manage/${p.id}/team`}>
              Team Roster &amp; Radar
            </Link>
            <Link className="active" to={`/manage/${p.id}/recruitment`}>
              Open Roles &amp; Applications
            </Link>
          </div>
          <div className="section-heading">
            <h2>Roles & Project Applications</h2>
            {owner && (
              <Link className="text-link" to={`/projects/${p.id}/edit`}>
                Edit Roles
              </Link>
            )}
          </div>
          {!recruitmentPolicy(p).apply && (
            <div className="info-box">{recruitmentPolicy(p).reason}</div>
          )}
          {owner && <RecruitmentCardTools projectId={p.id} />}
          {owner && (
            <p className="small muted">
              Recruitment status, who can apply and recruitment type are in{" "}
              <Link className="text-link" to={`/manage/${p.id}/settings`}>
                Recruitment Settings
              </Link>
              . Applicant bids are automatically refunded and open roles pause if an application goes
              21 days with zero owner response.
            </p>
          )}
          <div className="manage-role-list">
            {roles.map(r => (
              <section className="panel" key={r.id} id={`role-${r.id}`}>
                <div className="section-heading">
                  <div>
                    <h3>{r.title}</h3>
                    <span className="small muted">
                      {displayedRoleDisciplines(r).map(enumLabel).join(" / ")} ·{" "}
                      {weeklyLabel(r.terms)}
                    </span>
                  </div>
                  <div className="actions">
                    {owner && (
                      <Link
                        className="button subtle small"
                        to={`/workspace/editor/rolePlans/new?projectId=${p.id}&roleId=${r.id}`}
                      >
                        Recruitment Plan & Screening
                      </Link>
                    )}
                    <Badge>
                      {
                        recruitmentPolicy(
                          p,
                          r,
                          counts?.[`role:${r.id}`] ??
                            data.memberships.filter(member => member.roleId === r.id).length
                        ).label
                      }
                    </Badge>
                    {owner && (
                      <button
                        className="button subtle small"
                        disabled={task.pending}
                        onClick={() => {
                          void task.run(
                            async () => {
                              await services.projects.setRoleStatus(
                                r.id,
                                r.status === "open" ? "closed" : "open"
                              );
                              await refresh();
                            },
                            r.status === "open" ? "Role closed." : "Role reopened."
                          );
                        }}
                      >
                        {controlLabel(r.status === "open" ? "Close role" : "Reopen role")}
                      </button>
                    )}
                  </div>
                </div>
                {applications
                  .filter(a => a.roleId === r.id)
                  .map(a => (
                    <Link
                      className="activity-row"
                      key={a.id}
                      to={`/workspace/applications/${a.id}`}
                    >
                      <Avatar
                        person={data.profiles.find(p => p.id === a.applicantId)}
                        size="small"
                      />
                      <div className="grow">
                        <strong>
                          {data.profiles.find(p => p.id === a.applicantId)?.name ||
                            "Private Applicant"}
                        </strong>
                        <p className="small">{a.message.slice(0, 110)}</p>
                      </div>
                      <Badge>{enumLabel(a.status)}</Badge>
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                {!applications.some(a => a.roleId === r.id) && (
                  <p className="small muted">No applications to this role yet.</p>
                )}
                <div className="actions">
                  <Link className="text-link small" to={`/projects/${p.id}/roles/${r.id}`}>
                    Role Details <ArrowRight size={15} />
                  </Link>
                  {owner && (
                    <Link className="text-link small" to="/people">
                      Find Someone to Invite <ArrowRight size={15} />
                    </Link>
                  )}
                </div>
              </section>
            ))}
          </div>
          {owner && (
            <section className="manage-interest">
              <h2>Interest Messages</h2>
              <InterestList projectId={p.id} />
            </section>
          )}
          <ErrorBox error={task.error} />
        </>
      ) : tab === "team" ? (
        <div className="form-stack">
          <div className="sub-filter-pills" role="group" aria-label="Hiring and team views">
            <Link className="active" to={`/manage/${p.id}/team`}>
              Team Roster &amp; Radar
            </Link>
            <Link className="" to={`/manage/${p.id}/recruitment`}>
              Open Roles &amp; Applications
            </Link>
          </div>
          <section className="panel">
            <div className="section-heading">
              <h2>Team Roster</h2>
              <Badge>
                {team.length} {team.length === 1 ? "Member" : "Members"}
              </Badge>
            </div>
            <ProjectTeamLifecycle project={p} />
            {team.map(m => {
              const profile = data.profiles.find(p => p.id === m.profileId);
              return (
                <div className="roster-row" key={m.id}>
                  <Avatar person={profile} />
                  <div className="grow">
                    <h3>
                      {profile ? (
                        <Link to={profilePath(profile)}>{profile.name}</Link>
                      ) : (
                        "Private Profile"
                      )}
                    </h3>
                    <p>{m.title}</p>
                    {m.firstDeliverable && (
                      <div className="small">
                        <strong>First Contribution</strong>
                        <FoundryRichText text={m.firstDeliverable} />
                      </div>
                    )}
                    {(m.onboardingResourceIds || []).map(id => (
                      <p key={id}>
                        <Link className="text-link small" to={recordPath("resources", id)}>
                          Onboarding Resource
                        </Link>
                      </p>
                    ))}
                    <span className="small muted">
                      Joined <DateLabel value={m.joinedAt} />
                    </span>
                  </div>
                  <Badge>{enumLabel(m.permission)}</Badge>
                  {owner && m.profileId !== p.ownerId && (
                    <RemoveProjectMember projectId={p.id} membershipId={m.id} />
                  )}
                  {m.offerId && (owner || m.profileId === person.id) && (
                    <Link className="text-link small" to={`/workspace/offers/${m.offerId}`}>
                      Accepted Terms · R{m.acceptedRevision}
                    </Link>
                  )}
                  {profile && profile.id !== person.id && (
                    <button
                      aria-label="Open Conversation in Alloy (Opens in a New Tab)"
                      className="button subtle small"
                      disabled={task.pending}
                      onClick={() => {
                        void task.run(async () => {
                          await openAlloyConversation(() =>
                            services.messaging.start(p.id, owner ? profile.id : p.ownerId, m.roleId)
                          );
                        });
                      }}
                    >
                      <ChatCircle size={18} aria-hidden="true" />
                      Message
                    </button>
                  )}
                </div>
              );
            })}
            <ErrorBox error={task.error} />
          </section>
          <ProjectMembershipHistory projectId={p.id} />
          {owner && (
            <Suspense fallback={<PageLoader label="Loading Team Tools…" />}>
              <ProjectContractorGrantsPanel projectId={p.id} />
              <TeamRadarPanel projectId={p.id} />
            </Suspense>
          )}
        </div>
      ) : tab === "updates" ? (
        <div className="form-stack">
          <div className="sub-filter-pills" role="group" aria-label="Roadmap and sharing views">
            <Link className="" to={`/manage/${p.id}/milestones`}>
              Milestones &amp; Portals
            </Link>
            <Link className="active" to={`/manage/${p.id}/updates`}>
              Progress Updates
            </Link>
          </div>
          <UpdateManager projectId={p.id} owner={owner} />
        </div>
      ) : tab === "milestones" || tab === "roadmap" ? (
        <div className="form-stack">
          <div className="sub-filter-pills" role="group" aria-label="Roadmap and sharing views">
            <Link className="active" to={`/manage/${p.id}/milestones`}>
              Milestones &amp; Portals
            </Link>
            <Link className="" to={`/manage/${p.id}/updates`}>
              Progress Updates
            </Link>
          </div>
          <MilestoneManager projectId={p.id} owner={owner} />
          {owner && (
            <Suspense fallback={<PageLoader label="Loading sharing tools…" />}>
              <ProjectRoadmapSharingTools projectId={p.id} />
            </Suspense>
          )}
        </div>
      ) : tab === "terms" ? (
        <div className="form-stack">
          <div className="sub-filter-pills" role="group" aria-label="Terms and clearance views">
            <Link className="active" to={`/manage/${p.id}/terms`}>
              Terms &amp; Clearance
            </Link>
            <Link className="" to={`/manage/${p.id}/work`}>
              Contributions &amp; Wrap-Ups
            </Link>
          </div>
          <ProjectTerms projectId={p.id} owner={owner} terms={p.terms} />
          {owner && (
            <Suspense fallback={<PageLoader label="Loading clearance report…" />}>
              <ProjectClearancePanel projectId={p.id} />
            </Suspense>
          )}
        </div>
      ) : tab === "settings" && owner ? (
        <div className="settings-form manage-settings">
          <section className="panel">
            <div className="manage-setting-row">
              <div>
                <h2>Project Visibility & Content</h2>
              </div>
              <Link className="button subtle small" to={`/projects/${p.id}/edit`}>
                Edit Project Settings <ArrowRight size={17} />
              </Link>
            </div>
          </section>
          <section className="panel">
            <div className="manage-setting-row">
              <div>
                <h2>Recruitment</h2>
                <p className="muted">
                  Pausing disables applications, invitations, offers and offer acceptance. The
                  public page stays visible.
                </p>
                <Badge>{enumLabel(p.recruitment)}</Badge>
              </div>
              {p.status === "published" && (
                <div className="actions">
                  {p.recruitment === "active" ? (
                    <button className="button subtle small" onClick={() => setConfirm("pause")}>
                      Pause Recruitment
                    </button>
                  ) : (
                    <button
                      className="button small"
                      disabled={task.pending}
                      onClick={() => {
                        void task.run(
                          () => services.projects.setRecruitment(p.id, "active"),
                          "Recruitment resumed."
                        );
                      }}
                    >
                      Resume Recruitment
                    </button>
                  )}
                </div>
              )}
            </div>
            {owner && <RecruitmentSettings key={`${p.id}:${p.editingRevision ?? 0}`} project={p} />}
          </section>
          <section className="panel">
            <div className="manage-setting-row">
              <div>
                <h2>Archive Project</h2>
                <p className="muted">
                  Archiving removes the listing from discovery and withdraws open offers. The team
                  keeps workspace access.
                </p>
              </div>
              <button
                className="button subtle small"
                disabled={p.status === "archived"}
                onClick={() => setConfirm("archive")}
              >
                Archive Project
              </button>
            </div>
          </section>
          <section className="panel">
            <div className="manage-setting-row">
              <div>
                <h2>Delete Project</h2>
                <p className="muted">
                  Deleting permanently removes the project and its roles, updates, and milestones.
                  Projects with members or applicants can't be deleted, so archive them instead.
                </p>
              </div>
              <button
                className="button danger small manage-delete-project"
                onClick={() => setConfirm("delete")}
              >
                Delete Project
              </button>
            </div>
          </section>
          <ErrorBox error={task.error} />
        </div>
      ) : (
        <Empty
          title="This Workspace Section Is Unavailable"
          body="Choose one of the project tabs above to continue."
        />
      )}
      </AssetEditorShell>
      {confirm && (
        <Confirm
          title={
            confirm === "pause"
              ? "Pause Recruitment?"
              : confirm === "delete"
                ? "Delete This Project?"
                : "Archive This Project?"
          }
          body={
            confirm === "pause"
              ? "The project will show as paused. Applications, invitations, and offers can't be sent or accepted until you resume."
              : confirm === "delete"
                ? "The project, its roles, updates and milestones will be removed for good. This can't be undone."
                : "The project will be removed from discovery, recruitment will stop, and open offers will be withdrawn. The team keeps workspace access."
          }
          confirmLabel={
            confirm === "pause"
              ? "Pause recruitment"
              : confirm === "delete"
                ? "Delete project"
                : "Archive project"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={() =>
            confirm === "pause"
              ? services.projects.setRecruitment(p.id, "paused")
              : confirm === "delete"
                ? services.projects
                    .deleteDraft(p.id)
                    .then(() => navigate("/workspace/projects", { replace: true }))
                : services.projects.archive(p.id)
          }
        />
      )}
    </PageFrame>
  );
}
function UpdateManager({ projectId, owner }: { projectId: string; owner: boolean }) {
  const { data, services } = useApp();
  const task = useTask();
  const [editing, setEditing] = useState<string>();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<ProgressUpdate["status"]>("published");
  const updates = data.updates
    .filter(u => u.projectId === projectId && (owner || u.status === "published"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="manage-split">
      <section>
        {owner && (
          <form
            className="panel form-stack"
            onSubmit={e => {
              e.preventDefault();
              void task.run(
                async () => {
                  await services.progress.saveUpdate(projectId, { title, body, status }, editing);
                  setEditing(undefined);
                  setTitle("");
                  setBody("");
                },
                status === "published" ? "Project update published." : "Update draft saved."
              );
            }}
          >
            <div className="split-header">
              <h2>{editing ? "Edit Progress Update" : "Share Project Progress"}</h2>
              <label className="button subtle small" style={{ cursor: "pointer" }}>
                Import Markdown (.md)
                <input
                  type="file"
                  accept=".md,.markdown,text/markdown,text/plain"
                  hidden
                  onChange={e => {
                    const file = e.target.files?.[0];
                    e.currentTarget.value = "";
                    if (!file) return;
                    void file.text().then(raw => {
                      let content = raw.replace(/\r\n?/g, "\n").trim();
                      let parsedTitle = "";
                      const fm = /^---\n([\s\S]*?)\n---\n?/.exec(content);
                      if (fm) {
                        const titleMatch = /^title:\s*["']?(.+?)["']?\s*$/m.exec(fm[1]);
                        if (titleMatch) parsedTitle = titleMatch[1].trim();
                        content = content.slice(fm[0].length).trim();
                      }
                      const h1 = /^#\s+(.+)\n+/.exec(content);
                      if (h1) {
                        if (!parsedTitle) parsedTitle = h1[1].trim();
                        content = content.slice(h1[0].length).trim();
                      }
                      if (parsedTitle) setTitle(parsedTitle.slice(0, 140));
                      setBody(content.slice(0, 10000));
                    });
                  }}
                />
              </label>
            </div>
            <Field label="Update Title" required>
              <input
                value={title}
                minLength={5}
                required
                onChange={e => setTitle(e.target.value)}
              />
            </Field>
            <Field
              label="Progress and Next Steps"
              required
              hint="At least 30 characters. Share what changed and what's next."
            >
              <textarea
                rows={7}
                value={body}
                minLength={30}
                required
                onChange={e => setBody(e.target.value)}
              />
            </Field>
            <Field label="Publication">
              <select
                value={status}
                onChange={e => setStatus(e.target.value as ProgressUpdate["status"])}
              >
                <option value="published">Publish to Public Project</option>
                <option value="draft">Save as Private Draft</option>
              </select>
            </Field>
            <ErrorBox error={task.error} />
            <div className="actions">
              <button className="button" disabled={task.pending}>
                {controlLabel(
                  editing ? (
                    "Save update"
                  ) : status === "published" ? (
                    "Publish update"
                  ) : (
                    "Save update draft"
                  )
                )}
              </button>
              {editing && (
                <button
                  className="button subtle"
                  type="button"
                  onClick={() => {
                    setEditing(undefined);
                    setTitle("");
                    setBody("");
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        )}
      </section>
      <section>
        <h2>Progress History</h2>
        {updates.length ? (
          updates.map(u => (
            <article className="panel" key={u.id}>
              <div className="section-heading">
                <DateLabel value={u.createdAt} />
                <Badge>{enumLabel(u.status)}</Badge>
              </div>
              <h3>{u.title}</h3>
              <p className="preserve-lines">{u.body}</p>
              {owner && (
                <button
                  className="text-link"
                  onClick={() => {
                    setEditing(u.id);
                    setTitle(u.title);
                    setBody(u.body);
                    setStatus(u.status);
                  }}
                >
                  Edit Update <ArrowRight size={16} />
                </button>
              )}
            </article>
          ))
        ) : (
          <Empty
            title="No Updates Yet"
            body="A published update will appear on the public project and in the feeds of people following it."
          />
        )}
      </section>
    </div>
  );
}
function MilestoneManager({ projectId, owner }: { projectId: string; owner: boolean }) {
  const { data, services } = useApp();
  const { refresh } = useRouteData();
  const task = useTask();
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const milestones = data.milestones.filter(m => m.projectId === projectId);
  return (
    <div className="manage-split">
      <section>
        <h2>Project Milestones</h2>
        {milestones.map(m => (
          <div className="panel milestone-card" key={m.id}>
            <CheckCircle size={23} className={m.status === "complete" ? "accent" : "muted"} />
            <div className="grow">
              <h3>{m.title}</h3>
              <p className="small muted">
                Target: <DateLabel value={m.dueAt} />
              </p>
            </div>
            {owner ? (
              <select
                aria-label={`Status for ${m.title}`}
                value={m.status}
                onChange={e => {
                  const status = e.target.value as Milestone["status"];
                  void task.run(async () => {
                    await services.progress.milestone(
                      projectId,
                      { title: m.title, dueAt: m.dueAt, status },
                      m.id
                    );
                    await refresh();
                  }, "Milestone updated.");
                }}
                disabled={task.pending}
              >
                {["planned", "in progress", "complete"].map(s => (
                  <option value={s} key={s}>
                    {enumLabel(s)}
                  </option>
                ))}
              </select>
            ) : (
              <Badge>{enumLabel(m.status)}</Badge>
            )}
          </div>
        ))}
        {!milestones.length && (
          <Empty
            title="No Milestones Yet"
            body="Project owners can add milestones and update their status here."
          />
        )}
        <ErrorBox error={task.error} />
      </section>
      {owner && (
        <form
          className="panel fit form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(async () => {
              await services.progress.milestone(projectId, {
                title,
                dueAt: endOfLocalDay(dueAt),
                status: "planned"
              });
              setTitle("");
              await refresh();
            }, "Milestone added.");
          }}
        >
          <h2>Add a Milestone</h2>
          <Field label="Milestone Title" required>
            <input value={title} onChange={e => setTitle(e.target.value)} minLength={5} required />
          </Field>
          <Field label="Target Date" required>
            <input
              type="date"
              value={dueAt}
              min="2000-01-01"
              max="9999-12-31"
              onChange={e => setDueAt(e.target.value)}
              required
            />
          </Field>
          <button className="button" disabled={task.pending}>
            <Plus size={17} />
            Add Milestone
          </button>
        </form>
      )}
    </div>
  );
}
function ProjectTerms({
  projectId,
  owner,
  terms
}: {
  projectId: string;
  owner: boolean;
  terms: CollaborationTerms;
}) {
  const { data, services } = useApp();
  const task = useTask();
  const [draft, setDraft] = useState(terms);
  const p = data.projects.find(p => p.id === projectId)!;
  return (
    <div className="manage-split">
      <form
        className="panel form-stack"
        noValidate
        onSubmit={e => {
          e.preventDefault();
          void task.run(
            () => services.projects.updateTerms(projectId, draft),
            "Project terms revision saved. Existing offers retain their accepted terms."
          );
        }}
      >
        <h2>Project Collaboration Terms</h2>
        <p className="muted">
          Changes apply to the project page. Existing offer terms remain unchanged.
        </p>
        {owner ? (
          <TermsEditor value={draft} onChange={setDraft} />
        ) : (
          <dl className="editorial-dl">
            {Object.entries(terms).map(([k, v]) => (
              <div key={k}>
                <dt>{enumLabel(k)}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <ErrorBox error={task.error} />
        {owner && (
          <button className="button" disabled={task.pending}>
            {controlLabel("Save new terms revision")}
          </button>
        )}
      </form>
      <section>
        <h2>Terms History</h2>
        {p.termsHistory.length ? (
          p.termsHistory
            .slice()
            .reverse()
            .map(rev => (
              <details className="panel" key={rev.revision}>
                <summary>
                  Revision {rev.revision} · {new Date(rev.createdAt).toLocaleDateString()}
                </summary>
                <dl className="editorial-dl">
                  {Object.entries(rev.terms).map(([k, v]) => (
                    <div key={k}>
                      <dt>{enumLabel(k)}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))
        ) : (
          <p className="muted">No revisions yet.</p>
        )}
      </section>
    </div>
  );
}
function RecruitmentSettings({ project }: { project: Project }) {
  const { refresh } = useRouteData();
  const { data, services } = useApp(),
    task = useTask();
  const [value, setValue] = useState(project);
  return (
    <form
      className="recruitment-settings form-stack"
      onSubmit={e => {
        e.preventDefault();
        void task.run(async () => {
          await services.projects.save(
            {
              ...project,
              recruitment: value.recruitment,
              applicationAccess: value.applicationAccess,
              recruitmentType: value.recruitmentType,
              interestNeeds: value.interestNeeds
            },
            data.roles.filter(r => r.projectId === project.id),
            project.id,
            undefined,
            project.editingRevision ?? 0
          );
          await refresh();
        }, "Recruitment settings saved.");
      }}
    >
      <RecruitmentFields value={value} onChange={patch => setValue({ ...value, ...patch })} />
      <ErrorBox error={task.error} />
      <button className="button subtle" disabled={task.pending}>
        {"Save Recruitment Settings"}
      </button>
    </form>
  );
}
