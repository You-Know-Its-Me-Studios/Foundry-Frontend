import { useLocation } from "react-router-dom";
import { ArrowRight, ChatCircle, Clock } from "@/components/icons";
import { Link, useNavigate } from "./ApplicationNavigation";
import { SplitDirectory } from "./SplitDirectory";
import { Avatar, SaveButton } from "./ui";
import { usePerson } from "../app/state";
import { SHARED_ELEMENTS, useSharedElements } from "../app/sharedElements";
import { weeklySummary } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import type { Profile } from "../domain/models";
import { profilePath } from "../domain/profile-path";
import { openMessages } from "../messaging/Messages";

function availabilityLabel(availability: Profile["availability"]): string {
  if (availability === "open") return "Open to Projects";
  if (availability === "limited") return "Limited Availability";
  if (availability === "unavailable") return "Unavailable";
  return "";
}

function availabilityShortLabel(availability: Profile["availability"]): string {
  if (availability === "open") return "Open";
  if (availability === "limited") return "Limited";
  if (availability === "unavailable") return "Unavailable";
  return "";
}

function availabilityTone(availability: Profile["availability"]): string | undefined {
  if (availability === "open") return "open";
  if (availability === "limited") return "limited";
  return undefined;
}

function formatWeeklyCommitment(person: Profile): string {
  const hasHours =
    person.hours > 0 ||
    Boolean(person.weeklyCommitment?.flexible) ||
    (person.weeklyCommitment?.max ?? 0) > 0;
  return hasHours ? weeklySummary(person) : "";
}

function rowSubtitle(person: Profile): string {
  if (person.disciplines.length > 0) {
    const shown = person.disciplines.slice(0, 2).map(enumLabel).join(" · ");
    const remaining = person.disciplines.length - 2;
    return remaining > 0 ? `${shown} · +${remaining}` : shown;
  }
  if (person.headline.trim()) return person.headline.trim();
  if (person.handle.trim()) return `@${person.handle.trim().replace(/^@+/, "")}`;
  return "";
}

function formatHandle(handle: string): string {
  const cleaned = handle.trim().replace(/^@+/, "");
  return cleaned ? `@${cleaned}` : "";
}

