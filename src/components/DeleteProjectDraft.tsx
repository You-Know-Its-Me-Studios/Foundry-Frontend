import { useState } from "react";
import { useApp } from "../app/state";
import { Confirm } from "./ui";
import type { Project } from "../domain/models";

/** Only an unpublished private draft can be deleted; published projects are archived. The
 * server also refuses a draft that others have joined or applied to. */
export const canDeleteDraft = (project: Pick<Project, "status" | "visibility">) =>
  project.status === "draft" && project.visibility === "private";

export function DeleteProjectDraft({
  project,
  onDeleted
}: {
  project: Pick<Project, "id" | "name" | "status" | "visibility">;
  onDeleted?: () => void;
}) {
  const { services, refresh } = useApp();
  const [open, setOpen] = useState(false);
  if (!canDeleteDraft(project)) return null;
  return (
    <>
      <button
        type="button"
        className="button subtle project-delete-draft"
        onClick={() => setOpen(true)}
      >
        Delete Draft
      </button>
      {open && (
        <Confirm
          title="Delete This Draft?"
          body={`“${project.name || "Untitled Project"}” and its draft roles will be permanently deleted. This can’t be undone.`}
          confirmLabel="Delete Draft"
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await services.projects.deleteDraft(project.id);
            await refresh();
            onDeleted?.();
          }}
        />
      )}
    </>
  );
}
