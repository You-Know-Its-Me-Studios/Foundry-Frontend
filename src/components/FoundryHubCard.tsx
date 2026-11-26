import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { Users } from "@/components/icons";
import { mergeView, useRelatedData } from "../app/data";
import { useApp } from "../app/state";
import type { Crew } from "../domain/expansion";
import { Badge, DateLabel, ProjectMedia } from "./ui";
import { recordPath, label } from "./ExpansionUI";
import { projectCoverMediaId } from "../domain/project-media";
import "./foundry-hub.css";

export function FoundryHubCard({ hub, editable = false }: { hub: Crew; editable?: boolean }) {
  const { data } = useApp();
  const location = useLocation();
  const related = useRelatedData(
    { projectIds: hub.projectIds.slice(0, 20).join(",") },
    hub.projectIds.length > 0
  );
  const view = mergeView(data, related.data);
  const project = view.projects.find(
    project =>
      hub.projectIds.includes(project.id) && (projectCoverMediaId(project) || project.cover)
  );
  const href = recordPath("crews", hub.id);
  return (
    <article className="foundry-hub-card card-clickable">
      <Link to={href} className="foundry-hub-media" tabIndex={-1} aria-hidden="true">
        {project ? (
          <ProjectMedia project={project} retryable={false} />
        ) : (
          <Users size={56} weight="light" />
        )}
      </Link>
      <div className="foundry-hub-identity">
        <span className="foundry-hub-initials" aria-hidden="true">
          {hub.title
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word[0])
            .join("")}
        </span>
        <div>
          <div className="foundry-hub-title">
            <h2>
              <Link to={href} className="card-link">
                {hub.title}
              </Link>
            </h2>
            {hub.demo && <Badge>Sample</Badge>}
            <Badge tone={hub.state === "published" ? "active" : "neutral"}>
              {label(hub.state)}
            </Badge>
          </div>
          <p>{hub.summary}</p>
        </div>
      </div>
      <div className="foundry-hub-actions">
        <span>
          Updated <DateLabel value={hub.updatedAt} />
        </span>
        <div className="actions">
          <Link className="button subtle" to={href}>
            Open
          </Link>
          {editable && (
            <Link
              className="button subtle"
              to={`/workspace/editor/crews/${hub.id}?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
            >
              Edit
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
