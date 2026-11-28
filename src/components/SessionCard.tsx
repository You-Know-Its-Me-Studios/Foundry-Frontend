import { listingImageIds } from "./ListingImages";
import { Link } from "./ApplicationNavigation";
import { BrowseLink } from "./BrowseReturn";
import { ArrowRight, CalendarBlank } from "@/components/icons";
import type { MemberSession, LearningSession } from "../domain/expansion";
import { label, dollars, recordPath } from "./ExpansionUI";
import { Badge, useViewerTimeZone } from "./ui";
import { useApp } from "../app/state";
import { BrowseCardAside, BrowseCardMain, BrowseCardTitle, BrowseFacts, BrowseMedia } from "./browse/BrowseCard";
import { ChallengeCard } from "./ChallengeCard";
import { profilePath } from "../domain/profile-path";
export function SessionCard(props: {
  session: LearningSession;
  compact?: boolean;
  browse?: boolean;
}) {
  return props.session.kind === "challenge" ? (
    <ChallengeCard challenge={props.session} compact={props.compact} browse={props.browse} />
  ) : (
    <TimedSessionCard {...props} session={props.session} />
  );
}
function TimedSessionCard({
  session,
  compact = false,
  browse = false
}: {
  session: MemberSession;
  compact?: boolean;
  browse?: boolean;
}) {
  const { data } = useApp();
  const timeZone = useViewerTimeZone();
  const date = new Date(session.startsAt),
    hasDate = Number.isFinite(date.getTime());
  const creator = data.profiles.find(profile => profile.id === session.ownerId);
  if (browse)
    return (
      <article className="browse-card">
        <BrowseMedia
          to={recordPath("sessions", session.id)}
          kind="session"
          mediaId={listingImageIds(session)[0]}
          media={session.images?.find(image => image.id === listingImageIds(session)[0])}
          alt={hasDate ? date.toLocaleDateString("en-US", { dateStyle: "long", timeZone }) : ""}
          fallback={
            hasDate ? (
              <time className="browse-session-date" dateTime={session.startsAt}>
                <strong>{date.toLocaleDateString("en-US", { day: "numeric", timeZone })}</strong>
                <span>
                  {date.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                    timeZone
                  })}
                </span>
              </time>
            ) : (
              <CalendarBlank size={42} weight="thin" />
            )
          }
          badge={session.demo ? "Demo" : undefined}
        />
        <BrowseCardMain>
          <BrowseCardTitle to={recordPath("sessions", session.id)} title={session.title} />
          {creator && (
            <p className="browse-card-secondary">
              <Link to={profilePath(creator)}>{creator.name}</Link>
            </p>
          )}
          <p className="browse-card-description">{session.summary}</p>
        </BrowseCardMain>
        <BrowseCardAside>
          <strong className="browse-card-price">
            {session.price.amount ? dollars(session.price.amount) : "Free"}
          </strong>
          <BrowseFacts
            facts={[
              ["Type", label(session.kind)],
              hasDate && [
                "When",
                date.toLocaleString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                  timeZone
                })
              ]
            ]}
          />
          <div className="browse-card-actions">
            <BrowseLink className="text-link" to={recordPath("sessions", session.id)}>
              View session
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          </div>
        </BrowseCardAside>
      </article>
    );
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
