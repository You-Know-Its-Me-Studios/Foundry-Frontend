import { useLocation } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
import { BrowseLink } from "./BrowseReturn";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { SplitDirectory } from "./SplitDirectory";
import { ProjectPulsePill, SaveButton } from "./ui/cards";
import { useRecruitment } from "./useRecruitment";
import { SHARED_ELEMENTS, useSharedElements } from "../app/sharedElements";
import { enumLabel } from "../domain/labels";
import type { Project } from "../domain/models";
import { projectCoverMediaId } from "../domain/project-media";
import { pulseLabel } from "../domain/project-pulse";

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

function ProjectRow({ project, priority }: { project: Project; priority: boolean }) {
  const recruitment = useRecruitment(project);
  const activelyRecruiting = project.recruitment === "active";
  const openRoleCount = activelyRecruiting ? recruitment.roleCount : 0;
  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const stage = enumLabel(project.stage);
  const primaryCategory = projectCategories(project)[0];
  const subtitle = [
    stage,
    openRoleCount > 0
      ? openRoleCount === 1
        ? "1 open role"
        : `${openRoleCount} open roles`
      : primaryCategory
        ? enumLabel(primaryCategory)
        : ""
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <span
        className={`split-row-thumb${project.preview === "product" ? " split-row-thumb-contain" : ""}`}
        aria-hidden="true"
      >
        {coverMediaId || src ? (
          <ResponsiveMedia
            mediaId={coverMediaId}
            src={src}
            alt=""
            loading={priority ? "eager" : "lazy"}
            imageWidth={128}
            sizes="44px"
            retryable={false}
          />
        ) : (
          <span className="split-row-monogram">{projectInitials(project.name)}</span>
        )}
      </span>
      <span className="split-row-body">
        <span className="split-row-title-line">
          <span className="split-row-name">{project.name}</span>
          {project.demo && <span className="split-row-badge">Sample</span>}
        </span>
        {subtitle && <span className="split-row-sub">{subtitle}</span>}
      </span>
      {openRoleCount > 0 && (
        <span className="split-row-aside">
          <span className="split-row-status" data-tone="open" title="Actively recruiting">
            <span className="split-row-status-dot" aria-hidden="true" />
            <span className="split-row-status-text">Recruiting</span>
          </span>
        </span>
      )}
    </>
  );
}

