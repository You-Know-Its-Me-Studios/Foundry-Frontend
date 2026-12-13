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
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, Folder, Plus, UsersThree } from "@/components/icons";
import { PresenceHubBar } from "../components/PresenceHubBar";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { useApp, usePerson, useTask } from "../app/state";
import type {
  EducationRecord,
  ProfessionalExperience,
  Profile,
  ShippedWork
} from "../domain/models";
import { Badge, DateLabel, Empty, ErrorBox, Field, Modal, PageHead } from "../components/ui";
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
            className="ws-inline-stats-bar"
            aria-label="Project basic stats"
          >
            <div className="ws-inline-stats-values">
              <span>
                <strong className="ws-tabular">{totals.projectViews.toLocaleString()}</strong>{" "}
                <span className="muted">Project views</span>
              </span>
              <span>
                <strong className="ws-tabular">{totals.publishedProjects.toLocaleString()}</strong>{" "}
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
                    {p.status === "published" && <Badge>{enumLabel(p.stage)}</Badge>}
                    <Badge tone={p.status === "draft" ? "warning" : p.status === "published" ? "active" : undefined}>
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
                <div className="workspace-project-meta">
                  {!!p.openRoleCount && (
                    <span>
                      {p.openRoleCount} open {p.openRoleCount === 1 ? "role" : "roles"}
                    </span>
                  )}
                  <span>
                    Updated <DateLabel value={p.updatedAt} />
                  </span>
                </div>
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

const GUEST_RESUME_DRAFT_KEY = "foundry:guest-resume-draft:v1";

type StoredGuestResumeDraft = {
  name?: string;
  headline?: string;
  email?: string;
  website?: string;
  github?: string;
  summary?: string;
  skillsCore?: string;
  skillsTools?: string;
  experience?: Array<{
    role?: string;
    organization?: string;
    dates?: string;
    bullets?: string;
    url?: string;
  }>;
  projects?: Array<{
    title?: string;
    role?: string;
    dates?: string;
    tools?: string;
    description?: string;
    url?: string;
  }>;
  education?: Array<{
    title?: string;
    provider?: string;
    dates?: string;
  }>;
};

const RESUME_MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12"
};

function clearGuestResumeDraft() {
  try {
    window.localStorage.removeItem(GUEST_RESUME_DRAFT_KEY);
  } catch {
    // Storage unavailable.
  }
}

function parseResumeSingleDate(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return "";
  const iso = cleaned.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
  if (iso) return cleaned.slice(0, 10);
  const monthYear = cleaned.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})\b/i);
  if (monthYear) {
    const mm = RESUME_MONTHS[monthYear[1].slice(0, 3).toLowerCase()];
    if (mm) return `${monthYear[2]}-${mm}`;
  }
  const yearOnly = cleaned.match(/\b((?:19|20)\d{2})\b/);
  if (yearOnly) return yearOnly[1];
  return cleaned.slice(0, 10);
}

function parseResumeDateRange(raw?: string): { startDate: string; endDate?: string; current: boolean } {
  const cleaned = (raw || "").trim();
  if (!cleaned) return { startDate: "", current: false };
  const parts = cleaned.split(/\s*(?:\u2013|\u2014|-|\bto\b)\s*/i).filter(Boolean);
  if (parts.length >= 2) {
    const startDate = parseResumeSingleDate(parts[0]);
    const tail = parts[parts.length - 1];
    if (/^(?:present|current|now)$/i.test(tail)) {
      return { startDate, current: true };
    }
    const endDate = parseResumeSingleDate(tail);
    return { startDate, ...(endDate ? { endDate } : {}), current: false };
  }
  return { startDate: parseResumeSingleDate(cleaned), current: false };
}

function normalizeResumeUrl(raw?: string): string {
  const cleaned = (raw || "").trim();
  if (!cleaned) return "";
  const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.href.slice(0, 2048);
  } catch {
    return "";
  }
}

