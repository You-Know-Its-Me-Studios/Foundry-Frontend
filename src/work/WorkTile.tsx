import { workStage } from "./labels";
import { Link } from "react-router-dom";
import type { WorkCard } from "./api";
export function WorkTile({ work }: { work: WorkCard }) {
  return (
    <article className="work-tile">
      <div className="work-tile-art" aria-hidden="true">
        <span>{work.categories[0]?.replaceAll("-", " ") || "Work"}</span>
        <strong>{work.name.slice(0, 2).toUpperCase()}</strong>
        <span>
          {work.version ? `Version ${work.version.number}` : "Creator's work"}
        </span>
      </div>
      <div className="work-tile-copy">
        <p className="work-eyebrow">
          {work.demo ? "Demonstration · " : ""}
          {workStage(work.stage)}
        </p>
        <h2>
          <Link to={`/work/${work.id}`}>{work.name}</Link>
        </h2>
        <p>{work.tagline}</p>
        <p className="work-byline">
          By <Link to={`/people/${work.creator.id}`}>{work.creator.name}</Link>
        </p>
        {work.request ? (
          <Link
            className="work-question"
            to={`/work/${work.id}?version=${work.request.versionId}&request=${work.request.id}#feedback`}
          >
            {work.request.focus} <span aria-hidden="true">→</span>
          </Link>
        ) : (
          work.version?.changes && (
            <p className="work-change">Latest change: {work.version.changes}</p>
          )
        )}
      </div>
    </article>
  );
}
