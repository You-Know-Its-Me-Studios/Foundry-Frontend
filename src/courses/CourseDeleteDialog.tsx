import { useEffect, useRef, useState } from "react";
import { ErrorBox, Modal } from "../components/ui";
import { courseServices } from "../services/courses";
import { InlineLoader } from "../components/loading/Loaders";

export function CourseDeleteDialog({
  courseId,
  title,
  onClose,
  onDeleted
}: {
  courseId: string;
  title: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [managed, setManaged] = useState<Awaited<ReturnType<typeof courseServices.manage>>>();
  const [error, setError] = useState<Error>(),
    [pending, setPending] = useState(false),
    [deleteAssociatedFiles, setDeleteAssociatedFiles] = useState(true),
    [retry, setRetry] = useState(0);
  const busy = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    setError(undefined);
    void courseServices.manage(courseId).then(
      value => {
        if (alive.current) setManaged(value);
      },
      value => {
        if (alive.current)
          setError(
            value instanceof Error ? value : new Error("Course deletion is unavailable. Try again.")
          );
      }
    );
    return () => {
      alive.current = false;
    };
  }, [courseId, retry]);
  async function remove() {
    if (busy.current || !managed?.deletion.canDelete) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    try {
      await courseServices.action(courseId, managed.course.revision, "delete", deleteAssociatedFiles);
      onDeleted();
    } catch (value) {
      if (alive.current)
        setError(
          value instanceof Error ? value : new Error("The course could not be deleted. Try again.")
        );
    } finally {
      busy.current = false;
      if (alive.current) setPending(false);
    }
  }
  return (
    <Modal title="Delete Course" onClose={onClose} dismissible={!pending}>
      <p>
        Permanently delete <strong>{title}</strong>, its drafts, and published versions? This cannot
        be undone.
      </p>
      {!managed && !error && <InlineLoader label="Checking course deletion…" />}
      {managed && !managed.deletion.canDelete && (
        <p className="notice" role="status">
          {managed.deletion.reason ||
            "This course can't be deleted because it has enrollment or purchase history."}
        </p>
      )}
      {managed?.deletion.canDelete && (
        <fieldset className="stack-sm" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px", margin: "4px 0 8px" }}>
          <legend style={{ fontWeight: 600, fontSize: 14, padding: "0 4px" }}>
            Do you want to delete the associated files as well?
          </legend>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
            <input
              type="radio"
              name="delete-course-files"
              checked={deleteAssociatedFiles}
              disabled={pending}
              onChange={() => setDeleteAssociatedFiles(true)}
            />
            <span>
              <strong>Yes:</strong> Permanently delete files uploaded to this course.
            </span>
          </label>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
            <input
              type="radio"
              name="delete-course-files"
              checked={!deleteAssociatedFiles}
              disabled={pending}
              onChange={() => setDeleteAssociatedFiles(false)}
            />
            <span>
              <strong>No:</strong> Keep uploaded files in My Files.
            </span>
          </label>
        </fieldset>
      )}
      <ErrorBox error={error} />
      <div className="actions end">
        <button
          type="button"
          className="button subtle"
          autoFocus
          disabled={pending}
          onClick={onClose}
        >
          Cancel
        </button>
        {error && (
          <button
            type="button"
            className="button subtle"
            disabled={pending}
            onClick={() => {
              setManaged(undefined);
              setRetry(value => value + 1);
            }}
          >
            Check Again
          </button>
        )}
        <button
          type="button"
          className="button danger"
          disabled={pending || !managed?.deletion.canDelete}
          onClick={() => void remove()}
        >
          {pending
            ? "Deleting…"
            : deleteAssociatedFiles
              ? "Delete Course & Files"
              : "Delete Course (Keep Files)"}
        </button>
      </div>
    </Modal>
  );
}
