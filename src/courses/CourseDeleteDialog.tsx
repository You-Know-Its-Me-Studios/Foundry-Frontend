import { useEffect, useRef, useState } from "react";
import { ErrorBox, Modal, Pending } from "../components/ui";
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
      await courseServices.action(courseId, managed.course.revision, "delete");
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
        Permanently delete <strong>{title}</strong>, its drafts, published versions and files stored
        for this course? Original files copied from My Files are preserved. This cannot be undone.
      </p>
      {!managed && !error && <Pending label="Checking course deletion…" />}
      {managed && !managed.deletion.canDelete && (
        <p className="notice" role="status">
          {managed.deletion.reason ||
            "This course cannot be deleted because its learner or purchase history must be retained."}
        </p>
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
          {pending ? <InlineLoader label="Deleting…" /> : "Permanently Delete Course"}
        </button>
      </div>
    </Modal>
  );
}