function PersonPreviewCard({
  person,
  inModal = false
}: {
  person: Profile;
  inModal?: boolean;
}) {
  const actor = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const blocked = actor?.blockedIds.includes(person.id);
  const shared = useSharedElements(profilePath(person));

  const availability = availabilityLabel(person.availability);
  const weekly = formatWeeklyCommitment(person);
  const shippedCount = person.shippedWorkCount ?? 0;
  const handle = formatHandle(person.handle);
  const headline = person.headline.trim();
  const bio = person.bio.trim();
  const showBio = Boolean(bio) && bio !== headline;
  const nameStyle = shared.text(SHARED_ELEMENTS.personName);

  const skillsAndTech: { key: string; label: string; detail?: string }[] = [];
  const seen = new Set<string>();
  for (const skill of person.skills || []) {
    const clean = skill.trim();
    if (!clean) continue;
    const norm = clean.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    skillsAndTech.push({ key: `skill:${norm}`, label: clean });
  }
  for (const tech of person.technologyExperience || []) {
    const clean = tech.name.trim();
    if (!clean) continue;
    const norm = clean.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    skillsAndTech.push({
      key: `tech:${tech.id}`,
      label: clean,
      detail: tech.proficiency ? enumLabel(tech.proficiency) : undefined
    });
  }

  const opennessLabels = (person.openness || [])
    .map(item => enumLabel(item.kind))
    .filter(Boolean);
  const workSummary = person.workSummary || [];
  const hasMetaStrip = Boolean(availability) || Boolean(weekly) || shippedCount > 0;
  const canMessage = actor?.id !== person.id && !blocked;

  function handleMessage() {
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
  }

  return (
    <article
      className={`split-preview-card${inModal ? " split-preview-card-modal" : ""}`}
      aria-label={`${person.name} preview`}
    >
      <div className="split-preview-head">
        <Link
          className="split-preview-avatar"
          to={profilePath(person)}
          tabIndex={-1}
          aria-hidden="true"
          {...shared.link}
        >
          <Avatar
            person={person}
            size="portrait"
            style={shared.element(SHARED_ELEMENTS.personAvatar)}
          />
        </Link>
        <div className="split-preview-identity">
          {!inModal && (
            <h2 className="split-preview-name">
              <Link to={profilePath(person)} {...shared.link}>
                {nameStyle ? <span style={nameStyle}>{person.name}</span> : person.name}
              </Link>
            </h2>
          )}
          {(handle || person.demo) && (
            <div className="split-preview-submeta">
              {handle && <span>{handle}</span>}
              {person.demo && <span className="split-preview-sample">Sample</span>}
            </div>
          )}
          {headline && <p className="split-preview-headline">{headline}</p>}
        </div>
        <div className="split-preview-utility">
          <SaveButton kind="person" targetId={person.id} compact />
        </div>
      </div>

      {hasMetaStrip && (
        <div className="split-preview-meta" aria-label="Availability and commitment">
          {availability && (
            <span
              className="split-preview-status"
              data-tone={availabilityTone(person.availability)}
            >
              {availability}
            </span>
          )}
          {weekly && (
            <span className="split-preview-fact">
              <Clock size={14} />
              {weekly}
            </span>
          )}
          {shippedCount > 0 && (
            <span className="split-preview-fact">
              {shippedCount === 1 ? "1 shipped work" : `${shippedCount} shipped works`}
            </span>
          )}
        </div>
      )}

      {showBio && (
        <section className="split-preview-section">
          <h3>About</h3>
          <p className="split-preview-body">{bio}</p>
        </section>
      )}

      {person.disciplines.length > 0 && (
        <section className="split-preview-section">
          <h3>Disciplines</h3>
          <ul className="split-preview-chips" aria-label="Disciplines">
            {person.disciplines.map(discipline => (
              <li key={discipline}>{enumLabel(discipline)}</li>
            ))}
          </ul>
        </section>
      )}

      {skillsAndTech.length > 0 && (
        <section className="split-preview-section">
          <h3>Skills &amp; Tools</h3>
          <ul className="split-preview-chips split-preview-chips-muted" aria-label="Skills and tools">
            {skillsAndTech.map(item => (
              <li key={item.key}>
                {item.label}
                {item.detail ? <span className="split-chip-detail"> · {item.detail}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {opennessLabels.length > 0 && (
        <section className="split-preview-section">
          <h3>Open To</h3>
          <p className="split-preview-inline-list">{opennessLabels.join(" · ")}</p>
        </section>
      )}

      {workSummary.length > 0 && (
        <section className="split-preview-section">
          <h3>Selected Work</h3>
          <ul className="split-preview-links">
            {workSummary.map(work => (
              <li key={work.id}>
                <Link to={`${profilePath(person)}#work-${work.id}`}>
                  <span className="split-preview-link-title">{work.title}</span>
                  {work.kind && (
                    <span className="split-preview-link-meta">{enumLabel(work.kind)}</span>
                  )}
                  <ArrowRight size={14} className="split-preview-link-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="split-preview-actions">
        <Link className="button" to={profilePath(person)} {...shared.link}>
          View Full Profile
          <ArrowRight size={16} />
        </Link>
        {canMessage && (
          <button
            type="button"
            className="button subtle"
            aria-label={`Message ${person.name}`}
            onClick={handleMessage}
          >
            <ChatCircle size={17} />
            Message
          </button>
        )}
      </div>
    </article>
  );
}

export function PeopleDirectory({ people }: { people: Profile[] }) {
  return (
    <SplitDirectory
      items={people}
      listLabel="People"
      detailLabel="Selected person details"
      modalTitle={person => person.name}
      renderRow={person => {
        const subtitle = rowSubtitle(person);
        const shortStatus = availabilityShortLabel(person.availability);
        return (
          <>
            <span className="split-row-avatar" aria-hidden="true">
              <Avatar person={person} size="small" />
            </span>
            <span className="split-row-body">
              <span className="split-row-title-line">
                <span className="split-row-name">{person.name}</span>
                {person.demo && <span className="split-row-badge">Sample</span>}
              </span>
              {subtitle && <span className="split-row-sub">{subtitle}</span>}
            </span>
            {shortStatus && (
              <span className="split-row-aside">
                <span
                  className="split-row-status"
                  data-tone={availabilityTone(person.availability)}
                  title={availabilityLabel(person.availability)}
                >
                  <span className="split-row-status-dot" aria-hidden="true" />
                  <span className="split-row-status-text">{shortStatus}</span>
                </span>
              </span>
            )}
          </>
        );
      }}
      renderPreview={(person, { inModal }) => (
        <PersonPreviewCard person={person} inModal={inModal} />
      )}
    />
  );
}
