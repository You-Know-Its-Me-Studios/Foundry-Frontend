import { SectionNavigation } from "../components/SectionNavigation";
import { OwnershipTransfers, ProjectMembershipHistory } from "../components/ProjectMembership";
import { useExpansion } from "../app/expansion";
import { notificationServices } from "../services/data";
import { alloyDestination } from "../alloy/navigation";
import { useNotificationRead } from "../components/useNotificationRead";
import { NotificationEventIcon, notificationAge } from "../components/NotificationMenu";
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
import { controlLabel } from "../components/ui";
import {
  categoryOptions,
  MultiSelect,
  OpennessEditor,
  ProfessionalEditor,
} from "../components/ProfileFeatures";
import { categoryLabels } from "../domain/labels";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useBlocker,
  useBeforeUnload,
  useSearchParams,
} from "react-router-dom";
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
  Unavailable,
} from "../components/ui";
export function Dashboard() {
  const { data, workspace } = useApp(),
    person = usePerson()!;
  const projects = data.projects.filter(
    (p) =>
      p.ownerId === person.id ||
      data.memberships.some(
        (m) => m.profileId === person.id && m.projectId === p.id,
      ),
  );
  return (
    <>
      <PageHead
        variant="operational"
        title="Home"
        eyebrow={`Welcome, ${person.name.split(" ")[0]}`}
      />
      {!!workspace?.attention.length && (
        <section className="panel">
          <h2>Needs Your Attention</h2>
          <div className="journey-attention">
            {workspace.attention.map((item) => (
              <Link className="compact-row" key={item.href} to={item.href}>
                <strong>{item.label}</strong>
                <Badge>{item.count}</Badge>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="workspace-start">
        <h2>Start Something</h2>
        <div className="actions">
          <Link className="text-link" to="/workspace/learning">
            Sessions, Challenges & Feedback
          </Link>
          <Link className="text-link" to="/workspace/creator">
            Create a Resource
          </Link>
          <Link className="text-link" to="/workspace/teams">
            Hubs
          </Link>
          {!workspace?.areas.includes("storefront") && (
            <Link className="text-link" to="/marketplace/sell">
              Start Selling
            </Link>
          )}
        </div>
      </section>
      {!!projects.length && (
        <section className="mt">
          <div className="section-heading">
            <h2>Your Projects</h2>
            <Link className="text-link" to="/workspace/projects">
              View All
            </Link>
          </div>
          <div className="dashboard-projects">
            {projects.slice(0, 4).map((p) => (
              <Link
                className="dashboard-project"
                to={
                  p.ownerId === person.id && p.status === "draft"
                    ? `/projects/${p.id}/edit`
                    : `/manage/${p.id}`
                }
                key={p.id}
              >
                <span className="project-monogram">{p.name[0]}</span>
                <div>
                  <h3>{p.name}</h3>
                  <p>
                    {p.status === "draft"
                      ? "Continue Your Draft"
                      : p.nextMilestone}
                  </p>
                </div>
                <Badge>
                  {p.status === "draft" ? "Private Draft" : enumLabel(p.stage)}
                </Badge>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <OwnershipTransfers />
      <FollowingActivity />
      {person.visibility === "private" && (
        <section className="panel mt">
          <h2>Your Profile Is Private</h2>
          <p>
            Choose whether to appear in People when you are ready to introduce
            your work.
          </p>
          <Link className="text-link" to="/workspace/settings?tab=privacy">
            Change Profile Visibility
          </Link>
        </section>
      )}
    </>
  );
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
export function Notifications() {
  const { services } = useApp();
  const task = useTask();
  const read = useNotificationRead();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get("filter") === "unread";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`notifications:${page}:${unreadOnly}`, () => notificationServices.list({ page, pageSize: 20, unread: unreadOnly || undefined }));
  const items = state.data?.items || [];
  const selectPage = (value: number) => { const next = new URLSearchParams(params); if (value > 1) next.set("page", String(value)); else next.delete("page"); setParams(next); };
  return (
    <>
      <PageHead
        variant="operational"
        title="Notifications"
        actions={
          <><Link className="button subtle" to="/workspace/notifications/preferences">Notification preferences</Link><button
            className="button subtle"
            disabled={read.markingAll || !state.data?.unread}
            onClick={() => void read.markAllRead()}
          >
            Mark All Read
          </button></>
        }
      />
      <div className="tab-bar" role="group" aria-label="Notification filters">
        <button
          className={!unreadOnly ? "active" : ""}
          aria-pressed={!unreadOnly}
          onClick={() => setParams({})}
        >
          All
        </button>
        <button
          className={unreadOnly ? "active" : ""}
          aria-pressed={unreadOnly}
          onClick={() => setParams({ filter: "unread" })}
        >
          Unread <span>{state.data?.unread || 0}</span>
        </button>
      </div>
      <ErrorBox error={state.error} />
      {state.error && <button className="button subtle" onClick={() => void state.refresh()}>Retry</button>}
      {state.loading && <p role="status">Loading Notifications...</p>}
      <ErrorBox error={task.error} />
      <ErrorBox error={read.error} retry={() => void read.retry()} />
      {items.length ? (
        <div className="notification-list">
          {items.map((n) => {
            const href = alloyDestination(n.href);
            const content = <>
              <NotificationEventIcon kind={n.kind} size={21} />
              <div>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
                <time className="notification-center-time" dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString()}>{notificationAge(n.createdAt, Date.now())}</time>
              </div>
              {controlLabel(!n.read && <Badge tone="active">Unread</Badge>)}
              <ArrowRight size={18} />
            </>;
            const className = `notification-row notification-center-row ${!n.read ? "unread" : ""}`;
            return href ? (
              <a key={n.id} className={className} href={href} target="_blank" rel="noopener noreferrer"
                aria-label={`${n.title} (opens in a new tab)`}
                onClick={() => { void read.markRead(n.id); }}
                onAuxClick={event => { if (event.button === 1) void read.markRead(n.id); }}
              >{content}</a>
            ) : (
              <button className={className} key={n.id}
                onClick={() => {
                  if (!n.read) void read.markRead(n.id);
                  navigate(n.href);
                }}
              >{content}</button>
            );
          })}
        </div>
      ) : !state.loading && !state.error ? (
        <Empty
          icon="notifications"
          title={unreadOnly ? "You’re up to Date" : "No Notifications Yet"}
          body={
            isDemoMode
              ? "Notifications will appear when there’s recruitment activity, a new message, or an update to a project you follow. Preferences affect future notifications."
              : ""
          }
          action={
            <Link
              className="text-link"
              to="/workspace/notifications/preferences"
            >
              Notification Preferences <ArrowRight size={16} />
            </Link>
          }
        />
      ) : null}
      {state.data && state.data.total > state.data.pageSize && <nav className="pagination" aria-label="Notification Pages"><button className="button subtle" disabled={state.loading || page <= 1} onClick={() => selectPage(page - 1)}>Previous</button><span>Page {page} of {Math.ceil(state.data.total / state.data.pageSize)}</span><button className="button subtle" disabled={state.loading || page * state.data.pageSize >= state.data.total} onClick={() => selectPage(page + 1)}>Next</button></nav>}
    </>
  );
}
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
  return (
    <>
      <PageHead
        variant="operational"
        title="Your Profile"
        actions={
          <button className="button subtle" type="button" onClick={openPreview}>
            Preview Profile
          </button>
        }
      />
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
            <Intentions
              value={draft.intentions || []}
              onChange={(intentions) => set({ intentions })}
            />
            <p className="small">
              Start with an introduction and one example of your work.
              Experience and education are optional.
            </p>
            <ProfileNames
              name={draft.name}
              handle={draft.handle}
              onChange={set}
              errors={errors}
            />
            <ProfilePhotoField profile={draft} disabled={task.pending} onUploading={setPhotoUploading} onChange={id => set({ avatarMediaId: id || "" })} error={errors.avatarMediaId} />
            <ProfileBasics
              value={draft}
              onChange={set}
              errors={errors}
              publication={publication}
            />
            <MultiSelect
              label="Skills"
              searchable
              allowCustom
              options={skillOptions}
              value={draft.skills}
              onChange={(skills) => set({ skills })}
            />
            <MultiSelect
              label="Tools"
              searchable
              allowCustom
              options={toolOptions}
              value={draft.tools}
              onChange={(tools) => set({ tools })}
            />
            <MultiSelect
              label="AI Working Preferences"
              searchable
              allowCustom
              options={aiWorkingOptions}
              value={draft.aiWorkflow}
              onChange={(aiWorkflow) => set({ aiWorkflow })}
            />
          </>
        ) : tab === "portfolio" || tab === "experience" ? (
          <ProfessionalEditor value={draft} onChange={set} section={tab} />
        ) : tab === "availability" ? (
          <>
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
        {tab !== "account" && (
          <div
            className={
              isDemoMode ? "form-footer" : "form-footer settings-save-bar"
            }
          >
            <button className="button" disabled={task.pending || photoUploading}>
              {controlLabel(
                task.pending ? (
                  <Pending />
                ) : publication ? (
                  "Preview & Publish Profile"
                ) : (
                  "Save Changes"
                ),
              )}
            </button>
            {params.get("returnTo") && (
              <Link
                className="text-link"
                to={safeReturnPath(params.get("returnTo"), "/workspace")}
              >
                {params.get("returnTo")?.includes("editor/portfolios")
                  ? "Continue to Portfolio Editor"
                  : params.get("returnTo")?.includes("publishing")
                    ? "Return to Portfolio Publishing"
                    : /^\/projects\/[^/]+\/roles\/[^/?#]+/.test(params.get("returnTo") || "")
                      ? "Return to Your Application"
                      : "Return to Workspace"}
              </Link>
            )}
            <Link className="text-link" to={`/people/${person.id}`}>
              View Profile <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </form>
    </>
  );
}
