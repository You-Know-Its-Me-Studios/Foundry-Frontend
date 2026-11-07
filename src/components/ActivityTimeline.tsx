import { Link } from "./ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { DateLabel } from "./ui";
export interface ActivityEntry {
  id: string;
  at: string;
  title: string;
  body: string;
  label: string;
  href?: string;
}
export function chronologicalActivity(entries: ActivityEntry[]) {
  return [...entries].sort(
    (a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id),
  );
}
export function ActivityTimeline({ entries }: { entries: ActivityEntry[] }) {
  return (
    <ol className="activity-timeline">
      {chronologicalActivity(entries).map((entry) => (
        <li key={entry.id}>
          <div className="timeline-date">
            <DateLabel value={entry.at} />
          </div>
          <article>
            <p className="eyebrow">{entry.label}</p>
            <h3>
              {entry.href ? (
                <Link to={entry.href}>{entry.title}</Link>
              ) : (
                entry.title
              )}
            </h3>
            <p className="preserve-lines">{entry.body}</p>
            {entry.href && (
              <Link className="text-link" to={entry.href}>
                View {entry.label}
                <ArrowRight size={16} />
              </Link>
            )}
          </article>
        </li>
      ))}
    </ol>
  );
}
