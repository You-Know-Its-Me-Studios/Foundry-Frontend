import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle,
  Cube,
  Eye,
  GameController,
  Play,
  Pulse,
  ShieldCheck
} from "@/components/icons";
import { Link } from "./ApplicationNavigation";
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

function roleHours(role: Role): string {
  const terms = role.terms;
  if (!terms) return "";
  const weekly = terms.weeklyCommitment;
  const set = weekly ? (weekly.max ?? 0) > 0 || weekly.flexible : terms.hours > 0;
  return set ? weeklySummary(terms) : "";
}

function aiUsageSummary(project: Project): string {
  if (project.aiUsage === "none") return "Human-Only";
  if (project.aiUsage === "assisted") return "AI-Assisted";
  if (project.aiUsage === "generated") return "AI-Generated";
  if (project.humanReview?.trim()) return "Human Review";
  return "";
}

function compactTerms(project: Project, roles: Role[]): string {
  const compSet = new Set<string>();
  for (const role of roles) {
    for (const kind of role.compensation?.kinds || []) compSet.add(enumLabel(kind));
  }
  if (!compSet.size) {
    for (const kind of project.compensationKinds || []) compSet.add(enumLabel(kind));
  }
  const hours = roles.map(roleHours).find(Boolean);
  const comp = [...compSet].slice(0, 2).join(" · ");
  if (comp && hours) return `${comp} · ${hours}`;
  if (comp) return comp;
  if (hours) return hours;
  if (project.funding) return enumLabel(project.funding);
  return enumLabel(project.recruitment);
}

/** One row in the dense Concept 6 Projects & Recruiting studio table:
 * PROJECT | OPEN ROLES | TERMS | STAGE | PROOF */
function ProjectTableRow({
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
  const roleTitles = project.openRoleTitles?.length
    ? project.openRoleTitles
    : openRoles.map(role => role.title);

  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const categories = projectCategories(project);
  const stack = (project.stack || []).filter(Boolean);
  const stage = [enumLabel(project.stage), project.earlyAccess ? "Early Access" : ""]
    .filter(Boolean)
    .join(" · ");
  const hasPulse = Boolean(pulseLabel(project.pulse));
  const aiSummary = aiUsageSummary(project);
  const evidenceCount = (project.evidence || []).length;
  const hasPlayableProof = Boolean(
    project.earlyAccess ||
      project.pulse?.latestBuildAt ||
      (project.evidence || []).some(
        item =>
          item.kind === "prototype" ||
          item.kind === "implemented interface" ||
          Boolean(item.url)
      )
  );
  const termsLabel = compactTerms(project, roles);
  const bylineParts = [owner?.name ? `by ${owner.name}` : "", stack.slice(0, 3).join(", ")].filter(
    Boolean
  );
  const titleStyle = shared.text(SHARED_ELEMENTS.projectTitle);

  return (
    <tr
      className={`project-table-row${selected ? " is-selected" : ""}`}
      onClick={event => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("a, button")) return;
        onSelect();
      }}
    >
      <td className="project-col-main" data-label="Project">
        <div className="project-row-identity">
          <BrowseLink
            className="project-row-thumb"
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
                imageWidth={160}
                sizes="40px"
                retryable={false}
                fallback={
                  <span className="project-row-monogram">{projectInitials(project.name)}</span>
                }
              />
            ) : (
              <span className="project-row-monogram">{projectInitials(project.name)}</span>
            )}
          </BrowseLink>

          <div className="project-row-copy">
            <div className="project-row-title-line">
              <BrowseLink className="project-row-title" to={`/projects/${project.id}`} {...shared.link}>
                {titleStyle ? <span style={titleStyle}>{project.name}</span> : project.name}
              </BrowseLink>
              {project.demo && <span className="project-row-sample">Sample</span>}
              {categories[0] && (
                <span className="project-row-cat">{enumLabel(categories[0])}</span>
              )}
            </div>
            {project.tagline && <p className="project-row-tagline">{project.tagline}</p>}
            {bylineParts.length > 0 && (
              <p className="project-row-byline">{bylineParts.join(" · ")}</p>
            )}
          </div>
        </div>
      </td>

      <td className="project-col-roles" data-label="Open Roles">
        {activelyRecruiting && openRoleCount > 0 ? (
          <div className="project-row-roles" aria-label={`Open roles on ${project.name}`}>
            {roles.length > 0
              ? roles.slice(0, 2).map(role => (
                  <BrowseLink
                    key={role.id}
                    className="project-role-badge"
                    to={`/projects/${project.id}/roles/${role.id}`}
                  >
                    {role.title}
                  </BrowseLink>
                ))
              : roleTitles.slice(0, 2).map(title => (
                  <span key={title} className="project-role-badge">
                    {title}
                  </span>
                ))}
            {openRoleCount > 2 && (
              <span className="project-role-count">+{openRoleCount - 2}</span>
            )}
          </div>
        ) : (
          <span className="project-row-muted">
            {project.recruitment === "interest" ? "Interest open" : "Not recruiting"}
          </span>
        )}
      </td>

      <td className="project-col-terms" data-label="Terms">
        <span className="project-row-terms">{termsLabel}</span>
      </td>

      <td className="project-col-stage" data-label="Stage">
        <span className="project-stage-badge">{stage || enumLabel(project.stage)}</span>
      </td>

      <td className="project-col-proof" data-label="Proof">
        <div className="project-proof-cell">
          <div className="project-proof-icons">
            {hasPlayableProof && (
              <span className="project-proof-icon is-good" title="Playable build or live prototype">
                <Play size={11} weight="fill" aria-hidden="true" />
              </span>
            )}
            {evidenceCount > 0 && (
              <span
                className="project-proof-icon"
                title={`${evidenceCount} proof ${evidenceCount === 1 ? "item" : "items"}`}
              >
                <Cube size={11} aria-hidden="true" />
                <span>{evidenceCount}</span>
              </span>
            )}
            {hasPulse && (
              <span className="project-proof-icon is-good" title={pulseLabel(project.pulse) || "Active Hub"}>
                <Pulse size={11} aria-hidden="true" />
              </span>
            )}
            {aiSummary && (
              <span className="project-proof-icon" title={`AI Policy: ${aiSummary}`}>
                <ShieldCheck size={11} aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="project-row-controls">
            <button
              type="button"
              className={`project-preview-trigger${selected ? " is-selected" : ""}`}
              aria-pressed={selected}
              aria-label={`Preview ${project.name}`}
              title={selected ? "Viewing preview" : `Preview ${project.name}`}
              onClick={onSelect}
            >
              <Eye size={13} aria-hidden="true" />
            </button>
            <SaveButton kind="project" targetId={project.id} compact />
          </div>
        </div>
      </td>
    </tr>
  );
}

