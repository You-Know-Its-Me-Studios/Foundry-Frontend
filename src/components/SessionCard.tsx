import { Link } from "react-router-dom";
import { ArrowRight, CalendarBlank } from "@phosphor-icons/react";
import type { MemberSession } from "../domain/expansion";
import { label, dollars, recordPath } from "./ExpansionUI";
import { Badge } from "./ui";
export function SessionCard({
  session,
  compact = false,
}: {
  session: MemberSession;
  compact?: boolean;
}) {
  const date = new Date(session.startsAt),
    hasDate = Number.isFinite(date.getTime());
  return (
    <article className={`session-card ${compact ? "compact" : ""}`}>
      {hasDate ? (
        <time className="session-date" dateTime={session.startsAt}>
          <strong>
            {date.toLocaleDateString("en-US", { day: "numeric" })}
          </strong>
          <span>{date.toLocaleDateString("en-US", { month: "short" })}</span>
          <span className="sr-only">{date.getFullYear()}</span>
        </time>
      ) : (
        <CalendarBlank size={28} aria-hidden="true" />
      )}
      <div className="session-card-content">
        <div className="tags">
          <span>{label(session.kind)}</span>
          <span>
            {session.price.amount ? dollars(session.price.amount) : "Free"}
          </span>
          {session.demo && <Badge>Demo</Badge>}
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
            })}
          </p>
        )}
        <Link className="text-link" to={recordPath("sessions", session.id)}>
          {session.kind === "challenge" ? "View Challenge" : "View Session"}
          <ArrowRight size={17} />
        </Link>
      </div>
    </article>
  );
}
