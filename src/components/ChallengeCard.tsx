import { Link } from "./ApplicationNavigation";
import { ArrowRight, BookOpen } from "@/components/icons";
import { useApp } from "../app/state";
import type { LearningChallenge } from "../domain/expansion";
import { BrowseLink } from "./BrowseReturn";
import { listingImageIds } from "./ListingImages";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { dollars, recordPath } from "./ExpansionUI";
import { profilePath } from "../domain/profile-path";
import "../courses/foundry-learning.css";

export function ChallengeCard({
  challenge,
  browse = false,
  compact = false,
  priority = false
}: {
  challenge: LearningChallenge;
  browse?: boolean;
  compact?: boolean;
  /** One of the first listings on screen: its image loads at once. */
  priority?: boolean;
}) {
  const { data } = useApp(),
    creator = data.profiles.find(person => person.id === challenge.ownerId);
  const to = recordPath("sessions", challenge.id, "challenge"),
    mediaId = listingImageIds(challenge)[0];
  const price =
    challenge.access === "free" ? "Free" : `${dollars(challenge.price.amount)} · One-Time Purchase`;
  if (browse)
    return (
      <article className="learning-row">
        <BrowseLink className="learning-row-media" to={to} tabIndex={-1} aria-hidden="true">
          {mediaId ? (
            <ResponsiveMedia
              mediaId={mediaId}
              media={challenge.images?.find(image => image.id === mediaId)}
              alt=""
              loading={priority ? "eager" : "lazy"}
              imageWidth={512}
              sizes="(max-width: 759px) 96px, 172px"
              retryable={false}
            />
          ) : (
            <BookOpen size={32} weight="thin" />
          )}
        </BrowseLink>
        <div className="learning-row-main">
          <ul className="learning-pills" aria-label="Challenge details">
            <li>Challenge</li>
            {challenge.demo && <li data-tone="demo">Demo</li>}
          </ul>
          <h2 className="learning-row-title">
            <BrowseLink to={to}>{challenge.title}</BrowseLink>
          </h2>
          {challenge.summary && <p className="learning-row-summary">{challenge.summary}</p>}
          {creator && (
            <p className="learning-byline">
              by <Link to={profilePath(creator)}>{creator.name}</Link>
            </p>
          )}
        </div>
        <div className="learning-row-aside">
          <dl className="learning-row-facts">
            <div>
              <dt>Access</dt>
              <dd>{price}</dd>
            </div>
          </dl>
          <div className="learning-row-actions">
            <BrowseLink className="text-link" to={to}>
              View challenge
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          </div>
        </div>
      </article>
    );
  return (
    <article className={`session-card ${compact ? "compact" : ""}`}>
      <BookOpen size={28} aria-hidden="true" />
      <div className="session-card-content">
        <div className="tags">
          <span>Challenge</span>
          <span>{price}</span>
        </div>
        <h3>
          <Link to={to}>{challenge.title}</Link>
        </h3>
        {!compact && <p>{challenge.summary}</p>}
        <Link className="text-link" to={to}>
          View Challenge
          <ArrowRight size={17} />
        </Link>
      </div>
    </article>
  );
}
