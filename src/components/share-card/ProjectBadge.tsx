import { useState } from "react";
import { useExpansion } from "../../app/expansion";
import { request } from "../../services/api";
import { previewApiUrl } from "../../services/connection";
import { ErrorBox, Field, Modal } from "../ui";
import styles from "./ProjectBadge.module.css";

type Share =
  | { availability: "unpublished" | "not-recruiting" | "sample" }
  | {
      availability: "public";
      projectUrl: string;
      progress: { complete: number; total: number };
      badge: { image: string; width: number; height: number; markdown: string; html: string };
    };
const reasons = {
  unpublished: "Publish the project with public visibility to share its badge.",
  "not-recruiting":
    "The badge appears while the project is recruiting publicly. Open a role to share it.",
  sample: "Sample projects do not have a badge."
} as const;

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState<"copied" | "failed">();
  return (
    <div className="form-stack">
      <Field label={label}>
        <textarea readOnly rows={3} value={value} onFocus={event => event.currentTarget.select()} />
      </Field>
      <button
        type="button"
        className="button subtle"
        onClick={() =>
          void navigator.clipboard.writeText(value).then(
            () => setCopied("copied"),
            () => setCopied("failed")
          )
        }
      >
        {copied === "copied" ? "Copied" : `Copy ${label}`}
      </button>
      {copied === "failed" && (
        <p className="small muted">Copying is unavailable here. Select the text instead.</p>
      )}
    </div>
  );
}

function BadgeDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const share = useExpansion(`project-share:${projectId}`, () =>
    request<Share>(`/member-tools/projects/${encodeURIComponent(projectId)}/share`)
  );
  const data = share.data;
  return (
    <Modal title="Progress Badge" onClose={onClose} portal>
      <div className="form-stack">
        <ErrorBox error={share.error} />
        {data?.availability === "public" ? (
          <>
            <p className="small muted">
              A live image of this project&apos;s milestones and open roles for a GitHub README, an
              itch.io page or a website. It updates as the project changes.
            </p>
            {/* The embed code keeps the public address; only this preview follows the dev site. */}
            <img
              src={previewApiUrl(data.badge.image)}
              width={data.badge.width}
              height={data.badge.height}
              alt="Project progress and open roles on Foundry"
              className={styles.preview}
            />
            <CopyField label="Markdown" value={data.badge.markdown} />
            <CopyField label="HTML" value={data.badge.html} />
          </>
        ) : data ? (
          <p>{reasons[data.availability]}</p>
        ) : null}
      </div>
    </Modal>
  );
}

/** Project owner: the embeddable "Progress and Open Roles" badge. */
export function ProjectBadgeButton({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-link" onClick={() => setOpen(true)}>
        Get Progress Badge
      </button>
      {open && <BadgeDialog projectId={projectId} onClose={() => setOpen(false)} />}
    </>
  );
}
