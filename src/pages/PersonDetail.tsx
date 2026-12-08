import { InlineLoader } from "../components/loading/Loaders";
import { profileTimeZoneLabel } from "../domain/profile-timezone";
import { ProfessionalProfile } from "../member-tools/ProfessionalProfile";
import { OwnerResponsiveness } from "../member-tools/RecruitmentTools";
import { ContributorTrackRecord, OwnerReliability } from "../member-tools/Reliability";
import { OverlapBar } from "../components/OverlapBar";
import { ShowcasedSolutions } from "../courses/ChallengeSolution";
import { PageFrame } from "../components/PageFrame";
import { BrowseCreatorPrompt } from "../components/browse/BrowseLayout";
import "./foundry-details.css";
import { BrowseReturn } from "../components/BrowseReturn";
import { ScopedData, useRouteData } from "../app/data";
import { CourseCompletions } from "../courses/CourseCompletions";
import { ConfirmedContributions } from "../components/ConfirmedContributions";
import { ProofStrip, ShippedOnFoundry, useProfileProof } from "../components/MarketTrust";
import { localClock, utcWindow, type WorkingWindow } from "../domain/working-time";
import { openMessages } from "../messaging/Messages";
import { SharePortfolioButton } from "../components/share-card/ShareCard";
import { ProfileExtras } from "../components/CollaborationExtras";
import { Freshness, useEngagementTracking } from "../components/CollaborationUtilities";
import { weeklyLabel, weeklySummary, roleDisciplines as displayedRoleDisciplines, recruitmentPolicy } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { ProfessionalSections } from "../components/ProfileFeatures";
import { categoryLabels } from "../domain/labels";
import { useEffect, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { alloyPath, glintUrl } from "../domain/origins";
import { ArrowRight } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { SHARED_ELEMENTS, sharedText } from "../app/sharedElements";
import type { Profile } from "../domain/models";
import { compensationLabel } from "../domain/validation";
import { Avatar, Badge, Confirm, Empty, ErrorBox, Field, Modal, ProjectCard, ReportButton, SaveButton, Tags, Unavailable, useViewerTimeZone } from "../components/ui";
import { SectionLoader } from "../components/loading/Loaders";
import { addressesProfile, profilePath } from "../domain/profile-path";

export function InviteModal(props: { person: Profile; onClose: () => void }) {
  const [page, setPage] = useState(1);
  return (
    <ScopedData
      scope="options"
      query={{ collection: "invite", profileIds: props.person.id, page, pageSize: 20 }}
      wait
    >
      <InviteForm {...props} onPage={setPage} />
    </ScopedData>
  );
}
function InviteForm({
  person,
  onClose
}: {
  person: Profile;
  onClose: () => void;
  onPage: (page: number) => void;
}) {
  const state = useRouteData();
  const { data, services } = useApp();
  const actor = usePerson();
  const navigate = useNavigate();
  const task = useTask();
  const roles = data.roles
    .filter(
      r =>
        r.status === "open" &&
        data.projects.some(
          p =>
            p.id === r.projectId &&
            p.ownerId === actor?.id &&
            recruitmentPolicy(
              p,
              r,
              state.counts?.[`role:${r.id}`] ??
                data.memberships.filter(member => member.roleId === r.id).length
            ).invite
        ) &&
        !data.memberships.some(m => m.projectId === r.projectId && m.profileId === person.id)
    )
    .sort(
      (a, b) =>
        Number(displayedRoleDisciplines(b).some(d => person.disciplines.includes(d))) -
        Number(displayedRoleDisciplines(a).some(d => person.disciplines.includes(d)))
    );
  const [roleId, setRoleId] = useState(roles[0]?.id || "");
  const [message, setMessage] = useState("");
  const draftProject = data.projects.find(p => p.ownerId === actor?.id && p.status === "draft");
  const selectedRoleId = roles.some(role => role.id === roleId) ? roleId : roles[0]?.id || "";
  const selected = roles.find(r => r.id === selectedRoleId);
  if (state.loading || state.error)
    return (
      <Modal title={`Invite ${person.name.split(" ")[0]} to a Project`} onClose={onClose} wide>
        <ErrorBox error={state.error} />
        {state.loading && <SectionLoader label="Loading Project Choices…" />}
        {state.error && (
          <button type="button" className="button subtle" onClick={() => void state.refresh()}>
            Retry Project Choices
          </button>
        )}
      </Modal>
    );
  return (
    <Modal title={`Invite ${person.name.split(" ")[0]} to a Project`} onClose={onClose} wide>
      {!roles.length ? (
        <Empty
          title="Add an Open Role First"
          body="To invite someone, publish a project you own with an open role. Add project samples and role details, then come back here."
          action={
            <Link
              className="button"
              to={
                (draftProject ? `/projects/${draftProject.id}/edit` : "/projects/new") +
                `?returnTo=${encodeURIComponent(`${profilePath(person)}?invite=1`)}`
              }
            >
              Prepare a Project
            </Link>
          }
        />
      ) : (
        <form
          className="form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(async () => {
              const i = await services.recruitment.invite({
                roleId: selectedRoleId,
                recipientId: person.id,
                message
              });
              onClose();
              navigate(`/workspace/invitations/${i.id}`);
            }, "Invitation sent.");
          }}
        >
          <Field label="Project and Role">
            <select value={selectedRoleId} onChange={e => setRoleId(e.target.value)}>
              {roles.map(r => (
                <option key={r.id} value={r.id}>
                  {enumLabel(data.projects.find(p => p.id === r.projectId)?.name)}
                  {" · "}{enumLabel(r.title)}
                </option>
              ))}
            </select>
          </Field>
          {selected && (
            <div className="info-box">
              <strong>{compensationLabel(selected.compensation)}</strong>
              <p>
                {weeklyLabel(selected.terms)} · {selected.terms.duration}
              </p>
            </div>
          )}
          <Field
            label="Personal Invitation"
            required
            hint="Explain why their work is relevant and what you’d like to discuss. At least 30 characters."
          >
            <textarea
              rows={5}
              minLength={30}
              required
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Your work on…"
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button" disabled={task.pending}>
            {controlLabel("Send invitation")}
          </button>
        </form>
      )}
    </Modal>
  );
}
/** A member's working window, converted to the viewer's own timezone. */
function WorkingWindowLabel({ window }: { window: WorkingWindow }) {
  const zone = useViewerTimeZone();
  const viewer = zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [start, end] = utcWindow(window);
  const label =
    new Intl.DateTimeFormat("en-US", { timeZone: viewer, timeZoneName: "short" })
      .formatToParts(new Date())
      .find(part => part.type === "timeZoneName")?.value || viewer;
  return (
    <>
      {localClock(start, viewer)}–{localClock(end, viewer)} {label}
    </>
  );
}
function GlintJamBadges({ profileId }: { profileId: string }) {
  const badges = useProfileProof(profileId).data?.glintJamBadges || [];
  if (!badges.length) return null;
  return (
    <section
      aria-label="Glint Game Jam badges"
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10 }}
    >
      {badges.map(badge => {
        const accent = /^#[0-9a-fA-F]{6}$/.test(badge.accentColor || "")
          ? badge.accentColor
          : "var(--accent)";
        return (
          <a
            key={badge.id}
            href={glintUrl(`/jams/${encodeURIComponent(badge.jamSlug)}`)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "4px 11px",
              fontSize: 12.5,
              fontWeight: 600,
              lineHeight: 1.35,
              color: "var(--text)",
              background: "var(--foundry-panel, var(--panel))",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius-sm, 999px)",
              textDecoration: "none"
            }}
            title={`Earned in Glint Game Jam (${badge.jamSlug})`}
          >
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: accent,
                flexShrink: 0
              }}
            />
            {badge.badgeTitle}
          </a>
        );
      })}
    </section>
  );
}
export function PersonDetail() {
  const { personId } = useParams();
  const { data, services, appLoading, publicPresentation } = useApp();
  const actor = usePerson();
  const { resolvedProfile } = useRouteData();
  const profile = data.profiles.find(p => addressesProfile(p, personId, resolvedProfile));
  useEngagementTracking("profile", profile?.id);
  const location = useLocation();
  const navigate = useNavigate();
  // An id or earlier address moves to the profile's current slug.
  useEffect(() => {
    if (profile?.slug && personId !== profile.slug)
      navigate(
        { pathname: profilePath(profile), search: location.search, hash: location.hash },
        { replace: true }
      );
  }, [profile, personId, location.search, location.hash, navigate]);
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (["overview", "work", "experience"].includes(params.get("tab") || "")) {
      const next = new URLSearchParams(params);
      next.delete("tab");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);
  const [invite, setInvite] = useState(new URLSearchParams(location.search).get("invite") === "1");
  const [block, setBlock] = useState(false);
  if (!profile) return <Unavailable label="Profile" />;
  const current = data.memberships.filter(m => m.profileId === profile.id);
  const memberProjects = data.projects.filter(p => current.some(m => m.projectId === p.id));
  const blocked = actor?.blockedIds.includes(profile.id);
  return (
    <PageFrame className="person-detail detail-page">
      <BrowseReturn paths={["/people"]} fallback="/people" label="All People" />
      <div className="profile-header">
        <div className="profile-portrait ink">
          <Avatar
            person={profile}
            size="hero"
            style={{ viewTransitionName: SHARED_ELEMENTS.personAvatar }}
          />
        </div>
        <div className="profile-heading">
          <span className="inline-badges">
            <span className="muted">@{profile.handle}</span>
            {profile.demo && <Badge>Sample</Badge>}
            {/* Unset availability and hours are left out rather than shown as "Not Set". */}
            {(profile.availability !== "unset" || !!weeklySummary(profile)) && (
              <Badge tone={profile.availability === "open" ? "active" : "neutral"}>
                {[
                  profile.availability === "open"
                    ? "Open to projects"
                    : profile.availability === "limited"
                      ? "Limited availability"
                      : profile.availability === "unset"
                        ? ""
                        : "Unavailable",
                  weeklySummary(profile)
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Badge>
            )}
          </span>
          <h1>
            <span style={sharedText(SHARED_ELEMENTS.personName)}>{profile.name}</span>
          </h1>
          <p className="lede">{profile.headline}</p>
          <ProofStrip profileId={profile.id} />
          <GlintJamBadges profileId={profile.id} />
        </div>
        <div
          className="actions profile-contact-actions"
          aria-busy={appLoading || publicPresentation || undefined}
        >
          {appLoading || publicPresentation ? (
            <InlineLoader label="Checking Available Actions…" />
          ) : (
            <>
              {actor?.id === profile.id ? (
                <Link className="button" to="/workspace/settings">
                  Edit Profile
                </Link>
              ) : (
                <button
                  className="button"
                  disabled={profile.availability === "unavailable"}
                  onClick={() => {
                    if (!actor) {
                      navigate(`/register?next=${encodeURIComponent(location.pathname)}`);
                      return;
                    }
                    setInvite(true);
                  }}
                >
                  Invite to Project <ArrowRight size={17} />
                </button>
              )}

              {actor?.id !== profile.id && !blocked && (
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => {
                    if (!actor) {
                      navigate(`/register?next=${encodeURIComponent(location.pathname)}`);
                      return;
                    }
                    openMessages({
                      person: {
                        id: profile.id,
                        name: profile.name,
                        avatar: profile.avatar,
                        avatarMediaId: profile.avatarMediaId
                      }
                    });
                  }}
                >
                  Message
                </button>
              )}
              <Link
                className="button subtle"
                to={alloyPath(`/alloy/people/${encodeURIComponent(profile.id)}`)}
              >
                Alloy Posts
              </Link>
              <SharePortfolioButton profile={profile} />
              <SaveButton kind="person" targetId={profile.id} compact />
              <ProfessionalProfile key={profile.id} profile={profile} />
            </>
          )}
        </div>
      </div>
      <OverlapBar
        mode="person"
        otherLabel={profile.name.split(" ")[0] || profile.name}
        otherId={profile.id}
        other={{
          window: profile.workingWindow,
          weekly: profile,
          compensation: profile.compensationPreferences || []
        }}
      />
      <OwnerResponsiveness ownerId={profile.id} />
      <OwnerReliability ownerId={profile.id} />
      <div className="profile-body">
        <div>
          <ProfessionalSections
            profile={profile}
            afterWork={
              <>
                {(profile.skills.length > 0 || profile.disciplines.length > 0) && (
                  <section className="detail-section profile-skills">
                    <h2>Skills & Disciplines</h2>
                    <Tags items={profile.skills} />
                    {profile.disciplines.length > 0 && (
                      <p className="small muted">
                        <strong>Disciplines:</strong>{" "}
                        {profile.disciplines.map(enumLabel).join(" · ")}
                      </p>
                    )}
                  </section>
                )}
                <section className="detail-section" id="overview">
                  <h2>About {profile.name.split(" ")[0]}</h2>
                  <p className="body-large">
                    {profile.bio || "This contributor has not added a bio yet."}
                  </p>
                </section>
              </>
            }
          />
          {memberProjects.length > 0 && (
            <section className="detail-section profile-projects">
              <h2>Foundry Projects</h2>
              {memberProjects.length ? (
                <div className="project-grid">
                  {memberProjects.map(p => (
                    <ProjectCard project={p} key={p.id} compact />
                  ))}
                </div>
              ) : (
                <p className="muted">
                  Not part of any Foundry projects yet. Portfolio work above may include outside
                  projects.
                </p>
              )}
            </section>
          )}
          <ConfirmedContributions profileId={profile.id} />
          <ShowcasedSolutions profileId={profile.id} />
          <Freshness personId={profile.id} />
          <ProfileExtras personId={profile.id} />
        </div>
        <aside className="project-sidebar">
          <section className="sidebar-box profile-availability" aria-labelledby="profile-availability-title">
            <h3 id="profile-availability-title">Availability</h3>
            <dl>
              {!!weeklySummary(profile) && (
                <>
                  <dt>Weekly Commitment</dt>
                  <dd>{weeklySummary(profile)}</dd>
                </>
              )}
              {profile.workingWindow && (
                <>
                  <dt>Working Window</dt>
                  <dd>
                    <WorkingWindowLabel window={profile.workingWindow} />
                  </dd>
                </>
              )}
              {profile.workingHours.trim() && (
                <>
                  <dt>Working Availability</dt>
                  <dd>{profile.workingHours}</dd>
                </>
              )}
              {profile.showTimezone && profileTimeZoneLabel(profile.timezone) && (
                <>
                  <dt>Time Zone</dt>
                  <dd>{profileTimeZoneLabel(profile.timezone)?.replace(/\//g, "/\u200B")}</dd>
                </>
              )}
              {(profile.projectInterests.length > 0 || profile.legacyInterests?.length) && (
                <>
                  <dt>Project Interests</dt>
                  <dd>
                    <Tags
                      items={categoryLabels(
                        profile.projectInterests,
                        profile.legacyInterests?.includes("software") ? "software" : undefined
                      )}
                    />
                  </dd>
                </>
              )}
            </dl>
            <ContributorTrackRecord profileId={profile.id} />
          </section>
          <ShippedOnFoundry profileId={profile.id} />
          <CourseCompletions profileId={profile.id} />
          {actor?.id !== profile.id && (
            <div className="report-actions">
              <ReportButton kind="person" targetId={profile.id} />
              {actor && (
                <button className="text-link muted" onClick={() => setBlock(true)}>
                  {controlLabel(blocked ? "Unblock" : "Block")} Person
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
      {!actor && !appLoading && (
        <BrowseCreatorPrompt
          title="Build your own creator profile & free digital business card on Foundry"
          body="Showcase verified work samples, export a free PDF or Word resume, and design a 3D digital business card in 60 seconds."
          action={
            <Link className="button" to="/try/business-card">
              Try Free Card Studio <ArrowRight size={17} aria-hidden="true" />
            </Link>
          }
        />
      )}
      {invite && <InviteModal person={profile} onClose={() => setInvite(false)} />}{" "}
      {block && (
        <Confirm
          intent={blocked ? "primary" : "danger"}
          title={`${blocked ? "Unblock" : "Block"} ${profile.name}?`}
          body={
            blocked
              ? "The block will be removed. You can block this person again in Settings."
              : "Blocking hides this profile from discovery and prevents invitations and messages. You can unblock them anytime in Settings."
          }
          confirmLabel={blocked ? "Unblock person" : "Block person"}
          onClose={() => setBlock(false)}
          onConfirm={async () => {
            await services.profiles.block(profile.id, !blocked);
            navigate("/people");
          }}
        />
      )}
    </PageFrame>
  );
}
