import { InlineLoader } from "../components/loading/Loaders";
import { profileTimeZoneLabel } from "../domain/profile-timezone";
import { ProfessionalProfile } from "../member-tools/ProfessionalProfile";
import { OwnerResponsiveness } from "../member-tools/RecruitmentTools";
import { ContributorTrackRecord, OwnerReliability } from "../member-tools/Reliability";
import { OverlapBar } from "../components/OverlapBar";
import { PageFrame } from "../components/PageFrame";
import { BrowseCreatorPrompt } from "../components/browse/BrowseLayout";
import "./foundry-details.css";
import { BrowseReturn } from "../components/BrowseReturn";
import { ScopedData, useRouteData } from "../app/data";
import { CourseCompletions } from "../courses/CourseCompletions";
import { ConfirmedContributions } from "../components/ConfirmedContributions";
import {
  ProofStrip,
  ShippedOnFoundry,
  VerifiedCreatorBadge,
  useProfileProof
} from "../components/MarketTrust";
import { API_ROOT } from "../services/connection";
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
import { ArrowRight, ArrowUpRight } from "@/components/icons";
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
type CreatorLinkHubPayload = {
  hub: {
    slug: string;
    headline: string;
    bio: string;
    links: { id: string; label: string; url: string; subtitle?: string; featured?: boolean }[];
  };
  ecosystem: {
    businessCardPath: string | null;
    portfolioUrl: string | null;
    storefrontPath: string | null;
    storefrontName: string | null;
    glintGames: { id: string; title: string; slug: string }[];
  };
};

type CreatorHubTab = "overview" | "links" | "store" | "games";

type TesterTier = "probation" | "unproven" | "proven" | "trusted" | "top_tier";

export type TesterReputationResponse = {
  reputation: {
    profileId: string;
    tier: TesterTier;
    qualityScore: number;
    weightedMass?: number;
    completionRate: number;
    completedCount: number;
    expiredCount: number;
    uniqueQualifiedCreators: number;
    probationRecoveryCount?: number;
  };
  isProbation?: boolean;
  probationRecoveryTarget?: number;
};

const TESTER_TIER_LABEL: Record<TesterTier, string> = {
  top_tier: "Top-Tier",
  trusted: "Trusted",
  proven: "Proven",
  unproven: "Unproven",
  probation: "Unreliable"
};

const TESTER_TIER_TONE: Record<TesterTier, string> = {
  top_tier: "active",
  trusted: "active",
  proven: "active",
  unproven: "neutral",
  probation: "danger"
};

