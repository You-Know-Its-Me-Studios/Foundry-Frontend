import { useEffectEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Trash } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { courseFileUrl } from "../services/courses";
import { CourseFileChoice, type CourseUploadContext } from "./CourseFiles";
import type { CourseFile } from "../domain/courses";
import { fileReady } from "../domain/file-inspection";
import { ErrorBox } from "../components/ui";
import { LISTING_IMAGE_LIMIT, uploadBatchPosition } from "../components/ListingImages";
import { useUploadPicker, useUploads, uploadFiles } from "../uploads/hooks";
import { uploadStatusLabel, uploadManager, type UploadEntry } from "../uploads/manager";
import { useCourseUpload } from "./useCourseUpload";
import "./course-page-editor.css";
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
  const batches = useRef(new Map<string, Map<number, string>>()),
    openPicker = useUploadPicker(),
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
  const [activeImage, setActiveImage] = useState<string>(),
    [showExisting, setShowExisting] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    attempted.current.clear();
    batches.current.clear();
    setStates({});
    setMessage("");
    setFailedExisting(undefined);
    setActiveImage(undefined);
    setShowExisting(false);
  }, [identity]);
  const commit = (next: string[]) => {
    current.current = next;
    change.current(next);
  };
  const add = (id: string, index = 0, batchId: string = crypto.randomUUID()) => {
    if (current.current.includes(id)) return current.current;
    if (current.current.length >= LISTING_IMAGE_LIMIT)
      throw new Error(
        "This course already has 10 images. Remove an image, then retry the attachment. The upload is kept."
      );
    const batch = batches.current.get(batchId) || new Map<number, string>();
    batch.set(index, id);
    batches.current.set(batchId, batch);
    const next = [...current.current];
    next.splice(uploadBatchPosition(next, batch, index), 0, id);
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
          const next = add(file.id, job.destination.selectionIndex, job.destination.batchId);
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
  const outstanding = jobs.filter(
    job =>
      !job.consumed &&
      ["Queued", "Uploading", "Processing", "Uploaded"].includes(job.status) &&
      !current.current.includes((job.result as CourseFile | undefined)?.id || "")
  ).length;
  const capacity = useRef(0);
  capacity.current = Math.max(0, LISTING_IMAGE_LIMIT - ids.length - outstanding);
  const choose = (selected: File[]) => {
    if (selected.length > capacity.current) {
      const reason = `Choose at most ${capacity.current} more images. Wait for pending images to finish or remove an image.`;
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
  const move = (index: number, direction: number) => {
    const next = [...current.current];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    commit(next);
  };
  const selectedId = activeImage && ids.includes(activeImage) ? activeImage : ids[0],
    selectedIndex = selectedId ? ids.indexOf(selectedId) : -1;
  const openImages = () =>
    openPicker({
      destination: "Course Listing Images",
      accept: ".png,.jpg,.jpeg,.webp,.gif",
      hint: `Select up to ${capacity.current} images. The first image is the thumbnail. Images are inspected and saved to this listing.`,
      choose
    });
  return (
    <section
      data-course-path="imageIds"
      className={`course-page-artwork${error ? " is-invalid" : ""}`}
      aria-label="Thumbnail and listing images"
    >
      <div data-course-path="thumbnailId" className="course-page-thumbnail">
        <div className="course-page-artwork-label">
          <span>
            {selectedIndex > 0 ? (
              `Listing Image ${selectedIndex + 1}`
            ) : (
              <>
                Thumbnail{" "}
                <span className="required" aria-hidden="true">
                  *
                </span>
              </>
            )}
          </span>
          <small>{ids.length} / 10</small>
        </div>
        {selectedId ? (
          <ResponsiveMedia
            className="course-page-thumbnail-image"
            src={courseFileUrl(upload.courseId, selectedId, undefined, true)}
            alt={
              selectedIndex === 0
                ? "Course Thumbnail Preview"
                : `Listing Image ${selectedIndex + 1} Preview`
            }
          />
        ) : (
          <button
            type="button"
            className="course-page-thumbnail-empty"
            disabled={busy || !capacity.current}
            onClick={openImages}
          >
            Upload Thumbnail
          </button>
        )}
        <div className="course-page-image-actions">
          <button
            type="button"
            className="button subtle"
            disabled={busy || !capacity.current}
            onClick={openImages}
          >
            Add Images
          </button>
          <button
            type="button"
            className="text-link"
            disabled={busy || !capacity.current}
            onClick={() => setShowExisting(current => !current)}
          >
            Attach Uploaded Image
          </button>
        </div>
      </div>
      {ids.length > 0 && (
        <>
          <ol className="course-page-image-strip">
            {ids.map((id, index) => (
              <li key={id} data-course-path={`imageIds.${index}`}>
                <button
                  type="button"
                  aria-label={index ? `Select Listing Image ${index + 1}` : "Select Thumbnail"}
                  aria-pressed={selectedId === id}
                  onClick={() => setActiveImage(id)}
                >
                  <ResponsiveMedia
                    src={courseFileUrl(upload.courseId, id, undefined, true)}
                    alt=""
                    retryable={false}
                  />
                  <span>{index + 1}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="course-page-image-tools">
            <span>{selectedIndex === 0 ? "Thumbnail" : `Image ${selectedIndex + 1}`}</span>
            {selectedIndex > 0 && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => {
                  if (selectedId)
                    commit([selectedId, ...current.current.filter(value => value !== selectedId)]);
                }}
              >
                Make Thumbnail
              </button>
            )}
            <div className="course-page-image-order">
              <button
                type="button"
                className="icon-button"
                aria-label={`Move Image ${selectedIndex + 1} Earlier`}
                disabled={busy || selectedIndex <= 0}
                onClick={() => move(selectedIndex, -1)}
              >
                <ArrowLeft size={16} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Move Image ${selectedIndex + 1} Later`}
                disabled={busy || selectedIndex < 0 || selectedIndex === ids.length - 1}
                onClick={() => move(selectedIndex, 1)}
              >
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove Image ${selectedIndex + 1} From Listing`}
                disabled={busy || !selectedId}
                onClick={() => commit(current.current.filter(value => value !== selectedId))}
              >
                <Trash size={16} />
              </button>
            </div>
          </div>
        </>
      )}
      {showExisting && (
        <fieldset className="course-page-existing-image" disabled={!capacity.current || busy}>
          <CourseFileChoice
            label="Uploaded Image"
            path="imageIds.existing"
            value={[]}
            accept="image"
            files={files.filter(file => !ids.includes(file.id))}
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
      {ids.length >= LISTING_IMAGE_LIMIT && (
        <p className="hint" role="status">
          10-image limit reached.
        </p>
      )}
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
