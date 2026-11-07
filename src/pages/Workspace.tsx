import { DueFollowups } from "../member-tools/Organizer";
import { CourseThumbnail } from "../courses/CourseMedia";
import { useExpansion } from "../app/expansion";
import { controlLabel } from "../components/ui";
import { notificationServices } from "../services/data";
import { alloyDestination } from "../alloy/navigation";
import { useNotificationRead } from "../components/useNotificationRead";
import { NotificationEventIcon, notificationAge } from "../components/NotificationMenu";
import { AccountPage } from "../app/AccountLayout";
import { ProfileSelection } from "../components/ProfileSelection";
import { courseServices } from "../services/courses";
import { coursePath } from "../courses/coursePaths";
import { DataState } from "../components/ExpansionUI";
import "./foundry-workspace.css";
import { SectionNavigation } from "../components/SectionNavigation";
import { OwnershipTransfers, ProjectMembershipHistory } from "../components/ProjectMembership";
import { ProfileNames } from "../components/ProfileNames";
import {
  skillOptions,
  toolOptions,
  aiWorkingOptions,
} from "../domain/profile-options";
import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import {
  profileIssues,
  needsPublicationRequirements,
} from "../domain/profile-publication";
import { safeReturnPath } from "../domain/live-ux";
import {
  Intentions,
  ProfilePreview,
  ProfileVisibility,
} from "../components/JourneyControls";
import { isDemoMode } from "../services/api";
import {
  WorkingWindowFields,
  profileWorkingWindow,
} from "../components/LiveControls";
import { utcWindow } from "../domain/working-time";
import { Freshness } from "../components/CollaborationUtilities";
import { FollowingActivity } from "./Following";
import {
  DisciplineSelect,
  WeeklyEditor,
} from "../components/CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { uiLabel, enumLabel } from "../domain/labels";
import {
  categoryOptions,
  MultiSelect,
  OpennessEditor,
  ProfessionalEditor,
} from "../components/ProfileFeatures";
import { categoryLabels } from "../domain/labels";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useState } from "react";
import { useBlocker, useBeforeUnload, useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, CheckCircle, Plus } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type { Profile } from "../domain/models";
import { COMPENSATION_KINDS, DISCIPLINES } from "../domain/validation";
import {
  Avatar,
  Badge,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  Modal,
  PageHead,
  Pending,
  PersonCard,
  ProjectCard,
  ProjectMedia,
  MediaImage,
  Unavailable,
} from "../components/ui";
export function Dashboard() {
  const { data, workspace } = useApp();
  const person = usePerson()!;
  const navigate = useNavigate();
  const read = useNotificationRead();
  const learning = useExpansion("course-library:1", () => courseServices.library(1));
  const notifications = useExpansion(`notifications:dashboard:${person.id}`, () => notificationServices.list({ page: 1, pageSize: 4 }));
  const projects = data.projects.filter(project => project.ownerId === person.id || data.memberships.some(member => member.profileId === person.id && member.projectId === project.id));
  const continuing = learning.data?.items.find(item => item.status !== "unavailable" && item.status !== "completed");
  return <div className="foundry-dashboard">
    <PageHead variant="operational" title="Home" eyebrow={`Welcome, ${person.name.split(" ")[0]}`} actions={<Link className="button" to="/projects/new"><Plus size={17} />Start a Project</Link>} />
    <Link className="button subtle" to="/projects/new?import=1">Import Existing Project</Link>
    <DueFollowups />
    <div className="workspace-home-top"><section className="workspace-attention"><h2>Needs Your Attention</h2>{workspace?.attention.length ? <div className="workspace-attention-list">{workspace.attention.map(item => <Link className="workspace-attention-row" key={item.href} to={item.href}><span className="workspace-attention-icon"><CheckCircle size={23} /></span><strong>{item.label}</strong><Badge>{item.count}</Badge><ArrowRight size={18} /></Link>)}</div> : <p className="muted">You’re caught up. Your next invitations, applications and project activity will appear here.</p>}</section>
      <aside className="workspace-start"><h2>Start Something</h2><Link to="/projects/new">Start a Project<ArrowRight size={17} /></Link><Link to="/workspace/learning">Sessions, Challenges & Feedback<ArrowRight size={17} /></Link><Link to="/workspace/creator">Create a Resource<ArrowRight size={17} /></Link><Link to="/workspace/teams">Explore Your Hubs<ArrowRight size={17} /></Link>{!workspace?.areas.includes("storefront") && <Link to="/marketplace/sell">Start Selling<ArrowRight size={17} /></Link>}</aside>
    </div>
    <section className="workspace-home-projects"><div className="section-heading"><h2>Your Projects</h2><Link className="text-link" to="/workspace/projects">View All<ArrowRight size={16} /></Link></div>{projects.length ? <div className="workspace-home-project-grid">{projects.slice(0, 3).map(project => <article key={project.id} className="workspace-home-project"><ProjectMedia project={project} /><div><h3>{project.name}</h3><p className="small muted">{project.status === "draft" ? "Private Draft" : enumLabel(project.stage)}</p><Link className="button subtle small" to={project.ownerId === person.id && project.status === "draft" ? `/projects/${project.id}/edit` : `/manage/${project.id}`}>{project.status === "draft" ? "Continue Draft" : "Open Workspace"}<ArrowRight size={15} /></Link></div></article>)}</div> : <Empty icon="project" title="Your Projects Start Here" body="Start a project or explore an open role to collaborate." action={<Link className="button subtle" to="/projects">Explore Projects</Link>} />}</section>
    <section className="workspace-home-learning"><div className="section-heading"><h2>Continue Learning</h2><Link className="text-link" to="/workspace/courses">Your Courses<ArrowRight size={16} /></Link></div><DataState loading={learning.loading} hasData={learning.data !== undefined} error={learning.error} retry={() => void learning.refresh()}>{continuing && continuing.status !== "unavailable" ? <article className="workspace-course-row"><CourseThumbnail courseId={continuing.course.id} fileId={continuing.course.thumbnailId} version={continuing.version} /><div><h3>{continuing.course.title}</h3><p className="muted small">{continuing.progress.lessonIds.length} {continuing.progress.lessonIds.length === 1 ? "lesson" : "lessons"} completed · Version {continuing.version}</p></div><Link className="button" to={coursePath(continuing.course.id, { lessonId: continuing.continueLessonId, version: continuing.version })}>Continue<ArrowRight size={17} /></Link></article> : <p className="muted">Choose a course to keep learning at your own pace. <Link className="text-link" to="/learning">Browse Courses</Link></p>}</DataState></section>
    <section className="workspace-home-notifications"><div className="section-heading"><h2>Recent Notifications</h2><Link className="text-link" to="/workspace/notifications">View All<ArrowRight size={16} /></Link></div><DataState loading={notifications.loading} hasData={notifications.data !== undefined} error={notifications.error} retry={() => void notifications.refresh()}>{notifications.data?.items.length ? <ul>{notifications.data.items.map(notification => { const external = alloyDestination(notification.href); const content = <><NotificationEventIcon kind={notification.kind} /><strong>{notification.title}</strong><span className="muted small">{notificationAge(notification.createdAt, Date.now())}</span></>; return <li key={notification.id}>{external ? <a href={external} target="_blank" rel="noreferrer" onClick={() => void read.markRead(notification.id)}>{content}</a> : <button type="button" onClick={() => { void read.markRead(notification.id); navigate(notification.href); }}>{content}</button>}</li>; })}</ul> : <p className="muted">No notifications yet.</p>}</DataState><ErrorBox error={read.error} />{read.error && <button type="button" className="text-link" onClick={() => void read.retry()}>Retry Read Update</button>}</section>
    <OwnershipTransfers /><FollowingActivity />
    {person.visibility === "private" && <section className="panel mt"><h2>Your Profile Is Private</h2><p>Choose whether to appear in People when you are ready to introduce your work.</p><Link className="text-link" to="/workspace/settings?tab=privacy">Change Profile Visibility</Link></section>}
  </div>;
}
export function WorkspaceProjects() {
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const activity = params.get("activity");
  const tab = params.get("tab") || "all";
  const projects = data.projects.filter((p) =>
    tab === "all"
      ? p.ownerId === person.id ||
        data.memberships.some(
          (m) => m.projectId === p.id && m.profileId === person.id,
        )
      : tab === "joined"
        ? p.ownerId !== person.id &&
          data.memberships.some(
            (m) => m.projectId === p.id && m.profileId === person.id,
          )
        : tab === "drafts"
          ? p.ownerId === person.id && p.status === "draft"
          : p.ownerId === person.id && p.status !== "draft",
  );
  return (
    <>
      <PageHead
        variant="operational"
        title="Your Projects"
        actions={
          <Link className="button" to="/projects/new">
            <Plus size={17} />
            Start a Project
          </Link>
        }
      />
      {activity && (
        <section className="info-box">
          <strong>Choose a Project</strong>
          <p>
            Open the project this work belongs to. Previous work and drafts
            remain attached to it.
          </p>
        </section>
      )}
      <div className="tab-bar">
        {["all", "owned", "joined", "drafts"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            aria-pressed={tab === t}
            key={t}
            onClick={() =>
              setParams((p) => {
                const next = new URLSearchParams(p);
                next.set("tab", t);
                next.delete("page");
                return next;
              })
            }
          >
            {t === "all" ? "All Projects" : controlLabel(t)}
          </button>
        ))}
      </div>
      {projects.length ? (
        <div className="workspace-project-grid">
          {projects.map((p) => (
            <article className="panel workspace-project-card" key={p.id}>
              <div className="section-heading">
                <h2>{p.name || "Untitled Project"}</h2>
                <Badge>
                  {p.status === "draft"
                    ? "Draft"
                    : p.status === "archived"
                      ? "Archived"
                      : enumLabel(p.recruitment)}
                </Badge>
              </div>
              <p className="muted">
                {p.tagline ||
                  "Add a pitch and describe what already exists to prepare this draft for recruitment."}
              </p>
              <TagsSummary stack={p.stack} />
              <div className="actions">
                <Link
                  className="button subtle"
                  to={
                    activity
                      ? `/manage/${p.id}/work?tab=${encodeURIComponent(activity)}`
                      : p.status === "draft"
                        ? `/projects/${p.id}/edit`
                        : `/manage/${p.id}`
                  }
                >
                  {controlLabel(
                    activity
                      ? "Continue with This Project"
                      : p.status === "draft"
                        ? "Resume draft"
                        : "Open workspace",
                  )}
                  <ArrowRight size={17} />
                </Link>
                <Link className="text-link small" to={`/projects/${p.id}`}>
                  {controlLabel(
                    p.status === "draft" ? "Preview" : "Public page",
                  )}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title={
            tab === "drafts"
              ? "No Saved Drafts"
              : tab === "joined"
                ? "You Haven’t Joined a Project Yet"
                : "No Owned Projects Yet"
          }
          body={
            tab === "joined"
              ? isDemoMode
                ? "An accepted offer creates a team membership and adds that project here. Explore a role that fits your skills."
                : "Explore a role that fits your skills."
              : "Start with a project name and save a draft. You can return to the evidence, scope and recruitment details later."
          }
          action={
            <Link
              className="button"
              to={tab === "joined" ? "/projects" : "/projects/new"}
            >
              {controlLabel(
                tab === "joined" ? "Explore projects" : "Start a draft",
              )}
              <ArrowRight size={17} />
            </Link>
          }
        />
      )}
      <ProjectMembershipHistory />
    </>
  );
}
function TagsSummary({ stack }: { stack: string[] }) {
  return (
    <div className="tags">
      {stack.map((s) => (
        <span key={s}>{s}</span>
      ))}
    </div>
  );
}
export { SavedItems as Saved } from "./SavedItems";
export function Following() {
  return <Navigate replace to="/workspace/following" />;
}
export { Notifications } from "./Notifications";
export function Settings() {
  const person = usePerson()!;
  const { data, services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab =
    params.get("tab") === "preferences"
      ? "privacy"
      : params.get("tab") || "profile";
  useEffect(() => {
    if (!isDemoMode && tab === "account")
      navigate("/workspace/account", { replace: true });
  }, [tab, navigate]);
  const [draft, setDraft] = useState<Profile>(person);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [previewProfile, setPreviewProfile] = useState(false),
    [showWindow, setShowWindow] = useState(
      !!person.workingWindow || !!person.workingHours,
    );
  const [issues, setIssues] = useState<Record<string, string>>({});
  const errors = { ...issues, ...task.error?.fields };
  const publication = needsPublicationRequirements(person, draft);
  const set = (patch: Partial<Profile>) => {
    const updated = { ...draft, ...patch };
    setDraft(updated);
    task.clearError();
    if (Object.keys(errors).length)
      setIssues(
        profileIssues(updated, needsPublicationRequirements(person, updated)),
      );
  };
  const [focusTarget, setFocusTarget] = useState<{
    key: string;
    tab: string;
  }>();
  useEffect(() => {
    if (focusTarget && focusTarget.tab === tab && !previewProfile) {
      focusProfileField(focusTarget.key);
      setFocusTarget(undefined);
    }
  }, [focusTarget, tab, previewProfile]);
  const focusField = (key: string) => {
    const destination = [
      "name",
      "handle",
      "headline",
      "bio",
      "disciplines",
    ].includes(key)
      ? "profile"
      : key.startsWith("portfolio")
        ? "portfolio"
        : key.includes("visibility")
          ? "privacy"
          : tab;
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("tab", destination);
      return next;
    });
    setFocusTarget({ key, tab: destination });
  };
  const validate = () => {
    task.clearError();
    const fields = profileIssues(draft, publication);
    setIssues(fields);
    if (Object.keys(fields).length) {
      focusField(Object.keys(fields)[0]);
      return false;
    }
    return true;
  };
  const openPreview = () => {
    if (validate()) setPreviewProfile(true);
  };
  const addPortfolio = () =>
    set({
      portfolio: [
        ...draft.portfolio,
        {
          id: `portfolio-${crypto.randomUUID()}`,
          title: "",
          description: "",
          url: "",
        },
      ],
    });
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({
      draft: person,
    }),
  );
  const profileDirty = JSON.stringify({ draft }) !== savedSnapshot;
  const profileBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      profileDirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useBeforeUnload((e) => {
    if (profileDirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  const save = () =>
    task.run(async () => {
      const { notifications: _notifications, portfolioUrl: _portfolioUrl, ...profileInput } = draft;
      const saved = await services.profiles.update({
        ...profileInput,
        ...(publication ? { onboardingComplete: true } : {}),
      });
      setDraft(saved);
      setSavedSnapshot(JSON.stringify({ draft: saved }));
      setPreviewProfile(false);
      return saved;
    }, "Profile saved.");
  const saveFooter = tab !== "account" ? <div className="account-save-footer">
    <span className="muted small" role="status">{task.pending ? "Saving profile…" : profileDirty ? "Unsaved changes" : "All changes saved"}</span>
    <div className="actions">
      {params.get("returnTo") && <Link className="text-link" to={safeReturnPath(params.get("returnTo"), "/workspace")}>{/^\/projects\/[^/]+\/roles\/[^/?#]+/.test(params.get("returnTo") || "") ? "Return to Your Application" : "Return to Your Task"}</Link>}
      <Link className="text-link" to={`/people/${person.id}`}>View Profile</Link>
      <button className="button subtle" type="button" disabled={task.pending || photoUploading || !profileDirty} onClick={() => { setDraft(JSON.parse(savedSnapshot).draft); setIssues({}); task.clearError(); }}>Reset</button>
      <button className="button" type="submit" form="foundry-profile-form" disabled={task.pending || photoUploading || !profileDirty}>{task.pending ? <Pending /> : publication ? "Preview & Publish Profile" : "Save Changes"}</button>
    </div>
  </div> : undefined;
  return (
    <AccountPage title="Your Profile" body="How you appear to other people on Foundry." className={`foundry-profile foundry-profile-${tab}`} actions={<button className="button subtle" type="button" onClick={openPreview}>Preview Profile</button>} footer={saveFooter}>
      {profileBlocker.state === "blocked" && (
        <Modal
          title="Leave Unsaved Profile Changes?"
          onClose={() => profileBlocker.reset()}
        >
          <p>Your changes have not been saved.</p>
          <button className="button" onClick={() => profileBlocker.proceed()}>
            Leave Without Saving
          </button>
        </Modal>
      )}
      {previewProfile && (
        <ProfilePreview
          profile={draft}
          onClose={() => setPreviewProfile(false)}
          onPublish={
            draft.visibility !== "private" && person.visibility === "private"
              ? () => void save()
              : undefined
          }
          pending={task.pending}
          error={task.error}
          onCorrect={(field) => {
            setPreviewProfile(false);
            focusField(field);
          }}
        />
      )}
      <SectionNavigation label="Profile Sections" value={tab}
        items={["profile", "portfolio", "experience", "availability", "privacy", ...(isDemoMode ? ["account"] : [])].map(value => ({ value, label: value === "portfolio" ? "Work Samples" : value === "privacy" ? "Privacy & Visibility" : value.charAt(0).toUpperCase() + value.slice(1) }))}
        onChange={value => setParams(previous => { const next = new URLSearchParams(previous); next.set("tab", value); next.delete("page"); return next; })}
      />
      <form
        id="foundry-profile-form"
        className="settings-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (photoUploading || task.pending) return;
          if (!validate()) return;
          if (draft.visibility !== "private" && person.visibility === "private")
            setPreviewProfile(true);
          else void save();
        }}
      >
        {tab === "profile" ? (
          <>
            <div className="profile-basics-layout"><div className="profile-basics-fields">
            <ProfilePhotoField profile={draft} disabled={task.pending} onUploading={setPhotoUploading} onChange={id => set({ avatarMediaId: id || "" })} actionLabel="Upload Photo" removeLabel="Remove" error={errors.avatarMediaId} />
            <ProfileNames
              name={draft.name}
              handle={draft.handle}
              onChange={set}
              errors={errors}
            />

            <ProfileBasics
              value={draft}
              onChange={set}
              errors={errors}
              publication={publication}
              compact
            />
            <ProfileSelection label="Skills" values={draft.skills.map(value => ({ value, label: value }))} onRemove={value => set({ skills: draft.skills.filter(item => item !== value) })}>
            <MultiSelect
              label="Skills"
              searchable
              allowCustom
              options={skillOptions}
              value={draft.skills}
              onChange={(skills) => set({ skills })}
            />
            </ProfileSelection>
            <ProfileSelection label="Tools" values={draft.tools.map(value => ({ value, label: value }))} onRemove={value => set({ tools: draft.tools.filter(item => item !== value) })}>
            <MultiSelect
              label="Tools"
              searchable
              allowCustom
              options={toolOptions}
              value={draft.tools}
              onChange={(tools) => set({ tools })}
            />
            </ProfileSelection>
            </div><aside className="profile-intentions"><h2>Your Intentions</h2><p className="muted">Choose what you would like to do on Foundry. You can update this later.</p>
            <Intentions
              value={draft.intentions || []}
              onChange={(intentions) => set({ intentions })}
            />
            </aside></div>
          </>
        ) : tab === "portfolio" || tab === "experience" ? (
          <ProfessionalEditor value={draft} onChange={set} section={tab} />
        ) : tab === "availability" ? (
          <>
            <MultiSelect
              label="AI Working Preferences"
              searchable
              allowCustom
              options={aiWorkingOptions}
              value={draft.aiWorkflow}
              onChange={(aiWorkflow) => set({ aiWorkflow })}
            />
            <Freshness personId={person.id} />
            <div className="form-row">
              <Field label="Availability">
                <select
                  value={draft.availability}
                  onChange={(e) =>
                    set({
                      availability: e.target.value as Profile["availability"],
                    })
                  }
                >
                  <option value="unset">Not Set</option>
                  <option value="open">Open to Projects</option>
                  <option value="limited">Limited Availability</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </Field>
              <WeeklyEditor
                value={weeklyOf(draft)}
                onChange={(weeklyCommitment) =>
                  set({ weeklyCommitment, hours: weeklyCommitment.max ?? 0 })
                }
              />
            </div>
            <Field
              label={
                isDemoMode ? "Working Availability" : "Working Days & Calls"
              }
            >
              <textarea
                value={draft.workingHours}
                onChange={(e) => set({ workingHours: e.target.value })}
                rows={3}
              />
            </Field>
            {!isDemoMode ? (
              showWindow ? (
                <WorkingWindowFields
                  value={
                    draft.workingWindow || {
                      start: "",
                      end: "",
                      timeZone:
                        Intl.DateTimeFormat().resolvedOptions().timeZone,
                    }
                  }
                  onChange={(workingWindow) => {
                    const patch: Partial<Profile> = {
                      workingWindow,
                      timezone: workingWindow.timeZone,
                    };
                    try {
                      [patch.overlapStart, patch.overlapEnd] =
                        utcWindow(workingWindow);
                    } catch {
                      /* Preserve input for validation. */
                    }
                    set(patch);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setShowWindow(true)}
                >
                  Add Working Hours
                </button>
              )
            ) : (
              <>
                <div className="form-row">
                  <Field label="UTC Working Start">
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={draft.overlapStart}
                      onChange={(e) =>
                        set({ overlapStart: Number(e.target.value) })
                      }
                    />
                  </Field>
                  <Field label="UTC Working End">
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={draft.overlapEnd}
                      onChange={(e) =>
                        set({ overlapEnd: Number(e.target.value) })
                      }
                    />
                  </Field>
                </div>
                <Field label="Listed Timezone">
                  <input
                    value={draft.timezone}
                    onChange={(e) => set({ timezone: e.target.value })}
                  />
                </Field>
              </>
            )}
            <MultiSelect
              label="Project Interests"
              options={categoryOptions}
              value={draft.projectInterests}
              onChange={(values) =>
                set({ projectInterests: values as ProjectCategory[] })
              }
            />
            <OpennessEditor
              value={draft.openness}
              onChange={(openness) => set({ openness })}
            />
          </>
        ) : tab === "privacy" ? (
          <>
            <section className="operational-section">
            <h2>Profile Visibility</h2>
            <ProfileVisibility
              value={draft.visibility}
              onChange={(visibility) => set({ visibility })}
            />
            {publication && (
              <p className="small">
                Before publishing, add a headline, a bio and a discipline or
                work sample. You’ll review your profile before it appears in
                People.
              </p>
            )}
            <label className="check-row">
              <input
                type="checkbox"
                checked={draft.showTimezone}
                onChange={(e) => set({ showTimezone: e.target.checked })}
              />
              <span>Show Listed Timezone</span>
            </label>
            <Link
              className="text-link"
              to="/workspace/notifications/preferences"
            >
              Notification Preferences
            </Link>
            </section>
            <section className="operational-section">
            <h2>Blocked People</h2>
            {person.blockedIds.length ? (
              data.blockedPeople.map(({ id }) => (
                <div className="compact-row" key={id}>
                  <span>
                    {data.blockedPeople.find((p) => p.id === id)?.name ||
                      "Blocked Profile"}
                  </span>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => {
                      void task.run(
                        () => services.profiles.block(id, false),
                        "Person unblocked.",
                      );
                    }}
                  >
                    Unblock
                  </button>
                </div>
              ))
            ) : (
              <p className="muted small">None</p>
            )}
            </section>
          </>
        ) : (
          <>
            <h2>{isDemoMode ? "Demo Account" : "Account"}</h2>
            <div className="team-person">
              <Avatar person={person} />
              <div>
                <strong>{person.name}</strong>
                <p>@{person.handle}</p>
              </div>
            </div>
            <div className="actions">
              <Link className="button subtle" to="/preview">
                Switch Persona or Reset Data
              </Link>
              <button
                type="button"
                className="button subtle"
                onClick={() => {
                  void task.run(async () => {
                    await services.session.leave();
                    navigate("/");
                  });
                }}
              >
                Sign Out
              </button>
            </div>
          </>
        )}
        {!previewProfile && (
          <ErrorBox
            error={task.error}
            hideFields={
              !!task.error?.fields &&
              Object.keys(task.error.fields).every((key) =>
                ["name", "handle", "headline", "bio", "disciplines"].includes(
                  key,
                ),
              )
            }
          />
        )}
        {Object.keys(issues).length > 0 && !task.error && (
          <p role="alert" className="field-error">
            Review the highlighted fields before continuing.
          </p>
        )}

      </form>
    </AccountPage>
  );
}