export function TesterRankCard({ profileId }: { profileId: string }) {
  const [payload, setPayload] = useState<TesterReputationResponse | null>(null);

  useEffect(() => {
    if (!profileId) {
      setPayload(null);
      return;
    }
    let active = true;
    fetch(`${API_ROOT}/testing/testers/${encodeURIComponent(profileId)}/reputation`, {
      credentials: "omit"
    })
      .then(res => (res.ok ? (res.json() as Promise<TesterReputationResponse>) : null))
      .then(data => {
        if (active) setPayload(data);
      })
      .catch(() => {
        if (active) setPayload(null);
      });
    return () => {
      active = false;
    };
  }, [profileId]);

  const rep = payload?.reputation;
  if (!rep) return null;
  if (rep.completedCount <= 0 && rep.tier !== "probation") return null;

  const tierLabel = TESTER_TIER_LABEL[rep.tier] || "Unproven";
  const tierTone = TESTER_TIER_TONE[rep.tier] || "neutral";
  const hasRatings =
    typeof rep.weightedMass === "number"
      ? Number.isFinite(rep.weightedMass) && rep.weightedMass > 0
      : rep.completedCount > 0 || rep.tier === "probation";
  const hasClaims = (rep.completedCount || 0) + (rep.expiredCount || 0) > 0;
  const qualityScore = hasRatings && Number.isFinite(rep.qualityScore) ? rep.qualityScore.toFixed(2) : null;
  const completionPct =
    hasClaims && Number.isFinite(rep.completionRate)
      ? `${Math.round(Math.max(0, Math.min(1, rep.completionRate)) * 100)}%`
      : "—";
  const remainingRecovery = Math.max(
    0,
    (payload?.probationRecoveryTarget ?? 3) - (rep.probationRecoveryCount ?? 0)
  );

  return (
    <section
      className="sidebar-box profile-availability"
      aria-labelledby="profile-tester-rank-title"
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap"
        }}
      >
        <h3 id="profile-tester-rank-title">Tester Rank</h3>
        <Badge tone={tierTone}>{tierLabel}</Badge>
      </div>
      <dl>
        <dt>Quality Score</dt>
        <dd>{qualityScore ? `${qualityScore} / 5.00` : "—"}</dd>
        <dt>Completion Rate</dt>
        <dd>{completionPct}</dd>
        <dt>Completed Passes</dt>
        <dd>{rep.completedCount.toLocaleString("en-US")}</dd>
      </dl>
      {rep.tier === "probation" && (
        <p className="small muted" style={{ margin: 0 }}>
          {remainingRecovery > 0
            ? `Restricted from paid bounties until ${remainingRecovery} more open free ${remainingRecovery === 1 ? "test is" : "tests are"} rated 4★ or higher by distinct established creators.`
            : "Unreliable status is being re-evaluated after recovery passes."}
        </p>
      )}
      <Link className="small text-link" to="/testing">
        Foundry Tester Suite <ArrowRight size={14} aria-hidden="true" />
      </Link>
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
  const proofState = useProfileProof(profile?.id || "", { enabled: !!profile?.id });
  const proof = proofState.data;
  const [hubData, setHubData] = useState<CreatorLinkHubPayload | null>(null);
  useEffect(() => {
    if (!profile?.handle) {
      setHubData(null);
      return;
    }
    let active = true;
    fetch(`${API_ROOT}/public/links/${encodeURIComponent(profile.handle)}?optional=1`, { credentials: "omit" })
      .then(res => (res.ok ? (res.json() as Promise<CreatorLinkHubPayload | { hub: null }>) : null))
      .then(payload => {
        if (active) setHubData(payload && payload.hub ? (payload as CreatorLinkHubPayload) : null);
      })
      .catch(() => {
        if (active) setHubData(null);
      });
    return () => {
      active = false;
    };
  }, [profile?.handle]);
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
    if (["work", "experience"].includes(params.get("tab") || "")) {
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
  const hubLinks = hubData?.hub.links || [];
  const ecosystem = hubData?.ecosystem;
  const glintGames = ecosystem?.glintGames || [];
  const shippedItems = proof?.recentShipped || [];
  const hasLinksTab =
    hubLinks.length > 0 || Boolean(ecosystem?.businessCardPath || ecosystem?.portfolioUrl);
  const hasStoreTab = Boolean(ecosystem?.storefrontPath) || shippedItems.length > 0;
  const hasGamesTab = glintGames.length > 0 || (proof?.glintJamBadges?.length || 0) > 0;
  const hubTabs: { id: CreatorHubTab; label: string }[] = [
    { id: "overview", label: "Overview & Portfolio" },
    ...(hasLinksTab ? [{ id: "links" as const, label: "Links" }] : []),
    ...(hasStoreTab ? [{ id: "store" as const, label: "Store & Courses" }] : []),
    ...(hasGamesTab ? [{ id: "games" as const, label: "Games" }] : [])
  ];
  const requestedHubTab = params.get("tab") as CreatorHubTab | null;
  const activeHubTab: CreatorHubTab =
    requestedHubTab && hubTabs.some(tab => tab.id === requestedHubTab)
      ? requestedHubTab
      : "overview";
  const selectHubTab = (tab: CreatorHubTab) => {
    const next = new URLSearchParams(params);
    if (tab === "overview") next.delete("tab");
    else next.set("tab", tab);
    setParams(next, { preventScrollReset: true });
  };
  const trackHubClick = (linkId: string) => {
    if (!hubData?.hub.slug) return;
    void fetch(`${API_ROOT}/public/links/${encodeURIComponent(hubData.hub.slug)}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkId }),
      keepalive: true
    }).catch(() => undefined);
  };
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
            <VerifiedCreatorBadge
              verified={proof?.identityVerified}
              prooflineEarned={proof?.proofline?.earned}
            />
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
                <Link className="button" to="/workspace/profile">
                  Edit Profile
                </Link>
              ) : !actor ? (
                <>
                  <Link
                    className="button"
                    to={`/sign-in?next=${encodeURIComponent(location.pathname)}`}
                  >
                    Sign In
                  </Link>
                  <Link
                    className="button subtle"
                    to={`/register?next=${encodeURIComponent(location.pathname)}`}
                  >
                    Create Account
                  </Link>
                </>
              ) : (
                <>
                  <button
                    className="button"
                    disabled={profile.availability === "unavailable"}
                    onClick={() => setInvite(true)}
                  >
                    Invite to Project <ArrowRight size={17} />
                  </button>
                  {!blocked && (
                    <button
                      type="button"
                      className="button subtle"
                      onClick={() => {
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
                </>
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
      {hubTabs.length > 1 && (
        <nav className="tab-bar" aria-label="Creator hub sections" style={{ marginBottom: 20 }}>
          {hubTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={activeHubTab === tab.id ? "active" : ""}
              aria-current={activeHubTab === tab.id ? "page" : undefined}
              onClick={() => selectHubTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
      <div className="profile-body">
        <div>
          {activeHubTab === "overview" && (
            <>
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
                    {hubLinks.length > 0 && (
                      <section className="detail-section" aria-labelledby="profile-links-preview">
                        <h2 id="profile-links-preview">Links</h2>
                        <div className="actions" style={{ flexWrap: "wrap", gap: 8 }}>
                          {hubLinks.slice(0, 6).map(item => (
                            <a
                              key={item.id}
                              className="button subtle small"
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackHubClick(item.id)}
                            >
                              {item.label}
                              <ArrowUpRight size={14} aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                }
              />
              {memberProjects.length > 0 && (
                <section className="detail-section profile-projects">
                  <h2>Foundry Projects</h2>
                  <div className="project-grid">
                    {memberProjects.map(p => (
                      <ProjectCard project={p} key={p.id} compact />
                    ))}
                  </div>
                </section>
              )}
              <ConfirmedContributions profileId={profile.id} />
              <Freshness personId={profile.id} />
              <ProfileExtras personId={profile.id} />
            </>
          )}
          {activeHubTab === "links" && (
            <section className="detail-section" aria-labelledby="hub-links-heading">
              <h2 id="hub-links-heading">Links</h2>
              <div className="form-stack">
                {ecosystem?.businessCardPath && (
                  <Link
                    className="button subtle"
                    to={ecosystem.businessCardPath}
                    onClick={() => trackHubClick("eco:business-card")}
                  >
                    3D Digital Business Card
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
                {ecosystem?.portfolioUrl && (
                  <a
                    className="button subtle"
                    href={ecosystem.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackHubClick("eco:portfolio")}
                  >
                    External Portfolio
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                )}
                {ecosystem?.storefrontPath && (
                  <Link
                    className="button subtle"
                    to={ecosystem.storefrontPath}
                    onClick={() => trackHubClick("eco:storefront")}
                  >
                    {ecosystem.storefrontName || "Storefront"}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
                {hubLinks.map(item => (
                  <a
                    key={item.id}
                    className={item.featured ? "button" : "button subtle"}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackHubClick(item.id)}
                  >
                    <span>
                      {item.label}
                      {item.subtitle ? ` · ${item.subtitle}` : ""}
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          )}
          {activeHubTab === "store" && (
            <section className="detail-section" aria-labelledby="hub-store-heading">
              <h2 id="hub-store-heading">Store &amp; Courses</h2>
              {ecosystem?.storefrontPath && (
                <p>
                  <Link className="button" to={ecosystem.storefrontPath}>
                    Open {ecosystem.storefrontName || "Storefront"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </p>
              )}
              {shippedItems.length > 0 ? (
                <div className="form-stack">
                  {shippedItems.map(item => (
                    <article className="panel" key={`${item.kind}:${item.id}`}>
                      <h3>
                        <Link to={item.href}>{item.title}</Link>
                      </h3>
                      <p className="small muted">
                        {item.kind === "product" ? "Marketplace Product" : "Course"}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted">No published products or courses yet.</p>
              )}
            </section>
          )}
          {activeHubTab === "games" && (
            <section className="detail-section" aria-labelledby="hub-games-heading">
              <h2 id="hub-games-heading">Glint Games</h2>
              {glintGames.length > 0 ? (
                <div className="form-stack">
                  {glintGames.map(game => (
                    <article className="panel" key={game.id}>
                      <h3>
                        <a
                          href={glintUrl(`/games/${encodeURIComponent(game.slug)}`)}
                          onClick={() => trackHubClick(`eco:glint:${game.id}`)}
                        >
                          {game.title}
                        </a>
                      </h3>
                      <p className="small muted">Playable in browser on Glint</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted">No published Glint games yet.</p>
              )}
            </section>
          )}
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
          <TesterRankCard profileId={profile.id} />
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
          title="Create your Foundry profile & 3D business card"
          body="Publish work samples, export a local PDF or Word resume, and design a 3D digital business card."
          action={
            <Link className="button" to="/business-card">
              Open Card Studio <ArrowRight size={17} aria-hidden="true" />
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
