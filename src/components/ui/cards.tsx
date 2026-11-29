import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, BookmarkSimple } from "@/components/icons";
import { useRecruitment } from "../useRecruitment";
import { projectCoverMediaId } from "../../domain/project-media";
import { BrowseLink } from "../BrowseReturn";
import {
  BrowseCardAside,
  BrowseCardMain,
  BrowseCardTitle,
  BrowseFacts,
  BrowseMedia
} from "../browse/BrowseCard";
import { weeklyLabel } from "../../domain/collaboration";
import { enumLabel, uiLabel } from "../../domain/labels";
import { Link, useNavigate } from "../ApplicationNavigation";
import type { Id, Profile, Project, ProjectPulse } from "../../domain/models";
import { pulseIsLive, pulseLabel } from "../../domain/project-pulse";
import { useApp, usePerson, useTask } from "../../app/state";
import { ResponsiveMedia } from "../ResponsiveMedia";
import { MediaImage } from "./media";
import { SHARED_ELEMENTS, useSharedElements } from "../../app/sharedElements";
import { profilePath } from "../../domain/profile-path";
import { openMessages } from "../../messaging/Messages";

export const Arrow = () => <ArrowRight size={18} />;

export function Avatar({
  person,
  size = "medium",
  style
}: {
  person?: Pick<Profile, "name"> & Partial<Pick<Profile, "avatarMediaId" | "avatar">>;
  size?: string;
  style?: CSSProperties;
}) {
  const fallback = (
    <span className={`avatar initials ${size}`} aria-hidden="true" style={style}>
      {person?.name
        .split(" ")
        .map(s => s[0])
        .slice(0, 2)
        .join("") || "?"}
    </span>
  );
  return person?.avatarMediaId || person?.avatar ? (
    <ResponsiveMedia
      mediaId={person.avatarMediaId}
      src={person.avatar}
      imageWidth={128}
      sizes={size === "portrait" ? "56px" : size === "large" || size === "hero" ? "96px" : "40px"}
      className={`avatar ${size}`}
      alt=""
      width={size === "portrait" ? 56 : size === "large" || size === "hero" ? 96 : 40}
      height={size === "portrait" ? 56 : size === "large" || size === "hero" ? 96 : 40}
      fallback={fallback}
      retryable={false}
      style={style}
    />
  ) : (
    fallback
  );
}

