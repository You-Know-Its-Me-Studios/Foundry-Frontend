import { OwnerResponsiveness } from "../member-tools/RecruitmentTools";
import { SaveOpportunity } from "../member-tools/Organizer";
import { useRecruitment } from "../components/useRecruitment";
import { projectListingImageIds } from "../domain/project-media";
import { ListingImageCarousel } from "../components/ListingImages";
import { LightboxImage } from "../components/ImageLightbox";
import { projectCoverMediaId } from "../domain/project-media";
import { PageFrame } from "../components/PageFrame";
import { BrowseCreatorPrompt } from "../components/browse/BrowseLayout";
import "./foundry-details.css";
import { BrowseLink, BrowseReturn } from "../components/BrowseReturn";
import { DataPagination } from "../app/data";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { PassageLinks } from "../components/PassageLinks";
import { ShareDevlogButton } from "../components/share-card/ShareCard";
import { ProjectBadgeButton } from "../components/share-card/ProjectBadge";
import { InterestAction } from "../components/Interest";
import { ProjectExtras } from "../components/CollaborationExtras";
import { Freshness, useEngagementTracking } from "../components/CollaborationUtilities";
import { weeklyLabel, roleDisciplines as displayedRoleDisciplines } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { categoryLabels } from "../domain/labels";
import { useLocation, useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight, CheckCircle, Clock, FileText, LockSimple } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { SHARED_ELEMENTS, sharedText } from "../app/sharedElements";
import type { Project, Role } from "../domain/models";
import { compensationLabel } from "../domain/validation";
import { Avatar, Badge, DateLabel, Empty, MediaLink, ProjectMedia, ProjectPulsePill, ReportButton, SaveButton, Tags } from "../components/ui";
import { profilePath } from "../domain/profile-path";
import { BuiltWithSection, useBuiltWith } from "../components/MarketTrust";
import { RecruitmentHistory } from "./RecruitmentHistory";
import { ProjectHubLink } from "../components/ProjectHubLink";