function splitResumeCsv(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  return raw
    .split(",")
    .map(item => item.trim().slice(0, 200))
    .filter(item => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
}

function mergeUniqueStrings(base: string[], incoming: string[], limit = 50): string[] {
  if (!incoming.length) return base;
  const seen = new Set(base.map(item => item.trim().toLowerCase()));
  const next = [...base];
  for (const item of incoming) {
    if (next.length >= limit) break;
    const key = item.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    next.push(item.trim().slice(0, 200));
  }
  return next;
}

function isUntouchedDemoResume(parsed: StoredGuestResumeDraft): boolean {
  const name = (parsed.name || "").trim().toLowerCase();
  const headline = (parsed.headline || "").trim().toLowerCase();
  const summary = (parsed.summary || "").trim().toLowerCase();
  return (
    name === "alex rivera" &&
    headline === "indie game & tools engineer (typescript, godot, webgl)" &&
    summary.startsWith("full-stack indie engineer focused on fast browser games")
  );
}

function hydrateGuestResumeIntoProfile(base: Profile): { profile: Profile; hydrated: boolean } {
  try {
    const raw = window.localStorage.getItem(GUEST_RESUME_DRAFT_KEY);
    if (!raw) return { profile: base, hydrated: false };
    const parsed = JSON.parse(raw) as StoredGuestResumeDraft | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { profile: base, hydrated: false };
    }
    if (isUntouchedDemoResume(parsed)) {
      return { profile: base, hydrated: false };
    }
    const patch: Partial<Profile> = {};
    const guestName = typeof parsed.name === "string" ? parsed.name.trim().slice(0, 120) : "";
    if (!base.name?.trim() && guestName) patch.name = guestName;

    const guestHeadline = typeof parsed.headline === "string" ? parsed.headline.trim().slice(0, 200) : "";
    if (!base.headline?.trim() && guestHeadline) patch.headline = guestHeadline;

    const guestBio = typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 4000) : "";
    if (!base.bio?.trim() && guestBio) patch.bio = guestBio;

    const mergedSkills = mergeUniqueStrings(base.skills, splitResumeCsv(parsed.skillsCore));
    if (mergedSkills.length > base.skills.length) patch.skills = mergedSkills;

    const mergedTools = mergeUniqueStrings(base.tools, splitResumeCsv(parsed.skillsTools));
    if (mergedTools.length > base.tools.length) patch.tools = mergedTools;

    if (base.professionalExperience.length === 0 && Array.isArray(parsed.experience)) {
      const mappedExp: ProfessionalExperience[] = parsed.experience
        .slice(0, 20)
        .flatMap(item => {
          const role = typeof item?.role === "string" ? item.role.trim().slice(0, 200) : "";
          const organization =
            typeof item?.organization === "string" ? item.organization.trim().slice(0, 200) : "";
          if (!role && !organization) return [];
          const { startDate, endDate, current } = parseResumeDateRange(item?.dates);
          const lines = (typeof item?.bullets === "string" ? item.bullets : "")
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean);
          const bullets: string[] = [];
          const paragraphs: string[] = [];
          for (const line of lines) {
            if (/^(?:[-*•‣▪◦–]|\d{1,2}[.)])\s+/.test(line)) {
              bullets.push(line.replace(/^(?:[-*•‣▪◦–]|\d{1,2}[.)])\s+/, "").trim());
            } else {
              paragraphs.push(line);
            }
          }
          const url = normalizeResumeUrl(item?.url);
          return [
            {
              id: `exp_${crypto.randomUUID().replace(/-/g, "")}`,
              role: role || organization,
              organization: organization || role,
              startDate,
              ...(endDate ? { endDate } : {}),
              current,
              responsibilities: paragraphs.join("\n").slice(0, 6000),
              accomplishments: bullets.join("\n").slice(0, 6000),
              ...(url ? { url } : {})
            }
          ];
        });
      if (mappedExp.length) patch.professionalExperience = mappedExp;
    }

    if (base.shippedWork.length === 0 && Array.isArray(parsed.projects)) {
      const mappedShipped: ShippedWork[] = parsed.projects
        .slice(0, 20)
        .flatMap(item => {
          const title = typeof item?.title === "string" ? item.title.trim().slice(0, 200) : "";
          if (!title) return [];
          const releasedAt = parseResumeSingleDate(typeof item?.dates === "string" ? item.dates : "");
          const url = normalizeResumeUrl(item?.url);
          return [
            {
              id: `ship_${crypto.randomUUID().replace(/-/g, "")}`,
              title,
              kind: "other",
              releasedAt,
              platforms: "",
              url,
              collaboration: "solo",
              role: (typeof item?.role === "string" ? item.role.trim() : "").slice(0, 200),
              contribution: (typeof item?.description === "string" ? item.description.trim() : "").slice(
                0,
                6000
              ),
              tools: splitResumeCsv(item?.tools)
            }
          ];
        });
      if (mappedShipped.length) patch.shippedWork = mappedShipped;
    }

    if (base.education.length === 0 && Array.isArray(parsed.education)) {
      const mappedEdu: EducationRecord[] = parsed.education
        .slice(0, 20)
        .flatMap(item => {
          const title = typeof item?.title === "string" ? item.title.trim().slice(0, 200) : "";
          const provider = typeof item?.provider === "string" ? item.provider.trim().slice(0, 200) : "";
          if (!title && !provider) return [];
          const { startDate, endDate } = parseResumeDateRange(item?.dates);
          return [
            {
              id: `edu_${crypto.randomUUID().replace(/-/g, "")}`,
              kind: "education",
              title: title || provider,
              provider: provider || title,
              startDate,
              ...(endDate ? { endDate } : {})
            }
          ];
        });
      if (mappedEdu.length) patch.education = mappedEdu;
    }

    if (!Object.keys(patch).length) return { profile: base, hydrated: false };
    return { profile: { ...base, ...patch }, hydrated: true };
  } catch {
    return { profile: base, hydrated: false };
  }
}

