import { RecruitmentCardTools } from "../member-tools/RecruitmentTools";
import { FoundryRichText } from "../components/FoundryRichText";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import { SectionNavigation } from "../components/SectionNavigation";
import { ProjectTeamLifecycle, ProjectMembershipHistory, RemoveProjectMember } from "../components/ProjectMembership";
import { useRouteData } from "../app/data";
import { openAlloyConversation } from "../alloy/navigation";
import { WorkHub } from "./WorkHub";
import { RecruitmentFields } from "../components/CollaborationFields";
import { InterestList } from "../components/Interest";
import type { Project } from "../domain/models";
import {
  weeklyLabel,
  roleDisciplines as displayedRoleDisciplines,
  recruitmentPolicy,
} from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Plus,
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type {
  CollaborationTerms,
  Milestone,
  ProgressUpdate,
} from "../domain/models";
import {
  Avatar,
  Badge,
  Confirm,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  PageHead,
  Pending,
  RequireSession,
  ProjectMedia,
  Unavailable,
} from "../components/ui";
import { TermsEditor } from "../components/TermsEditor";
import {
  Freshness,
  CommunityModeration,
} from "../components/CollaborationUtilities";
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
  const p = data.projects.find((p) => p.id === projectId);
  const [confirm, setConfirm] = useState<"pause" | "archive">();
  if (!p) return <Unavailable label="Project Workspace" />;
  const owner = p.ownerId === person.id;
  const member = data.memberships.some(
    (m) => m.projectId === p.id && m.profileId === person.id,
  );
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
  const roles = data.roles.filter((r) => r.projectId === p.id);
  const applications = data.applications.filter((a) => a.projectId === p.id);
  const team = data.memberships.filter((m) => m.projectId === p.id);
  return (
    <PageFrame className="foundry-page foundry-management">
      <Link className="back-link" to="/workspace/projects">
        <ArrowLeft size={16} />
        Your Projects
      </Link>
      <header className="management-project-header"><div className="management-project-media"><ProjectMedia project={p} /></div>
        <PageHead
        variant="operational"
        eyebrow={owner ? "Project Management" : "Team Workspace"}
        title={p.name}
        body={p.tagline}
        actions={
          <>
            <Badge tone={p.recruitment === "active" ? "active" : "neutral"}>
              {p.status === "draft"
                ? "Draft"
                : p.status === "archived"
                  ? "Archived"
                  : enumLabel(p.recruitment)}
            </Badge>
            {owner && p.status === "published" && (
              <Link
                className="text-link"
                to={`/workspace/editor/campaigns/new?targetKind=project&targetId=${p.id}&returnTo=${encodeURIComponent(`/manage/${p.id}`)}`}
              >
                Promote Project
              </Link>
            )}
            <Link className="button subtle" to={`/projects/${p.id}`}>
              Public Page <ArrowRight size={16} />
            </Link>
          </>
        }
      />
      </header>
      <SectionNavigation label="Project Management" value={tab}
        items={["overview", "recruitment", "team", "updates", "milestones", "terms", "work", ...(owner ? ["settings"] : [])].map(value => ({ value, href: `/manage/${p.id}/${value}`, label: value === "work" ? "Project Activity" : enumLabel(value) }))}
      />
      {tab === "work" ? (
        <WorkHub section="project" projectId={p.id} />
      ) : tab === "overview" ? (
        <>
          <div className="management-overview">
            <section className="panel">
              <p className="eyebrow">Next Milestone</p>
              <h2>{p.nextMilestone || "Define the Next Scope"}</h2>
              <div className="actions">
                {owner && (
                  <Link className="button" to={`/projects/${p.id}/edit`}>
                    {controlLabel(
                      p.status === "draft" ? "Resume draft" : "Edit project",
                    )}
                    <ArrowRight size={17} />
                  </Link>
                )}
                <Link className="text-link" to={`/manage/${p.id}/milestones`}>
                  Milestones <ArrowRight size={16} />
                </Link>
              </div>
            </section>
            <div className="management-stats">
              <Link className="management-stat" to={`/manage/${p.id}/recruitment`}>
                <span>Roles</span>
                <strong>
                  {roles.length}
                </strong>
              </Link>
              <Link className="management-stat" to={`/manage/${p.id}/team`}>
                <span>Team Members</span>
                <strong>{counts?.memberships ?? team.length}</strong>
              </Link>
              <Link className="management-stat" to={`/manage/${p.id}/recruitment`}>
                <span>Active Applications</span>
                <strong>
                  {
                    counts?.activeApplications ?? applications.filter((a) =>
                      ["submitted", "shortlisted", "offered"].includes(
                        a.status,
                      ),
                    ).length
                  }
                </strong>
              </Link>
            </div>
          </div>
          <section className="panel">
            <h2>Current Project Scope</h2>
            <p>{p.overview || "Add an overview in the project editor."}</p>
            <div className="tags">
              {p.stack.map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
              <Badge>{enumLabel(p.funding)}</Badge>
            </div>
          </section>
          <div className="management-activity-grid"><section className="panel"><div className="section-heading"><h2>Recent Updates</h2><Link className="text-link" to={`/manage/${p.id}/updates`}>All Updates<ArrowRight size={16} /></Link></div>{data.updates.filter(update => update.projectId === p.id && (owner || update.status === "published")).slice(0, 2).map(update => <article className="management-update" key={update.id}><h3>{update.title}</h3><DateLabel value={update.createdAt} /><p>{update.body}</p></article>)}{!data.updates.some(update => update.projectId === p.id && (owner || update.status === "published")) && <p className="muted">No project updates yet.</p>}</section><aside className="panel"><h2>Project Activity</h2>          <Freshness projectId={p.id} />
          <div className="actions">
            <Link
              className="text-link"
              to={`/workspace/editor/contributions/new?projectId=${p.id}`}
            >
              Submit a Contribution
            </Link>
            {owner && (
              <Link
                className="text-link"
                to={`/workspace/editor/wrapUps/new?projectId=${p.id}`}
              >
                Write a Project Wrap-Up
              </Link>
            )}
            {!owner && (
              <Link
                className="text-link"
                to={`/workspace/editor/references/new?projectId=${p.id}`}
              >
                Write an Owner Reference
              </Link>
            )}
          </div>
<Link className="management-activity-link" to={`/manage/${p.id}/work`}>Contributions & Shared Work<ArrowRight size={16} /></Link><Link className="management-activity-link" to={`/manage/${p.id}/team`}>Team & Membership History<ArrowRight size={16} /></Link></aside></div>
        </>
      ) : tab === "recruitment" ? (
        <>
          <div className="section-heading">
            <h2>Roles & Project Bids</h2>
            {owner && (
              <Link
                className="button subtle"
                to={`/projects/${p.id}/edit?step=5`}
              >
                <Plus size={17} />
                Edit Roles
              </Link>
            )}
          </div>
          {!recruitmentPolicy(p).apply && (
            <div className="info-box">{recruitmentPolicy(p).reason}</div>
          )}
          {owner && <RecruitmentCardTools projectId={p.id} />}
          {owner && <RecruitmentSettings key={`${p.id}:${p.editingRevision ?? 0}`} project={p} />}
          {owner && (
            <section>
              <h2>Interest Messages</h2>
              <InterestList projectId={p.id} />
            </section>
          )}
          <div className="manage-role-list">
            {roles.map((r) => (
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
                    <Badge>{recruitmentPolicy(p, r, counts?.[`role:${r.id}`] ?? data.memberships.filter(member => member.roleId === r.id).length).label}</Badge>
                    {owner && (
                      <button
                        className="button subtle small"
                        disabled={task.pending}
                        onClick={() => {
                          void task.run(
                            async () => {
                              await services.projects.setRoleStatus(r.id, r.status === "open" ? "closed" : "open");
                              await refresh();
                            },
                            r.status === "open"
                              ? "Role closed."
                              : "Role reopened.",
                          );
                        }}
                      >
                        {controlLabel(
                          r.status === "open" ? "Close role" : "Reopen role",
                        )}
                      </button>
                    )}
                  </div>
                </div>
                {applications
                  .filter((a) => a.roleId === r.id)
                  .map((a) => (
                    <Link
                      className="activity-row"
                      key={a.id}
                      to={`/workspace/applications/${a.id}`}
                    >
                      <Avatar
                        person={data.profiles.find(
                          (p) => p.id === a.applicantId,
                        )}
                        size="small"
                      />
                      <div className="grow">
                        <strong>
                          {data.profiles.find((p) => p.id === a.applicantId)
                            ?.name || "Private Applicant"}
                        </strong>
                        <p className="small">{a.message.slice(0, 110)}</p>
                      </div>
                      <Badge>{enumLabel(a.status)}</Badge>
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                {!applications.some((a) => a.roleId === r.id) && (
                  <p className="small muted">
                    No applications to this role yet.
                  </p>
                )}
                <div className="actions">
                  <Link
                    className="text-link small"
                    to={`/projects/${p.id}/roles/${r.id}`}
                  >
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
          <ErrorBox error={task.error} />
        </>
      ) : tab === "team" ? (
        <div className="form-stack">
        <section className="panel">
          <div className="section-heading">
            <h2>Team Roster</h2>
            <Badge>{team.length} Members</Badge>
          </div>
          <ProjectTeamLifecycle project={p} />
          {team.map((m) => {
            const profile = data.profiles.find((p) => p.id === m.profileId);
            return (
              <div className="roster-row" key={m.id}>
                <Avatar person={profile} />
                <div className="grow">
                  <h3>
                    {profile ? (
                      <Link to={`/people/${profile.id}`}>{profile.name}</Link>
                    ) : (
                      "Private Profile"
                    )}
                  </h3>
                  <p>{m.title}</p>
                  {m.firstDeliverable && (
                    <div className="small"><strong>First Contribution</strong><FoundryRichText text={m.firstDeliverable} /></div>
                  )}
                  {(m.onboardingResourceIds || []).map((id) => (
                    <p key={id}>
                      <Link className="text-link small" to={`/learning/${id}`}>
                        Onboarding Resource
                      </Link>
                    </p>
                  ))}
                  <span className="small muted">
                    Joined <DateLabel value={m.joinedAt} />
                  </span>
                </div>
                <Badge>{enumLabel(m.permission)}</Badge>
                {owner && m.profileId !== p.ownerId && <RemoveProjectMember projectId={p.id} membershipId={m.id} />}
                {m.offerId && (owner || m.profileId === person.id) && (
                  <Link
                    className="text-link small"
                    to={`/workspace/offers/${m.offerId}`}
                  >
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
                          services.messaging.start(
                            p.id,
                            owner ? profile.id : p.ownerId,
                            m.roleId,
                          ),
                        );
                      });
                    }}
                  >
                    Message
                  </button>
                )}
              </div>
            );
          })}
          <ErrorBox error={task.error} />
        </section>
        <ProjectMembershipHistory projectId={p.id} />
        </div>
      ) : tab === "updates" ? (
        <UpdateManager projectId={p.id} owner={owner} />
      ) : tab === "milestones" ? (
        <MilestoneManager projectId={p.id} owner={owner} />
      ) : tab === "terms" ? (
        <ProjectTerms projectId={p.id} owner={owner} terms={p.terms} />
      ) : tab === "settings" && owner ? (
        <div className="settings-form">
          <section className="panel">
            <h2>Project Visibility & Content</h2>
            <Link
              className="button subtle"
              to={`/projects/${p.id}/edit?step=6`}
            >
              Edit Project Settings <ArrowRight size={17} />
            </Link>
          </section>
          <section className="panel">
            <h2>Recruitment</h2>
            <p className="muted">
              Pausing disables applications, invitations, offers and offer
              acceptance. The public page stays visible.
            </p>
            <Badge>{enumLabel(p.recruitment)}</Badge>
            {owner && <RecruitmentSettings key={`${p.id}:${p.editingRevision ?? 0}`} project={p} />}
            <div className="actions mt">
              {p.status === "published" &&
                (p.recruitment === "active" ? (
                  <button
                    className="button subtle"
                    onClick={() => setConfirm("pause")}
                  >
                    Pause Recruitment
                  </button>
                ) : (
                  <button
                    className="button"
                    disabled={task.pending}
                    onClick={() => {
                      void task.run(
                        () => services.projects.setRecruitment(p.id, "active"),
                        "Recruitment resumed.",
                      );
                    }}
                  >
                    Resume Recruitment
                  </button>
                ))}
            </div>
          </section>
          <section className="panel">
            <h2>Archive Project</h2>
            <p className="muted">
              Archiving removes the listing from discovery and withdraws open
              offers. The team keeps workspace access.
            </p>
            <button
              className="button danger"
              disabled={p.status === "archived"}
              onClick={() => setConfirm("archive")}
            >
              Archive Project
            </button>
          </section>
          <ErrorBox error={task.error} />
        </div>
      ) : (
        <Empty
          title="This Workspace Section Is Unavailable"
          body="Choose one of the project tabs above to continue."
        />
      )}
      {confirm && (
        <Confirm
          title={
            confirm === "pause" ? "Pause Recruitment?" : "Archive This Project?"
          }
          body={
            confirm === "pause"
              ? "The project will show as paused. New applications, invitations, offers and offer acceptance will be disabled until you resume."
              : "The project will leave discovery, recruitment will stop and open offers will be withdrawn. Its workspace remains accessible to the team."
          }
          confirmLabel={
            confirm === "pause" ? "Pause recruitment" : "Archive project"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={() =>
            confirm === "pause"
              ? services.projects.setRecruitment(p.id, "paused")
              : services.projects.archive(p.id)
          }
        />
      )}
    </PageFrame>
  );
}
function UpdateManager({
  projectId,
  owner,
}: {
  projectId: string;
  owner: boolean;
}) {
  const { data, services } = useApp();
  const task = useTask();
  const [editing, setEditing] = useState<string>();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<ProgressUpdate["status"]>("published");
  const updates = data.updates
    .filter(
      (u) => u.projectId === projectId && (owner || u.status === "published"),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="manage-split">
      <section>
        {owner && (
          <form
            className="panel form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(
                async () => {
                  await services.progress.saveUpdate(
                    projectId,
                    { title, body, status },
                    editing,
                  );
                  setEditing(undefined);
                  setTitle("");
                  setBody("");
                },
                status === "published"
                  ? "Project update published."
                  : "Update draft saved.",
              );
            }}
          >
            <h2>
              {editing ? "Edit Progress Update" : "Share Project Progress"}
            </h2>
            <Field label="Update Title" required>
              <input
                value={title}
                minLength={5}
                required
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field
              label="Progress and Next Steps"
              required
              hint="At least 30 characters. Describe what changed and what it means for the next contribution."
            >
              <textarea
                rows={7}
                value={body}
                minLength={30}
                required
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>
            <Field label="Publication">
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as ProgressUpdate["status"])
                }
              >
                <option value="published">Publish to Public Project</option>
                <option value="draft">Save as Private Draft</option>
              </select>
            </Field>
            <ErrorBox error={task.error} />
            <div className="actions">
              <button className="button" disabled={task.pending}>
                {controlLabel(
                  task.pending ? (
                    <Pending />
                  ) : editing ? (
                    "Save update"
                  ) : status === "published" ? (
                    "Publish update"
                  ) : (
                    "Save update draft"
                  ),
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
          updates.map((u) => (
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
function MilestoneManager({
  projectId,
  owner,
}: {
  projectId: string;
  owner: boolean;
}) {
  const { data, services } = useApp();
  const task = useTask();
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("2026-11-30");
  const milestones = data.milestones.filter((m) => m.projectId === projectId);
  return (
    <div className="manage-split">
      <section>
        <h2>Project Milestones</h2>
        {milestones.map((m) => (
          <div className="panel milestone-card" key={m.id}>
            <CheckCircle
              size={23}
              className={m.status === "complete" ? "accent" : "muted"}
            />
            <div className="grow">
              <h3>{m.title}</h3>
              <p className="small muted">Target: <DateLabel value={m.dueAt} /></p>
            </div>
            {owner ? (
              <select
                aria-label={`Status for ${m.title}`}
                value={m.status}
                onChange={(e) => {
                  void task.run(
                    () =>
                      services.progress.milestone(
                        projectId,
                        {
                          title: m.title,
                          dueAt: m.dueAt,
                          status: e.target.value as Milestone["status"],
                        },
                        m.id,
                      ),
                    "Milestone updated.",
                  );
                }}
                disabled={task.pending}
              >
                {["planned", "in progress", "complete"].map((s) => (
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
            title="No Milestones Recorded"
            body="The owner can add a specific target and keep its state up to date."
          />
        )}
        <ErrorBox error={task.error} />
      </section>
      {owner && (
        <form
          className="panel fit form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await services.progress.milestone(projectId, {
                title,
                dueAt,
                status: "planned",
              });
              setTitle("");
            }, "Milestone added.");
          }}
        >
          <h2>Add a Milestone</h2>
          <Field label="Milestone Title" required>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={5}
              required
            />
          </Field>
          <Field label="Target Date" required>
            <input
              type="date"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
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
  terms,
}: {
  projectId: string;
  owner: boolean;
  terms: CollaborationTerms;
}) {
  const { data, services } = useApp();
  const task = useTask();
  const [draft, setDraft] = useState(terms);
  const p = data.projects.find((p) => p.id === projectId)!;
  return (
    <div className="manage-split">
      <form
        className="panel form-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(
            () => services.projects.updateTerms(projectId, draft),
            "Project terms revision saved. Existing offers retain their accepted terms.",
          );
        }}
      >
        <h2>Project Collaboration Terms</h2>
        <p className="muted">
          Changes apply to the project page. Existing offer terms remain
          unchanged.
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
            {controlLabel(
              task.pending ? <Pending /> : "Save new terms revision",
            )}
          </button>
        )}
      </form>
      <section>
        <h2>Terms History</h2>
        {p.termsHistory.length ? (
          p.termsHistory
            .slice()
            .reverse()
            .map((rev) => (
              <details className="panel" key={rev.revision}>
                <summary>
                  Revision {rev.revision} ·{" "}
                  {new Date(rev.createdAt).toLocaleDateString()}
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
export function Moderation() {
  return (
    <RequireSession moderator>
      <ModerationQueue />
    </RequireSession>
  );
}
function ModerationQueue() {
  const { data, services } = useApp();
  const task = useTask();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") || "open";
  const setFilter = (value: string) => { const next = new URLSearchParams(params); value === "open" ? next.delete("filter") : next.set("filter", value); next.delete("page"); setParams(next, { preventScrollReset: true }); };
  const reports = data.reports.filter(
    (r) => filter === "all" || r.status === filter,
  );
  return (
    <PageFrame className="moderation-page">
      <PageHead
        variant="operational"
        title="Moderation"
        body="Hiding a listing removes it from public discovery."
      />
      <CommunityModeration />
      <p></p>
      <div className="tab-bar">
        {["open", "all"].map((t) => (
          <button
            className={filter === t ? "active" : ""}
            aria-pressed={filter === t}
            key={t}
            onClick={() => setFilter(t)}
          >
            {controlLabel(t === "open" ? "Open reports" : "All reports")}
          </button>
        ))}
      </div>
      <ErrorBox error={task.error} />
      {reports.length ? (
        reports.map((r) => {
          const target =
            r.kind === "project"
              ? data.projects.find((p) => p.id === r.targetId)
              : data.profiles.find((p) => p.id === r.targetId);
          return (
            <article className="panel report-card" key={r.id}>
              <div className="section-heading">
                <h2>{target?.name || "Unavailable Record"}</h2>
                <Badge>{enumLabel(r.status)}</Badge>
              </div>
              <p className="small muted">
                Reported by{" "}
                {data.profiles.find((p) => p.id === r.reporterId)?.name ||
                  "Private profile"}{" "}
                · <DateLabel value={r.createdAt} />
              </p>
              <h3>{r.reason}</h3>
              <p>{r.details}</p>
              <Link
                className="text-link"
                to={`/${r.kind === "project" ? "projects" : "people"}/${r.targetId}`}
              >
                Inspect{" "}
                {controlLabel(r.kind === "project" ? "listing" : "profile")}{" "}
                <ArrowRight size={16} />
              </Link>
              {r.status === "open" ? (
                <>
                  <Field
                    label={`Decision note for ${target?.name || r.targetId}`}
                    required
                  >
                    <textarea
                      value={notes[r.id] || ""}
                      rows={3}
                      onChange={(e) =>
                        setNotes({ ...notes, [r.id]: e.target.value })
                      }
                      placeholder="Record what you inspected and why this outcome is appropriate."
                    />
                  </Field>
                  <div className="actions">
                    <button
                      className="button subtle"
                      disabled={task.pending}
                      onClick={() => {
                        void task.run(
                          () =>
                            services.moderation.resolve(
                              r.id,
                              "dismissed",
                              notes[r.id] || "",
                            ),
                          "Report dismissed with a recorded note.",
                        );
                      }}
                    >
                      Dismiss Report
                    </button>
                    <button
                      className="button danger"
                      disabled={task.pending}
                      onClick={() => {
                        void task.run(
                          () =>
                            services.moderation.resolve(
                              r.id,
                              "hidden",
                              notes[r.id] || "",
                            ),
                          "Listing hidden from public discovery.",
                        );
                      }}
                    >
                      Hide{controlLabel(" ")}
                      {controlLabel(
                        r.kind === "project" ? "listing" : "profile",
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="info-box">
                  <strong>Recorded decision</strong>
                  <p>{r.resolution}</p>
                </div>
              )}
            </article>
          );
        })
      ) : (
        <Empty
          title="No Open Reports"
          body="Reports created from project and profile pages will appear in this moderator queue. Resolved reports remain in All reports."
        />
      )}
    </PageFrame>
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
      onSubmit={(e) => {
        e.preventDefault();
        void task.run(
          async () => {
            await services.projects.save(
              {
                ...project,
                recruitment: value.recruitment,
                applicationAccess: value.applicationAccess,
                recruitmentType: value.recruitmentType,
                interestNeeds: value.interestNeeds,
              },
              data.roles.filter((r) => r.projectId === project.id),
              project.id,
              undefined,
              project.editingRevision ?? 0,
            );
            await refresh();
          },
          "Recruitment settings saved.",
        );
      }}
    >
      <RecruitmentFields
        value={value}
        onChange={(patch) => setValue({ ...value, ...patch })}
      />
      <ErrorBox error={task.error} />
      <button className="button subtle" disabled={task.pending}>
        {task.pending ? <Pending /> : "Save Recruitment Settings"}
      </button>
    </form>
  );
}
