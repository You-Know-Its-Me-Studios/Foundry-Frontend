import { fileInspectionLabel, type InspectedFile } from "../domain/file-inspection";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  CloudArrowUp,
  File as FileIcon,
  X,
  ArrowClockwise,
  Check,
  ArrowRight,
  ArrowUpRight
} from "@/components/icons";
import { useApp } from "../app/state";
import { Modal } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import { safeApplicationDestination, type Application } from "../domain/application";
import { MY_FILES_DESTINATION, type UploadDestination } from "../domain/uploads";
import { useUploads, uploadFiles } from "./hooks";
import { uploadStatusLabel, uploadManager } from "./manager";
import "./uploads.css";
export const fileSize = (size: number) =>
  size < 1024
    ? `${size} B`
    : size < 1024 ** 2
      ? `${(size / 1024).toFixed(1)} KB`
      : size < 1024 ** 3
        ? `${(size / 1024 ** 2).toFixed(1)} MB`
        : `${(size / 1024 ** 3).toFixed(2)} GB`;
/** Keep identity clearing mounted even while the application's visual shell is gated. */
export function UploadSessionGuard() {
  const { application, data } = useApp(),
    profileId = data.session.profileId;
  const previous = useRef({ application, profileId });
  useEffect(() => {
    if (
      previous.current.application === application &&
      previous.current.profileId &&
      previous.current.profileId !== profileId
    )
      uploadManager.clearSession(application, previous.current.profileId);
    previous.current = { application, profileId };
  }, [application, profileId]);
  return null;
}
export function UploadButton() {
  const { application, data } = useApp(),
    all = useUploads();
  const jobs = all.filter(
      job => job.application === application && job.profileId === data.session.profileId
    ),
    active = jobs.filter(job => ["Queued", "Uploading", "Processing"].includes(job.status)).length;
  return (
    <button
      type="button"
      className="button subtle uploads-open"
      aria-label={active ? `Uploads, ${active} Active` : "Uploads"}
      onClick={uploadManager.open}
    >
      <CloudArrowUp size={19} />
      <span>Uploads{active ? ` (${active})` : ""}</span>
    </button>
  );
}
export function UploadManagerHost() {
  const { application, data, services } = useApp(),
    profileId = data.session.profileId,
    jobs = useUploads().filter(
      job => job.application === application && job.profileId === profileId
    );
  const input = useRef<HTMLInputElement>(null),
    [error, setError] = useState<Error>(),
    [selecting, setSelecting] = useState(false),
    selection = useRef(0),
    selectionBusy = useRef(false);
  const picker = profileId ? uploadManager.getPicker(application, profileId) : undefined;
  const accept =
    picker?.accept ||
    "image/png,image/jpeg,image/webp,image/gif,application/pdf,application/zip,text/plain,text/markdown,.txt,.md,.zip";
  const addFiles = (files: File[]) => {
    setError(undefined);
    if (!files.length) return;
    if (selectionBusy.current) {
      setError(
        new Error("Wait for these files to finish being added before selecting more.")
      );
      return;
    }
    const allowed = accept.split(",").map(value => value.trim().toLowerCase());
    if (
      files.some(
        file =>
          !allowed.some(type =>
            type.startsWith(".")
              ? file.name.toLowerCase().endsWith(type)
              : type.endsWith("/*")
                ? file.type.toLowerCase().startsWith(type.slice(0, -1))
                : file.type.toLowerCase() === type
          )
      )
    ) {
      setError(new Error("This file type isn't supported here."));
      return;
    }
    const current = ++selection.current;
    selectionBusy.current = true;
    setSelecting(true);
    void Promise.resolve()
      .then(() =>
        picker
          ? picker.choose(files)
          : uploadFiles(files, file =>
              services.media.upload(file, { folderId: null, destination: MY_FILES_DESTINATION })
            )
      )
      .catch(cause => {
        if (selection.current === current)
          setError(
            cause instanceof Error ? cause : new Error("The upload failed. Retry it in the queue.")
          );
      })
      .finally(() => {
        if (selection.current === current) {
          selectionBusy.current = false;
          setSelecting(false);
        }
      });
  };
  useEffect(() => {
    selection.current++;
    selectionBusy.current = false;
    setError(undefined);
    setSelecting(false);
  }, [picker, application, profileId]);
  const addInitialFiles = useEffectEvent(() => {
    if (picker) {
      const files = uploadManager.takeInitialFiles(picker);
      if (files.length) addFiles(files);
    }
  });
  useEffect(() => {
    addInitialFiles();
  }, [picker]);
  if (!profileId || !uploadManager.isOpen()) return null;
  const completed = jobs.filter(job => job.status === "Uploaded").length,
    total = jobs.reduce((sum, job) => sum + job.total, 0),
    loaded = jobs.reduce((sum, job) => sum + job.loaded, 0);
  return (
    <Modal title="Upload File(s)" onClose={uploadManager.close}>
      <div className="upload-manager">
        {/* Counts and transfer totals appear once something is queued. */}
        {jobs.length > 0 && (
          <p className="upload-summary">
            {completed} of {jobs.length} Complete · {fileSize(total)} Total
          </p>
        )}
        <p className="upload-destination">{picker?.destination || "My Files"}</p>
        <div
          className="upload-drop-zone"
          onDragOver={event => {
            if (event.dataTransfer.types.includes("Files")) event.preventDefault();
          }}
          onDrop={event => {
            if (event.dataTransfer.files.length) {
              event.preventDefault();
              addFiles(Array.from(event.dataTransfer.files));
            }
          }}
        >
          <CloudArrowUp size={25} />
          <button
            type="button"
            className="text-link"
            disabled={selecting}
            onClick={() => input.current?.click()}
          >
            Drop Files Here or Browse
          </button>
          <small>{picker?.hint || "Images, PDF, ZIP, text or Markdown."}</small>
          <input
            ref={input}
            hidden
            type="file"
            disabled={selecting}
            multiple
            accept={accept}
            onChange={event => {
              addFiles(Array.from(event.target.files || []));
              event.target.value = "";
            }}
          />
        </div>
        <ErrorBox error={error} />
        {jobs.length ? (
          <section className="upload-queue" aria-label="Upload Queue">
            {jobs.map(job => (
              <article
                className={`upload-queue-row upload-${job.status.toLowerCase().replaceAll(" ", "-")}`}
                key={job.id}
              >
                <FileIcon size={21} aria-hidden="true" />
                <div className="upload-queue-copy">
                  <div className="upload-queue-name">
                    <strong title={job.name}>{job.name}</strong>
                    <span>{fileSize(job.size)}</span>
                  </div>
                  {["Uploading", "Processing", "Failed"].includes(job.status) && job.total > 0 && (
                    <progress
                      value={job.loaded}
                      max={job.total}
                      aria-label={`${job.name} Transfer`}
                    />
                  )}
                  <div className="upload-queue-status">
                    <span>
                      {job.status === "Uploaded" && <Check size={12} />}
                      {job.status === "Uploaded" && job.result
                        ? fileInspectionLabel(job.result as InspectedFile)
                        : uploadStatusLabel(job.status)}
                    </span>
                    <DestinationLink destination={job.destination} application={application} />
                  </div>
                  {job.error && (
                    <p
                      role={
                        ["Failed", "Inspection Failed", "Threat Detected"].includes(job.status)
                          ? "alert"
                          : "status"
                      }
                    >
                      {job.error}
                    </p>
                  )}
                  {job.status === "Review Required" && (
                    <Link
                      to="/help"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={uploadManager.close}
                    >
                      Help &amp; Support
                    </Link>
                  )}
                  {job.status === "Cancelled" && (
                    <small>Upload canceled. If the file finished uploading, it may still appear in My Files.</small>
                  )}
                </div>
                <div className="upload-queue-controls">
                  {(["Failed", "Cancelled", "Processing", "Inspection Failed"].includes(
                    job.status
                  ) ||
                    (job.status === "Uploaded" && !!job.error)) && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`${job.status === "Uploaded" ? "Attach Again" : job.status === "Processing" || (job.status === "Failed" && !!job.result) ? "Check Status" : job.status === "Inspection Failed" ? "Retry Inspection" : "Retry"}: ${job.name}`}
                      onClick={() => uploadManager.retry(job.id)}
                    >
                      <ArrowClockwise size={18} />
                    </button>
                  )}
                  {["Queued", "Uploading", "Processing"].includes(job.status) && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Cancel ${job.name}`}
                      onClick={() => uploadManager.cancel(job.id)}
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
        ) : null}
        {jobs.length > 0 && (
        <footer className="upload-manager-footer">
          <span>
            {fileSize(loaded)} of {fileSize(total)} Transferred
          </span>
          <button
            type="button"
            className="button subtle"
            disabled={!jobs.some(job => ["Queued", "Uploading", "Processing"].includes(job.status))}
            onClick={() => uploadManager.cancelAll(application, profileId)}
          >
            Cancel All
          </button>
          <button
            type="button"
            className="button subtle"
            disabled={!completed}
            onClick={() => uploadManager.clearCompleted(application, profileId)}
          >
            Clear Completed
          </button>
        </footer>
        )}
      </div>
    </Modal>
  );
}

/** Destinations in the current application open in place. Alloy uploads that land in
 * Foundry's My Files open Foundry in a new tab, keeping the Alloy session in place. */
function DestinationLink({
  destination,
  application
}: {
  destination: UploadDestination;
  application: Application;
}) {
  if (application === "alloy" && /^\/workspace(?:\/|$)/.test(destination.href))
    return (
      <Link
        to={safeApplicationDestination(destination.href, "foundry")}
        target="_blank"
        rel="noopener noreferrer"
        onClick={uploadManager.close}
      >
        {destination.label}
        <ArrowUpRight size={12} />
        <span className="sr-only"> in a New Tab</span>
      </Link>
    );
  return (
    <Link
      to={safeApplicationDestination(destination.href, application)}
      onClick={uploadManager.close}
    >
      {destination.label}
      <ArrowRight size={12} />
    </Link>
  );
}
