import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { Link } from "../components/ApplicationNavigation";
import {
  fileReady,
  inspectionPending,
  inspectionBlocked,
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
import type { CourseData, CourseDocument, CourseFile } from "../domain/courses";
import { uploadStatusLabel, uploadManager, type UploadEntry } from "../uploads/manager";
import { useUploadPicker, useUploads, uploadFiles } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";
import { ExistingFilePicker } from "../files/MyFiles";
import type { FileRow } from "../files/api";
import { fileSize } from "../uploads/UploadManager";
import { uploadBatchPosition } from "../components/ListingImages";
import { InlineLoader } from "../components/loading/Loaders";
import "./course-files-authoring.css";

export type CourseUploadContext = {
  courseId: string;
  refresh: () => Promise<void>;
  setBusy: (key: string, value: boolean) => void;
};
type PersistMaterials = (update: (data: CourseData) => CourseData) => Promise<void>;
type MaterialRole = "material" | "download";
type MaterialKind = "image" | "video" | "audio" | "download";
const fileName = (data: CourseData | undefined, file: CourseFile) =>
  data ? data.downloadNames[file.id]?.trim() || file.name : file.displayName || file.name;
const includeMaterial = (data: CourseData, id: string, role: MaterialRole): CourseData => ({
  ...data,
  materialIds: data.materialIds.includes(id) ? data.materialIds : [...data.materialIds, id],
  downloadIds:
    role === "download" && !data.downloadIds.includes(id)
      ? [...data.downloadIds, id]
      : data.downloadIds
});
type CourseNodes = NonNullable<CourseDocument["content"]>;
function bodyUsesFile(body: CourseDocument, id: string): boolean {
  const visit = (node: CourseNodes[number]): boolean =>
    (node.type === "courseMedia" && node.attrs?.mediaId === id) || !!node.content?.some(visit);
  return (body.content || []).some(visit);
}
function removeBodyFile(body: CourseDocument, id: string): CourseDocument {
  const visit = (nodes: CourseNodes): CourseNodes =>
    nodes
      .filter(node => !(node.type === "courseMedia" && node.attrs?.mediaId === id))
      .map(node => {
        if (!node.content) return node;
        const content = visit(node.content);
        return {
          ...node,
          content:
            content.length ||
            !["listItem", "blockquote", "tableCell", "tableHeader"].includes(node.type || "")
              ? content
              : [{ type: "paragraph" }]
        };
      });
  const content = visit(body.content || []);
  return { ...body, content: content.length ? content : [{ type: "paragraph" }] };
}
function materialError(cause: unknown) {
  return cause instanceof Error
    ? cause
    : new Error("The file could not be attached. Your upload is kept; retry the attachment.");
}
function useMaterialUploads({
  courseId,
  field,
  refresh,
  persist,
  role
}: {
  courseId: string;
  field: string;
  refresh: () => Promise<void>;
  persist: PersistMaterials;
  role: MaterialRole;
}) {
  const { application, data } = useApp(),
    scope = `${application}:${data.session.profileId}:${courseId}:${field}`;
  useUploads();
  const jobs = uploadManager.forDestination(
    application,
    data.session.profileId,
    `course:${courseId}:${field}`
  );
  const upload = useCourseUpload(courseId, refresh, field),
    picker = useUploadPicker();
  const [attachments, setAttachments] = useState<
    Record<string, { pending?: boolean; error?: Error; ready?: boolean }>
  >({});
  const [batch, setBatch] = useState<{ id: string; count: number; submitted: boolean }>();
  const attempted = useRef(new Set<string>()),
    readySelections = useRef(new Map<string, { batchId?: string; index: number; id: string }>()),
    queue = useRef(Promise.resolve()),
    alive = useRef(true),
    currentScope = useRef(scope),
    save = useRef(persist);
  currentScope.current = scope;
  save.current = persist;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    attempted.current.clear();
    readySelections.current.clear();
    setAttachments({});
    setBatch(undefined);
  }, [scope]);
  const attach = (job: UploadEntry) => {
    const record = job.result as CourseFile | undefined;
    if (!record || !fileReady(record) || attempted.current.has(job.id)) return;
    attempted.current.add(job.id);
    const selectedScope = scope;
    setAttachments(current => ({ ...current, [job.id]: { pending: true } }));
    queue.current = queue.current
      .catch(() => undefined)
      .then(async () => {
        if (!alive.current || currentScope.current !== selectedScope) return;
        try {
          await save.current(data => {
            const next = includeMaterial(data, record.id, role);
            const batchId = job.destination.batchId;
            if (!batchId) return next;
            const peers = new Map(
              [...readySelections.current.values()]
                .filter(item => item.batchId === batchId)
                .map(item => [item.index, item.id] as const)
            );
            const ordered = (ids: string[]) => {
              const values = ids.filter(id => id !== record.id);
              values.splice(
                uploadBatchPosition(values, peers, job.destination.selectionIndex || 0),
                0,
                record.id
              );
              return values;
            };
            return {
              ...next,
              materialIds: data.materialIds.includes(record.id)
                ? next.materialIds
                : ordered(next.materialIds),
              downloadIds:
                role === "download" && !data.downloadIds.includes(record.id)
                  ? ordered(next.downloadIds)
                  : next.downloadIds
            };
          });
          if (!alive.current || currentScope.current !== selectedScope) return;
          readySelections.current.set(job.id, {
            batchId: job.destination.batchId,
            index: job.destination.selectionIndex || 0,
            id: record.id
          });
          uploadManager.acknowledge(job.id);
          setAttachments(current => ({ ...current, [job.id]: { ready: true } }));
        } catch (cause) {
          if (alive.current && currentScope.current === selectedScope)
            setAttachments(current => ({ ...current, [job.id]: { error: materialError(cause) } }));
        }
      });
  };
  useEffect(() => {
    jobs
      .filter(job => job.status === "Uploaded" && !job.consumed)
      .sort((a, b) => a.sequence - b.sequence)
      .forEach(attach);
  }, [jobs.map(job => `${job.id}:${job.status}:${job.consumed}`).join("|"), scope]);
  const pending =
    (!!batch && !batch.submitted) ||
    upload.pending ||
    Object.values(attachments).some(item => item.pending);
  const open = (kind: MaterialKind = "download") =>
    picker({
      destination: "Course Materials",
      accept:
        kind === "image"
          ? ".png,.jpg,.jpeg,.webp,.gif"
          : kind === "video"
            ? ".mp4,.webm"
            : kind === "audio"
              ? ".mp3,.wav,.ogg,.flac"
              : ".png,.jpg,.jpeg,.webp,.gif,.pdf,.zip,.txt,.md,.js,.ts,.py,.json,.csv,.yaml,.yml,.toml,.html,.css,.mp4,.webm,.mp3,.wav,.ogg,.flac",
      hint: "Each selected file is uploaded, inspected and then attached to this course. Existing uploads are retained if attachment fails.",
      choose: async files => {
        const id = crypto.randomUUID(),
          selectedScope = scope;
        setBatch({ id, count: files.length, submitted: false });
        try {
          await uploadFiles(files, (file, index) => upload.upload(file, field, { id, index }));
        } finally {
          if (alive.current && currentScope.current === selectedScope)
            setBatch(current => (current?.id === id ? { ...current, submitted: true } : current));
        }
      }
    });
  const readyIds = batch
    ? [...readySelections.current.values()]
        .filter(item => item.batchId === batch.id)
        .sort((a, b) => a.index - b.index)
        .map(item => item.id)
    : [];
  const statusJobs = jobs.filter(job => !job.consumed);
  const status = (
    <>
      {statusJobs.length > 0 && (
        <ul className="course-file-status">
          {statusJobs.map(job => {
            const attachment = attachments[job.id];
            const label = attachment?.pending
              ? "Attaching"
              : attachment?.error
                ? "Attachment Failed"
                : job.status === "Processing"
                  ? "Inspecting"
                  : job.status === "Uploaded"
                    ? "Attaching"
                    : uploadStatusLabel(job.status);
            return (
              <li key={job.id}>
                <strong>{job.name}</strong>
                <span role="status">
                  {label}
                  {job.status === "Uploading" && job.total
                    ? ` ${Math.round((job.loaded / job.total) * 100)}%`
                    : ""}
                </span>
                {attachment?.error ? (
                  <>
                    <span role="alert">{attachment.error.message}</span>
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
                ) : (
                  job.error && <span role="alert">{job.error}</span>
                )}
                {["Failed", "Inspection Failed", "Cancelled"].includes(job.status) && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => uploadManager.retry(job.id)}
                  >
                    Retry {job.result ? "Inspection" : "Upload"}
                  </button>
                )}
                {job.status === "Review Required" && <Link to="/help">Help &amp; Support</Link>}
              </li>
            );
          })}
        </ul>
      )}
      {upload.pending && (
        <button type="button" className="text-link" onClick={() => void upload.cancel()}>
          Cancel Uploads
        </button>
      )}
      <ErrorBox error={upload.error} />
    </>
  );
  return {
    open,
    pending,
    status,
    jobs,
    batch,
    readyIds,
    batchReady: !!batch?.submitted && readyIds.length === batch.count,
    clearBatch: () => setBatch(undefined),
    attachmentLabel: (id: string) => {
      const job = jobs.find(
          job => (job.result as CourseFile | undefined)?.id === id && !job.consumed
        ),
        state = job && attachments[job.id];
      return state?.error
        ? "Attachment Failed"
        : state?.pending || job?.status === "Uploaded"
          ? "Attaching"
          : undefined;
    }
  };
}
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
        className="button subtle"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
      >
        Add Files <span aria-hidden="true">⌄</span>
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
    [notice, setNotice] = useState("");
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
  return (
    <section
      className="course-files course-material-library"
      aria-label="Course Files"
      data-course-path="materialIds"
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
                      {retrying === id ? (
                        <InlineLoader label="Inspecting..." />
                      ) : inspectionFailed(file) ? (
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
              {pending ? (
                <InlineLoader label="Removing..." />
              ) : remove.lessonId ? (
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
export function CourseMaterialPicker({
  courseId,
  data,
  files,
  kind,
  refresh,
  persist,
  onChoose,
  onClose,
  onBusy
}: {
  courseId: string;
  data?: CourseData;
  files: CourseFile[];
  kind: MaterialKind;
  refresh: () => Promise<void>;
  persist: PersistMaterials;
  onChoose: (id: string | string[]) => void;
  onClose: () => void;
  onBusy?: (value: boolean) => void;
}) {
  const role = kind === "download" ? "download" : "material",
    upload = useMaterialUploads({
      courseId,
      field: `material-picker:${kind}`,
      refresh,
      persist,
      role
    });
  const [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    [deleting, setDeleting] = useState<CourseFile>(),
    [accountFiles, setAccountFiles] = useState(false),
    [importing, setImporting] = useState(false);
  const locked = useRef(false),
    rows = [
      ...new Map(
        [
          ...files,
          ...upload.jobs.flatMap(job =>
            job.result && !job.consumed ? [job.result as CourseFile] : []
          )
        ].map(file => [file.id, file])
      ).values()
    ].filter(
      file => file.state !== "deleted" && (kind === "download" || file.mime.startsWith(`${kind}/`))
    );
  const choose = async (file: CourseFile) => {
    if (locked.current || !fileReady(file)) return;
    locked.current = true;
    setPending(true);
    setError(undefined);
    try {
      await persist(current => includeMaterial(current, file.id, role));
      onChoose(file.id);
    } catch (cause) {
      setError(materialError(cause));
    } finally {
      locked.current = false;
      setPending(false);
    }
  };
  const busy = pending || upload.pending || importing;
  const chooseBatch = useRef(onChoose);
  chooseBatch.current = onChoose;
  useEffect(() => {
    if (upload.batchReady && !pending) {
      const ids = upload.readyIds;
      upload.clearBatch();
      chooseBatch.current(ids);
    }
  }, [upload.batchReady, upload.readyIds.join("|"), pending]);
  useEffect(() => {
    onBusy?.(busy);
    return () => onBusy?.(false);
  }, [busy, onBusy]);
  return (
    <Modal
      title={
        kind === "download"
          ? "Choose a Course File"
          : `Choose ${kind === "image" ? "an Image" : kind === "audio" ? "Audio" : "a Video"}`
      }
      onClose={() => {
        if (!busy) onClose();
      }}
      dismissible={!busy}
      wide
    >
      <p>
        Select a previously uploaded file, or upload a new one. Files are added to the course only
        after inspection and a confirmed save.
      </p>
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          disabled={busy}
          onClick={() => upload.open(kind)}
        >
          Upload File(s)
        </button>
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() => setAccountFiles(true)}
        >
          Choose From My Files
        </button>
      </div>
      {upload.status}
      <ErrorBox error={error} />
      {rows.length ? (
        <ul className="course-file-picker-list">
          {rows.map(file => (
            <li key={file.id}>
              <div>
                <strong>{fileName(data, file)}</strong>
                <small>Original file: {file.name}</small>
                {!fileReady(file) && <span>{fileInspectionLabel(file)}</span>}
              </div>
              <button
                type="button"
                className="button subtle"
                disabled={busy || !fileReady(file)}
                onClick={() => void choose(file)}
              >
                Use This File
              </button>
              {data &&
                !data.materialIds.includes(file.id) &&
                !data.imageIds?.includes(file.id) &&
                data?.thumbnailId !== file.id &&
                data?.introVideoId !== file.id &&
                !data?.lessons.some(lesson => bodyUsesFile(lesson.body, file.id)) &&
                !file.usage?.length &&
                !file.publishedUsage?.length && (
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    onClick={() => {
                      setError(undefined);
                      setDeleting(file);
                    }}
                  >
                    Delete Uploaded File
                  </button>
                )}
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching files uploaded to this course.</p>
      )}
      <div className="actions end">
        {upload.batch?.submitted && !busy && !upload.batchReady && upload.readyIds.length > 0 && (
          <button
            type="button"
            className="button"
            onClick={() => {
              const ids = upload.readyIds;
              upload.clearBatch();
              onChoose(ids);
            }}
          >
            Insert {upload.readyIds.length} Ready {upload.readyIds.length === 1 ? "File" : "Files"}
          </button>
        )}
        <button type="button" className="button subtle" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
      {deleting && (
        <Modal
          title="Delete Uploaded File"
          dismissible={!pending}
          onClose={() => {
            if (!pending) setDeleting(undefined);
          }}
        >
          <p>
            Permanently delete <strong>{deleting.name}</strong>? This deletes the stored file, not
            just an attachment. Files used by a saved draft or published version cannot be deleted.
          </p>
          <ErrorBox error={error} />
          <div className="actions end">
            <button
              type="button"
              className="button subtle"
              autoFocus
              disabled={pending}
              onClick={() => setDeleting(undefined)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              disabled={pending}
              onClick={() => {
                if (locked.current) return;
                locked.current = true;
                setPending(true);
                setError(undefined);
                void courseServices
                  .removeFile(deleting.id)
                  .then(async () => {
                    await refresh();
                    setDeleting(undefined);
                  })
                  .catch(cause => setError(materialError(cause)))
                  .finally(() => {
                    locked.current = false;
                    setPending(false);
                  });
              }}
            >
              {pending ? <InlineLoader label="Deleting..." /> : "Delete Uploaded File"}
            </button>
          </div>
        </Modal>
      )}
      {accountFiles && (
        <CourseOwnedFilePicker
          courseId={courseId}
          kind={kind}
          refresh={refresh}
          persist={persist}
          onChoose={id => {
            setAccountFiles(false);
            onChoose(id);
          }}
          onClose={() => setAccountFiles(false)}
          onBusy={setImporting}
        />
      )}
    </Modal>
  );
}
function CourseOwnedFilePicker({
  courseId,
  kind,
  refresh,
  persist,
  onChoose,
  onClose,
  onBusy
}: {
  courseId: string;
  kind: MaterialKind;
  refresh: () => Promise<void>;
  persist: PersistMaterials;
  onChoose: (id: string) => void;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const { application, data } = useApp(),
    identity = `${application}:${data.session.profileId}:${courseId}:${kind}`;
  const [pending, setPending] = useState(false),
    [phase, setPhase] = useState(""),
    [error, setError] = useState<Error>(),
    [record, setRecord] = useState<CourseFile>();
  const source = useRef<FileRow | undefined>(undefined),
    imported = useRef<CourseFile | undefined>(undefined),
    controller = useRef<AbortController | undefined>(undefined),
    scope = useRef(identity),
    alive = useRef(true);
  scope.current = identity;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    controller.current?.abort();
    source.current = undefined;
    imported.current = undefined;
    setRecord(undefined);
    setError(undefined);
    setPending(false);
    setPhase("");
  }, [identity]);
  useEffect(() => {
    onBusy(pending);
    return () => onBusy(false);
  }, [pending, onBusy]);
  async function select(row: FileRow, retryInspection = false) {
    if (row.source === "folder" || pending) return;
    controller.current?.abort();
    const control = new AbortController(),
      expected = identity;
    controller.current = control;
    const active = () => alive.current && scope.current === expected && !control.signal.aborted;
    const options = { application, signal: control.signal };
    setPending(true);
    setError(undefined);
    setPhase("Adding to course");
    try {
      let file =
        imported.current && source.current?.key === row.key
          ? imported.current
          : await courseServices.importFile(courseId, row.source, row.id, options);
      if (!active()) return;
      source.current = row;
      imported.current = file;
      setRecord(file);
      if (retryInspection) {
        file = { ...file, ...(await courseServices.retryInspection(file.id, options)) };
        imported.current = file;
        setRecord(file);
      }
      const deadline = Date.now() + 5 * 60 * 1000;
      while (inspectionPending(file)) {
        if (!active()) return;
        if (Date.now() >= deadline)
          throw new Error(
            "Inspection is still running. Your file is kept; choose Check File Status to continue waiting."
          );
        setPhase("Inspecting");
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
        file = { ...file, ...(await courseServices.fileStatus(file.id, options)) };
        imported.current = file;
        if (active()) setRecord(file);
      }
      if (!fileReady(file)) throw new Error(fileInspectionMessage(file));
      if (kind !== "download" && !file.mime.startsWith(`${kind}/`))
        throw new Error(`Choose a supported ${kind} file.`);
      if (!active()) return;
      setPhase("Attaching");
      await persist(current =>
        includeMaterial(current, file.id, kind === "download" ? "download" : "material")
      );
      if (!active()) return;
      await refresh();
      if (active()) onChoose(file.id);
    } catch (cause) {
      if (active()) setError(materialError(cause));
    } finally {
      if (active()) {
        setPending(false);
        setPhase("");
      }
    }
  }
  const retryable = !record || !inspectionBlocked(record) || inspectionFailed(record);
  return (
    <ExistingFilePicker
      source="all"
      accept={kind === "download" ? ["*"] : [`${kind}/*`]}
      busy={pending}
      close={onClose}
      choose={row => {
        source.current?.key !== row.key && (imported.current = undefined);
        source.current = row;
        void select(row);
      }}
      feedback={
        <>
          <p className="small muted">
            Choose a file you own. Files from elsewhere are copied into this course and inspected
            before attachment; the originals are preserved.
          </p>
          {phase && (
            <p role="status">
              {source.current?.name ? `${source.current.name}: ` : ""}
              {phase}...
            </p>
          )}
          <ErrorBox error={error} />
          {error && source.current && retryable && (
            <button
              type="button"
              className="button subtle"
              disabled={pending}
              onClick={() => void select(source.current!, !!record && inspectionFailed(record))}
            >
              {record && inspectionPending(record)
                ? "Check File Status"
                : record && inspectionFailed(record)
                  ? "Retry Inspection"
                  : "Retry Attachment"}
            </button>
          )}
        </>
      }
    />
  );
}
function UploadState({ upload }: { upload: ReturnType<typeof useCourseUpload> }) {
  return (
    <>
      {upload.pending && upload.progress === undefined && (
        <div className="actions">
          <InlineLoader status label="Inspecting files..." />
          <button type="button" className="text-link" onClick={() => void upload.cancel()}>
            Cancel Uploads
          </button>
        </div>
      )}
      {upload.progress !== undefined && (
        <div className="actions">
          <span role="status">
            {upload.progress === 100 ? "Finishing Upload…" : `Uploading ${upload.progress}%`}
          </span>
          <button type="button" className="button subtle" onClick={() => void upload.cancel()}>
            Cancel Upload
          </button>
        </div>
      )}
      <ErrorBox error={upload.error} />
      {upload.error && upload.retryable && (
        <button type="button" className="text-link" onClick={() => void upload.upload()}>
          Retry Upload
        </button>
      )}
    </>
  );
}
export function CourseMediaPicker({
  label,
  path,
  value,
  change,
  files,
  kind,
  error,
  courseId,
  refresh,
  setBusy
}: CourseUploadContext & {
  label: string;
  path: string;
  value?: string;
  change: (value?: string) => void;
  files: CourseFile[];
  kind: "image" | "video";
  error?: string;
}) {
  const { application, data } = useApp(),
    scopeKey = `${application}:${data.session.profileId}:${courseId}:${path}`;
  const openPicker = useUploadPicker(),
    upload = useCourseUpload(courseId, refresh, path),
    [validationError, setValidationError] = useState<Error>(),
    [local, setLocal] = useState<{ id: string; url: string }>();
  const [batchUploading, setBatchUploading] = useState(false),
    [batchError, setBatchError] = useState<Error>();
  const scope = useRef(scopeKey),
    alive = useRef(true);
  scope.current = scopeKey;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    setBatchUploading(false);
    setBatchError(undefined);
    setValidationError(undefined);
  }, [scopeKey]);
  const previousUrl = useRef<string | undefined>(undefined),
    applied = useRef<string | undefined>(undefined);
  const candidate =
    upload.completed &&
    (files.find(file => file.id === upload.completed!.record.id) || upload.completed.record);
  const validating = !!candidate && inspectionPending(candidate),
    busy = batchUploading || upload.progress !== undefined || validating;
  useEffect(() => {
    setBusy(path, busy);
    return () => setBusy(path, false);
  }, [setBusy, path, busy]);
  useEffect(
    () => () => {
      if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
    },
    []
  );
  useEffect(() => {
    if (!candidate || applied.current === candidate.id) return;
    if (inspectionBlocked(candidate)) {
      setValidationError(new Error(fileInspectionMessage(candidate)));
      return;
    }
    if (!fileReady(candidate)) return;
    if (!candidate.mime.startsWith(`${kind}/`)) {
      applied.current = candidate.id;
      setValidationError(
        new Error(
          kind === "video"
            ? "Choose a supported introductory video."
            : "Choose a supported thumbnail image."
        )
      );
      return;
    }
    applied.current = candidate.id;
    if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
    const url = URL.createObjectURL(upload.completed!.file);
    previousUrl.current = url;
    setLocal({ id: candidate.id, url });
    setValidationError(undefined);
    change(candidate.id);
    upload.finish();
  }, [candidate, change, kind, upload.completed]);
  const selected = files.find(file => file.id === value),
    source = value
      ? local?.id === value
        ? local.url
        : courseFileUrl(courseId, value, undefined, true)
      : undefined;
  const hint = `The first file becomes the ${kind === "image" ? "thumbnail" : "introductory video"}; additional files remain in Course Uploads until you attach them. ${kind === "video" ? "MP4 or WebM." : "PNG, JPEG, WebP, or GIF."}`;
  const choose = async (selectedFiles: File[]) => {
    const selectedScope = scope.current,
      current = () => alive.current && scope.current === selectedScope;
    setValidationError(undefined);
    setBatchError(undefined);
    setBatchUploading(true);
    try {
      await uploadFiles(selectedFiles, (file, index) =>
        upload.upload(file, index === 0 ? path : "files")
      );
    } catch (cause) {
      if (current())
        setBatchError(
          cause instanceof Error
            ? cause
            : new Error("Some files could not upload. Review the upload queue.")
        );
      throw cause;
    } finally {
      if (current()) {
        setBatchUploading(false);
        void refresh().catch(cause => {
          if (current())
            setBatchError(
              cause instanceof Error ? cause : new Error("Course Uploads could not be refreshed.")
            );
        });
      }
    }
  };
  return (
    <div className="course-media-picker" data-course-path={path}>
      <Field label={label} error={error} hint={hint}>
        <button
          type="button"
          className="button subtle"
          disabled={busy}
          onClick={() =>
            openPicker({
              destination: label,
              accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm",
              hint,
              choose
            })
          }
        >
          Upload File(s)
        </button>
      </Field>
      {source && (
        <div className="course-media-preview">
          {kind === "image" ? (
            <ResponsiveMedia src={source} alt="Course Thumbnail Preview" />
          ) : (
            <video
              src={source}
              crossOrigin={mediaCrossOrigin(source)}
              controls
              controlsList="nodownload"
              preload="metadata"
              aria-label="Introductory Video Preview"
            />
          )}
          {selected && <p className="small muted">{selected.name}</p>}
          <button
            className="text-link"
            type="button"
            disabled={busy}
            onClick={() => {
              change(undefined);
              setLocal(undefined);
              if (previousUrl.current) {
                URL.revokeObjectURL(previousUrl.current);
                previousUrl.current = undefined;
              }
            }}
          >
            Remove {kind === "image" ? "Thumbnail" : "Introductory Video"}
          </button>
        </div>
      )}
      <UploadState upload={upload} />
      {batchUploading && upload.progress === undefined && (
        <p role="status">Uploading additional files to Course Uploads…</p>
      )}
      {validating && (
        <div className="actions">
          <span role="status">Inspecting {candidate!.name}…</span>
          <button type="button" className="text-link" onClick={() => void upload.cancel()}>
            Cancel Upload
          </button>
        </div>
      )}
      <ErrorBox error={validationError} />
      <ErrorBox error={batchError} />
    </div>
  );
}
export function CourseFileChoice({
  label,
  value,
  change,
  files,
  multiple = false,
  accept,
  path,
  error,
  required = false
}: {
  label: string;
  value: string[];
  change: (value: string[]) => void;
  files: CourseFile[];
  multiple?: boolean;
  accept?: "image" | "video";
  path: string;
  error?: string;
  required?: boolean;
}) {
  const options = files.filter(
    file => file.state !== "deleted" && (!accept || file.mime.startsWith(`${accept}/`))
  );
  return (
    <div data-course-path={path}>
      <Field label={label} error={error} required={required}>
        <select
          multiple={multiple}
          value={multiple ? value : value[0] || ""}
          onChange={event =>
            change(
              multiple
                ? Array.from(event.target.selectedOptions).map(option => option.value)
                : event.target.value
                  ? [event.target.value]
                  : []
            )
          }
        >
          {!multiple && <option value="">Select a File</option>}
          {value
            .filter(id => !options.some(file => file.id === id))
            .map(id => (
              <option key={id} value={id}>
                Unavailable File
              </option>
            ))}
          {options.map(file => (
            <option key={file.id} value={file.id} disabled={!fileReady(file)}>
              {file.name}
              {!fileReady(file) ? ` · ${fileInspectionLabel(file)}` : ""}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
