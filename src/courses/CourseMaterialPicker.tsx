import {
  fileReady,
  inspectionPending,
  inspectionBlocked,
  inspectionFailed,
  fileInspectionLabel,
  fileInspectionMessage
} from "../domain/file-inspection";
import { useApp } from "../app/state";
import { useEffect, useRef, useState } from "react";
import { courseServices } from "../services/courses";
import { ErrorBox, Modal } from "../components/ui";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import type { CourseData, CourseFile } from "../domain/courses";
import { ExistingFilePicker } from "../files/MyFiles";
import type { FileRow } from "../files/api";
import "./course-files-authoring.css";

import {
  bodyUsesFile,
  fileName,
  includeMaterial,
  materialError,
  useMaterialUploads,
  type PersistMaterials,
  type MaterialKind
} from "./CourseMaterialSupport";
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
  const { batchReady, readyIds, clearBatch } = upload;
  useEffect(() => {
    if (batchReady && !pending) {
      const ids = readyIds;
      clearBatch();
      chooseBatch.current(ids);
    }
  }, [batchReady, readyIds, clearBatch, pending]);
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
      <UploadDropZone
        compact
        disabled={busy}
        label="Upload File(s)"
        dropLabel="Drag & drop files here, or"
        onBrowse={() => upload.open(kind)}
        onDropFiles={droppedFiles => upload.open(kind, droppedFiles)}
      />
      <div className="actions">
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
              const ids = readyIds;
              clearBatch();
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
              {pending ? "Deleting..." : "Delete Uploaded File"}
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
export function CourseOwnedFilePicker({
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
