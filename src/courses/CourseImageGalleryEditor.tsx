import { useEffectEvent, useEffect, useRef, useState } from "react";
import { useApp } from "../app/state";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { courseFileUrl } from "../services/courses";
import { CourseFileChoice, type CourseUploadContext } from "./CourseFiles";
import type { CourseFile } from "../domain/courses";
import { fileReady } from "../domain/file-inspection";
import { ErrorBox } from "../components/ui";
import { useUploadPicker, useUploads, uploadFiles } from "../uploads/hooks";
import { uploadStatusLabel, uploadManager, type UploadEntry } from "../uploads/manager";
import { useCourseUpload } from "./useCourseUpload";
import "./course-page-editor.css";
/** The course's single 16:10 cover. A new upload or file choice replaces the current cover. */
export function CourseImageGalleryEditor({
  ids,
  onChange,
  persist,
  files,
  error,
  ...upload
}: CourseUploadContext & {
  ids: string[];
  onChange: (ids: string[]) => void;
  persist: (ids: string[]) => Promise<void>;
  files: CourseFile[];
  error?: string;
}) {
  const { application, data } = useApp(),
    destination = `course:${upload.courseId}:imageIds`,
    identity = `${application}:${data.session.profileId}:${destination}`;
  const current = useRef(ids);
  current.current = ids;
  const change = useRef(onChange),
    save = useRef(persist);
  change.current = onChange;
  save.current = persist;
  const openPicker = useUploadPicker(),
    filesUpload = useCourseUpload(upload.courseId, upload.refresh, "imageIds");
  useUploads();
  const jobs = uploadManager.forDestination(application, data.session.profileId, destination);
  const attempted = useRef(new Set<string>()),
    queue = useRef(Promise.resolve()),
    alive = useRef(true),
    scope = useRef(identity);
  scope.current = identity;
  const [failedExisting, setFailedExisting] = useState<string>(),
    [message, setMessage] = useState(""),
    [states, setStates] = useState<Record<string, { pending?: boolean; error?: string }>>({}),
    [selecting, setSelecting] = useState(false);
  const [showExisting, setShowExisting] = useState(false),
    [dragging, setDragging] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    attempted.current.clear();
    setStates({});
    setMessage("");
    setFailedExisting(undefined);
    setShowExisting(false);
  }, [identity]);
  const commit = (next: string[]) => {
    current.current = next;
    change.current(next);
  };
  const add = (id: string) => {
    const next = [id];
    commit(next);
    return next;
  };
  const attach = (job: UploadEntry) => {
    const file = job.result as CourseFile | undefined;
    if (!file || !fileReady(file) || attempted.current.has(job.id)) return;
    attempted.current.add(job.id);
    const expected = identity;
    setStates(previous => ({ ...previous, [job.id]: { pending: true } }));
    queue.current = queue.current
      .catch(() => undefined)
      .then(async () => {
        if (!alive.current || scope.current !== expected) return;
        try {
          if (!file.mime.startsWith("image/")) throw new Error("Choose a supported listing image.");
          const next = add(file.id);
          await save.current(next);
          if (!alive.current || scope.current !== expected) return;
          uploadManager.acknowledge(job.id);
          setStates(previous => ({ ...previous, [job.id]: {} }));
        } catch (cause) {
          if (alive.current && scope.current === expected)
            setStates(previous => ({
              ...previous,
              [job.id]: {
                error:
                  cause instanceof Error
                    ? cause.message
                    : "The image could not be attached. Retry without uploading it again."
              }
            }));
        }
      });
  };
  const completedJobs = jobs.map(job => `${job.id}:${job.status}:${job.consumed}`).join("|");
  const attachCompleted = useEffectEvent(() => {
    jobs
      .filter(job => job.status === "Uploaded" && !job.consumed)
      .sort((a, b) => a.sequence - b.sequence)
      .forEach(attach);
  });
  useEffect(() => {
    attachCompleted();
  }, [completedJobs, identity]);
  const attaching = Object.values(states).some(state => state.pending),
    busy = filesUpload.pending || attaching || selecting;
  const setUploadBusy = upload.setBusy;
  useEffect(() => {
    setUploadBusy("imageIds", busy);
    return () => setUploadBusy("imageIds", false);
  }, [setUploadBusy, busy]);
  const statusJobs = jobs.filter(job => !job.consumed);
  const choose = (selected: File[]) => {
    if (selected.length > 1) {
      const reason = "Choose one cover image.";
      setMessage(reason);
      throw new Error(reason);
    }
    const batchId = crypto.randomUUID();
    setMessage("");
    return uploadFiles(selected, (file, index) =>
      filesUpload.upload(file, "imageIds", { id: batchId, index })
    );
  };
  const existing = async (id?: string) => {
    if (!id || busy) return;
    setSelecting(true);
    setMessage("");
    try {
      const next = add(id);
      await persist(next);
      setFailedExisting(undefined);
    } catch (cause) {
      setFailedExisting(id);
      setMessage(
        cause instanceof Error
          ? cause.message
          : "The image could not be attached. Retry without uploading it again."
      );
    } finally {
      setSelecting(false);
    }
  };
  const cover = ids[0];
  const openImages = (initialFiles?: File[]) =>
    openPicker({
      destination: "Course Cover",
      accept: ".png,.jpg,.jpeg,.webp",
      hint: "One image. Recommended: 1280 × 800 px (16:10). PNG, JPEG, or WebP up to 10 MB.",
      ...(initialFiles?.length ? { initialFiles } : {}),
      choose
    });
  return (
    <section
      data-course-path="imageIds"
      className={`course-page-artwork${error ? " is-invalid" : ""}`}
      aria-label="Course cover"
      onDragOver={event => {
        if (!busy && event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (!busy && event.dataTransfer.files.length)
          openImages(Array.from(event.dataTransfer.files));
      }}
    >
      <div data-course-path="thumbnailId" className="course-page-thumbnail">
        <div className="course-page-artwork-label">
          <span>
            Course Cover (16:10){" "}
            <span className="required" aria-hidden="true">
              *
            </span>
          </span>
        </div>
        {cover ? (
          <ResponsiveMedia
            className="course-page-thumbnail-image"
            src={courseFileUrl(upload.courseId, cover, undefined, true)}
            alt="Course Cover Preview"
          />
        ) : (
          <button
            type="button"
            className={`course-page-thumbnail-empty${dragging ? " is-dragging" : ""}`}
            disabled={busy}
            onClick={() => openImages()}
          >
            {dragging ? "Drop Cover Image to Upload" : "Drag & Drop Cover or Click to Upload"}
          </button>
        )}
        <div className="course-page-image-actions">
          <button type="button" className="button subtle" disabled={busy} onClick={() => openImages()}>
            Upload Cover
          </button>
          <button
            type="button"
            className="text-link"
            disabled={busy}
            onClick={() => setShowExisting(current => !current)}
          >
            From My Files
          </button>
          {cover && (
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() => commit([])}
            >
              Remove
            </button>
          )}
        </div>
        <p className="small muted">
          Recommended: 1280 × 800 px (16:10). PNG, JPEG, or WebP up to 10 MB.
        </p>
      </div>
      {showExisting && (
        <fieldset className="course-page-existing-image" disabled={busy}>
          <CourseFileChoice
            label="Uploaded Image"
            path="imageIds.existing"
            value={[]}
            accept="image"
            files={files.filter(file => file.id !== cover)}
            change={value => void existing(value[0])}
          />
        </fieldset>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {statusJobs.length > 0 && (
        <ul className="course-file-status">
          {statusJobs.map(job => (
            <li key={job.id}>
              <strong>{job.name}</strong>
              <span role="status">
                {states[job.id]?.pending
                  ? "Attaching"
                  : states[job.id]?.error
                    ? "Attachment Failed"
                    : job.status === "Processing"
                      ? "Inspecting"
                      : job.status === "Uploaded"
                        ? "Attaching"
                        : uploadStatusLabel(job.status)}
              </span>
              {states[job.id]?.error && (
                <>
                  <span role="alert">{states[job.id].error}</span>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      attempted.current.delete(job.id);
                      attach(job);
                    }}
                  >
                    Retry Attachment
                  </button>
                </>
              )}
              {job.error && <span role="alert">{job.error}</span>}
              {["Failed", "Inspection Failed", "Cancelled"].includes(job.status) && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => uploadManager.retry(job.id)}
                >
                  Retry {job.result ? "Inspection" : "Upload"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {filesUpload.pending && (
        <button type="button" className="text-link" onClick={() => void filesUpload.cancel()}>
          Cancel Uploads
        </button>
      )}
      <ErrorBox error={filesUpload.error} />
      {message && <p role="alert">{message}</p>}
      {failedExisting && (
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() => void existing(failedExisting)}
        >
          Retry Attachment
        </button>
      )}
    </section>
  );
}
