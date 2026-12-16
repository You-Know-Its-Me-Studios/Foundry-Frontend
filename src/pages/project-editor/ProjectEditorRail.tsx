import { Check, Clock } from "@/components/icons";
import { AssetActionRail } from "../../components/AssetActionRail";
import { canDeleteDraft, DeleteProjectDraft } from "../../components/DeleteProjectDraft";
import { LoadingIcon } from "../../components/loading/Loaders";
import { Badge, ProjectMedia } from "../../components/ui";
import type { Project, ProjectInput } from "../../domain/models";
import { projectListingImageIds } from "../../domain/project-media";
import type { ReadinessItem } from "./helpers";

interface ProjectEditorRailProps {
  input: ProjectInput;
  model: Project;
  saved?: Project;
  savedId?: string;
  published: boolean;
  dirty: boolean;
  recruiting: boolean;
  openRoleCount: number;
  linkCount: number;
  stageLabel: string;
  categoryLabel?: string;
  missing: string[];
  readiness: ReadinessItem[];
  taskPending: boolean;
  publishing: boolean;
  onPublish: () => void;
  onOpenPreview: () => void;
  onDraftDeleted: () => void;
}

export function ProjectEditorRail({
  input,
  model,
  saved,
  savedId,
  published,
  dirty,
  recruiting,
  openRoleCount,
  linkCount,
  stageLabel,
  categoryLabel,
  missing,
  readiness,
  taskPending,
  publishing,
  onPublish,
  onOpenPreview,
  onDraftDeleted
}: ProjectEditorRailProps) {
  return (
    <AssetActionRail
      eyebrow="Project"
      ariaLabel="Project summary and actions"
      status={
        <Badge tone={published ? "active" : "warning"}>
          {published ? "Live" : "Private Draft"}
        </Badge>
      }
      statusNote={
        <span className="project-save-state" role="status">
          {dirty ? "Unsaved changes" : savedId ? "All changes saved" : "New draft"}
        </span>
      }
      summary={[
        { label: "Stage", value: stageLabel },
        { label: "Category", value: categoryLabel || "Not set" },
        {
          label: "Mode",
          value: recruiting
            ? `Recruiting · ${openRoleCount} ${openRoleCount === 1 ? "role" : "roles"}`
            : "Showcase"
        },
        {
          label: "Media",
          value: `${projectListingImageIds(input).length} images · ${linkCount} links`
        }
      ]}
      readiness={
        <div>
          <p className="asset-rail-readiness-title" data-ready={!missing.length}>
            {missing.length ? (
              <Clock size={14} weight="bold" aria-hidden="true" />
            ) : (
              <Check size={14} weight="bold" aria-hidden="true" />
            )}
            {missing.length
              ? `${missing.length} ${missing.length === 1 ? "item" : "items"} left`
              : `Ready to publish ${recruiting ? "and recruit" : "showcase"}`}
          </p>
          {recruiting && (
            <ul className="asset-rail-checklist" aria-label="Recruiting Readiness">
              {readiness.map(item => (
                <li key={item.label} data-complete={item.complete}>
                  {item.complete ? (
                    <Check size={14} weight="bold" aria-hidden="true" />
                  ) : (
                    <Clock size={14} weight="bold" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                  <span className="sr-only">
                    {item.complete ? ", complete" : ", not complete"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {missing.length > 0 && (
            <p className="small muted" style={{ margin: "8px 0 0" }}>
              Missing: {missing.slice(0, 3).join("; ")}
              {missing.length > 3 && `; and ${missing.length - 3} more`}
            </p>
          )}
        </div>
      }
      actions={
        <>
          {!published && (
            <button
              type="button"
              className="button"
              disabled={taskPending || publishing || missing.length > 0}
              onClick={onPublish}
            >
              {publishing ? (
                <>
                  <LoadingIcon size={16} />
                  Publishing…
                </>
              ) : recruiting ? (
                "Publish & Open Recruiting"
              ) : (
                "Publish Showcase"
              )}
            </button>
          )}
          <button
            form="foundry-project-editor"
            className={published ? "button" : "button subtle"}
            disabled={taskPending || publishing}
          >
            {taskPending && !publishing && <LoadingIcon size={16} />}
            {taskPending && !publishing ? "Saving…" : published ? "Save Changes" : "Keep Private"}
          </button>
          <button className="button subtle" type="button" onClick={onOpenPreview}>
            Preview as an Applicant
          </button>
        </>
      }
      footerActions={
        saved && canDeleteDraft(saved) ? (
          <DeleteProjectDraft project={saved} onDeleted={onDraftDeleted} />
        ) : undefined
      }
      below={
        <section className="asset-rail-card project-preview-drawer">
          <h3 className="asset-rail-eyebrow">Live Card Preview</h3>
          <article className="browse-card project-card-preview">
            <ProjectMedia project={model} retryable={false} />
            <h3>{input.name || "Your Project Name"}</h3>
            <p className="browse-card-description">
              {input.tagline || "Your one-sentence pitch appears here."}
            </p>
            <p className="browse-card-footer">
              {[
                stageLabel,
                categoryLabel,
                recruiting && openRoleCount
                  ? `${openRoleCount} Open ${openRoleCount === 1 ? "Role" : "Roles"}`
                  : "Not Recruiting"
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </article>
        </section>
      }
    />
  );
}
