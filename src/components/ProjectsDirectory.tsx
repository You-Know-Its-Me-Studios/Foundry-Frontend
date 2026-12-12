import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, CheckCircle, ShieldCheck } from "@/components/icons";
import { BrowseLink } from "./BrowseReturn";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { ProjectPulsePill, SaveButton } from "./ui/cards";
import { useRecruitment } from "./useRecruitment";
import { SHARED_ELEMENTS, useSharedElements } from "../app/sharedElements";
import { useProfile } from "../app/state";
import { weeklySummary } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import type { Project, Role } from "../domain/models";
import { projectCoverMediaId } from "../domain/project-media";
import { pulseLabel } from "../domain/project-pulse";
import "./browse/browse.css";
import "../home.css";

/** Role lines a card shows before it links to the project's full list of roles. */
const ROLE_ROWS = 4;

function projectImageSrc(project: Project): string | undefined {
  return project.preview === "image" || project.preview === "product" ? project.cover : undefined;
}

function projectInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase() || "PR";
}

function projectCategories(project: Project): string[] {
  if (project.categories?.length) return project.categories;
  return project.category ? [project.category] : [];
}

/** The role's weekly hours, or "" when the owner set none (a zero would read as "0 Hours"). */
function roleHours(role: Role): string {
  const terms = role.terms;
  if (!terms) return "";
  const weekly = terms.weeklyCommitment;
  const set = weekly ? (weekly.max ?? 0) > 0 || weekly.flexible : terms.hours > 0;
  return set ? weeklySummary(terms) : "";
}

function aiUsageSummary(project: Project): string {
  if (project.aiUsage === "none") return "Human-Only (No AI)";
  if (project.aiUsage === "assisted") return "AI-Assisted";
  if (project.aiUsage === "generated") return "AI-Generated";
  if (project.humanReview?.trim()) return "Human Review Policy";
  return "";
}

/** One project as a dense Concept 6 studio row: cover/monogram, title + Save + Preview trigger,
 * category/stage pills, proof indicators, summary, byline, and structured open-roles list. */
