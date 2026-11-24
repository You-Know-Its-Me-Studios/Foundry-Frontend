import { CaretDown } from "@phosphor-icons/react";
import {
  fileReady,
  inspectionPending,
  inspectionFailed,
  inspectionThreat,
  inspectionNeedsReview,
  fileInspectionLabel,
  fileInspectionMessage
} from "../domain/file-inspection";
import { useApp } from "../app/state";
import { useEffect, useId, useRef, useState } from "react";
import { courseFileUrl, courseServices } from "../services/courses";
import { ErrorBox, Field, Modal } from "../components/ui";
import type { CourseData, CourseFile } from "../domain/courses";
import { fileSize } from "../uploads/UploadManager";
import "./course-files-authoring.css";

import {
  bodyUsesFile,
  removeBodyFile,
  fileName,
  materialError,
  useMaterialUploads,
  type PersistMaterials
} from "./CourseMaterialSupport";
import { CourseOwnedFilePicker } from "./CourseMaterialPicker";
export type CourseUploadContext = {
  courseId: string;
  refresh: () => Promise<void>;
  setBusy: (key: string, value: boolean) => void;
};
function AddCourseFiles({
  disabled,
  upload,
  existing
}: {
  disabled: boolean;
  upload: () => void;
  existing: () => void;
}) {
  const [open, setOpen] = useState(false),
    id = useId(),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="course-files-add" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="button subtle course-files-add-trigger"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
      >
        Add Files <CaretDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div id={id} className="course-files-add-options">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              upload();
            }}
          >
            Upload From Device
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              existing();
            }}
          >
            Attach Existing Upload
          </button>
        </div>
      )}
    </div>
  );
}
export function CourseFiles({
  courseId,
  data,
  change,
  persist,
  files,
  refresh,
  onBusy,
  onSelectLesson,
  error,
  fieldError
}: {
  courseId: string;
  data: CourseData;
  change: (update: (data: CourseData) => CourseData) => void;
  persist: PersistMaterials;
  files: CourseFile[];
  refresh: () => Promise<void>;
  onBusy: (value: boolean) => void;
  onSelectLesson?: (id: string) => void;
  error?: string;
  fieldError?: (path: string) => string | undefined;
}) {
  const account = useApp(),
    scope = `${account.application}:${account.data.session.profileId}:${courseId}`;
  const upload = useMaterialUploads({
    courseId,
    field: "downloadIds",
    refresh,
    persist,
    role: "download"
  });
  const [picker, setPicker] = useState(false),
    [pickerBusy, setPickerBusy] = useState(false),
    [remove, setRemove] = useState<{ id: string; lessonId?: string }>(),
    [failure, setFailure] = useState<Error>(),
    [pending, setPending] = useState(false),
    [notice, setNotice] = useState(""),
    [dragging, setDragging] = useState(false);
  const errorId = useId(),
    locked = useRef(false),
    records = new Map(
      [...upload.jobs.flatMap(job => (job.result ? [job.result as CourseFile] : [])), ...files].map(
        file => [file.id, file]
      )
    );
  const [retrying, setRetrying] = useState<string>(),
    [fileFailures, setFileFailures] = useState<Record<string, Error>>({}),
    inspection = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    setRetrying(undefined);
    setFileFailures({});
    return () => inspection.current?.abort();
  }, [scope]);
  async function inspect(file: CourseFile, retry: boolean) {
    if (inspection.current && !inspection.current.signal.aborted) return;
    const control = new AbortController(),
      options = { application: account.application, signal: control.signal };
    inspection.current = control;
    setRetrying(file.id);
    setFileFailures(current => {
      const next = { ...current };
      delete next[file.id];
      return next;
    });
    try {
      let result = retry
        ? await courseServices.retryInspection(file.id, options)
        : await courseServices.fileStatus(file.id, options);
      await refresh();
      const deadline = Date.now() + 5 * 60 * 1000;
      while (inspectionPending(result)) {
        if (control.signal.aborted) return;
        if (Date.now() >= deadline)
          throw new Error(
            "Inspection is still running. Your file is kept; check its status again shortly."
          );
        await new Promise<void>((resolve, reject) => {
          const abort = () => {
            clearTimeout(timer);
            reject(new DOMException("File selection changed.", "AbortError"));
          };
          const timer = setTimeout(() => {
            control.signal.removeEventListener("abort", abort);
            resolve();
          }, 1500);
          control.signal.addEventListener("abort", abort, { once: true });
        });
        result = await courseServices.fileStatus(file.id, options);
      }
      await refresh();
      if (!fileReady(result)) throw new Error(fileInspectionMessage(result));
    } catch (cause) {
      if (!control.signal.aborted)
        setFileFailures(current => ({ ...current, [file.id]: materialError(cause) }));
    } finally {
      if (!control.signal.aborted) setRetrying(undefined);
      control.abort();
    }
  }
  const update = async (work: (data: CourseData) => CourseData, message: string) => {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setFailure(undefined);
    setNotice("");
    try {
      await persist(work);
      setNotice(message);
      setRemove(undefined);
    } catch (cause) {
      setFailure(materialError(cause));
    } finally {
      locked.current = false;
      setPending(false);
    }
  };
  useEffect(() => {
    onBusy(upload.pending || pending || pickerBusy || !!retrying);
    return () => onBusy(false);
  }, [upload.pending, pending, pickerBusy, retrying, onBusy]);
  const uses = (id: string) => data.lessons.filter(lesson => bodyUsesFile(lesson.body, id));
  const dropDisabled = pending || upload.pending || pickerBusy || !!retrying;
  return (
    <section
      className={`course-files course-material-library${dragging ? " is-dragging" : ""}`}
      aria-label="Course Files"
      data-course-path="materialIds"
      onDragOver={event => {
        if (!dropDisabled && event.dataTransfer.types.includes("Files")) {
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
        if (!dropDisabled && event.dataTransfer.files.length)
          upload.open("download", Array.from(event.dataTransfer.files));
      }}
    >
      <div className="course-files-heading">
        <h2>Course Files</h2>
        <AddCourseFiles
          disabled={pending || upload.pending || pickerBusy || !!retrying}
          upload={() => upload.open()}
          existing={() => setPicker(true)}
        />
      </div>
      <p className="course-files-helper">Reusable lesson materials and course downloads.</p>
      {data.materialIds.length ? (
        <ul className="course-file-list">
          {data.materialIds.map((id, index) => {
            const file = records.get(id),
              lessons = uses(id),
              name = file ? fileName(data, file) : data.downloadNames[id] || "Unavailable File";
            const materialPath = `materialIds.${index}`,
              downloadIndex = data.downloadIds.indexOf(id),
              downloadPath = downloadIndex >= 0 ? `downloadIds.${downloadIndex}` : undefined,
              namePath = `downloadNames.${id}`;
            const materialIssue = fieldError?.(materialPath),
              downloadIssue = downloadPath ? fieldError?.(downloadPath) : undefined,
              nameIssue = fieldError?.(namePath),
              invalid = !!(materialIssue || downloadIssue || nameIssue);
            const state =
              retrying === id
                ? "Inspecting"
                : upload.attachmentLabel(id) ||
                  (file && fileReady(file)
                    ? "Ready"
                    : file
                      ? fileInspectionLabel(file)
                      : "Unavailable");
            const activeJob = upload.jobs.some(
              job => !job.consumed && (job.result as CourseFile | undefined)?.id === id
            );
            return (
              <li
                key={id}
                data-course-path={materialPath}
                tabIndex={-1}
                className={invalid ? "is-invalid" : undefined}
                aria-describedby={materialIssue ? `${errorId}-${index}` : undefined}
              >
                <div className="course-file-heading">
                  <strong>{name}</strong>
                  <span className={`course-file-state${state === "Ready" ? " is-ready" : ""}`}>
                    {state}
                  </span>
                </div>
                {file && (
                  <>
                    <small className="course-file-original">Original: {file.name}</small>
                    <small className="course-file-metadata">
                      {file.mime.split("/").at(-1)?.replace(/^x-/, "").toUpperCase()} ·{" "}
                      {fileSize(file.size)}
                    </small>
                  </>
                )}
                {materialIssue && (
                  <p id={`${errorId}-${index}`} className="field-error" role="alert">
                    {materialIssue}
                  </p>
                )}
                {fileFailures[id] && (
                  <p className="field-error" role="alert">
                    {fileFailures[id].message}
                  </p>
                )}
                {file &&
                  !activeJob &&
                  !inspectionThreat(file) &&
                  !inspectionNeedsReview(file) &&
                  !["rejected", "deleted"].includes(file.state) &&
                  (inspectionFailed(file) || inspectionPending(file)) && (
                    <button
                      type="button"
                      className="text-link course-file-recovery"
                      disabled={!!retrying || pending}
                      onClick={() => void inspect(file, inspectionFailed(file))}
                    >
                      {retrying === id ? "Inspecting..." : inspectionFailed(file) ? (
                        "Retry Inspection"
                      ) : (
                        "Check File Status"
                      )}
                    </button>
                  )}
                <div className="course-file-name" data-course-path={namePath}>
                  <Field label="Display Name" labelHidden error={nameIssue}>
                    <input
                      value={data.downloadNames[id] || ""}
                      placeholder={file?.name || "File name"}
                      maxLength={200}
                      disabled={pending}
                      aria-label={`Display Name for ${name}`}
                      onChange={event => {
                        const name = event.target.value;
                        change(current => ({
                          ...current,
                          downloadNames: { ...current.downloadNames, [id]: name }
                        }));
                      }}
                    />
                  </Field>
                  <button
                    type="button"
                    className="text-link"
                    disabled={pending}
                    aria-label={`Save Display Name for ${name}`}
                    onClick={() => void update(current => current, "File name saved.")}
                  >
                    Save Name
                  </button>
                </div>
                <div
                  className={
                    downloadIssue ? "course-file-download is-invalid" : "course-file-download"
                  }
                  data-course-path={downloadPath}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={downloadIndex >= 0}
                      disabled={pending}
                      aria-invalid={!!downloadIssue || undefined}
                      aria-describedby={downloadIssue ? `${errorId}-download-${index}` : undefined}
                      onChange={event => {
                        const checked = event.target.checked;
                        void update(
                          current => ({
                            ...current,
                            downloadIds: checked
                              ? [...new Set([...current.downloadIds, id])]
                              : current.downloadIds.filter(value => value !== id)
                          }),
                          checked
                            ? "Course download enabled."
                            : "Course-wide download removed; lesson uses are unchanged."
                        );
                      }}
                    />
                    Include in Course Downloads
                  </label>
                  {downloadIssue && (
                    <p id={`${errorId}-download-${index}`} className="field-error" role="alert">
                      {downloadIssue}
                    </p>
                  )}
                </div>
                <div className="course-file-uses">
                  <span className="course-file-uses-label">Used in</span>
                  {downloadIndex >= 0 && <span>Course Downloads</span>}
                  {lessons.map(lesson => (
                    <div key={lesson.id}>
                      {onSelectLesson ? (
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => onSelectLesson(lesson.id)}
                        >
                          {lesson.title || "Untitled Lesson"}
                        </button>
                      ) : (
                        <span>{lesson.title || "Untitled Lesson"}</span>
                      )}
                      <button
                        type="button"
                        className="text-link"
                        disabled={pending}
                        aria-label={`Remove ${name} From ${lesson.title || "Untitled Lesson"}`}
                        onClick={() => {
                          setFailure(undefined);
                          setRemove({ id, lessonId: lesson.id });
                        }}
                      >
                        Remove From Lesson
                      </button>
                    </div>
                  ))}
                  {!lessons.length && downloadIndex < 0 && (
                    <span className="muted">Not yet placed in a lesson.</span>
                  )}
                  {!!file?.publishedUsage?.length && (
                    <p className="small muted">
                      Published uses:{" "}
                      {[...new Set(file.publishedUsage.map(usage => usage.label))].join(", ")}
                    </p>
                  )}
                </div>
                <div className="course-file-actions">
                  {file && fileReady(file) && (
                    <a
                      href={courseFileUrl(courseId, id, undefined, true)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open File
                    </a>
                  )}
                  <button
                    type="button"
                    className="text-link"
                    disabled={pending}
                    onClick={() => {
                      setFailure(undefined);
                      setRemove({ id });
                    }}
                  >
                    Remove From Course
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="course-files-empty muted">No course files attached yet.</p>
      )}
      {upload.status}
      <ErrorBox error={!remove ? failure : undefined} />
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {notice && (
        <p className="course-files-notice" role="status">
          {notice}
        </p>
      )}
      {picker && (
        <CourseOwnedFilePicker
          courseId={courseId}
          kind="download"
          refresh={refresh}
          persist={persist}
          onBusy={setPickerBusy}
          onChoose={() => {
            setNotice("File attached and ready.");
            setPicker(false);
          }}
          onClose={() => setPicker(false)}
        />
      )}
      {remove && (
        <Modal
          title={remove.lessonId ? "Remove From Lesson" : "Remove From Course"}
          dismissible={!pending}
          onClose={() => {
            if (!pending) setRemove(undefined);
          }}
        >
          <p>
            {remove.lessonId ? (
              <>
                Remove this file from{" "}
                <strong>
                  {data.lessons.find(lesson => lesson.id === remove.lessonId)?.title ||
                    "this lesson"}
                </strong>
                ? Other lesson uses and course downloads stay intact.
              </>
            ) : (
              <>
                Remove this file from the course library, course downloads and{" "}
                {uses(remove.id).length} lesson{uses(remove.id).length === 1 ? "" : "s"} in this
                draft?
              </>
            )}
          </p>
          <p>
            The uploaded file and existing published versions are preserved. Listing artwork is
            unchanged.
          </p>
          <ErrorBox error={failure} />
          <div className="actions end">
            <button
              type="button"
              className="button subtle"
              autoFocus
              disabled={pending}
              onClick={() => setRemove(undefined)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              disabled={pending}
              onClick={() =>
                void update(
                  current => ({
                    ...current,
                    ...(remove.lessonId
                      ? {}
                      : {
                          materialIds: current.materialIds.filter(id => id !== remove.id),
                          downloadIds: current.downloadIds.filter(id => id !== remove.id),
                          downloadNames: Object.fromEntries(
                            Object.entries(current.downloadNames).filter(([id]) => id !== remove.id)
                          )
                        }),
                    lessons: current.lessons.map(lesson =>
                      !remove.lessonId || lesson.id === remove.lessonId
                        ? { ...lesson, body: removeBodyFile(lesson.body, remove.id) }
                        : lesson
                    )
                  }),
                  remove.lessonId
                    ? "File removed from the lesson."
                    : "File removed from this course draft."
                )
              }
            >
              {pending ? "Removing..." : remove.lessonId ? (
                "Remove From Lesson"
              ) : (
                "Remove From Course"
              )}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
export { CourseMaterialPicker } from "./CourseMaterialPicker";
export { CourseMediaPicker, CourseFileChoice } from "./CourseMediaPickers";