export function ProfileSettings() {
  const [params] = useSearchParams();
  const requestedTab = params.get("tab");
  if (requestedTab === "privacy" || requestedTab === "preferences") {
    return <Navigate replace to="/workspace/settings" />;
  }
  return <ProfileSettingsEditor />;
}

function ProfileSettingsEditor() {
  const person = usePerson()!;
  const { services } = useApp();
  const task = useTask();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const tab =
    requestedTab && ["profile", "portfolio", "experience", "availability"].includes(requestedTab)
      ? requestedTab
      : "profile";

  const [initialHydration] = useState(() => hydrateGuestResumeIntoProfile(person));
  const [guestResumeHydrated, setGuestResumeHydrated] = useState(initialHydration.hydrated);
  const [draft, setDraft] = useState<Profile>(initialHydration.profile);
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
        : tab;
    setParams(
      p => {
        const next = new URLSearchParams(p);
        if (destination === "profile") next.delete("tab");
        else next.set("tab", destination);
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
      if (guestResumeHydrated) {
        clearGuestResumeDraft();
        setGuestResumeHydrated(false);
      }
      setDraft(saved);
      setSavedSnapshot(JSON.stringify({ draft: saved }));
      setPreviewProfile(false);
      return saved;
    }, "Profile saved.");
  const saveFooter = (
    <div className="account-save-footer" data-dirty={profileDirty || undefined}>
      <span className="muted small" role="status">
        {task.pending ? null : profileDirty ? "Unsaved changes" : "All changes saved"}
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
          {publication ? "Preview & Publish Profile" : "Save Changes"}
        </button>
      </div>
    </div>
  );
  return (
    <AccountPage
      title="Profile & Resume"
      body="Manage how you appear on Foundry, your work samples, experience, availability, and free resume export."
      className={`foundry-profile foundry-profile-${tab}`}
      actions={
        <div className="actions">
          <ProfessionalProfile
            profile={person}
            label="Export Free Resume (PDF / Word)"
            buttonClassName="button subtle small"
          />
          <Link className="button subtle small" to="/workspace/settings">
            Privacy Settings
          </Link>
        </div>
      }
      footer={saveFooter}
    >
      <PresenceHubBar active="profile" />
      {guestResumeHydrated && (
        <section className="info-box ws-inline-banner" role="status">
          <div>
            <strong>Resume draft loaded</strong>
            <p className="small">
              Your local Resume Builder draft was imported into your profile. Save changes to keep
              it, or dismiss to discard the draft.
            </p>
          </div>
          <button
            type="button"
            className="button subtle small"
            onClick={() => {
              clearGuestResumeDraft();
              setGuestResumeHydrated(false);
              setDraft(JSON.parse(savedSnapshot).draft);
              setIssues({});
              task.clearError();
            }}
          >
            Dismiss Draft
          </button>
        </section>
      )}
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
        items={["profile", "portfolio", "experience", "availability"].map(value => ({
          value,
          label:
            value === "portfolio"
              ? "Work Samples"
              : value.charAt(0).toUpperCase() + value.slice(1)
        }))}
        onChange={value =>
          setParams(
            previous => {
              const next = new URLSearchParams(previous);
              if (value === "profile") next.delete("tab");
              else next.set("tab", value);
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
        ) : (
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

export function Settings({ embedded = false }: { embedded?: boolean }) {
  const [params] = useSearchParams();
  const requestedTab = params.get("tab");
  if (
    !embedded &&
    requestedTab &&
    ["profile", "portfolio", "experience", "availability"].includes(requestedTab)
  ) {
    const next = new URLSearchParams(params);
    if (requestedTab === "profile") next.delete("tab");
    const search = next.toString();
    return <Navigate replace to={`/workspace/profile${search ? `?${search}` : ""}`} />;
  }
  return <PrivacySettingsEditor embedded={embedded} />;
}

function PrivacySettingsEditor({ embedded = false }: { embedded?: boolean }) {
  const person = usePerson()!;
  const { data, services } = useApp();
  const task = useTask();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<Profile>(person);
  const [previewProfile, setPreviewProfile] = useState(false);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const publication = needsPublicationRequirements(person, draft);
  const set = (patch: Partial<Profile>) => {
    const updated = { ...draft, ...patch };
    setDraft(updated);
    task.clearError();
    if (Object.keys(issues).length)
      setIssues(profileIssues(updated, needsPublicationRequirements(person, updated)));
  };
  const validate = () => {
    task.clearError();
    const fields = profileIssues(draft, publication);
    setIssues(fields);
    return Object.keys(fields).length === 0;
  };
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({
      visibility: person.visibility,
      showTimezone: person.showTimezone
    })
  );
  const privacyDirty =
    JSON.stringify({
      visibility: draft.visibility,
      showTimezone: draft.showTimezone
    }) !== savedSnapshot;
  const privacyBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      privacyDirty && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(e => {
    if (privacyDirty) {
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
      setSavedSnapshot(
        JSON.stringify({
          visibility: saved.visibility,
          showTimezone: saved.showTimezone
        })
      );
      setPreviewProfile(false);
      return saved;
    }, "Privacy settings saved.");
  const saveFooter = (
    <div className="account-save-footer" data-dirty={privacyDirty || undefined}>
      <span className="muted small" role="status">
        {task.pending ? null : privacyDirty ? "Unsaved changes" : "All changes saved"}
      </span>
      <div className="actions">
        <Link className="text-link" to={profilePath(person)}>
          View Profile
        </Link>
        <button
          className="button subtle"
          type="button"
          disabled={task.pending || !privacyDirty}
          onClick={() => {
            const reset = JSON.parse(savedSnapshot) as {
              visibility: Profile["visibility"];
              showTimezone: boolean;
            };
            setDraft(current => ({ ...current, ...reset }));
            setIssues({});
            task.clearError();
          }}
        >
          Reset
        </button>
        <button
          className="button"
          type="submit"
          form="foundry-privacy-form"
          disabled={task.pending || !privacyDirty}
        >
          {publication ? "Preview & Publish Profile" : "Save Changes"}
        </button>
      </div>
    </div>
  );
  const body = (
    <>
      {privacyBlocker.state === "blocked" && (
        <Modal
          title="Leave Unsaved Privacy Changes?"
          onClose={() => privacyBlocker.reset()}
          dismissible={!task.pending}
        >
          <p>Your changes have not been saved.</p>
          <ErrorBox error={task.error} />
          <div className="actions end">
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() => privacyBlocker.reset()}
            >
              Stay
            </button>
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() => privacyBlocker.proceed()}
            >
              Leave Without Saving
            </button>
            <button
              type="button"
              className="button"
              disabled={task.pending}
              onClick={async () => {
                if (
                  Object.keys(profileIssues(draft, publication)).length ||
                  (draft.visibility !== "private" && person.visibility === "private")
                ) {
                  privacyBlocker.reset();
                  if (validate()) setPreviewProfile(true);
                  return;
                }
                if (await save()) privacyBlocker.proceed();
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
            const targetTab = field.startsWith("portfolio") ? "?tab=portfolio" : "";
            navigate(`/workspace/profile${targetTab}`);
          }}
        />
      )}
      <form
        id="foundry-privacy-form"
        className="settings-form settings-stack"
        noValidate
        onSubmit={e => {
          e.preventDefault();
          if (task.pending) return;
          if (!validate()) return;
          if (draft.visibility !== "private" && person.visibility === "private")
            setPreviewProfile(true);
          else void save();
        }}
      >
        <section className="settings-band" aria-labelledby="privacy-visibility-heading">
          <div className="settings-band-meta">
            <h2 id="privacy-visibility-heading">Profile Visibility</h2>
            <p className="settings-band-desc">
              Choose who can discover your profile and whether your local time zone is visible.
            </p>
          </div>
          <div className="settings-band-body settings-card operational-section">
            <ProfileVisibility
              value={draft.visibility}
              onChange={visibility => set({ visibility })}
            />
            {publication && (
              <p className="small muted">
                Before publishing, add a headline, a bio, and a discipline or work sample in{" "}
                <Link className="text-link" to="/workspace/profile">
                  Profile &amp; Resume
                </Link>
                . You will review your profile before it appears in Creators.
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
              {embedded ? (
                <a className="text-link small" href="#notifications">
                  Notification Preferences
                </a>
              ) : (
                <Link className="text-link small" to="/workspace/notifications/preferences">
                  Notification Preferences
                </Link>
              )}
            </div>
            {embedded && <div className="unified-inline-save-bar">{saveFooter}</div>}
          </div>
        </section>
        <section className="settings-band" aria-labelledby="privacy-blocked-heading">
          <div className="settings-band-meta">
            <h2 id="privacy-blocked-heading">Blocked People</h2>
            <p className="settings-band-desc">
              Blocked accounts cannot message you or invite you to projects.
            </p>
          </div>
          <div className="settings-band-body settings-card operational-section">
            {person.blockedIds.length ? (
              <div className="settings-rows">
                {data.blockedPeople.map(({ id }) => (
                  <div className="settings-row" key={id}>
                    <strong>
                      {data.blockedPeople.find(p => p.id === id)?.name || "Blocked Profile"}
                    </strong>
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
                ))}
              </div>
            ) : (
              <p className="muted small">No blocked accounts.</p>
            )}
          </div>
        </section>
        {!previewProfile && <ErrorBox error={task.error} />}
        {Object.keys(issues).length > 0 && !task.error && (
          <p role="alert" className="field-error">
            Complete your required profile details in{" "}
            <Link className="text-link" to="/workspace/profile">
              Profile &amp; Resume
            </Link>{" "}
            before making your profile public.
          </p>
        )}
      </form>
    </>
  );
  if (embedded) {
    return (
      <div className="unified-settings-subpage foundry-profile foundry-profile-privacy">
        {body}
      </div>
    );
  }
  return (
    <AccountPage
      title="Privacy"
      body="Control who can view your profile, whether your time zone is shown, and who you have blocked."
      className="foundry-profile foundry-profile-privacy"
      actions={
        <Link className="button subtle small" to="/workspace/profile">
          Edit Profile &amp; Resume
        </Link>
      }
      footer={saveFooter}
    >
      {body}
    </AccountPage>
  );
}
