import { useLocation } from "react-router-dom";
import { ChatCircle } from "@/components/icons";
import { Link, useNavigate } from "./ApplicationNavigation";
import { Avatar, SaveButton } from "./ui";
import { usePerson } from "../app/state";
import { SHARED_ELEMENTS, useSharedElements } from "../app/sharedElements";
import { enumLabel } from "../domain/labels";
import type { Profile } from "../domain/models";
import { profilePath } from "../domain/profile-path";
import { openMessages } from "../messaging/Messages";
import "./browse/browse.css";
import "../home.css";

/** Discipline pills a card shows before it counts the rest ("+3"). */
const DISCIPLINE_PILLS = 2;
/** Skill tags shown in the compact card preview. */
const SKILL_PREVIEW_LIMIT = 4;

function availabilityLabel(availability: Profile["availability"]): string {
  if (availability === "open") return "Open to Projects";
  if (availability === "limited") return "Limited Availability";
  if (availability === "unavailable") return "Unavailable";
  return "";
}

function formatHandle(handle: string): string {
  const cleaned = handle.trim().replace(/^@+/, "");
  return cleaned ? `@${cleaned}` : "";
}

/** One person as the catalog's card: portrait, name and handle, their availability and
 * disciplines, then View profile, Message and Save on a ruled foot. The name has the card's full
 * width beside the portrait, so ordinary names wrap between words, never inside one. */
function PersonListing({ person }: { person: Profile }) {
  const actor = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const blocked = actor?.blockedIds.includes(person.id);
  const shared = useSharedElements(profilePath(person));
  const handle = formatHandle(person.handle);
  const availability = availabilityLabel(person.availability);
  const disciplines = person.disciplines.slice(0, DISCIPLINE_PILLS);
  const moreDisciplines = person.disciplines.length - disciplines.length;
  const headline = person.headline?.trim() || "";
  const skills = (person.skills || []).map(item => item.trim()).filter(Boolean);
  const previewSkills = skills.slice(0, SKILL_PREVIEW_LIMIT);
  const moreSkills = skills.length - previewSkills.length;
  const nameStyle = shared.text(SHARED_ELEMENTS.personName);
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
    <article className="person-listing">
      <div className="person-listing-head">
        <Link
          className="person-listing-avatar"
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
        <div className="person-listing-identity">
          <h2>
            <Link to={profilePath(person)} {...shared.link}>
              {nameStyle ? <span style={nameStyle}>{person.name}</span> : person.name}
            </Link>
          </h2>
          {handle && <p>{handle}</p>}
        </div>
      </div>
      {headline && <p className="person-listing-headline">{headline}</p>}
      <div className="person-listing-pills">
        {person.demo && <span className="person-listing-pill is-sample">Sample</span>}
        {availability && (
          <span className="person-listing-pill" data-availability={person.availability}>
            {availability}
          </span>
        )}
        {disciplines.map(discipline => (
          <span key={discipline} className="person-listing-pill">
            {enumLabel(discipline)}
          </span>
        ))}
        {moreDisciplines > 0 && <span className="person-listing-pill">+{moreDisciplines}</span>}
      </div>
      {previewSkills.length > 0 && (
        <ul className="person-listing-skills" aria-label="Skills">
          {previewSkills.map(skill => (
            <li key={skill}>{skill}</li>
          ))}
          {moreSkills > 0 && <li className="person-listing-skill-more">+{moreSkills}</li>}
        </ul>
      )}
      <div className="person-listing-actions">
        <Link className="button subtle small" to={profilePath(person)} {...shared.link}>
          View profile
        </Link>
        {canMessage && (
          <button
            type="button"
            className="button subtle small"
            aria-label={`Message ${person.name}`}
            onClick={handleMessage}
          >
            <ChatCircle size={16} aria-hidden="true" />
            Message
          </button>
        )}
        <SaveButton kind="person" targetId={person.id} />
      </div>
    </article>
  );
}

/** People as a grid of cards, 16px apart. */
export function PeopleDirectory({ people }: { people: Profile[] }) {
  return (
    <ul className="person-listings" aria-label="Creators">
      {people.map(person => (
        <li key={person.id}>
          <PersonListing person={person} />
        </li>
      ))}
    </ul>
  );
}