function ProjectPreviewCard({
  project,
  inModal = false
}: {
  project: Project;
  inModal?: boolean;
}) {
  const location = useLocation();
  const recruitment = useRecruitment(project);
  const shared = useSharedElements(`/projects/${project.id}`);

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
  const singleRole = openRoleCount === 1 ? openRoles[0] : undefined;
  const roleLink = matchedByFilter || singleRole;

  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const hasBanner = Boolean(coverMediaId || src);
  const stage = [enumLabel(project.stage), project.earlyAccess ? "Early Access" : ""]
    .filter(Boolean)
    .join(" · ");
  const categories = projectCategories(project);
  const roleTitles =
    project.openRoleTitles?.length ? project.openRoleTitles : openRoles.map(role => role.title);
  const stack = (project.stack || []).filter(Boolean);
  const compensation = (project.compensationKinds || []).map(enumLabel).filter(Boolean);
  const hasPulse = Boolean(pulseLabel(project.pulse));
  const titleStyle = shared.text(SHARED_ELEMENTS.projectTitle);

  return (
    <article
      className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
      aria-label={`${project.name} preview`}
    >
      {hasBanner && (
        <BrowseLink
          className={`split-preview-banner${project.preview === "product" ? " split-preview-banner-contain" : ""}`}
          to={`/projects/${project.id}`}
          style={shared.element(SHARED_ELEMENTS.projectArtwork)}
          {...shared.link}
          tabIndex={-1}
          aria-hidden="true"
        >
          <ResponsiveMedia
            mediaId={coverMediaId}
            src={src}
            alt={project.coverAlt || ""}
            loading="eager"
            imageWidth={768}
            sizes="(max-width: 859px) 92vw, 560px"
            retryable={false}
          />
        </BrowseLink>
      )}

      <div className="split-preview-head">
        <div className="split-preview-identity">
          {!inModal && (
            <h2 className="split-preview-name">
              <BrowseLink to={`/projects/${project.id}`} {...shared.link}>
                {titleStyle ? <span style={titleStyle}>{project.name}</span> : project.name}
              </BrowseLink>
            </h2>
          )}
          {(categories.length > 0 || project.demo) && (
            <div className="split-preview-submeta">
              {categories.length > 0 && <span>{categories.map(enumLabel).join(" · ")}</span>}
              {project.demo && <span className="split-preview-sample">Sample</span>}
            </div>
          )}
          {project.tagline && <p className="split-preview-headline">{project.tagline}</p>}
        </div>
        <div className="split-preview-utility">
          <SaveButton kind="project" targetId={project.id} compact />
        </div>
      </div>

      <div className="split-preview-meta" aria-label="Project status">
        {stage && (
          <span
            className="split-preview-status"
            data-tone={openRoleCount > 0 ? "open" : undefined}
          >
            {stage}
          </span>
        )}
        {openRoleCount > 0 && (
          <span className="split-preview-fact">
            {openRoleCount === 1 ? "1 open role" : `${openRoleCount} open roles`}
          </span>
        )}
        {hasPulse && <ProjectPulsePill pulse={project.pulse} />}
      </div>

      {openRoleCount > 0 && (openRoles.length > 0 || roleTitles.length > 0) && (
        <section className="split-preview-section">
          <h3>Open Roles</h3>
          {openRoles.length > 0 ? (
            <ul className="split-preview-links">
              {openRoles.slice(0, 4).map(role => (
                <li key={role.id}>
                  <BrowseLink to={`/projects/${project.id}/roles/${role.id}`}>
                    <span className="split-preview-link-title">{role.title}</span>
                    {role.discipline && (
                      <span className="split-preview-link-meta">{enumLabel(role.discipline)}</span>
                    )}
                    <ArrowRight size={14} className="split-preview-link-arrow" />
                  </BrowseLink>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="split-preview-chips" aria-label="Open roles">
              {roleTitles.slice(0, 5).map(title => (
                <li key={title}>{title}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {compensation.length > 0 && (
        <section className="split-preview-section">
          <h3>Compensation</h3>
          <p className="split-preview-inline-list">{compensation.join(" · ")}</p>
        </section>
      )}

      {stack.length > 0 && (
        <section className="split-preview-section">
          <h3>Stack</h3>
          <ul className="split-preview-chips split-preview-chips-muted" aria-label="Stack">
            {stack.slice(0, 8).map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="split-preview-actions">
        <BrowseLink className="button" to={`/projects/${project.id}`} {...shared.link}>
          View Project
          <ArrowRight size={16} />
        </BrowseLink>
        {roleLink ? (
          <BrowseLink
            className="button subtle"
            to={`/projects/${project.id}/roles/${roleLink.id}`}
          >
            {matchedByFilter ? `View Role: ${matchedByFilter.title}` : "View Role"}
          </BrowseLink>
        ) : openRoleCount > 1 ? (
          <BrowseLink className="button subtle" to={`/projects/${project.id}?tab=roles`}>
            View {openRoleCount} Roles
          </BrowseLink>
        ) : null}
      </div>
    </article>
  );
}

export function ProjectsDirectory({ projects }: { projects: Project[] }) {
  return (
    <SplitDirectory
      items={projects}
      listLabel="Projects"
      detailLabel="Selected project details"
      modalTitle={project => project.name}
      renderRow={(project, { index }) => <ProjectRow project={project} priority={index < 4} />}
      renderPreview={(project, { inModal }) => (
        <ProjectPreviewCard key={project.id} project={project} inModal={inModal} />
      )}
    />
  );
}
