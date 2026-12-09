import { profileTimeZones, profileTimeZoneLabel } from "../domain/profile-timezone";
import { controlLabel } from "../components/ui";
import { AccountPage } from "../app/AccountLayout";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import { SectionNavigation } from "../components/SectionNavigation";
import { ProjectMembershipHistory } from "../components/ProjectMembership";
import { ProfileNames } from "../components/ProfileNames";
import { skillOptions, toolOptions, aiWorkingOptions } from "../domain/profile-options";
import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { profileIssues, needsPublicationRequirements } from "../domain/profile-publication";
import { safeReturnPath } from "../domain/live-ux";
import { DeleteProjectDraft } from "../components/DeleteProjectDraft";
import { ProfilePreview, ProfileVisibility } from "../components/JourneyControls";

import { WorkingWindowFields } from "../components/LiveControls";
import { utcWindow } from "../domain/working-time";
import { WeeklyEditor } from "../components/CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { categoryOptions, OpennessEditor } from "../components/ProfileFeatures";
import { MultiSelect } from "../components/ProfileMultiSelect";
import { ProfessionalEditor } from "../components/ProfileProfessionalEditor";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useState } from "react";
import { useBlocker, useBeforeUnload, useSearchParams } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { ArrowRight, Folder, Plus, UsersThree } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { useApp, usePerson, useTask } from "../app/state";
import type { Profile } from "../domain/models";
import { Badge, Empty, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import { profilePath } from "../domain/profile-path";
import { useExpansion } from "../app/expansion";
import { tool } from "../components/MembershipTools";
import { ProoflineProgress } from "../components/ProoflineProgress";
import { ProfessionalProfile } from "../member-tools/ProfessionalProfile";
export function WorkspaceProjects() {
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const activity = params.get("activity");
  const tab = params.get("tab") || "all";
  const joined = new Set(
    data.memberships.filter(m => m.profileId === person.id).map(m => m.projectId)
  );
  const projects = data.projects.filter(project => {
    const owns = project.ownerId === person.id;
    if (tab === "joined") return !owns && joined.has(project.id);
    if (tab === "drafts") return owns && project.status === "draft";
    if (tab === "owned") return owns;
    return owns || joined.has(project.id);
  });
  const basicStats = useExpansion("projects-inline-basic-summary", () =>
    tool<{
      totals: { projectViews: number; publishedProjects: number; totalViews: number };
    }>("/basic-summary")
  );
  const totals = basicStats.data?.totals;
  return (
    <>
      <div className="workspace-projects">
        <PageHead
          variant="operational"
          title="My Projects"
          actions={
            <Link className="button" to="/projects/new">
              <Plus size={16} />
              Create Project
            </Link>
          }
        />
        <SurfaceHubBar
          label="Work"
          ariaLabel="Work views"
          items={[
            { label: "My Projects", to: "/workspace/projects", active: true, Icon: Folder },
            { label: "Recruitment", to: "/workspace/recruitment", Icon: UsersThree }
          ]}
        />
        {totals && (
          <section
            className="panel"
            aria-label="Project basic stats"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px 20px",
              padding: "10px 16px",
              marginBottom: 14
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px", fontSize: 13.5 }}>
              <span>
                <strong>{totals.projectViews.toLocaleString()}</strong>{" "}
                <span className="muted">Project views</span>
              </span>
              <span>
                <strong>{totals.publishedProjects.toLocaleString()}</strong>{" "}
                <span className="muted">Published projects</span>
              </span>
            </div>
            <Link className="text-link small" to="/workspace/analytics">
              Trends &amp; CSV Exports <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </section>
        )}
        {activity && (
          <section className="info-box">
            <strong>Choose a Project</strong>
            <p>
              Pick the project this work belongs to.
            </p>
          </section>
        )}
        <div className="sub-filter-pills" role="group" aria-label="Project Filter">
          {["all", "owned", "joined", "drafts"].map(t => (
            <button
              type="button"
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
                  <div className="actions">
                    <Badge>{p.ownerId === person.id ? "Owned" : "Joined"}</Badge>
                    <Badge tone={p.status === "draft" ? "warning" : undefined}>
                      {p.status === "draft"
                        ? "Draft"
                        : p.status === "archived"
                          ? "Archived"
                          : enumLabel(p.recruitment)}
                    </Badge>
                  </div>
                </div>
                {(p.tagline || (p.ownerId === person.id && p.status === "draft")) && (
                  <p className="muted">
                    {p.tagline ||
                      "Add a pitch and overview to get this draft ready for recruiting."}
                  </p>
                )}
                <TagsSummary stack={p.stack} />
                <div className="actions">
                  <Link
                    className="button subtle small"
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
                    <ArrowRight size={16} />
                  </Link>
                  <Link className="text-link small" to={`/projects/${p.id}`}>
                    {p.status === "draft" ? "Preview" : "View Project"}
                  </Link>
                  {p.ownerId === person.id && <DeleteProjectDraft project={p} />}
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
                  : tab === "owned"
                    ? "No Owned Projects Yet"
                    : "No Projects Yet"
            }
            body={
              tab === "joined"
                ? "Explore a role that fits your skills."
                : "A draft needs only a project name. Fill in the rest later."
            }
            action={
              <Link className="button" to={tab === "joined" ? "/projects" : "/projects/new"}>
                {tab === "joined" ? "Explore Projects" : "Create Project"}
                <ArrowRight size={18} />
              </Link>
            }
          />
        )}
      </div>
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
  const [params, setParams] = useSearchParams();
  const selectedTab = params.get("tab") === "preferences" ? "privacy" : params.get("tab");
  const tab = selectedTab && ["profile", "portfolio", "experience", "availability", "privacy"].includes(selectedTab)
    ? selectedTab : "profile";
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
  const workingWindow = draft.workingWindow || {
    start: "",
    end: "",
    timeZone: draft.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  };
  /** A working window also sets the profile's time zone and its UTC overlap hours. */
  const setWorkingWindow = (next: NonNullable<Profile["workingWindow"]>) => {
    const patch: Partial<Profile> = { workingWindow: next, timezone: next.timeZone };
    try {
      [patch.overlapStart, patch.overlapEnd] = utcWindow(next);
    } catch {
      /* Preserve input for validation. */
    }
    set(patch);
  };
  // The one Time Zone control: beside the working times, or alone without them.
  const timeZoneField = (value: string, onChange: (zone: string) => void) => (
    <Field label="Time Zone" name="timezone" error={errors.timezone}>
      <select value={value} onChange={event => onChange(event.target.value)}>
        <option value="">Choose a time zone</option>
        {value && !profileTimeZones.includes(value) && (
          <option value={value} disabled>
            {value} · Select a time zone
          </option>
        )}
        {profileTimeZones.map(zone => (
          <option key={zone} value={zone}>
            {profileTimeZoneLabel(zone)}
          </option>
        ))}
      </select>
    </Field>
  );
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
    (
      <div className="account-save-footer" data-dirty={profileDirty || undefined}>
        <span className="muted small" role="status">
          {task.pending ? null : profileDirty ? (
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
          <Link className="text-link" to={profilePath(person)}>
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
            {publication ? (
              "Preview & Publish Profile"
            ) : (
              "Save Changes"
            )}
          </button>
        </div>
      </div>
    );
  return (
    <AccountPage
      title="Your Profile"
      body="How you appear to other people on Foundry."
      className={`foundry-profile foundry-profile-${tab}`}
      actions={
        <div className="actions">
          <ProfessionalProfile
            profile={person}
            label="Export Free Resume (PDF / Word)"
            buttonClassName="button subtle small"
          />
          <Link className="button subtle small" to="/business-card">
            Business Card
          </Link>
        </div>
      }
      footer={saveFooter}
    >
      {profileBlocker.state === "blocked" && (
        <Modal
          title="Leave Unsaved Profile Changes?"
          onClose={() => profileBlocker.reset()}
          dismissible={!task.pending}
        >
          <p>Your changes have not been saved.</p>
          <ErrorBox error={task.error} />
          <div className="actions end">
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() => profileBlocker.reset()}
            >
              Stay
            </button>
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() => profileBlocker.proceed()}
            >
              Leave Without Saving
            </button>
            <button
              type="button"
              className="button"
              disabled={task.pending || photoUploading}
              onClick={async () => {
                // Invalid fields, or a profile becoming public, return to the form and its preview.
                if (
                  Object.keys(profileIssues(draft, publication)).length ||
                  (draft.visibility !== "private" && person.visibility === "private")
                ) {
                  profileBlocker.reset();
                  if (validate()) setPreviewProfile(true);
                  return;
                }
                if (await save()) profileBlocker.proceed();
              }}
            >
              Save &amp; Leave
            </button>
          </div>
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
      {tab === "profile" && (
        <ProoflineProgress
          profileId={person.id}
          version={`${person.avatarMediaId || person.avatar || ""}:${person.bio?.trim() ? 1 : 0}`}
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
          "privacy"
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
              <MultiSelect
                label="AI Working Preferences"
                searchable
                allowCustom
                options={aiWorkingOptions}
                value={draft.aiWorkflow}
                onChange={aiWorkflow => set({ aiWorkflow })}
              />
            </div>
          </>
        ) : tab === "portfolio" || tab === "experience" ? (
          <ProfessionalEditor value={draft} onChange={set} section={tab} />
        ) : tab === "availability" ? (
          <>
            <div className="form-row profile-availability-row">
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
                bare
                value={weeklyOf(draft)}
                onChange={weeklyCommitment =>
                  set({ weeklyCommitment, hours: weeklyCommitment.max ?? 0 })
                }
              />
            </div>
            <Field label={"Working Days & Calls"}>
              <textarea
                value={draft.workingHours}
                placeholder="e.g., Async-first on Alloy; available for quick calls Tue/Thu mornings"
                onChange={e => set({ workingHours: e.target.value })}
                rows={3}
              />
            </Field>
            {showWindow ? (
              <WorkingWindowFields
                value={workingWindow}
                onChange={setWorkingWindow}
                timeZoneField={timeZoneField(workingWindow.timeZone, timeZone =>
                  setWorkingWindow({ ...workingWindow, timeZone })
                )}
              />
            ) : (
              <>
                {timeZoneField(draft.timezone, timezone => set({ timezone }))}
                <button type="button" className="text-link" onClick={() => setShowWindow(true)}>
                  Add Working Hours
                </button>
              </>
            )}
            <MultiSelect
              label="Project Interests"
              options={categoryOptions}
              value={draft.projectInterests}
              onChange={values => set({ projectInterests: values as ProjectCategory[] })}
            />
            <OpennessEditor value={draft.openness} onChange={openness => set({ openness })} />
          </>
        ) : (
          <>
            <section className="operational-section profile-quiet-panel">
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
              <div className="profile-privacy-row">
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
              </div>
            </section>
            <section className="operational-section profile-quiet-panel">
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
