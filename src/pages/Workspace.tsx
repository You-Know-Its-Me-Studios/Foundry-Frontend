import { profileTimeZones, profileTimeZoneLabel } from "../domain/profile-timezone";
import { controlLabel } from "../components/ui";
import { AccountPage } from "../app/AccountLayout";
import "./foundry-workspace.css";
import { SectionNavigation } from "../components/SectionNavigation";
import { ProjectMembershipHistory } from "../components/ProjectMembership";
import { ProfileNames } from "../components/ProfileNames";
import { skillOptions, toolOptions, aiWorkingOptions } from "../domain/profile-options";
import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { profileIssues, needsPublicationRequirements } from "../domain/profile-publication";
import { safeReturnPath } from "../domain/live-ux";
import { ProfilePreview, ProfileVisibility } from "../components/JourneyControls";
import { isDemoMode } from "../services/api";
import { WorkingWindowFields } from "../components/LiveControls";
import { utcWindow } from "../domain/working-time";
import { Freshness } from "../components/CollaborationUtilities";
import { WeeklyEditor } from "../components/CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { categoryOptions, OpennessEditor } from "../components/ProfileFeatures";
import { MultiSelect } from "../components/ProfileMultiSelect";
import { ProfessionalEditor } from "../components/ProfileProfessionalEditor";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useState } from "react";
import { useBlocker, useBeforeUnload, useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, Plus } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type { Profile } from "../domain/models";
import { Avatar, Badge, Empty, ErrorBox, Field, Modal, PageHead, Pending } from "../components/ui";
import { InlineLoader } from "../components/loading/Loaders";
export function WorkspaceProjects() {
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const activity = params.get("activity");
  const tab = params.get("tab") || "all";
  const projects = data.projects.filter(p =>
    tab === "all"
      ? p.ownerId === person.id ||
        data.memberships.some(m => m.projectId === p.id && m.profileId === person.id)
      : tab === "joined"
        ? p.ownerId !== person.id &&
          data.memberships.some(m => m.projectId === p.id && m.profileId === person.id)
        : tab === "drafts"
          ? p.ownerId === person.id && p.status === "draft"
          : p.ownerId === person.id && p.status !== "draft"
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
            Open the project this work belongs to. Previous work and drafts remain attached to it.
          </p>
        </section>
      )}
      <div className="tab-bar">
        {["all", "owned", "joined", "drafts"].map(t => (
          <button
            className={tab === t ? "active" : ""}
            aria-pressed={tab === t}
            key={t}
            onClick={() =>
              setParams(
                p => {
                  const next = new URLSearchParams(p);
                  next.set("tab", t);
                  next.delete("page");
                  return next;
                },
                { preventScrollReset: true }
              )
            }
          >
            {t === "all" ? "All Projects" : controlLabel(t)}
          </button>
        ))}
      </div>
      {projects.length ? (
        <div className="workspace-project-grid">
          {projects.map(p => (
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
                        : "Open workspace"
                  )}
                  <ArrowRight size={17} />
                </Link>
                <Link className="text-link small" to={`/projects/${p.id}`}>
                  {controlLabel(p.status === "draft" ? "Preview" : "Public page")}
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
            <Link className="button" to={tab === "joined" ? "/projects" : "/projects/new"}>
              {controlLabel(tab === "joined" ? "Explore projects" : "Start a draft")}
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
      {stack.map(s => (
        <span key={s}>{s}</span>
      ))}
    </div>
  );
}
export { SavedItems as Saved } from "./SavedItems";
export function Following() {
  return <Navigate replace to="/workspace/saved?tab=following" />;
}
export { Notifications } from "./Notifications";
export function Settings() {
  const person = usePerson()!;
  const { data, services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "preferences" ? "privacy" : params.get("tab") || "profile";
  useEffect(() => {
    if (!isDemoMode && tab === "account") navigate("/workspace/account", { replace: true });
  }, [tab, navigate]);
  const [draft, setDraft] = useState<Profile>(person);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [previewProfile, setPreviewProfile] = useState(false),
    [showWindow, setShowWindow] = useState(!!person.workingWindow || !!person.workingHours);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const errors = { ...issues, ...task.error?.fields };
  const publication = needsPublicationRequirements(person, draft);
  const set = (patch: Partial<Profile>) => {
    const updated = { ...draft, ...patch };
    setDraft(updated);
    task.clearError();
    if (Object.keys(errors).length)
      setIssues(profileIssues(updated, needsPublicationRequirements(person, updated)));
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
    const destination = ["name", "handle", "headline", "bio", "disciplines"].includes(key)
      ? "profile"
      : key.startsWith("portfolio")
        ? "portfolio"
        : key.includes("visibility")
          ? "privacy"
          : tab;
    setParams(
      p => {
        const next = new URLSearchParams(p);
        next.set("tab", destination);
        return next;
      },
      { preventScrollReset: true }
    );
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
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({
      draft: person
    })
  );
  const profileDirty = JSON.stringify({ draft }) !== savedSnapshot;
  const profileBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      profileDirty && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(e => {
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
        ...(publication ? { onboardingComplete: true } : {})
      });
      setDraft(saved);
      setSavedSnapshot(JSON.stringify({ draft: saved }));
      setPreviewProfile(false);
      return saved;
    }, "Profile saved.");
  const saveFooter =
    tab !== "account" ? (
      <div className="account-save-footer">
        <span className="muted small" role="status">
          {task.pending ? (
            <InlineLoader label="Saving profile…" />
          ) : profileDirty ? (
            "Unsaved changes"
          ) : (
            "All changes saved"
          )}
        </span>
        <div className="actions">
          {params.get("returnTo") && (
            <Link className="text-link" to={safeReturnPath(params.get("returnTo"), "/workspace")}>
              {/^\/projects\/[^/]+\/roles\/[^/?#]+/.test(params.get("returnTo") || "")
                ? "Return to Your Application"
                : "Return to Your Task"}
            </Link>
          )}
          <Link className="text-link" to={`/people/${person.id}`}>
            View Profile
          </Link>
          <button
            className="button subtle"
            type="button"
            disabled={task.pending || photoUploading || !profileDirty}
            onClick={() => {
              setDraft(JSON.parse(savedSnapshot).draft);
              setIssues({});
              task.clearError();
            }}
          >
            Reset
          </button>
          <button
            className="button"
            type="submit"
            form="foundry-profile-form"
            disabled={task.pending || photoUploading || !profileDirty}
          >
            {task.pending ? (
              <Pending />
            ) : publication ? (
              "Preview & Publish Profile"
            ) : (
              "Save Changes"
            )}
          </button>
        </div>
      </div>
    ) : undefined;
  return (
    <AccountPage
      title="Your Profile"
      body="How you appear to other people on Foundry."
      className={`foundry-profile foundry-profile-${tab}`}
      footer={saveFooter}
    >
      {profileBlocker.state === "blocked" && (
        <Modal title="Leave Unsaved Profile Changes?" onClose={() => profileBlocker.reset()}>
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
          onCorrect={field => {
            setPreviewProfile(false);
            focusField(field);
          }}
        />
      )}
      <SectionNavigation
        label="Profile Sections"
        value={tab}
        items={[
          "profile",
          "portfolio",
          "experience",
          "availability",
          "privacy",
          ...(isDemoMode ? ["account"] : [])
        ].map(value => ({
          value,
          label:
            value === "portfolio"
              ? "Work Samples"
              : value === "privacy"
                ? "Privacy & Visibility"
                : value.charAt(0).toUpperCase() + value.slice(1)
        }))}
        onChange={value =>
          setParams(
            previous => {
              const next = new URLSearchParams(previous);
              next.set("tab", value);
              next.delete("page");
              return next;
            },
            { preventScrollReset: true }
          )
        }
      />
      <form
        id="foundry-profile-form"
        className="settings-form"
        noValidate
        onSubmit={e => {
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
            <div className="profile-basics-fields">
              <ProfilePhotoField
                profile={draft}
                disabled={task.pending}
                onUploading={setPhotoUploading}
                onChange={id => set({ avatarMediaId: id || "" })}
                actionLabel="Upload Photo"
                removeLabel="Remove"
                error={errors.avatarMediaId}
              />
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
              />
              <MultiSelect
                label="Skills"
                searchable
                allowCustom
                options={skillOptions}
                value={draft.skills}
                onChange={skills => set({ skills })}
              />
              <MultiSelect
                label="Tools"
                searchable
                allowCustom
                options={toolOptions}
                value={draft.tools}
                onChange={tools => set({ tools })}
              />
            </div>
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
              onChange={aiWorkflow => set({ aiWorkflow })}
            />
            <Freshness personId={person.id} />
            <div className="form-row">
              <Field label="Availability">
                <select
                  value={draft.availability}
                  onChange={e =>
                    set({
                      availability: e.target.value as Profile["availability"]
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
                onChange={weeklyCommitment =>
                  set({ weeklyCommitment, hours: weeklyCommitment.max ?? 0 })
                }
              />
            </div>
            <Field label={isDemoMode ? "Working Availability" : "Working Days & Calls"}>
              <textarea
                value={draft.workingHours}
                onChange={e => set({ workingHours: e.target.value })}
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
                      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
                    }
                  }
                  onChange={workingWindow => {
                    const patch: Partial<Profile> = {
                      workingWindow,
                      timezone: workingWindow.timeZone
                    };
                    try {
                      [patch.overlapStart, patch.overlapEnd] = utcWindow(workingWindow);
                    } catch {
                      /* Preserve input for validation. */
                    }
                    set(patch);
                  }}
                />
              ) : (
                <button type="button" className="text-link" onClick={() => setShowWindow(true)}>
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
                      onChange={e => set({ overlapStart: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="UTC Working End">
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={draft.overlapEnd}
                      onChange={e => set({ overlapEnd: Number(e.target.value) })}
                    />
                  </Field>
                </div>
              </>
            )}
            <Field label="Time Zone" name="timezone" error={errors.timezone}>
              <select
                value={draft.timezone}
                onChange={event => set({ timezone: event.target.value })}
              >
                <option value="">Choose a time zone</option>
                {draft.timezone && !profileTimeZones.includes(draft.timezone) && (
                  <option value={draft.timezone} disabled>
                    {draft.timezone} · Select a time zone
                  </option>
                )}
                {profileTimeZones.map(zone => (
                  <option key={zone} value={zone}>
                    {profileTimeZoneLabel(zone)}
                  </option>
                ))}
              </select>
            </Field>
            <MultiSelect
              label="Project Interests"
              options={categoryOptions}
              value={draft.projectInterests}
              onChange={values => set({ projectInterests: values as ProjectCategory[] })}
            />
            <OpennessEditor value={draft.openness} onChange={openness => set({ openness })} />
          </>
        ) : tab === "privacy" ? (
          <>
            <section className="operational-section">
              <h2>Profile Visibility</h2>
              <ProfileVisibility
                value={draft.visibility}
                onChange={visibility => set({ visibility })}
              />
              {publication && (
                <p className="small">
                  Before publishing, add a headline, a bio and a discipline or work sample. You’ll
                  review your profile before it appears in People.
                </p>
              )}
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={draft.showTimezone}
                  onChange={e => set({ showTimezone: e.target.checked })}
                />
                <span>Show Time Zone</span>
              </label>
              <Link className="text-link" to="/workspace/notifications/preferences">
                Notification Preferences
              </Link>
            </section>
            <section className="operational-section">
              <h2>Blocked People</h2>
              {person.blockedIds.length ? (
                data.blockedPeople.map(({ id }) => (
                  <div className="compact-row" key={id}>
                    <span>
                      {data.blockedPeople.find(p => p.id === id)?.name || "Blocked Profile"}
                    </span>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => {
                        void task.run(
                          () => services.profiles.block(id, false),
                          "Person unblocked."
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
              Object.keys(task.error.fields).every(key =>
                ["name", "handle", "headline", "bio", "disciplines"].includes(key)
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
