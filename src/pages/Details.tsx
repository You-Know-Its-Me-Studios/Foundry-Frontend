import { InlineLoader } from "../components/loading/Loaders";
import { profileTimeZoneLabel } from "../domain/profile-timezone";
import { ProfessionalProfile } from "../member-tools/ProfessionalProfile";
import { OwnerResponsiveness } from "../member-tools/RecruitmentTools";
import { ContributorTrackRecord, OwnerReliability } from "../member-tools/Reliability";
import { OverlapBar } from "../components/OverlapBar";
import { SuggestedPrep } from "../courses/SuggestedPrep";
import { RoleTrialSummary } from "../components/ScopedTrial";
import { ShowcasedSolutions } from "../courses/ChallengeSolution";
import { SaveOpportunity } from "../member-tools/Organizer";
import { useRecruitment } from "../components/useRecruitment";
import { projectListingImageIds } from "../domain/project-media";
import { ListingImageCarousel } from "../components/ListingImages";
import { PageFrame } from "../components/PageFrame";
import "./foundry-details.css";
import { BrowseLink, BrowseReturn } from "../components/BrowseReturn";
import { DataPagination, ScopedData, useRouteData } from "../app/data";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { CourseCompletions } from "../courses/CourseCompletions";
import { ConfirmedContributions } from "../components/ConfirmedContributions";

