import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "../ApplicationNavigation";
import { useApp, useTask } from "../../app/state";
import type { Id, MediaAttachment } from "../../domain/models";
import { MY_FILES_DESTINATION } from "../../domain/uploads";
import {
  fileReady,
  inspectionPending,
  inspectionFailed,
  inspectionNeedsReview,
  inspectionBlocked,
  fileInspectionLabel,
  fileInspectionMessage
} from "../../domain/file-inspection";

import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles,
  useUploads
} from "../../uploads/hooks";
import { uploadStatusLabel, uploadManager } from "../../uploads/manager";
import { ExistingFilePicker } from "../../files/ExistingFilePicker";
import { Field, useFieldControl } from "./field";
import { ErrorBox } from "./errors";
import { UploadDropZone } from "./upload-drop-zone";

function UploadAction({
  pending,
  open,
  onDropFiles,
  label = "Upload File(s)",
  dropLabel
}: {
  pending: boolean;
  open: () => void;
  onDropFiles: (files: File[]) => void;
  label?: string;
  dropLabel?: string;
}) {
  const { "aria-required": _required, ...control } = useFieldControl() || {};
  return (
    <UploadDropZone
      disabled={pending}
      label={label}
      dropLabel={dropLabel}
      controlProps={control}
      onBrowse={open}
      onDropFiles={onDropFiles}
    />
  );
}
/** The pixel size of a chosen image, read in the browser before it uploads. */
async function imageSize(file: File) {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
export function UploadField({
  onStored,
  destinationKey,
  archive = false,
  imageOnly = false,
  videoOnly = false,
  customMimes,
  customExtensions,
  customFormatsLabel,
  label = "Upload Supporting Material",
  name: fieldName,
  error,
  initialMediaId,
  onRemove,
  multiple = false,
  maxFiles,
  onSelection,
  required = false,
  single = false,
  actionLabel,
  existingLabel = "Choose From My Files",
  checkImage
}: {
  onStored: (mediaId: Id, name: string, selectionIndex?: number, batchId?: string) => void;
  destinationKey: string;
  archive?: boolean;
  imageOnly?: boolean;
  videoOnly?: boolean;
  customMimes?: readonly string[];
  customExtensions?: readonly string[];
  customFormatsLabel?: string;
  label?: string;
  name?: string;
  error?: string;
  initialMediaId?: string;
  onRemove?: () => void;
  multiple?: boolean;
  maxFiles?: number;
  onSelection?: (batchId: string) => void;
  required?: boolean;
  /** Accept exactly one file; nothing extra is saved to My Files. */
  single?: boolean;
  actionLabel?: string;
  existingLabel?: string;
  /** Rejects an image whose pixel size does not fit this slot, with the message to show. */
  checkImage?: (width: number, height: number) => string | undefined;
}) {
  const { services, application, data } = useApp(),
    task = useTask(),
    location = useLocation(),
    openPicker = useUploadPicker();
  const scope = `${application}:${data.session.profileId || ""}:${destinationKey}`;
  const [existing, setExisting] = useState(false),
    [upload, setUpload] = useState<{
      scope: string;
      media: MediaAttachment;
      index?: number;
      batchId?: string;
    }>(),
    [statusError, setStatusError] = useState("");
  const [pollAttempt, setPollAttempt] = useState(0);
  const selectionRevision = useRef(0);
  const latestScope = useRef(scope);
  latestScope.current = scope;
  const attached = useRef(initialMediaId),
    onStoredRef = useRef(onStored);
  onStoredRef.current = onStored;
  const delivered = useRef(new Set<string>()),
    capacity = useRef(maxFiles),
    selectionStart = useRef(onSelection);
  capacity.current = maxFiles;
  selectionStart.current = onSelection;
  const jobs = useUploads().filter(
    job =>
      job.application === application &&
      job.profileId === data.session.profileId &&
      job.destination.key === destinationKey
  );
  const media = upload?.scope === scope ? upload.media : undefined;
  const waiting = !!media && inspectionPending(media);
  const acceptMedia = (item: MediaAttachment, index = 0, batchId = "existing") => {
    const ready = fileReady(item);
    const deliveryKey = `${batchId}:${item.id}`;
    if (
      ready &&
      !delivered.current.has(deliveryKey) &&
      (multiple || attached.current !== item.id)
    ) {
      onStoredRef.current(item.id, item.name, index, batchId);
      delivered.current.add(deliveryKey);
      attached.current = item.id;
    }
    if (!ready || !multiple || item.id === initialMediaId)
      setUpload({ scope, media: item, index, batchId });
    else if (!initialMediaId) setUpload(undefined);
    setStatusError("");
  };
  const receive = useRef(acceptMedia);
  receive.current = acceptMedia;
  useEffect(() => {
    setUpload(undefined);
    setStatusError("");
    setExisting(false);
    attached.current = initialMediaId;
    delivered.current.clear();
  }, [scope, initialMediaId]);
  const supersedeUpload = useUploadDestination<MediaAttachment>(
    destinationKey,
    (item, _file, _id, entry) => {
      task.clearError();
      receive.current(item, entry.destination.selectionIndex, entry.destination.batchId);
    }
  );
  useEffect(() => {
    if (!initialMediaId) return;
    const controller = new AbortController(),
      selection = selectionRevision.current;
    attached.current = initialMediaId;
    void services.media.status(initialMediaId, controller.signal).then(
      item => {
        if (
          !controller.signal.aborted &&
          latestScope.current === scope &&
          selectionRevision.current === selection
        )
          setUpload({ scope, media: item });
      },
      () => {
        if (!controller.signal.aborted && selectionRevision.current === selection)
          setStatusError("Could not check the attached file. Check its status again.");
      }
    );
    return () => controller.abort();
  }, [initialMediaId, scope, services]);
  const mediaId = media?.id;
  const uploadIndex = upload?.index;
  const uploadBatchId = upload?.batchId;
  useEffect(() => {
    if (!mediaId || !waiting) return;
    const controller = new AbortController(),
      started = Date.now(),
      selection = selectionRevision.current;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await services.media.status(mediaId, controller.signal);
        if (
          controller.signal.aborted ||
          latestScope.current !== scope ||
          selectionRevision.current !== selection
        )
          return;
        receive.current(next, uploadIndex, uploadBatchId);
        if (!inspectionPending(next)) return;
      } catch {
        if (!controller.signal.aborted && selectionRevision.current === selection) {
          setStatusError(
            "Could not check inspection status. Your upload is saved, so try again in a moment."
          );
          return;
        }
      }
      if (controller.signal.aborted) return;
      if (Date.now() - started >= 300000) {
        setStatusError(
          "Inspection is still running. Your upload is saved, so check back in a moment."
        );
        return;
      }
      timer = setTimeout(() => void poll(), 2000);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [mediaId, waiting, scope, services, pollAttempt, uploadIndex, uploadBatchId]);
  const remainingFiles = () => {
    const outstanding = uploadManager
      .forDestination(application, data.session.profileId, destinationKey)
      .filter(
        job =>
          !job.consumed && !["Cancelled", "Threat Detected", "Review Required"].includes(job.status)
      ).length;
    return Math.max(0, (capacity.current ?? Infinity) - outstanding);
  };
  const types = customMimes?.length
    ? [...customMimes]
    : imageOnly
      ? ["image/png", "image/jpeg", "image/webp"]
      : videoOnly
        ? ["video/mp4", "video/webm"]
        : [
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif",
            "application/pdf",
            "text/plain",
            "text/markdown",
            ...(archive ? ["application/zip"] : [])
          ];
  const formats = customFormatsLabel
    ? customFormatsLabel
    : imageOnly
      ? "PNG, JPEG or WebP"
      : videoOnly
        ? "MP4 or WebM"
        : archive
          ? "ZIP, images, PDF, text or Markdown"
          : "Images, PDF, text or Markdown";
  const hint = `${formats} · up to 10 MB${single ? "." : ` per file.${multiple ? " Files attach here after inspection." : " The first file attaches here; additional files are saved in My Files."}`}`;
  const failed = !!media && inspectionFailed(media),
    blocked = !!media && inspectionBlocked(media),
    review = !!media && inspectionNeedsReview(media);
  const pickerConfig = () => ({
    destination: label,
    accept: (customMimes?.length
      ? [...types, ...(customExtensions || [])]
      : imageOnly || videoOnly
        ? types
        : [...types, ".md", ".txt", ...(archive ? [".zip"] : [])]
    ).join(","),
    hint,
    choose: async (files: File[]) => {
      if (single && files.length > 1) throw new Error("Choose one file.");
      if (checkImage)
        for (const file of files) {
          const size = await imageSize(file).catch(() => undefined);
          const problem = size
            ? checkImage(size.width, size.height)
            : "This image could not be read. Choose a PNG, JPEG or WebP image.";
          if (problem) throw new Error(problem);
        }
      const remaining = remainingFiles();
      if (multiple && files.length > remaining)
        throw new Error(
          `You can add ${remaining} more file${remaining === 1 ? "" : "s"} here. Select fewer files or remove an existing attachment.`
        );
      selectionRevision.current++;
      const batchId = crypto.randomUUID();
      selectionStart.current?.(batchId);
      return selectUploadFiles(task.run, () =>
        uploadFiles(files, async (file, index) => {
          const attach = multiple || index === 0;
          await services.media.upload(file, {
            destination: attach
              ? {
                  key: destinationKey,
                  label,
                  href: location.pathname + location.search,
                  replace: !multiple,
                  batchId,
                  selectionIndex: index
                }
              : MY_FILES_DESTINATION
          });
        })
      );
    }
  });
  return (
    <div className="upload-field">
      <Field required={required} label={label} hint={hint} name={fieldName} error={error}>
        <UploadAction
          pending={task.pending}
          label={actionLabel}
          dropLabel={
            imageOnly
              ? single
                ? "Drag & drop an image here, or"
                : "Drag & drop images here, or"
              : videoOnly
                ? "Drag & drop a video here, or"
                : single
                  ? "Drag & drop a file here, or"
                  : "Drag & drop files here, or"
          }
          open={() => openPicker(pickerConfig())}
          onDropFiles={files => openPicker({ ...pickerConfig(), initialFiles: files })}
        />
      </Field>
      {media && (!multiple || initialMediaId || !fileReady(media)) && (
        <div className="attachment-preview">
          <span>
            {media.name} · {fileReady(media) ? "Attached · Ready" : fileInspectionLabel(media)}
          </span>
        </div>
      )}
      {jobs
        .filter(job => !job.consumed)
        .map(job => {
          const jobBlocked = [
            "Failed",
            "Inspection Failed",
            "Review Required",
            "Threat Detected"
          ].includes(job.status);
          return (
            <p
              key={job.id}
              className={jobBlocked ? "inline-error" : "hint"}
              role={jobBlocked ? "alert" : "status"}
            >
              {job.name} ·{" "}
              {job.status === "Processing" ? "Inspecting file…" : uploadStatusLabel(job.status)}
              {job.error && ` · ${job.error}`}
            </p>
          );
        })}
      {(media || statusError) && (
        <p
          className={blocked || statusError ? "inline-error" : "hint"}
          role={blocked || statusError ? "alert" : "status"}
        >
          {statusError || (media && fileInspectionMessage(media))}
        </p>
      )}
      {review && (
        <Link className="text-link" to="/help" target="_blank" rel="noopener noreferrer">
          Help &amp; Support
        </Link>
      )}
      {(failed || statusError) && (
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() =>
            void task.run(async () => {
              const id = media?.id || initialMediaId;
              if (!id) return;
              const result = await (failed
                ? services.media.retryValidation(id)
                : services.media.status(id));
              if (latestScope.current !== scope) return;
              receive.current(result, upload?.index, upload?.batchId);
              setPollAttempt(value => value + 1);
            })
          }
        >
          {failed ? "Retry Inspection" : "Check Inspection Status"}
        </button>
      )}
      <ErrorBox error={task.error} />
      <div className="upload-field-actions">
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() => setExisting(true)}
        >
          {existingLabel}
        </button>
        {onRemove && (media || initialMediaId) && (
          <button
            type="button"
            className="text-link"
            disabled={task.pending}
            onClick={() => {
              selectionRevision.current++;
              supersedeUpload();
              setUpload(undefined);
              setStatusError("");
              attached.current = undefined;
              onRemove();
            }}
          >
            Remove Image
          </button>
        )}
      </div>
      {existing && (
        <ExistingFilePicker
          accept={types}
          close={() => setExisting(false)}
          choose={row => {
            const selection = ++selectionRevision.current,
              batchId = crypto.randomUUID();
            selectionStart.current?.(batchId);
            if (!multiple) supersedeUpload();
            void task.run(async () => {
              if (multiple && remainingFiles() < 1)
                throw new Error(
                  "This field is full, including files still uploading. Remove an attachment before adding another."
                );
              const result = await services.media.status(row.id);
              if (latestScope.current !== scope || selectionRevision.current !== selection) return;
              const problem = checkImage?.(result.image?.width || 0, result.image?.height || 0);
              if (problem) throw new Error(problem);
              receive.current(result, 0, batchId);
              setExisting(false);
            });
          }}
        />
      )}
    </div>
  );
}