/** Pinned 340px right-hand Project Preview card: 16:9 dark cover/monogram, project summary,
 * "What exists today" proof checklist linking in-app to Glint/Alloy/Pulse/Live, open roles, and CTAs. */
function ProjectPreviewPane({ project }: { project: Project }) {
  const recruitment = useRecruitment(project);
  const owner = useProfile(project.ownerId);
  const activelyRecruiting = project.recruitment === "active";
  const openRoleCount = activelyRecruiting ? recruitment.roleCount : 0;
  const openRoles = activelyRecruiting ? recruitment.openRoles : [];
  const roleTitles = project.openRoleTitles?.length
    ? project.openRoleTitles
    : openRoles.map(role => role.title);
  const coverMediaId = projectCoverMediaId(project);
  const src = projectImageSrc(project);
  const categories = projectCategories(project);
  const stack = (project.stack || []).filter(Boolean);
  const compensation = (project.compensationKinds || []).map(enumLabel).filter(Boolean);
  const pulseText = pulseLabel(project.pulse);
  const aiSummary = aiUsageSummary(project);
  const evidence = project.evidence || [];
  const isGameProject =
    project.category === "game" ||
    categories.includes("games") ||
    categories.includes("game-assets");

  const coverArtFallback = (
    <div className="project-preview-cover-art" aria-hidden="true">
      <span className="project-preview-art-code">
        {categories[0] ? enumLabel(categories[0]).toUpperCase() : "PROJECT"}
      </span>
      <span className="project-preview-art-monogram">{projectInitials(project.name)}</span>
    </div>
  );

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
        <SaveButton kind="project" targetId={project.id} compact />
      </div>

      <div className="project-preview-media">
        {coverMediaId || src ? (
          <ResponsiveMedia
            mediaId={coverMediaId}
            src={src}
            alt={project.coverAlt || project.name}
            imageWidth={640}
            sizes="340px"
            retryable={false}
            fallback={coverArtFallback}
          />
        ) : (
          coverArtFallback
        )}
      </div>

      <div className="project-preview-identity">
        <h2>
          <BrowseLink to={`/projects/${project.id}`}>{project.name}</BrowseLink>
        </h2>
        {owner?.name && <p className="project-preview-owner">Led by {owner.name}</p>}
        {project.tagline && <p className="project-preview-tagline">{project.tagline}</p>}
      </div>

      <div className="project-preview-section">
        <h3>What exists today</h3>
        <ul className="project-exists-list">
          <li>
            <span className="project-exists-label">
              <Cube size={13} aria-hidden="true" />
              Stage &amp; Proof
            </span>
            <span className="project-exists-value">
              {evidence.length > 0
                ? `${evidence.length} ${evidence.length === 1 ? "artifact" : "artifacts"} · ${enumLabel(project.stage)}`
                : enumLabel(project.stage)}
            </span>
          </li>
          <li>
            <span className="project-exists-label">
              <Pulse size={13} aria-hidden="true" />
              Alloy Hub &amp; Pulse
            </span>
            <span className="project-exists-value">
              {pulseText ? (
                <ProjectPulsePill pulse={project.pulse} />
              ) : (
                <Link className="project-preview-mini-link" to="/alloy/pulse">
                  Explore Pulse
                </Link>
              )}
            </span>
          </li>
          {isGameProject && (
            <li>
              <span className="project-exists-label">
                <GameController size={13} aria-hidden="true" />
                Glint Arcade
              </span>
              <Link className="project-preview-mini-link" to="/glint">
                Playable builds
              </Link>
            </li>
          )}
          <li>
            <span className="project-exists-label">
              <Play size={13} aria-hidden="true" />
              Live Streams
            </span>
            <Link className="project-preview-mini-link" to="/live">
              Watch build rooms
            </Link>
          </li>
          {aiSummary && (
            <li>
              <span className="project-exists-label">
                <ShieldCheck size={13} aria-hidden="true" />
                AI Policy
              </span>
              <span className="project-exists-value">{aiSummary}</span>
            </li>
          )}
        </ul>
      </div>

      {stack.length > 0 && (
        <div className="project-preview-section">
          <h3>Engine &amp; Stack</h3>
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
              <BrowseLink
                className="project-preview-mini-link"
                to={`/projects/${project.id}?tab=roles`}
              >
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
        <BrowseLink className="button small" to={`/projects/${project.id}`}>
          View project
          <ArrowRight size={14} aria-hidden="true" />
        </BrowseLink>
        {activelyRecruiting && openRoleCount > 0 && (
          <BrowseLink className="button subtle small" to={`/projects/${project.id}?tab=roles`}>
            Apply to roles
          </BrowseLink>
        )}
      </div>
    </aside>
  );
}

/** Projects & Recruiting structured Concept 6 master-detail view: dense studio table
 * (`PROJECT | OPEN ROLES | TERMS | STAGE | PROOF`) paired with a sticky 340px right preview pane
 * and an optional embedded Testing Suite summary below the table. */
export function ProjectsDirectory({
  projects,
  belowTable
}: {
  projects: Project[];
  belowTable?: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => projects[0]?.id || "");
  const selected = projects.find(project => project.id === selectedId) || projects[0];

  return (
    <div className="project-master-detail">
      <div className="project-master-pane">
        <div className="project-table-card">
          <table className="projects-studio-table" aria-label="Projects">
            <colgroup>
              <col className="project-col-w-main" />
              <col className="project-col-w-roles" />
              <col className="project-col-w-terms" />
              <col className="project-col-w-stage" />
              <col className="project-col-w-proof" />
            </colgroup>
            <thead>
              <tr>
                <th>Project</th>
                <th>Open Roles</th>
                <th>Terms</th>
                <th>Stage</th>
                <th>Proof</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project, index) => (
                <ProjectTableRow
                  key={project.id}
                  project={project}
                  priority={index < 4}
                  selected={selected?.id === project.id}
                  onSelect={() => setSelectedId(project.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
        {belowTable}
      </div>
      {selected && <ProjectPreviewPane project={selected} />}
    </div>
  );
}