export function SaveButton({
  kind,
  targetId,
  compact = false
}: {
  kind: "project" | "person";
  targetId: Id;
  compact?: boolean;
}) {
  const { data, services } = useApp();
  const person = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const task = useTask();
  const stored = data.saved.some(s => s.targetId === targetId && s.kind === kind);
  // The bookmark changes the moment it is clicked; it returns only if the request fails.
  const [wanted, setWanted] = useState<boolean>();
  const saved = wanted ?? stored;
  useEffect(() => {
    if (wanted !== undefined && stored === wanted) setWanted(undefined);
  }, [stored, wanted]);
  const target = kind === "person" ? data.profiles.find(row => row.id === targetId) : undefined;
  if (
    !stored &&
    kind === "person" &&
    (person?.id === targetId ||
      person?.blockedIds.includes(targetId) ||
      target?.blockedIds?.includes(person?.id || "") ||
      target?.moderationHidden)
  )
    return null;
  return (
    <span className="save-control">
      <button
        className={compact ? "icon-button save-button" : `button subtle ${saved ? "selected" : ""}`}
        aria-label={`${saved ? "Unsave" : "Save"} ${kind}`}
        aria-pressed={saved}
        onClick={() => {
          if (!person) {
            navigate(
              `/sign-in?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`
            );
            return;
          }
          if (task.pending) return;
          const previous = saved;
          setWanted(!previous);
          void task
            .run(async () => {
              await services.library.save(kind, targetId, !previous);
              return true;
            })
            .then(done => {
              if (!done) setWanted(previous);
            });
        }}
      >
        <BookmarkSimple size={19} weight={saved ? "fill" : "regular"} />
        {!compact && (saved ? "Saved" : "Save")}
      </button>
      {task.error && (
        <span className="inline-error" role="alert">
          {task.error.message}
        </span>
      )}
    </span>
  );
}
export function ProjectMedia({
  project,
  large = false,
  retryable = true,
  onError
}: {
  project: Project;
  large?: boolean;
  retryable?: boolean;
  onError?: () => void;
}) {
  const mediaId = projectCoverMediaId(project);
  const [failedCover, setFailedCover] = useState<string>();
  if (mediaId)
    return (
      <MediaImage
        mediaId={mediaId}
        alt={project.coverAlt || `${project.name} cover`}
        className={`project-art ${project.preview === "product" ? "product-art" : ""} ${large ? "large" : ""}`}
        retryable={retryable}
        priority={large}
        onError={onError}
      />
    );
  if (
    project.cover &&
    failedCover !== project.cover &&
    (project.preview === "image" || project.preview === "product")
  )
    return (
      <img
        className={`project-art ${project.preview === "product" ? "product-art" : ""} ${large ? "large" : ""}`}
        src={project.cover}
        alt={project.coverAlt || `${project.name} environment reference`}
        loading={large ? "eager" : "lazy"}
        fetchPriority={large ? "high" : undefined}
        onError={() => {
          setFailedCover(project.cover);
          onError?.();
        }}
      />
    );
  return (
    <div className="project-evidence-preview">
      <span>{project.name}</span>
      <p>{project.tagline}</p>
    </div>
  );
}
export function ProjectCard({
  project,
  compact = false,
  variant,
  loading = "lazy",
  priority = false
}: {
  project: Project;
  loading?: "eager" | "lazy";
  /** One of the first cards on screen: loads at once, ahead of other images. */
  priority?: boolean;
  compact?: boolean;
  browse?: boolean;
  /** "spotlight" is the larger homepage presentation with recruitment details. */
  variant?: "gallery" | "compact" | "spotlight";
}) {
  return variant === "spotlight" ? (
    <ProjectSpotlightCard project={project} />
  ) : (
    <ProjectBrowseCard
      project={project}
      compact={compact || variant === "compact"}
      gallery={variant === "gallery"}
      loading={loading}
      priority={priority}
    />
  );
}
function ProjectBrowseCard({
  project,
  compact,
  gallery,
  loading,
  priority
}: {
  project: Project;
  compact: boolean;
  gallery: boolean;
  loading: "eager" | "lazy";
  priority: boolean;
}) {
  const location = useLocation();
  const recruitment = useRecruitment(project);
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
  const singleRoleTitle =
    openRoleCount === 1
      ? singleRole?.title || (project.openRoleTitles && project.openRoleTitles[0])
      : undefined;
  const hasVisualEvidence =
    !!projectCoverMediaId(project) ||
    (!!project.cover && (project.preview === "image" || project.preview === "product"));
  const evidenceCaption = project.evidence?.[0]?.title || (hasVisualEvidence ? "" : "No public build yet");
  const seeking = singleRoleTitle
    ? singleRoleTitle
    : (project.openRoleTitles?.length ? project.openRoleTitles : openRoles.map(role => role.title))
        .slice(0, 3)
        .join(" · ");
  const roleLink = matchedByFilter || singleRole;
  const shared = useSharedElements(`/projects/${project.id}`);
  return (
    <article
      className={`browse-card browse-project-card${compact ? " browse-card-compact" : gallery ? " browse-card-gallery" : ""}`}
    >
      <BrowseMedia
        to={`/projects/${project.id}`}
        style={shared.element(SHARED_ELEMENTS.projectArtwork)}
        link={shared.link}
        mediaId={projectCoverMediaId(project)}
        loading={loading}
        priority={priority}
        src={
          project.preview === "image" || project.preview === "product" ? project.cover : undefined
        }
        alt={project.coverAlt || ""}
        kind={project.preview === "product" ? "product" : "image"}
        caption={evidenceCaption || undefined}
        badge={project.demo ? "Sample" : undefined}
        fallback={<span className="browse-no-build">{project.name.slice(0, 2)}</span>}
      />
      <BrowseCardMain>
        <BrowseCardTitle
          to={`/projects/${project.id}`}
          title={project.name}
          titleStyle={shared.text(SHARED_ELEMENTS.projectTitle)}
          link={shared.link}
          stretch={false}
        />
        <p className="browse-card-description">{project.tagline}</p>
        {openRoleCount > 0 && seeking && (
          <p className="browse-card-seeking">
            <span>Seeking</span> {seeking}
          </p>
        )}
      </BrowseCardMain>
      <BrowseCardAside>
        <BrowseFacts
          facts={[
            [
              "Stage",
              [enumLabel(project.stage), project.earlyAccess ? "Early Access" : ""].filter(Boolean).join(" · ")
            ],
            openRoleCount > 0 && ["Open roles", String(openRoleCount)],
            !!pulseLabel(project.pulse) && ["Activity", <ProjectPulsePill key="pulse" pulse={project.pulse} />]
          ]}
        />
        <div className="browse-card-actions">
          {roleLink ? (
            <>
              <BrowseLink className="text-link" to={`/projects/${project.id}/roles/${roleLink.id}`}>
                {matchedByFilter ? `View role: ${matchedByFilter.title}` : "View role"}
                <ArrowRight size={16} aria-hidden="true" />
              </BrowseLink>
              {matchedByFilter && openRoleCount > 1 && (
                <BrowseLink className="text-link" to={`/projects/${project.id}?tab=roles`}>
                  All {openRoleCount} roles
                </BrowseLink>
              )}
            </>
          ) : openRoleCount > 1 ? (
            <BrowseLink className="text-link" to={`/projects/${project.id}?tab=roles`}>
              View {openRoleCount} roles
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          ) : (
            <BrowseLink className="text-link" to={`/projects/${project.id}`} {...shared.link}>
              View project
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          )}
          <SaveButton kind="project" targetId={project.id} compact />
        </div>
      </BrowseCardAside>
    </article>
  );
}

