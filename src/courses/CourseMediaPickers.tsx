import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import {
  fileReady,
  inspectionPending,
  inspectionBlocked,
  fileInspectionLabel,
  fileInspectionMessage
} from "../domain/file-inspection";
import { useApp } from "../app/state";
import { useEffect, useRef, useState } from "react";
import { courseFileUrl } from "../services/courses";
import { ErrorBox, Field } from "../components/ui";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import type { CourseFile } from "../domain/courses";
import { useUploadPicker, uploadFiles } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";
import { InlineLoader } from "../components/loading/Loaders";
import "./course-files-authoring.css";

import type { CourseUploadContext } from "./CourseFiles";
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
  const finishUpload = upload.finish;
  const completed = upload.completed;
  const candidate =
    completed && (files.find(file => file.id === completed.record.id) || completed.record);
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
    if (!candidate || !completed || applied.current === candidate.id) return;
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
    const url = URL.createObjectURL(completed.file);
    previousUrl.current = url;
    setLocal({ id: candidate.id, url });
    setValidationError(undefined);
    change(candidate.id);
    finishUpload();
  }, [candidate, change, kind, completed, finishUpload]);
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
        <UploadDropZone
          disabled={busy}
          label="Upload File(s)"
          dropLabel={
            kind === "video"
              ? "Drag & drop a video here, or"
              : "Drag & drop an image here, or"
          }
          onBrowse={() =>
            openPicker({
              destination: label,
              accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm",
              hint,
              choose
            })
          }
          onDropFiles={droppedFiles =>
            openPicker({
              destination: label,
              accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm",
              hint,
              initialFiles: droppedFiles,
              choose
            })
          }
        />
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
      {candidate && validating && (
        <div className="actions">
          <span role="status">Inspecting {candidate.name}…</span>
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
