import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, CaretRight, ChatCircle, Clock } from "@/components/icons";
import { Link, useNavigate } from "./ApplicationNavigation";
import { Avatar, Modal, SaveButton } from "./ui";
import { usePerson } from "../app/state";
import { SHARED_ELEMENTS, useSharedElements } from "../app/sharedElements";
import { weeklySummary } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import type { Profile } from "../domain/models";
import { profilePath } from "../domain/profile-path";
import { openMessages } from "../messaging/Messages";
import "./PeopleDirectory.css";

const MOBILE_PREVIEW_QUERY = "(max-width: 859px)";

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
      className={`people-preview-card${inModal ? " people-preview-card-modal" : ""}`}
      aria-label={`${person.name} preview`}
    >
      <div className="people-preview-head">
        <Link
          className="people-preview-avatar"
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
        <div className="people-preview-identity">
          {!inModal && (
            <h2 className="people-preview-name">
              <Link to={profilePath(person)} {...shared.link}>
                {nameStyle ? <span style={nameStyle}>{person.name}</span> : person.name}
              </Link>
            </h2>
          )}
          {(handle || person.demo) && (
            <div className="people-preview-submeta">
              {handle && <span className="people-preview-handle">{handle}</span>}
              {person.demo && <span className="people-preview-sample">Sample</span>}
            </div>
          )}
          {headline && <p className="people-preview-headline">{headline}</p>}
        </div>
        <div className="people-preview-save">
          <SaveButton kind="person" targetId={person.id} compact />
        </div>
      </div>

      {hasMetaStrip && (
        <div className="people-preview-meta" aria-label="Availability and commitment">
          {availability && (
            <span
              className="people-preview-status"
              data-availability={person.availability}
            >
              {availability}
            </span>
          )}
          {weekly && (
            <span className="people-preview-fact">
              <Clock size={14} />
              {weekly}
            </span>
          )}
          {shippedCount > 0 && (
            <span className="people-preview-fact">
              {shippedCount === 1 ? "1 shipped work" : `${shippedCount} shipped works`}
            </span>
          )}
        </div>
      )}

      {showBio && (
        <section className="people-preview-section">
          <h3>About</h3>
          <p className="people-preview-bio">{bio}</p>
        </section>
      )}

      {person.disciplines.length > 0 && (
        <section className="people-preview-section">
          <h3>Disciplines</h3>
          <ul className="people-preview-chips" aria-label="Disciplines">
            {person.disciplines.map(discipline => (
              <li key={discipline}>{enumLabel(discipline)}</li>
            ))}
          </ul>
        </section>
      )}

      {skillsAndTech.length > 0 && (
        <section className="people-preview-section">
          <h3>Skills &amp; Tools</h3>
          <ul className="people-preview-chips people-preview-chips-muted" aria-label="Skills and tools">
            {skillsAndTech.map(item => (
              <li key={item.key}>
                {item.label}
                {item.detail ? <span className="people-chip-detail"> · {item.detail}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {opennessLabels.length > 0 && (
        <section className="people-preview-section">
          <h3>Open To</h3>
          <p className="people-preview-inline-list">{opennessLabels.join(" · ")}</p>
        </section>
      )}

      {workSummary.length > 0 && (
        <section className="people-preview-section">
          <h3>Selected Work</h3>
          <ul className="people-preview-work">
            {workSummary.map(work => (
              <li key={work.id}>
                <Link to={`${profilePath(person)}#work-${work.id}`}>
                  <span className="people-preview-work-title">{work.title}</span>
                  {work.kind && (
                    <span className="people-preview-work-kind">{enumLabel(work.kind)}</span>
                  )}
                  <ArrowRight size={14} className="people-preview-work-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="people-preview-actions">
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
  const [selectedId, setSelectedId] = useState<string>(() => people[0]?.id ?? "");
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const rowRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const selected = people.find(person => person.id === selectedId) ?? people[0];

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(MOBILE_PREVIEW_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (!event.matches) setMobilePreviewOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function selectPerson(personId: string, openMobileIfNarrow: boolean) {
    setSelectedId(personId);
    if (
      openMobileIfNarrow &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(MOBILE_PREVIEW_QUERY).matches
    ) {
      setMobilePreviewOpen(true);
    }
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") nextIndex = Math.min(people.length - 1, index + 1);
    else if (event.key === "ArrowUp") nextIndex = Math.max(0, index - 1);
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = people.length - 1;
    if (nextIndex === null || nextIndex === index) return;

    event.preventDefault();
    const nextPerson = people[nextIndex];
    if (!nextPerson) return;
    selectPerson(nextPerson.id, false);
    rowRefs.current.get(nextPerson.id)?.focus();
  }

  if (!selected) return null;

  return (
    <div className="people-directory">
      <div className="people-directory-list-wrap">
        <ul className="people-directory-list" aria-label="People">
          {people.map((person, index) => {
            const isSelected = person.id === selected.id;
            const subtitle = rowSubtitle(person);
            const shortStatus = availabilityShortLabel(person.availability);
            return (
              <li key={person.id} className="people-directory-item">
                <button
                  ref={node => {
                    if (node) rowRefs.current.set(person.id, node);
                    else rowRefs.current.delete(person.id);
                  }}
                  type="button"
                  className={`people-directory-row${isSelected ? " is-selected" : ""}`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => selectPerson(person.id, true)}
                  onKeyDown={event => handleRowKeyDown(event, index)}
                >
                  <span className="people-row-avatar" aria-hidden="true">
                    <Avatar person={person} size="small" />
                  </span>
                  <span className="people-row-body">
                    <span className="people-row-title-line">
                      <span className="people-row-name">{person.name}</span>
                      {person.demo && <span className="people-row-sample">Sample</span>}
                    </span>
                    {subtitle && <span className="people-row-sub">{subtitle}</span>}
                  </span>
                  <span className="people-row-aside">
                    {shortStatus && (
                      <span
                        className="people-row-status"
                        data-availability={person.availability}
                        title={availabilityLabel(person.availability)}
                      >
                        <span className="people-row-status-dot" aria-hidden="true" />
                        <span className="people-row-status-text">{shortStatus}</span>
                      </span>
                    )}
                    <CaretRight size={15} className="people-row-caret" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="people-directory-detail" aria-label="Selected person details">
        <PersonPreviewCard person={selected} />
      </aside>

      {mobilePreviewOpen && (
        <Modal
          title={selected.name}
          onClose={() => setMobilePreviewOpen(false)}
          className="people-preview-modal"
        >
          <PersonPreviewCard person={selected} inModal />
        </Modal>
      )}
    </div>
  );
}