export function ProjectDetail() {
  const { projectId } = useParams();
  const validId = !!projectId && /^[a-zA-Z0-9_-]{1,100}$/.test(projectId);
  useBuiltWith(projectId || "", { enabled: validId });
  const { data } = useApp();
  const project = validId ? data.projects.find(value => value.id === projectId) : undefined;
  useEngagementTracking("project", project?.id);
  return project ? (
    <ProjectDetailBody projectId={project.id} />
  ) : (
    <RecruitmentHistory projectId={projectId} />
  );
}
function ProjectDetailBody({ projectId }: { projectId: string }) {
  const { data, appLoading } = useApp(),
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
      {(projectListingImageIds(p).length > 0 ||
        p.coverMediaId ||
        (p.cover && (p.preview === "image" || p.preview === "product"))) && (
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
            <ProjectCoverImage project={p} />
          )}
        </figure>
      )}
      <div className="container project-heading">
        <PassageLinks>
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
              <ProjectPulsePill pulse={p.pulse} />
              <p className="small muted">
                By {owner ? <Link to={profilePath(owner)}>{owner.name}</Link> : "Private profile"}
              </p>
              {recruitment.roleCount > 0 && selectedSection !== "roles" && (
                <p className="detail-jump-row">
                  <Link className="text-link" to={sectionDestination("roles")}>
                    Open roles ({recruitment.roleCount}) <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </p>
              )}
            </div>
            {(person?.id === p.ownerId || team.some(member => member.profileId === person?.id)) && (
              <div className="actions">
                {person?.id === p.ownerId && (
                  <Link className="button" to={`/manage/${p.id}`}>
                    Manage Project <ArrowRight size={17} />
                  </Link>
                )}
                <ProjectHubLink projectId={p.id} />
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
        </PassageLinks>
      </div>
      <div className="project-section-navigation">
        <div className="container">
          <nav className="anchor-nav folder-anchor-nav" aria-label="Project Sections">
            {[
              ["overview", "Overview"],
              ["evidence", "Work Samples"],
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
            {/* The overview leaves out an empty evidence section; its own tab explains it. */}
            {(selectedSection === "evidence" ||
              (selectedSection === "overview" && p.evidence.length > 0)) && (
              <section id="evidence" className="detail-section">
                <h2>Work Samples</h2>
                {p.evidence.length ? (
                  <div className="project-evidence-layout">
                    <div className="evidence-list">
                      {p.evidence.map(e => (
                        <article className="evidence-card" key={e.id}>
                          <div>
                            <div className="evidence-card-head">
                              {e.visibility === "private" ? (
                                <LockSimple size={20} aria-hidden="true" />
                              ) : (
                                <FileText size={20} aria-hidden="true" />
                              )}
                              <div className="tags">
                                <Badge>{enumLabel(e.kind)}</Badge>
                                {e.visibility === "private" && (
                                  <Badge>Private file</Badge>
                                )}
                              </div>
                            </div>
                            <h3>{e.title}</h3>
                            {e.description && <p>{e.description}</p>}
                            {e.mediaId ? (
                              <MediaLink mediaId={e.mediaId} label="Open File" />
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
                ) : (
                  <Empty
                    title="No Work Shared Yet"
                    body="The owner has not shared any work from this project yet."
                  />
                )}
              </section>
            )}
            {["overview", "evidence"].includes(selectedSection) && (
              <BuiltWithSection projectId={p.id} />
            )}
            {selectedSection === "roles" && (
              <section id="roles" className="detail-section">
                <div className="section-heading">
                  <h2>Open Roles</h2>
                  <Badge tone={p.recruitment === "interest" ? "neutral" : "active"}>
                    {p.recruitment === "interest"
                      ? `${recruitment.roleCount} planned`
                      : `${recruitment.openRoles.length} open for applications`}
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
                        <p className="role-pay">
                          {compensationLabel(r.compensation) || "Compensation unspecified"}
                        </p>
                        <span className="small muted">
                          {weeklyLabel(r.terms) || "Commitment unspecified"}
                          {r.terms.duration ? ` · ${r.terms.duration}` : ""}
                        </span>
                      </div>
                      <RoleRecruitmentAction project={p} role={r} />
                    </article>
                  ))
                ) : (
                  <Empty
                    title="No Roles Listed Yet"
                    body="No open roles yet. Check back later for openings."
                  />
                )}
                <DataPagination collection="roles" selectCollection />
              </section>
            )}
            {["overview", "evidence"].includes(selectedSection) && (
              <details className="detail-section project-ai-disclosure" open>
                <summary>How AI Is Used</summary>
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
                <h2>Project Team</h2>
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
            <h2>{p.recruitment === "interest" ? "Early Interest" : "Recruitment"}</h2>
            <p>{recruitment.reason}</p>
            {recruitment.openRoles.slice(0, 3).map(role => (
              <div className="project-role-preview" key={role.id}>
                <FileText size={24} aria-hidden="true" />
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
          <details className="sidebar-box project-metadata" open>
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
      {!person && !appLoading && (
        <div className="container">
          <BrowseCreatorPrompt
            title="Building a game or app? Launch your project & recruit collaborators free"
            body="Import a GitHub repository in one click, post open roles, share live milestones, and collaborate with your team in Alloy."
            action={
              <Link className="button" to="/register">
                Create Free Account <ArrowRight size={17} aria-hidden="true" />
              </Link>
            }
          />
        </div>
      )}
    </PageFrame>
  );
}

/** A project's one cover image opens in the image viewer; a text-only preview does not. */
function ProjectCoverImage({ project }: { project: Project }) {
  const mediaId = projectCoverMediaId(project);
  const item = mediaId
    ? { mediaId, alt: project.coverAlt || `${project.name} cover` }
    : project.cover && (project.preview === "image" || project.preview === "product")
      ? { src: project.cover, alt: project.coverAlt || `${project.name} environment reference` }
      : undefined;
  if (!item) return <ProjectMedia project={project} large />;
  return <LightboxImage items={[item]}>{failed => <ProjectMedia project={project} large onError={failed} />}</LightboxImage>;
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
