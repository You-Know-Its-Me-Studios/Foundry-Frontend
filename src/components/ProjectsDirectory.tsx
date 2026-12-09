import { useLocation } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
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

/** One project as the catalog's card: cover, title and Save, its pills, summary and byline, then
 * its open roles with the terms an applicant weighs. A role matching the discipline filter leads
 * the list, so the filter's match is always in view. */
function ProjectListing({ project, priority }: { project: Project; priority: boolean }) {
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
  const titleStyle = shared.text(SHARED_ELEMENTS.projectTitle);

  return (
    <article className="project-listing">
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
          <SaveButton kind="project" targetId={project.id} />
        </div>
        {(categories.length > 0 || stage || project.demo || hasPulse) && (
          <div className="project-listing-pills">
            {categories.map(category => (
              <span key={category} className="project-listing-pill">
                {enumLabel(category)}
              </span>
            ))}
            {stage && <span className="project-listing-pill">{stage}</span>}
            {project.demo && <span className="project-listing-pill is-sample">Sample</span>}
            {hasPulse && <ProjectPulsePill pulse={project.pulse} />}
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

/** Projects as a list of cards, 16px apart. */
export function ProjectsDirectory({ projects }: { projects: Project[] }) {
  return (
    <ul className="project-listings" aria-label="Projects">
      {projects.map((project, index) => (
        <li key={project.id}>
          <ProjectListing project={project} priority={index < 4} />
        </li>
      ))}
    </ul>
  );
}