function ProjectListing({
  project,
  priority,
  selected,
  onSelect
}: {
  project: Project;
  priority: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const location = useLocation();
  const recruitment = useRecruitment(project);
  const shared = useSharedElements(`/projects/${project.id}`);
  const owner = useProfile(project.ownerId);

  const activelyRecruiting = project.recruitment === "active";
  const openRoleCount = activelyRecruiting ? recruitment.roleCount : 0;
  const openRoles = activelyRecruiting ? recruitment.openRoles : [];
  const searchParams = new URLSearchParams(location.search);
  const activeDisciplines = (searchParams.get("disciplines") || searchParams.get("discipline") || "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
  const matchedByFilter =
    activeDisciplines.length > 0
      ? openRoles.find(role => {
          const list = [role.discipline, ...(role.disciplines || [])]
            .filter(Boolean)
            .map(d => d.toLowerCase());
          return activeDisciplines.some(d => list.includes(d));
        })
      : undefined;
  const roles = matchedByFilter
    ? [matchedByFilter, ...openRoles.filter(role => role.id !== matchedByFilter.id)]
    : openRoles;
  const roleTitles =
    project.openRoleTitles?.length ? project.openRoleTitles : openRoles.map(role => role.title);

  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const stage = [enumLabel(project.stage), project.earlyAccess ? "Early Access" : ""]
    .filter(Boolean)
    .join(" · ");
  const categories = projectCategories(project);
  const stack = (project.stack || []).filter(Boolean);
  const byline = [owner?.name ? `by ${owner.name}` : "", stack.slice(0, 8).join(", ")]
    .filter(Boolean)
    .join(" · ");
  const compensation = (project.compensationKinds || []).map(enumLabel).filter(Boolean);
  const hasPulse = Boolean(pulseLabel(project.pulse));
  const aiSummary = aiUsageSummary(project);
  const titleStyle = shared.text(SHARED_ELEMENTS.projectTitle);

  return (
    <article className={`project-listing${selected ? " is-selected" : ""}`}>
      <BrowseLink
        className={`project-listing-cover${project.preview === "product" ? " is-product" : ""}`}
        to={`/projects/${project.id}`}
        style={shared.element(SHARED_ELEMENTS.projectArtwork)}
        {...shared.link}
        tabIndex={-1}
        aria-hidden="true"
      >
        {coverMediaId || src ? (
          <ResponsiveMedia
            mediaId={coverMediaId}
            src={src}
            alt={project.coverAlt || ""}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            imageWidth={512}
            sizes="136px"
            retryable={false}
          />
        ) : (
          <span className="project-listing-monogram">{projectInitials(project.name)}</span>
        )}
      </BrowseLink>

      <div className="project-listing-main">
        <div className="project-listing-head">
          <h2>
            <BrowseLink to={`/projects/${project.id}`} {...shared.link}>
              {titleStyle ? <span style={titleStyle}>{project.name}</span> : project.name}
            </BrowseLink>
          </h2>
          <div className="project-listing-head-actions">
            <button
              type="button"
              className={`button subtle small project-preview-trigger${selected ? " is-selected" : ""}`}
              aria-pressed={selected}
              aria-label={`Preview ${project.name}`}
              onClick={onSelect}
            >
              Preview
            </button>
            <SaveButton kind="project" targetId={project.id} />
          </div>
        </div>
        {(categories.length > 0 || stage || project.demo || hasPulse || aiSummary) && (
          <div className="project-listing-pills">
            {categories.map(category => (
              <span key={category} className="project-listing-pill">
                {enumLabel(category)}
              </span>
            ))}
            {stage && <span className="project-listing-pill">{stage}</span>}
            {project.demo && <span className="project-listing-pill is-sample">Sample</span>}
            {hasPulse && <ProjectPulsePill pulse={project.pulse} />}
            {aiSummary && (
              <span className="project-proof-indicator">
                <ShieldCheck size={12} aria-hidden="true" />
                {aiSummary}
              </span>
            )}
          </div>
        )}
        {project.tagline && <p className="project-listing-summary">{project.tagline}</p>}
        {byline && <p className="project-listing-byline">{byline}</p>}
      </div>

      {activelyRecruiting && (
        <section className="project-listing-roles">
          <h3>{openRoleCount === 1 ? "1 open role" : `${openRoleCount} open roles`}</h3>
          {openRoleCount === 0 ? (
            <p className="project-listing-empty">No open roles.</p>
          ) : (
            <>
              {(roles.length > 0 || roleTitles.length > 0) && (
                <ul aria-label={`Open roles on ${project.name}`}>
                  {roles.length > 0
                    ? roles.slice(0, ROLE_ROWS).map(role => {
                        const kinds = role.compensation?.kinds?.length
                          ? role.compensation.kinds.map(enumLabel).join(" · ")
                          : "";
                        const hours = roleHours(role);
                        return (
                          <li key={role.id}>
                            <BrowseLink to={`/projects/${project.id}/roles/${role.id}`}>
                              {role.title}
                            </BrowseLink>
                            {role.discipline && (
                              <span className="project-listing-role-discipline">
                                {enumLabel(role.discipline)}
                              </span>
                            )}
                            {kinds && <span className="project-listing-role-terms">{kinds}</span>}
                            {hours && <span className="project-listing-role-hours">{hours}</span>}
                          </li>
                        );
                      })
                    : roleTitles.slice(0, ROLE_ROWS).map(title => (
                        <li key={title}>
                          <span className="project-listing-role-title">{title}</span>
                        </li>
                      ))}
                </ul>
              )}
              {!roles.length && compensation.length > 0 && (
                <p className="project-listing-terms">Compensation: {compensation.join(" · ")}</p>
              )}
              {openRoleCount > ROLE_ROWS && (
                <BrowseLink className="text-link" to={`/projects/${project.id}?tab=roles`}>
                  View all {openRoleCount} roles <ArrowRight size={16} aria-hidden="true" />
                </BrowseLink>
              )}
            </>
          )}
        </section>
      )}
    </article>
  );
}

/** Pinned right-hand preview pane showing live project facts, proof signals, open roles, and direct CTAs. */
function ProjectPreviewPane({ project }: { project: Project }) {
  const recruitment = useRecruitment(project);
  const owner = useProfile(project.ownerId);
  const activelyRecruiting = project.recruitment === "active";
  const openRoleCount = activelyRecruiting ? recruitment.roleCount : 0;
  const openRoles = activelyRecruiting ? recruitment.openRoles : [];
  const roleTitles =
    project.openRoleTitles?.length ? project.openRoleTitles : openRoles.map(role => role.title);
  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const categories = projectCategories(project);
  const stack = (project.stack || []).filter(Boolean);
  const compensation = (project.compensationKinds || []).map(enumLabel).filter(Boolean);
  const hasPulse = Boolean(pulseLabel(project.pulse));
  const aiSummary = aiUsageSummary(project);
  const evidenceCount = (project.evidence || []).length;

  return (
    <aside className="project-preview-pane" aria-label="Project preview">
      <div className="project-preview-head">
        <div className="project-preview-tags">
          {categories.slice(0, 2).map(category => (
            <span key={category} className="project-preview-chip">
              {enumLabel(category)}
            </span>
          ))}
          <span className="project-preview-chip">{enumLabel(project.stage)}</span>
        </div>
        <SaveButton kind="project" targetId={project.id} />
      </div>

      {(coverMediaId || src) && (
        <div className="project-preview-media">
          <ResponsiveMedia
            mediaId={coverMediaId}
            src={src}
            alt={project.coverAlt || project.name}
            imageWidth={640}
            sizes="340px"
            retryable={false}
          />
        </div>
      )}

      <div className="project-preview-identity">
        <h2>
          <BrowseLink to={`/projects/${project.id}`}>{project.name}</BrowseLink>
        </h2>
        {owner?.name && <p className="project-preview-owner">Led by {owner.name}</p>}
        {project.tagline && <p className="project-preview-tagline">{project.tagline}</p>}
      </div>

      <dl className="project-preview-specs">
        <div>
          <dt>Recruitment</dt>
          <dd>{enumLabel(project.recruitment)}</dd>
        </div>
        {project.applicationAccess && (
          <div>
            <dt>Access</dt>
            <dd>{enumLabel(project.applicationAccess)}</dd>
          </div>
        )}
        {project.funding && (
          <div>
            <dt>Funding</dt>
            <dd>{enumLabel(project.funding)}</dd>
          </div>
        )}
        {aiSummary && (
          <div>
            <dt>AI Policy</dt>
            <dd>{aiSummary}</dd>
          </div>
        )}
        {evidenceCount > 0 && (
          <div>
            <dt>Proof Media</dt>
            <dd>{evidenceCount} {evidenceCount === 1 ? "item" : "items"}</dd>
          </div>
        )}
        {hasPulse && (
          <div>
            <dt>Activity</dt>
            <dd>
              <ProjectPulsePill pulse={project.pulse} />
            </dd>
          </div>
        )}
      </dl>

      {stack.length > 0 && (
        <div className="project-preview-section">
          <h3>Stack &amp; Tools</h3>
          <ul className="project-preview-stack" aria-label="Tech stack">
            {stack.slice(0, 8).map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {activelyRecruiting && (
        <div className="project-preview-section">
          <div className="project-preview-sec-head">
            <h3>Open Roles ({openRoleCount})</h3>
            {openRoleCount > 0 && (
              <BrowseLink className="project-preview-mini-link" to={`/projects/${project.id}?tab=roles`}>
                All roles
              </BrowseLink>
            )}
          </div>
          {openRoles.length > 0 ? (
            <ul className="project-preview-roles">
              {openRoles.slice(0, 4).map(role => {
                const kinds = role.compensation?.kinds?.length
                  ? role.compensation.kinds.map(enumLabel).join(" · ")
                  : "";
                const hours = roleHours(role);
                return (
                  <li key={role.id}>
                    <BrowseLink to={`/projects/${project.id}/roles/${role.id}`}>
                      <strong>{role.title}</strong>
                      <span>
                        {[role.discipline ? enumLabel(role.discipline) : "", kinds, hours]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </BrowseLink>
                  </li>
                );
              })}
            </ul>
          ) : roleTitles.length > 0 ? (
            <ul className="project-preview-roles is-plain">
              {roleTitles.slice(0, 4).map(title => (
                <li key={title}>
                  <CheckCircle size={13} aria-hidden="true" />
                  <span>{title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="project-preview-empty">No open roles listed right now.</p>
          )}
          {!openRoles.length && compensation.length > 0 && (
            <p className="project-preview-terms">Terms: {compensation.join(" · ")}</p>
          )}
        </div>
      )}

      <div className="project-preview-actions">
        <BrowseLink className="button" to={`/projects/${project.id}`}>
          Open Project Page
          <ArrowRight size={16} aria-hidden="true" />
        </BrowseLink>
        {activelyRecruiting && openRoleCount > 0 && (
          <BrowseLink className="button subtle" to={`/projects/${project.id}?tab=roles`}>
            View &amp; Apply to Roles
          </BrowseLink>
        )}
      </div>
    </aside>
  );
}

/** Projects & Recruiting structured Concept 6 master-detail view: dense scannable project rows
 * paired with a pinned right-hand project preview pane. */
export function ProjectsDirectory({ projects }: { projects: Project[] }) {
  const [selectedId, setSelectedId] = useState<string>(() => projects[0]?.id || "");
  const selected = projects.find(project => project.id === selectedId) || projects[0];

  return (
    <div className="project-master-detail">
      <div className="project-master-pane">
        <div className="project-table-head" aria-hidden="true">
          <span>Project &amp; Stack</span>
          <span>Stage, Proof &amp; Open Roles</span>
        </div>
        <ul className="project-listings" aria-label="Projects">
          {projects.map((project, index) => (
            <li key={project.id}>
              <ProjectListing
                project={project}
                priority={index < 4}
                selected={selected?.id === project.id}
                onSelect={() => setSelectedId(project.id)}
              />
            </li>
          ))}
        </ul>
      </div>
      {selected && <ProjectPreviewPane project={selected} />}
    </div>
  );
}
