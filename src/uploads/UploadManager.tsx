import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CloudArrowUp, File as FileIcon, X, ArrowClockwise, Check, ArrowSquareOut } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { Modal, ErrorBox } from "../components/ui";
import { safeApplicationDestination } from "../domain/application";
import { useUploads } from "./hooks";
import { uploadManager } from "./manager";
import "./uploads.css";
export const fileSize = (size: number) => size < 1024 ? `${size} B` : size < 1024 ** 2 ? `${(size / 1024).toFixed(1)} KB` : size < 1024 ** 3 ? `${(size / 1024 ** 2).toFixed(1)} MB` : `${(size / 1024 ** 3).toFixed(2)} GB`;
export function UploadButton({ compact = false }: { compact?: boolean }) {
  const { application, data } = useApp(), all = useUploads();
  const jobs = all.filter(job => job.application === application && job.profileId === data.session.profileId), active = jobs.filter(job => ["Queued", "Uploading", "Processing"].includes(job.status)).length;
  return <button type="button" className={compact ? "alloy-icon" : "button subtle uploads-open"} aria-label={active ? `Uploads, ${active} Active` : "Uploads"} onClick={uploadManager.open}><CloudArrowUp size={19} />{!compact && <span>Uploads{active ? ` (${active})` : ""}</span>}{compact && active > 0 && <small>{active}</small>}</button>;
}
export function UploadManagerHost() {
  const { application, data, services } = useApp(), profileId = data.session.profileId, jobs = useUploads().filter(job => job.application === application && job.profileId === profileId);
  const input = useRef<HTMLInputElement>(null), [error, setError] = useState<Error>();
  const addFiles = (files: File[]) => { setError(undefined); files.forEach(file => { void services.media.upload(file, { folderId: null, destination: { key: "my-files:root", label: "My Files", href: application === "alloy" ? "/alloy/files" : "/workspace/files" } }).catch(cause => setError(cause instanceof Error ? cause : new Error("The upload failed. Retry it in the queue."))); }); };
  const previous = useRef({ application, profileId });
  useEffect(() => {
    if (previous.current.application === application && previous.current.profileId && previous.current.profileId !== profileId) uploadManager.clearSession(application, previous.current.profileId);
    previous.current = { application, profileId };
  }, [application, profileId]);
  if (!profileId || !uploadManager.isOpen()) return null;
  const completed = jobs.filter(job => job.status === "Uploaded").length, total = jobs.reduce((sum, job) => sum + job.total, 0), loaded = jobs.reduce((sum, job) => sum + job.loaded, 0);
  return <Modal title="Uploads" onClose={uploadManager.close}>
    <div className="upload-manager"><p className="upload-summary">{completed} of {jobs.length} Complete · {fileSize(total)} Total</p>
      <div className="upload-drop-zone" onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={event => { if (event.dataTransfer.files.length) { event.preventDefault(); addFiles(Array.from(event.dataTransfer.files)); } }}><CloudArrowUp size={25} /><button type="button" className="text-link" onClick={() => input.current?.click()}>Drop Files Here or Browse</button><small>Upload to My Files. Destination-specific files use their original upload controls.</small><input ref={input} hidden type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,application/zip,text/plain,text/markdown,.txt,.md,.zip" onChange={event => { addFiles(Array.from(event.target.files || [])); event.target.value = ""; }} /></div><ErrorBox error={error} />
      {jobs.length ? <section className="upload-queue" aria-label="Upload Queue">{jobs.map(job => <article className={`upload-queue-row upload-${job.status.toLowerCase()}`} key={job.id}>
        <FileIcon size={21} aria-hidden="true" /><div className="upload-queue-copy"><div className="upload-queue-name"><strong title={job.name}>{job.name}</strong><span>{fileSize(job.size)}</span></div>
          {["Uploading", "Processing", "Failed"].includes(job.status) && job.total > 0 && <progress value={job.loaded} max={job.total} aria-label={`${job.name} Transfer`} />}
          <div className="upload-queue-status"><span>{job.status === "Uploaded" && <Check size={12} />}{job.status}</span><Link to={safeApplicationDestination(job.destination.href, application)} onClick={uploadManager.close}>{job.destination.label}<ArrowSquareOut size={12} /></Link></div>
          {job.error && <p role={job.status === "Failed" ? "alert" : "status"}>{job.error}</p>}
          {job.status === "Cancelled" && <small>The transfer stopped. A finalized file may remain in My Files.</small>}
        </div>
        <div className="upload-queue-controls">{["Failed", "Cancelled", "Processing"].includes(job.status) && <button type="button" className="icon-button" aria-label={`${job.status === "Processing" ? "Check Status" : "Retry"}: ${job.name}`} onClick={() => uploadManager.retry(job.id)}><ArrowClockwise size={18} /></button>}{["Queued", "Uploading", "Processing"].includes(job.status) && <button type="button" className="icon-button" aria-label={`Cancel ${job.name}`} onClick={() => uploadManager.cancel(job.id)}><X size={18} /></button>}</div>
      </article>)}</section> : <p className="muted">Choose Upload or attach a file from the place you want to use it.</p>}
      <footer className="upload-manager-footer"><span>{fileSize(loaded)} of {fileSize(total)} Transferred</span><button type="button" className="button subtle" disabled={!jobs.some(job => ["Queued", "Uploading", "Processing"].includes(job.status))} onClick={() => uploadManager.cancelAll(application, profileId)}>Cancel All</button><button type="button" className="button subtle" disabled={!completed} onClick={() => uploadManager.clearCompleted(application, profileId)}>Clear Completed</button></footer>
    </div>
  </Modal>;
}

