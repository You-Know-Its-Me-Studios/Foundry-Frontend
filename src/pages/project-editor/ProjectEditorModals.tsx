import type React from "react";
import type { useBlocker } from "react-router-dom";
import { ArrowRight, ArrowUpRight, X } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { LoadingIcon } from "../../components/loading/Loaders";
import { ErrorBox, Modal, ProjectMedia } from "../../components/ui";
import { weeklySummary } from "../../domain/collaboration";
import type { Project, Role as ProjectRole } from "../../domain/models";
import { alloyPath } from "../../domain/origins";
import { compensationLabel } from "../../domain/validation";
import type { PublishedNotice } from "./helpers";

export function PublishedNextStepsBar({
  notice,
  onDismiss
}: {
  notice: PublishedNotice;
  onDismiss: () => void;
}) {
  return (
    <section className="next-step-bar" role="status" aria-label="Project published next steps">
      <div className="next-step-bar-head">
        <div className="next-step-bar-copy">
          <span className="next-step-bar-eyebrow">Published</span>
          <h2 className="next-step-bar-title">
            {notice.recruiting
              ? "Your project is live and recruiting"
              : "Your project showcase is live"}
          </h2>
          <p className="next-step-bar-body">
            Launch a linked Team Hub in Alloy for team rooms, Kanban, and Workbench, or share on
            Pulse.
          </p>
        </div>
        <button
          type="button"
          className="next-step-bar-dismiss"
          aria-label="Dismiss next steps"
          onClick={onDismiss}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="next-step-bar-actions">
        <Link
          className="button small"
          to={alloyPath(
            `/alloy/communities/new?projectId=${encodeURIComponent(notice.id)}&name=${encodeURIComponent(notice.name)}`
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          Launch Team Hub
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <Link
          className="button subtle small"
          to={alloyPath("/alloy/pulse")}
          target="_blank"
          rel="noopener noreferrer"
        >
          Share on Pulse
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <Link className="button subtle small" to={`/projects/${notice.id}`}>
          View Project Page
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export function ReloadProjectModal({
  error,
  pending,
  onClose,
  onReload
}: {
  error: React.ComponentProps<typeof ErrorBox>["error"];
  pending: boolean;
  onClose: () => void;
  onReload: () => void;
}) {
  return (
    <Modal title="Reload the Saved Project?" onClose={onClose}>
      <p>This replaces your unsaved project and role edits with the last saved version.</p>
      <ErrorBox error={error} />
      <div className="actions">
        <button className="button subtle" type="button" disabled={pending} onClick={onClose}>
          Keep My Edits
        </button>
        <button className="button" type="button" disabled={pending} onClick={onReload}>
          Reload Saved Project
        </button>
      </div>
    </Modal>
  );
}

export function ApplicantPreviewModal({
  model,
  recruiting,
  modeledRoles,
  published,
  taskPending,
  publishing,
  missing,
  onClose,
  onPublish
}: {
  model: Project;
  recruiting: boolean;
  modeledRoles: ProjectRole[];
  published: boolean;
  taskPending: boolean;
  publishing: boolean;
  missing: string[];
  onClose: () => void;
  onPublish: () => void;
}) {
  return (
    <Modal title="Applicant Preview" onClose={onClose}>
      <div className="project-draft-preview">
        <p className="info-box" role="status">
          Private preview (only visible to you). This is what applicants will see.
        </p>
        <ProjectMedia project={model} />
        <h2>{model.name || "Untitled Project"}</h2>
        <p className="lede">{model.tagline}</p>
        <p className="preserve-lines">{model.overview}</p>
        {recruiting && (
          <>
            <h3>Next Milestone</h3>
            <p className="preserve-lines">{model.nextMilestone}</p>
          </>
        )}
        <h3>Applicant-Inspectable Evidence</h3>
        {model.evidence.filter(item => item.kind !== "cover").length === 0 ? (
          <p className="small muted">
            No optional work samples added yet. You can add a technical note, demo clip, or public
            link if you want applicants to inspect more.
          </p>
        ) : (
          <ul>
            {model.evidence
              .filter(item => item.kind !== "cover")
              .map(item => (
                <li key={item.id}>
                  <strong>{item.title || "Untitled evidence"}</strong>
                  {item.visibility !== "public" ? (
                    <p className="small">
                      Team-only. Set this to public or pick another item for applicants to see.
                    </p>
                  ) : item.url ? (
                    <p className="small">
                      Public link:{" "}
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.url}
                      </a>
                    </p>
                  ) : item.description ? (
                    <p className="small preserve-lines">{item.description}</p>
                  ) : (
                    <p className="small muted">Public media attachment</p>
                  )}
                </li>
              ))}
          </ul>
        )}
        {recruiting &&
          modeledRoles
            .filter(role => role.status === "open")
            .map(role => (
              <section key={role.id}>
                <h3>{role.title || "Untitled Role"}</h3>
                <p>{role.description}</p>
                <p className="small muted">
                  Commitment: {weeklySummary(role.terms) || "Flexible"} · Compensation:{" "}
                  {compensationLabel(role.compensation) || "Not specified"}
                </p>
              </section>
            ))}
        <div className="actions">
          <button type="button" className="button subtle" onClick={onClose}>
            Keep Private
          </button>
          {!published && (
            <button
              type="button"
              className="button"
              disabled={taskPending || publishing || missing.length > 0}
              onClick={() => {
                onClose();
                onPublish();
              }}
            >
              {publishing ? (
                <>
                  <LoadingIcon size={16} />
                  Publishing…
                </>
              ) : missing.length > 0 ? (
                "Review for Publication"
              ) : (
                "Publish Now"
              )}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function UnsavedChangesModal({ blocker }: { blocker: ReturnType<typeof useBlocker> }) {
  if (blocker.state !== "blocked") return null;
  return (
    <Modal title="Leave with Unsaved Changes?" onClose={() => blocker.reset?.()}>
      <p className="muted">Your latest edits have not been saved.</p>
      <div className="actions end">
        <button className="button subtle" onClick={() => blocker.reset?.()}>
          Keep Editing
        </button>
        <button className="button danger" onClick={() => blocker.proceed?.()}>
          Leave Without Saving
        </button>
      </div>
    </Modal>
  );
}
