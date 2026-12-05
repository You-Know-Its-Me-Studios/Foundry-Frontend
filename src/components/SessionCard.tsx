import { listingImageIds } from "./ListingImages";
import { Link } from "./ApplicationNavigation";
import { BrowseLink } from "./BrowseReturn";
import { ArrowRight, CalendarBlank } from "@/components/icons";
import type { MemberSession, LearningSession } from "../domain/expansion";
import { label, dollars, recordPath } from "./ExpansionUI";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { Badge, useViewerTimeZone } from "./ui";
import { useApp } from "../app/state";
import { ChallengeCard } from "./ChallengeCard";
import { profilePath } from "../domain/profile-path";
import "../courses/foundry-learning.css";
export function SessionCard(props: {
  session: LearningSession;
  compact?: boolean;
  browse?: boolean;
  /** One of the first listings on screen: its image loads at once. */
  priority?: boolean;
}) {
  return props.session.kind === "challenge" ? (
    <ChallengeCard
      challenge={props.session}
      compact={props.compact}
      browse={props.browse}
      priority={props.priority}
    />
  ) : (
    <TimedSessionCard {...props} session={props.session} />
  );
}
function TimedSessionCard({
  session,
  compact = false,
  browse = false,
  priority = false
}: {
  session: MemberSession;
  compact?: boolean;
  browse?: boolean;
  priority?: boolean;
}) {
  const { data } = useApp();
  const timeZone = useViewerTimeZone();
  const date = new Date(session.startsAt),
    hasDate = Number.isFinite(date.getTime());
  const creator = data.profiles.find(profile => profile.id === session.ownerId);
  if (browse) {
    const to = recordPath("sessions", session.id),
      mediaId = listingImageIds(session)[0];
    return (
      <article className="learning-row">
        <BrowseLink className="learning-row-media" to={to} tabIndex={-1} aria-hidden="true">
          {mediaId ? (
            <ResponsiveMedia
              mediaId={mediaId}
              media={session.images?.find(image => image.id === mediaId)}
              alt=""
              loading={priority ? "eager" : "lazy"}
              imageWidth={384}
              sizes="(max-width: 759px) 96px, 172px"
              retryable={false}
            />
          ) : hasDate ? (
            <time className="learning-row-date" dateTime={session.startsAt}>
              <strong>{date.toLocaleDateString("en-US", { day: "numeric", timeZone })}</strong>
              <span>
                {date.toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                  timeZone
                })}
              </span>
            </time>
          ) : (
            <CalendarBlank size={32} weight="thin" />
          )}
        </BrowseLink>
        <div className="learning-row-main">
          <ul className="learning-pills" aria-label="Session details">
            <li>{label(session.kind)}</li>
            {session.demo && <li data-tone="demo">Demo</li>}
          </ul>
          <h2 className="learning-row-title">
            <BrowseLink to={to}>{session.title}</BrowseLink>
          </h2>
          {session.summary && <p className="learning-row-summary">{session.summary}</p>}
          {creator && (
            <p className="learning-byline">
              by <Link to={profilePath(creator)}>{creator.name}</Link>
            </p>
          )}
        </div>
        <div className="learning-row-aside">
          <dl className="learning-row-facts">
            <div>
              <dt>Price</dt>
              <dd>{session.price.amount ? dollars(session.price.amount) : "Free"}</dd>
            </div>
            {hasDate && (
              <div>
                <dt>When</dt>
                <dd>
                  {date.toLocaleString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZoneName: "short",
                    timeZone
                  })}
                </dd>
              </div>
            )}
          </dl>
          <div className="learning-row-actions">
            <BrowseLink className="text-link" to={to}>
              View session
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className={`session-card ${compact ? "compact" : ""}`}>
      {hasDate ? (
        <time className="session-date" dateTime={session.startsAt}>
          <strong>{date.toLocaleDateString("en-US", { day: "numeric", timeZone })}</strong>
          <span>{date.toLocaleDateString("en-US", { month: "short", timeZone })}</span>
          <span className="sr-only">{date.toLocaleDateString("en-US", { year: "numeric", timeZone })}</span>
        </time>
      ) : (
        <CalendarBlank size={28} aria-hidden="true" />
      )}
      <div className="session-card-content">
        <div className="tags">
          <span>{label(session.kind)}</span>
          <span>{session.price.amount ? dollars(session.price.amount) : "Free"}</span>
          {session.demo && <Badge>Sample</Badge>}
        </div>
        <h3>
          <Link to={recordPath("sessions", session.id)}>{session.title}</Link>
        </h3>
        {!compact && <p>{session.summary}</p>}
        {hasDate && (
          <p className="session-time">
            {date.toLocaleString("en-US", {
              weekday: "short",
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
              timeZone
            })}
          </p>
        )}
        <Link className="text-link" to={recordPath("sessions", session.id)}>
          View Session
          <ArrowRight size={17} />
        </Link>
      </div>
    </article>
  );
}