/** A calm live-activity pill for public projects with recent Hub activity. */
export function ProjectPulsePill({ pulse }: { pulse?: ProjectPulse | null }) {
  const label = pulseLabel(pulse);
  if (!label) return null;
  const live = pulseIsLive(pulse);
  return (
    <span className={`project-pulse${live ? " live" : ""}`}>
      {live && <span className="status-dot" aria-hidden="true" />}
      {label}
    </span>
  );
}

/** Only facts the project's own records supply. Missing details are omitted, never filled in. */
function ProjectSpotlightCard({ project }: { project: Project }) {
  const recruitment = useRecruitment(project);
  const recruiting = project.recruitment === "active" || project.recruitment === "interest";
  const roles = recruitment.openRoles;
  const roleTitles = project.openRoleTitles ?? roles.map(role => role.title);
  const skills = [...new Set(roles.flatMap(role => role.skills || []))].slice(0, 5);
  const commitments = [
    ...new Set(
      roles
        .filter(
          role =>
            role.terms && (role.terms.weeklyCommitment?.max !== undefined || role.terms.hours > 0)
        )
        .map(role => weeklyLabel(role.terms))
    )
  ].slice(0, 2);
  const openings = recruiting ? recruitment.roleCount : 0;
  const shared = useSharedElements(`/projects/${project.id}`);
  return (
    <article className="browse-card project-spotlight-card">
      <BrowseMedia
        to={`/projects/${project.id}`}
        style={shared.element(SHARED_ELEMENTS.projectArtwork)}
        link={shared.link}
        // The spotlight is the Home page's lead project: its image is the page's main image.
        priority
        mediaId={projectCoverMediaId(project)}
        src={
          project.preview === "image" || project.preview === "product" ? project.cover : undefined
        }
        alt={project.coverAlt || ""}
        kind={project.preview === "product" ? "product" : "image"}
        badge={project.demo ? "Sample" : undefined}
        fallback={
          <span className="project-spotlight-initials">
            {project.name.slice(0, 2).toUpperCase()}
          </span>
        }
      />
      <div className="project-spotlight-body">
        <BrowseCardTitle
          to={`/projects/${project.id}`}
          title={project.name}
          titleStyle={shared.text(SHARED_ELEMENTS.projectTitle)}
          link={shared.link}
        />
        {project.tagline && <p className="browse-card-description">{project.tagline}</p>}
        <dl className="project-spotlight-facts">
          {project.stage && (
            <div>
              <dt>Stage</dt>
              <dd>
                {enumLabel(project.stage)}
                {project.earlyAccess && " · Early Access"}
              </dd>
            </div>
          )}
          {openings > 0 && (
            <div>
              <dt>Openings</dt>
              <dd>
                {openings} {openings === 1 ? "Open Role" : "Open Roles"}
              </dd>
            </div>
          )}
          {roleTitles.length > 0 && (
            <div>
              <dt>Roles</dt>
              <dd>
                {roleTitles.slice(0, 3).join(" · ")}
                {roleTitles.length > 3 && ` · +${roleTitles.length - 3}`}
              </dd>
            </div>
          )}
          {skills.length > 0 && (
            <div>
              <dt>Skills</dt>
              <dd>{skills.join(" · ")}</dd>
            </div>
          )}
          {commitments.length > 0 && (
            <div>
              <dt>Commitment</dt>
              <dd>{commitments.join(" or ")}</dd>
            </div>
          )}
        </dl>
        <Link className="button subtle project-spotlight-action" to={`/projects/${project.id}`} {...shared.link}>
          View Project Details
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function PersonCard({
  person,
  compact = false,
  variant
}: {
  person: Profile;
  compact?: boolean;
  browse?: boolean;
  variant?: "gallery" | "compact";
}) {
  compact = compact || variant === "compact";
  const actor = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const blocked = actor?.blockedIds.includes(person.id);
  const shared = useSharedElements(profilePath(person));
  const availability =
    person.availability === "open"
      ? "Open to Projects"
      : person.availability === "limited"
        ? "Limited Availability"
        : person.availability === "unset"
          ? ""
          : "Unavailable";
  const nameStyle = shared.text(SHARED_ELEMENTS.personName);
  return (
    <article
      className={`browse-card browse-person-card${compact ? " browse-card-compact" : ""}${variant === "gallery" ? " browse-card-gallery" : ""}`}
    >
      <BrowseLink
        className="browse-person-portrait"
        to={profilePath(person)}
        tabIndex={-1}
        aria-hidden="true"
        {...shared.link}
      >
        <Avatar person={person} size="portrait" style={shared.element(SHARED_ELEMENTS.personAvatar)} />
      </BrowseLink>
      <BrowseCardMain>
        <div className="browse-card-title">
          <h2>
            <BrowseLink to={profilePath(person)} {...shared.link}>
              {nameStyle ? <span style={nameStyle}>{person.name}</span> : person.name}
            </BrowseLink>
          </h2>
        </div>
        {(person.headline || person.bio) && (
          <p className="browse-card-description">{person.headline || person.bio}</p>
        )}
        {!!person.disciplines.length && (
          <ul className="browse-person-tags" aria-label="Disciplines">
            {person.disciplines.slice(0, 3).map(discipline => (
              <li key={discipline}>{enumLabel(discipline)}</li>
            ))}
          </ul>
        )}
      </BrowseCardMain>
      <BrowseCardAside>
        <BrowseFacts
          facts={[
            // An unset availability is left off the card.
            !!availability && [
              "Availability",
              <span
                key="availability"
                className="browse-person-availability"
                data-availability={person.availability}
              >
                {availability}
              </span>
            ],
            person.hours > 0 && ["Time", `${person.hours} hrs/wk`],
            !!person.demo && [
              "Listing",
              <span key="demo" className="browse-person-demo">
                Sample
              </span>
            ]
          ]}
        />
        <div className="browse-card-actions">
          <Link className="text-link" to={profilePath(person)} {...shared.link}>
            View profile <Arrow />
          </Link>
          {actor?.id !== person.id && !blocked && (
            <button
              type="button"
              className="text-link"
              aria-label={`Message ${person.name}`}
              onClick={() => {
                if (!actor) {
                  navigate(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`);
                  return;
                }
                openMessages({
                  person: {
                    id: person.id,
                    name: person.name,
                    avatar: person.avatar,
                    avatarMediaId: person.avatarMediaId
                  }
                });
              }}
            >
              Message
            </button>
          )}
          <SaveButton kind="person" targetId={person.id} compact />
        </div>
      </BrowseCardAside>
    </article>
  );
}

export function controlLabel(value: ReactNode): ReactNode {
  return typeof value === "string" ? uiLabel(value) : value;
}