import { localClock, utcWindow, type WorkingWindow } from "../domain/working-time";
import { openMessages } from "../messaging/Messages";
import { PassageLinks } from "../components/PassageLinks";
import {
  SharePortfolioButton,
  ShareRoleButton,
  ShareDevlogButton
} from "../components/share-card/ShareCard";
import { ProjectBadgeButton } from "../components/share-card/ProjectBadge";
import { InterestAction } from "../components/Interest";
import {
  RolePlanPanel,
  FitPanel,
  ProjectExtras,
  ProfileExtras,
  ProjectBidCost
} from "../components/CollaborationExtras";
import { Freshness, useEngagementTracking } from "../components/CollaborationUtilities";
import {
  weeklyLabel,
  roleDisciplines as displayedRoleDisciplines,
  recruitmentPolicy
} from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { ProfessionalSections } from "../components/ProfileFeatures";
import { categoryLabels } from "../domain/labels";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  useBeforeUnload,
  useBlocker,
  useLocation,
  useParams,
  useSearchParams
} from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  Clock,
  FileText
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { SHARED_ELEMENTS, sharedText } from "../app/sharedElements";
import type { Profile, Project, Role } from "../domain/models";
import { compensationLabel } from "../domain/validation";
import {
  Avatar,
  Badge,
  Confirm,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  MediaLink,
  Modal,
  ProjectCard,
  ProjectMedia,
  ReportButton,
  SaveButton,
  Tags,
  Unavailable,
  useViewerTimeZone
} from "../components/ui";
import { TermsSummary } from "../components/ui/TermsSummary";
import { SectionLoader } from "../components/loading/Loaders";
import { addressesProfile, profilePath } from "../domain/profile-path";
import { BuiltWithSection } from "../components/MarketTrust";
export function ProjectDetail() {
  const { projectId } = useParams();
  const { data } = useApp();
  const project = data.projects.find(value => value.id === projectId);
  useEngagementTracking("project", project?.id);
  return project ? (
    <ProjectDetailBody projectId={project.id} />
  ) : (
    <RecruitmentHistory projectId={projectId} />
  );
}
function ProjectDetailBody({ projectId }: { projectId: string }) {
  const { data } = useApp(),
    location = useLocation(),
    person = usePerson();
  const p = data.projects.find(project => project.id === projectId)!;
  const roles = data.roles.filter(role => role.projectId === p.id);
  const recruitment = useRecruitment(p);
  const sectionFromHash = location.hash.slice(1),
    sectionFromQuery = new URLSearchParams(location.search).get("tab") || "overview";
  const selectedSection = ["evidence", "roles", "updates", "team"].includes(sectionFromHash)
    ? sectionFromHash
    : ["evidence", "roles", "updates", "team"].includes(sectionFromQuery)
      ? sectionFromQuery
      : "overview";
  const sectionDestination = (section: string) => {
    const query = new URLSearchParams(location.search);
    section === "overview" ? query.delete("tab") : query.set("tab", section);
    query.delete("page");
    query.delete("collection");
    return { pathname: location.pathname, search: query.size ? `?${query}` : "", hash: "" };
  };

  const owner = data.profiles.find(x => x.id === p.ownerId);
  const team = data.memberships.filter(m => m.projectId === p.id);
  const updates = data.updates.filter(u => u.projectId === p.id && u.status === "published");
  const milestones = data.milestones.filter(m => m.projectId === p.id);
  return (
    <PageFrame className="detail-page project-detail-page">
      <div className="container detail-top">
        <BrowseReturn paths={["/projects"]} fallback="/projects" label="All Projects" />
      </div>
      <figure
        className="project-cover"
        style={{ viewTransitionName: SHARED_ELEMENTS.projectArtwork }}
      >
        {projectListingImageIds(p).length ? (
          <ListingImageCarousel
            key={p.id}
            title={p.name}
            images={projectListingImageIds(p).map(mediaId => ({ id: mediaId, mediaId }))}
          />
        ) : (
          <ProjectMedia project={p} large />
        )}
      </figure>
      <div className="project-section-navigation">
        <div className="container">
          <nav className="anchor-nav folder-anchor-nav" aria-label="Project Sections">
            {[
              ["overview", "Overview"],
              ["evidence", "Work You Can Inspect"],
              [
                "roles",
                `${p.recruitment === "interest" ? "Planned Roles" : "Roles"} (${recruitment.roleCount})`
              ],
              ["updates", "Updates"],
              ["team", "Team"]
            ].map(([key, label]) => (
              <Link
                key={key}
                to={sectionDestination(key)}
                aria-current={selectedSection === key ? "location" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      <div className="container project-detail-body">
        <PassageLinks>
          <div className="project-content">
            <div className="detail-heading">
              <div>
                <div className="tags">
                  {p.demo && <Badge>Sample</Badge>}
                  {categoryLabels(p.categories, p.legacyCategory)
                    .slice(0, 1)
                    .map(c => (
                      <Badge key={c}>{c}</Badge>
                    ))}
                  {p.earlyAccess && <Badge>Early Access</Badge>}
                  <Badge>{recruitment.label}</Badge>
                  {p.status === "draft" && <Badge>Draft</Badge>}
                </div>
                <h1>
                  <span style={sharedText(SHARED_ELEMENTS.projectTitle)}>{p.name}</span>
                </h1>
                <p className="lede">{p.tagline}</p>
                <p className="small muted">
                  By {owner ? <Link to={profilePath(owner)}>{owner.name}</Link> : "Private profile"}
                </p>
              </div>
              {person?.id === p.ownerId && (
                <div className="actions">
                  <Link className="button" to={`/manage/${p.id}`}>
                    Manage Project <ArrowRight size={17} />
                  </Link>
                </div>
              )}
            </div>
            {p.status === "draft" && (
              <div className="info-box">
                This is your private draft preview.{" "}
                <Link to={`/projects/${p.id}/edit`}>Return to Editing</Link> to complete the
                publication checklist.
              </div>
            )}
            {selectedSection === "overview" && (
              <section id="overview" className="detail-section">
                <p className="eyebrow">The Project</p>
                <h2>What We’re Making</h2>
                <p className="body-large">{p.overview}</p>
                <div className="next-block">
                  <span className="eyebrow">Next Milestone</span>
                  <h3>{p.nextMilestone}</h3>
                </div>
              </section>
            )}
            {["overview", "evidence"].includes(selectedSection) && (
              <section id="evidence" className="detail-section">
                <h2>Work You Can Inspect</h2>
                <div className="project-evidence-layout">
                  <div className="evidence-list">
                    {p.evidence.map(e => (
                      <article className="evidence-card" key={e.id}>
                        <FileText size={25} />
                        <div>
                          <div className="tags">
                            <Badge>{enumLabel(e.kind)}</Badge>
                            {e.visibility === "private" && (
                              <Badge>Private supporting material</Badge>
                            )}
                          </div>
                          <h3>{e.title}</h3>
                          {e.description && <p>{e.description}</p>}
                          {e.mediaId ? (
                            <MediaLink mediaId={e.mediaId} label="Open Stored Artifact" />
                          ) : (
                            e.url && (
                              <a
                                href={e.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-link"
                              >
                                Read artifact <ArrowUpRight size={16} />
                              </a>
                            )
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}
            {["overview", "evidence"].includes(selectedSection) && (
              <BuiltWithSection projectId={p.id} />
            )}
            {selectedSection === "roles" && (
              <section id="roles" className="detail-section">
                <div className="section-heading">
                  <h2>Where You Could Contribute</h2>
                  <Badge>
                    {p.recruitment === "interest"
                      ? `${recruitment.roleCount} planned`
                      : `${recruitment.openRoles.length} accepting bids`}
                  </Badge>
                </div>
                <p className="info-box">{recruitment.reason}</p>
                {roles.length ? (
                  roles.map(r => (
                    <article className="role-card" key={r.id}>
                      <div>
                        <div className="tags">
                          {displayedRoleDisciplines(r).map(d => (
                            <Badge key={d}>{enumLabel(d)}</Badge>
                          ))}
                          <Badge>{enumLabel(r.relationship)}</Badge>
                          {r.status === "closed" && <Badge>Closed</Badge>}
                        </div>
                        <h3>
                          <BrowseLink to={`/projects/${p.id}/roles/${r.id}`}>{r.title}</BrowseLink>
                        </h3>
                        <p>{r.description}</p>
                        <p className="role-pay">{compensationLabel(r.compensation)}</p>
                        <span className="small muted">
                          {weeklyLabel(r.terms)} · {r.terms.duration}
                        </span>
                      </div>
                      <RoleRecruitmentAction project={p} role={r} />
                    </article>
                  ))
                ) : (
                  <Empty
                    title="No Roles Listed Yet"
                    body="The owner is still defining the next contribution. Check back when another role opens."
                  />
                )}
                <DataPagination collection="roles" selectCollection />
              </section>
            )}
            {["overview", "evidence"].includes(selectedSection) && (
              <details className="detail-section project-ai-disclosure" open>
                <summary>How AI Fits into the Work</summary>
                <dl className="editorial-dl">
                  <dt>Tools</dt>
                  <dd>{p.aiTools}</dd>
                  <dt>Contributor Responsibility</dt>
                  <dd>{p.aiResponsibilities}</dd>
                  <dt>Human Review</dt>
                  <dd>{p.humanReview}</dd>
                </dl>
              </details>
            )}
            {selectedSection === "updates" && (
              <section id="updates" className="detail-section">
                <h2>Project Updates</h2>
                {updates.length ? (
                  <ActivityTimeline
                    entries={updates.map(u => ({
                      id: u.id,
                      at: u.createdAt,
                      title: u.title,
                      body: u.body,
                      label: "Project Update"
                    }))}
                  />
                ) : (
                  <Empty
                    title="No Public Updates Yet"
                    body="Published progress notes will appear here when the owner shares them."
                  />
                )}
                <DataPagination collection="updates" selectCollection />
              </section>
            )}
            {selectedSection === "team" && (
              <section id="team" className="detail-section">
                <h2>The People Responsible</h2>
                <div className="team-grid">
                  {team.map(m => {
                    const profile = data.profiles.find(p => p.id === m.profileId);
                    return (
                      <div className="team-person" key={m.id}>
                        <Avatar person={profile} />
                        <div>
                          {profile ? (
                            <Link to={profilePath(profile)}>{profile.name}</Link>
                          ) : (
                            <span>Private profile</span>
                          )}
                          <p>{m.title}</p>
                          <Badge>
                            {m.permission === "owner" ? "Project owner" : "Team member"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <DataPagination collection="memberships" selectCollection />
              </section>
            )}
            {selectedSection === "overview" && (
              <section className="detail-section">
                <h2>Collaboration Expectations</h2>
                <p>{p.expectations}</p>
                <details>
                  <summary>Contribution Ownership, Access and Departure</summary>
                  <dl className="editorial-dl">
                    {(["ownership", "portfolioUse", "credit", "access", "departure"] as const).map(
                      k => (
                        <div key={k}>
                          <dt>{k === "portfolioUse" ? "Portfolio Use" : enumLabel(k)}</dt>
                          <dd>{p.terms[k]}</dd>
                        </div>
                      )
                    )}
                  </dl>
                </details>
              </section>
            )}
            {selectedSection === "overview" && (
              <>
                <Freshness projectId={p.id} />
                <ProjectExtras projectId={p.id} />
              </>
            )}
          </div>
        </PassageLinks>
        <aside className="project-sidebar">
          <section className="sidebar-box project-contribution-summary">
            <h2>{p.recruitment === "interest" ? "Interest Before Recruitment" : "Recruitment"}</h2>
            <p>{recruitment.reason}</p>
            {recruitment.openRoles.slice(0, 3).map(role => (
              <div className="project-role-preview" key={role.id}>
                <FileText size={25} />
                <span>
                  <strong>{role.title}</strong>
                  <small>
                    {weeklyLabel(role.terms)} · {compensationLabel(role.compensation)}
                  </small>
                </span>
                <RoleRecruitmentAction project={p} role={role} />
              </div>
            ))}
            {recruitment.state === "interest" ? (
              <InterestAction project={p} />
            ) : (
              // Each listed role already carries its own bid action; the general
              // button is only needed when no role is listed here.
              recruitment.href &&
              !recruitment.openRoles.length && (
                <Link className="button full" to={recruitment.href}>
                  {recruitment.action}
                </Link>
              )
            )}
            <OwnerResponsiveness ownerId={p.ownerId} />
            <div className="actions project-save-actions">
              <SaveButton kind="project" targetId={p.id} />
              <SaveOpportunity key={p.id} projectId={p.id} />
            </div>
          </section>
          <details className="sidebar-box project-metadata">
            <summary>Project Details</summary>
            <dl>
              <dt>Categories</dt>
              <dd>{categoryLabels(p.categories, p.legacyCategory).join(" · ")}</dd>
              <dt>Recruitment Model</dt>
              <dd>{enumLabel(p.recruitmentType || "fixed")}</dd>
              <dt>Development</dt>
              <dd>{enumLabel(p.stage)}</dd>
              <dt>Funding Source</dt>
              <dd>{enumLabel(p.funding)}</dd>
              <dt>Platform</dt>
              <dd>{p.platforms}</dd>
              <dt>Engine & Stack</dt>
              <dd>
                <Tags items={p.stack} />
              </dd>
            </dl>
            <div className="sidebar-owner">
              <Avatar person={owner} size="small" />
              <div>
                <span className="small muted">Project owner</span>
                <br />
                {owner ? <Link to={profilePath(owner)}>{owner.name}</Link> : "Private profile"}
              </div>
            </div>
          </details>
          <details className="sidebar-box project-metadata">
            <summary>Milestones</summary>
            {milestones.length ? (
              milestones.map(m => (
                <div className="milestone-mini" key={m.id}>
                  <span>
                    {m.status === "complete" ? <CheckCircle size={18} /> : <Clock size={18} />}
                  </span>
                  <div>
                    {m.title}
                    <small>
                      {enumLabel(m.status)} · <DateLabel value={m.dueAt} />
                    </small>
                    {person?.id === p.ownerId && m.status === "complete" && (
                      <ShareDevlogButton
                        project={p}
                        milestone={m}
                        milestones={milestones}
                        openRoles={roles.filter(role => role.status === "open").length}
                      />
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="small muted">The owner has not added a milestone yet.</p>
            )}
            {person?.id === p.ownerId && <ProjectBadgeButton projectId={p.id} />}
          </details>
          <ReportButton kind="project" targetId={p.id} />
        </aside>
      </div>
    </PageFrame>
  );
}
export function RoleDetail() {
  const { projectId, roleId } = useParams();
  const { data } = useApp();
  const r = data.roles.find(r => r.id === roleId && r.projectId === projectId);
  const p = data.projects.find(p => p.id === projectId);
  if (!r || !p) return <RecruitmentHistory projectId={projectId} roleId={roleId} />;
  return <RoleDetailBody project={p} role={r} />;
}
function RecruitmentHistory({ projectId, roleId }: { projectId?: string; roleId?: string }) {
  const { data } = useApp(),
    person = usePerson();
  const application = data.applications.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.applicantId === person?.id &&
      !["withdrawn", "declined"].includes(record.status)
  );
  const offer = data.offers.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.recipientId === person?.id &&
      ["pending", "changes requested", "accepted"].includes(record.status)
  );
  const invitation = data.invitations.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.recipientId === person?.id &&
      ["pending", "conversation"].includes(record.status)
  );
  const action = application
    ? { label: "View Your Bid", href: `/workspace/applications/${application.id}` }
    : offer
      ? { label: "View Your Offer", href: `/workspace/offers/${offer.id}` }
      : invitation
        ? { label: "View Your Invitation", href: `/workspace/invitations/${invitation.id}` }
        : undefined;
  if (!action) return <Unavailable label={roleId ? "Role" : "Project"} />;
  return (
    <PageFrame>
      <Empty
        title="Recruitment Unavailable"
        body="This project or role is no longer publicly recruiting. Your existing recruitment record remains available."
        action={
          <Link className="button" to={action.href}>
            {action.label}
          </Link>
        }
      />
    </PageFrame>
  );
}
function RoleDetailBody({ project: p, role: r }: { project: Project; role: Role }) {
  const person = usePerson();
  const owner = useApp().data.profiles.find(profile => profile.id === p.ownerId);
  const recruitment = useRecruitment(p, r);
  const available = recruitment.apply;
  return (
    <PageFrame className="role-detail detail-page">
      <Link className="back-link" to={`/projects/${p.id}#roles`}>
        <ArrowLeft size={16} />
        {p.name} / Roles
      </Link>
      <PassageLinks>
        <header className="role-identity">
          <div className="tags">
            {displayedRoleDisciplines(r).map(d => (
              <Badge key={d}>{enumLabel(d)}</Badge>
            ))}
            <Badge>{enumLabel(r.relationship)}</Badge>
            <Badge tone={available ? "active" : "neutral"}>{recruitment.label}</Badge>
          </div>
          <h1>{r.title}</h1>
          <p className="lede">
            {p.name} · {p.tagline}
          </p>
          <p className="role-proposition">{r.description}</p>
          <p className="role-decision-facts">
            {weeklyLabel(r.terms)} · {compensationLabel(r.compensation)}
          </p>
          <div className="actions">
            <ShareRoleButton
              project={p}
              role={r}
              status={recruitment.label}
              tags={[
                ...displayedRoleDisciplines(r).map(d => enumLabel(d)),
                enumLabel(r.relationship)
              ]}
              facts={`${weeklyLabel(r.terms)} · ${compensationLabel(r.compensation)}`}
            />
          </div>
        </header>
        <div className="two-column">
          <div className="role-brief">
            <section className="detail-section">
              <div className="role-contribution-intro">
                <ProjectMedia project={p} />
                <div>
                  <h2>What You’d Be Responsible For</h2>
                  <p>{r.responsibilities}</p>
                </div>
              </div>
              <Tags items={r.skills} />
            </section>
            <RolePlanPanel projectId={p.id} roleId={r.id} />
            <OverlapBar
              mode="role"
              otherLabel="the project owner"
              otherId={p.ownerId}
              other={{
                window: owner?.workingWindow,
                weekly: r.terms,
                compensation: r.compensation.kinds
              }}
            />
            <SuggestedPrep ids={r.suggestedPrepIds} />
            <FitPanel roleId={r.id} personId={person?.id} />
            <section className="detail-section">
              <p className="eyebrow">Compensation & Expectations</p>
              <TermsSummary
                compensation={r.compensation}
                terms={r.terms}
                opportunities={r.opportunities}
              />
            </section>
            <RoleTrialSummary trial={r.trial} />
            <section className="detail-section">
              <h2>The Recruitment Process</h2>
              <ol className="process-list">
                <li>The owner reviews your relevant examples and working availability.</li>
                <li>
                  {r.trial
                    ? "The owner may offer this role's Scoped Trial first. Its work, hours and compensation are stated above."
                    : "You can discuss the scope in a project conversation. A trial needs its own stated work and compensation."}
                </li>
                <li>
                  If there’s a fit, you’ll receive an offer with explicit terms. Joining the team
                  requires acceptance of the current revision.
                </li>
              </ol>
            </section>
            {recruitment.state === "bid" && (
              <section id="application" className="detail-section role-application-section">
                <h2>Your Application</h2>
                <ApplicationForm role={r} />
              </section>
            )}
          </div>
          <aside
            className="application-panel"
            id={recruitment.state === "bid" ? "application-summary" : "application"}
          >
            <SaveOpportunity key={`${p.id}:${r.id}`} projectId={p.id} roleId={r.id} />
            <OwnerResponsiveness ownerId={p.ownerId} />
            <OwnerReliability ownerId={p.ownerId} />
            <h2>{recruitment.state === "bid" ? "Submit a Project Bid" : recruitment.action}</h2>
            {p.demo && (
              <p className="small muted">
                {
                  "Example project: participation follows the recruitment state and account permissions shown here."
                }
              </p>
            )}
            {recruitment.state === "bid" ? (
              <a className="button full" href="#application">
                Apply for This Role
                <ArrowRight size={18} />
              </a>
            ) : (
              <>
                <p>{recruitment.reason}</p>
                {recruitment.state === "interest" ? (
                  <InterestAction project={p} />
                ) : (
                  recruitment.href && (
                    <Link className="button full" to={recruitment.href}>
                      {recruitment.action}
                      <ArrowRight size={18} />
                    </Link>
                  )
                )}
              </>
            )}
          </aside>
        </div>
      </PassageLinks>
    </PageFrame>
  );
}
function RoleRecruitmentAction({ project, role }: { project: Project; role: Role }) {
  const recruitment = useRecruitment(project, role);
  if (recruitment.state === "interest")
    return <InterestAction project={project} autoOpen={false} />;
  return recruitment.href ? (
    <Link className="button subtle" to={recruitment.href}>
      {recruitment.action}
      <ArrowRight size={17} />
    </Link>
  ) : (
    <span className="small muted">{recruitment.reason}</span>
  );
}
function ApplicationForm({ role }: { role: Role }) {
  return (
    <ScopedData scope="profile-edit" query={{ collection: "profile" }} wait>
      <ApplicationFields role={role} />
    </ScopedData>
  );
}
function ApplicationFields({ role }: { role: Role }) {
  const person = usePerson()!;
  const { services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const location = useLocation();
  const [message, setMessage] = useState("");
  const initialAvailability = useRef(`${weeklyLabel(person)}. ${person.workingHours}`);
  const [availability, setAvailability] = useState(initialAvailability.current);
  const [portfolioIds, setPortfolioIds] = useState<string[]>(
    person.portfolio.slice(0, 1).map(p => p.id)
  );
  const initialPortfolioIds = useRef(portfolioIds);
  const submitted = useRef(false);
  const dirty =
    !!message ||
    availability !== initialAvailability.current ||
    JSON.stringify(portfolioIds) !== JSON.stringify(initialPortfolioIds.current);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !submitted.current && dirty && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(event => {
    if (dirty && !submitted.current) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  if (!person.portfolio.length)
    return (
      <section className="form-stack">
        <h3>Add a Work Sample Before Applying</h3>
        <p>
          Applications need an example of your work. Add a work sample to your profile, then return
          to this role to write your application.
        </p>
        <Link
          className="button"
          to={`/workspace/settings?tab=portfolio&returnTo=${encodeURIComponent(location.pathname + location.search + (location.hash || "#application"))}`}
        >
          Add a Work Sample
        </Link>
      </section>
    );
  return (
    <>
      {blocker.state === "blocked" && (
        <Modal title="Leave Your Unsent Application?" onClose={() => blocker.reset()}>
          <p>
            Your application has not been submitted. Leaving this page discards the text you
            entered.
          </p>
          <div className="actions">
            <button className="button subtle" type="button" onClick={() => blocker.reset()}>
              Keep Writing
            </button>
            <button className="button danger" type="button" onClick={() => blocker.proceed()}>
              Leave Without Submitting
            </button>
          </div>
        </Modal>
      )}
      <form
        className="form-stack"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void task.run(async () => {
            const a = await services.recruitment.apply({
              roleId: role.id,
              message,
              availability,
              portfolioIds
            });
            submitted.current = true;
            navigate(`/workspace/applications/${a.id}`);
          }, "Project bid submitted.");
        }}
      >
        <Field
          label="Why This Role?"
          required
          hint="At least 40 characters. Refer to the existing work and the part you could take on."
        >
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            rows={6}
            required
            minLength={40}
            maxLength={5000}
            placeholder="I can help with…"
          />
        </Field>
        <fieldset>
          <legend>
            Relevant Portfolio Evidence <span className="required">*</span>
          </legend>
          {person.portfolio.map(p => (
            <label className="check-row" key={p.id}>
              <input
                type="checkbox"
                checked={portfolioIds.includes(p.id)}
                onChange={e =>
                  setPortfolioIds(ids =>
                    e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id)
                  )
                }
              />
              <span>
                {p.title}
                <small>{p.description}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label="Working Availability" required>
          <textarea
            value={availability}
            onChange={e => setAvailability(e.target.value)}
            rows={3}
            minLength={8}
            required
          />
        </Field>
        <ProjectBidCost />
        <ErrorBox error={task.error} />
        <button className="button full" disabled={task.pending || !person.portfolio.length}>
          {controlLabel(
            <>
              Submit Application <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </>
  );
}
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
          title="Prepare an Opening Before Inviting"
          body="An invitation needs an open role on a published project you own. Complete a project’s evidence and role details, then return here."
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
            }, "Invitation added to the recipient’s workspace.");
          }}
        >
          <Field label="Project and Role">
            <select value={selectedRoleId} onChange={e => setRoleId(e.target.value)}>
              {roles.map(r => (
                <option key={r.id} value={r.id}>
                  {enumLabel(data.projects.find(p => p.id === r.projectId)?.name)}
                  {enumLabel(" ")}— {enumLabel(r.title)}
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
          <h1>
            <span style={sharedText(SHARED_ELEMENTS.personName)}>{profile.name}</span>
          </h1>
          <p className="lede">{profile.headline}</p>
          <span className="inline-badges">
            <span className="muted">@{profile.handle}</span>
            {profile.demo && <Badge>Sample</Badge>}
            <Badge tone={profile.availability === "open" ? "active" : "neutral"}>
              {profile.availability === "open"
                ? "Open to projects"
                : profile.availability === "limited"
                  ? "Limited availability"
                  : profile.availability === "unset"
                    ? "Availability Not Set"
                    : "Unavailable"}
              {" · "}
              {weeklyLabel(profile)}
            </Badge>
          </span>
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
                      navigate(`/sign-in?next=${encodeURIComponent(location.pathname)}`);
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
                      navigate(`/sign-in?next=${encodeURIComponent(location.pathname)}`);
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
          <ConfirmedContributions profileId={profile.id} />
          <ShowcasedSolutions profileId={profile.id} />
          <Freshness personId={profile.id} />
          <ProfileExtras personId={profile.id} />
        </div>
        <aside className="project-sidebar">
          <section className="sidebar-box profile-availability" aria-label="Availability">
            <dl>
              <dt>Weekly Commitment</dt>
              <dd>{weeklyLabel(profile)}</dd>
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
                  <dd>{profileTimeZoneLabel(profile.timezone)}</dd>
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
          <CourseCompletions profileId={profile.id} />
          {memberProjects.length > 0 && (
            <section className="detail-section">
              <h2>Foundry Projects</h2>
              {memberProjects.length ? (
                <div className="project-grid">
                  {memberProjects.map(p => (
                    <ProjectCard project={p} key={p.id} compact />
                  ))}
                </div>
              ) : (
                <p className="muted">
                  No current Foundry project memberships. Portfolio examples above can include work
                  outside Foundry.
                </p>
              )}
            </section>
          )}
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
      {invite && <InviteModal person={profile} onClose={() => setInvite(false)} />}{" "}
      {block && (
        <Confirm
          intent={blocked ? "primary" : "danger"}
          title={`${blocked ? "Unblock" : "Block"} ${profile.name}?`}
          body={
            blocked
              ? "The block will be removed. You can block this person again in Settings."
              : "Blocking removes this profile from your discovery and prevents invitations and conversations. You can undo it in Settings."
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
