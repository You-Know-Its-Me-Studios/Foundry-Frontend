import { Link } from "./ApplicationNavigation";
import { ArrowRight, BookOpen } from "@/components/icons";
import { useApp } from "../app/state";
import type { LearningChallenge } from "../domain/expansion";
import { BrowseLink } from "./BrowseReturn";
import { BrowseCardAside, BrowseCardMain, BrowseCardTitle, BrowseFacts, BrowseMedia } from "./browse/BrowseCard";
import { listingImageIds } from "./ListingImages";
import { dollars, recordPath } from "./ExpansionUI";
import { profilePath } from "../domain/profile-path";

export function ChallengeCard({
  challenge,
  browse = false,
  compact = false
}: {
  challenge: LearningChallenge;
  browse?: boolean;
  compact?: boolean;
}) {
  const { data } = useApp(),
    creator = data.profiles.find(person => person.id === challenge.ownerId);
  const to = recordPath("sessions", challenge.id, "challenge"),
    mediaId = listingImageIds(challenge)[0];
  const price =
    challenge.access === "free" ? "Free" : `${dollars(challenge.price.amount)} · One-Time Purchase`;
  if (browse)
    return (
      <article className="browse-card">
        <BrowseMedia
          to={to}
          kind="resource"
          mediaId={mediaId}
          media={challenge.images?.find(image => image.id === mediaId)}
          alt={challenge.title}
          fallback={<BookOpen size={42} weight="thin" />}
          badge={challenge.demo ? "Demo" : undefined}
        />
        <BrowseCardMain>
          <BrowseCardTitle to={to} title={challenge.title} />
          {creator && (
            <p className="browse-card-secondary">
              <Link to={profilePath(creator)}>{creator.name}</Link>
            </p>
          )}
          <p className="browse-card-description">{challenge.summary}</p>
        </BrowseCardMain>
        <BrowseCardAside>
          <strong className="browse-card-price">{price}</strong>
          <BrowseFacts facts={[["Type", "Challenge"]]} />
          <div className="browse-card-actions">
            <BrowseLink className="text-link" to={to}>
              View challenge
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          </div>
        </BrowseCardAside>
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
