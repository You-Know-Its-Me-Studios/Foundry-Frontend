import { Link } from "../components/ApplicationNavigation";
import { fileReady } from "../domain/file-inspection";
import { useApp } from "../app/state";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import { ErrorBox } from "../components/ui";
import type { CourseData, CourseDocument, CourseFile } from "../domain/courses";
import { uploadStatusLabel, uploadManager, type UploadEntry } from "../uploads/manager";
import { useUploadPicker, useUploads, uploadFiles } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";
import { uploadBatchPosition } from "../components/ListingImages";
import "./course-files-authoring.css";

export type PersistMaterials = (update: (data: CourseData) => CourseData) => Promise<void>;
export type MaterialRole = "material" | "download";
export type MaterialKind = "image" | "video" | "audio" | "download";
export const fileName = (data: CourseData | undefined, file: CourseFile) =>
  data ? data.downloadNames[file.id]?.trim() || file.name : file.displayName || file.name;
export const includeMaterial = (data: CourseData, id: string, role: MaterialRole): CourseData => ({
  ...data,
  materialIds: data.materialIds.includes(id) ? data.materialIds : [...data.materialIds, id],
  downloadIds:
    role === "download" && !data.downloadIds.includes(id)
      ? [...data.downloadIds, id]
      : data.downloadIds
});
type CourseNodes = NonNullable<CourseDocument["content"]>;
export function bodyUsesFile(body: CourseDocument, id: string): boolean {
  const visit = (node: CourseNodes[number]): boolean =>
    (node.type === "courseMedia" && node.attrs?.mediaId === id) || !!node.content?.some(visit);
  return (body.content || []).some(visit);
}
export function removeBodyFile(body: CourseDocument, id: string): CourseDocument {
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
export function materialError(cause: unknown) {
  return cause instanceof Error
    ? cause
    : new Error("The file could not be attached. Your upload is kept; retry the attachment.");
}
export function useMaterialUploads({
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
  const completedJobs = jobs.map(job => `${job.id}:${job.status}:${job.consumed}`).join("|");
  const attachCompleted = useEffectEvent(() => {
    jobs
      .filter(job => job.status === "Uploaded" && !job.consumed)
      .sort((a, b) => a.sequence - b.sequence)
      .forEach(attach);
  });
  useEffect(() => {
    attachCompleted();
  }, [completedJobs, scope]);
  const pending =
    (!!batch && !batch.submitted) ||
    upload.pending ||
    Object.values(attachments).some(item => item.pending);
  const open = (kind: MaterialKind = "download", initialFiles?: File[]) =>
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
      ...(initialFiles?.length ? { initialFiles } : {}),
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
                {job.status === "Review Required" && (
                  <Link to="/help" target="_blank" rel="noopener noreferrer">
                    Help &amp; Support
                  </Link>
                )}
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
