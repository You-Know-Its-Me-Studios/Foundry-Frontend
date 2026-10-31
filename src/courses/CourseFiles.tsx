import { useEffect, useRef, useState } from "react";
import { courseServices } from "../services/courses";
import { ErrorBox, Field } from "../components/ui";
import type { CourseFile } from "../domain/courses";

const stateLabel = (state: CourseFile["state"]) => ({ preparing: "Preparing", uploading: "Uploading", quarantined: "Awaiting Validation", scanning: "Validating", clean: "Ready", rejected: "Rejected", deleted: "Removed" })[state];
export function CourseFiles({ courseId, files, refresh, onBusy }: { courseId: string; files: CourseFile[]; refresh: () => Promise<void>; onBusy: (value: boolean) => void }) {
  const [progress, setProgress] = useState<number>(), [error, setError] = useState<Error>();
  const transfer = useRef<{ file: File; requestId: string; prepared?: CourseFile; parts: { number: number; etag: string }[]; cancel: AbortController } | undefined>(undefined);
  const mounted = useRef(true), running = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; transfer.current?.cancel.abort(); }; }, []);
  const pendingIds = files.filter(file => ["quarantined", "scanning"].includes(file.state)).map(file => file.id).sort().join(":");
  useEffect(() => {
    if (!pendingIds) return;
    const started = Date.now(); let busy = false;
    const timer = setInterval(() => {
      if (busy || document.visibilityState !== "visible" || Date.now() - started > 40 * 60000) return;
      busy = true;
      void refresh().catch(value => { if (mounted.current) setError(value as Error); }).finally(() => { busy = false; });
    }, 5000);
    return () => clearInterval(timer);
  }, [pendingIds, refresh]);
  async function upload(file?: File) {
    if (running.current) return;
    if (file) transfer.current = { file, requestId: crypto.randomUUID(), parts: [], cancel: new AbortController() };
    const job = transfer.current;
    if (!job) return;
    if (job.cancel.signal.aborted) job.cancel = new AbortController();
    running.current = true; onBusy(true); setError(undefined); setProgress(0);
    try {
      if (!job.prepared || job.prepared.state === "preparing") job.prepared = await courseServices.beginUpload(courseId, job.requestId, job.file);
      if (job.cancel.signal.aborted) { await courseServices.removeFile(job.prepared.id); return; }
      if (job.prepared.state === "preparing") throw new Error("The upload is being prepared. Retry shortly.");
      if (job.prepared.state === "rejected") throw new Error("This upload could not be prepared. Select the file again.");
      for (let part = 1; part <= job.prepared.partCount; part++) {
        if (job.parts.some(value => value.number === part)) continue;
        const grant = await courseServices.uploadPart(job.prepared.id, part);
        const response = await fetch(grant.url, { method: "PUT", body: job.file.slice((part - 1) * job.prepared.partSize, part * job.prepared.partSize), signal: job.cancel.signal });
        if (!response.ok) throw new Error("The file part could not be uploaded. Retry the upload.");
        const etag = response.headers.get("ETag");
        if (!etag) throw new Error("Upload confirmation is unavailable. Retry or contact support.");
        job.parts.push({ number: part, etag });
        if (mounted.current) setProgress(Math.round(part / job.prepared.partCount * 100));
      }
      if (job.cancel.signal.aborted) return;
      await courseServices.completeUpload(job.prepared.id, job.parts);
      transfer.current = undefined;
      if (mounted.current) await refresh();
    } catch (value) {
      if (!job.cancel.signal.aborted && mounted.current) setError(value as Error);
    } finally {
      running.current = false;
      if (mounted.current) { setProgress(undefined); onBusy(false); }
    }
  }
  async function cancel() {
    const job = transfer.current; job?.cancel.abort();
    try { if (job?.prepared) await courseServices.removeFile(job.prepared.id); transfer.current = undefined; await refresh(); }
    catch (value) { if (mounted.current) setError(value as Error); }
  }
  return <section className="course-files" aria-label="Course Files">
    <Field label="Upload Course Files"><input type="file" disabled={progress !== undefined} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} /></Field>
    {progress !== undefined && <div className="actions"><span role="status">{progress === 100 ? "Finishing Upload…" : `Uploading ${progress}%`}</span><button type="button" className="button subtle" disabled={progress === 100} onClick={() => void cancel()}>Cancel Upload</button></div>}
    <ErrorBox error={error} />
    {error && transfer.current && <button type="button" className="text-link" onClick={() => void upload()}>Retry Upload</button>}
    {files.some(file => ["quarantined", "scanning", "rejected"].includes(file.state)) && <ul className="course-file-status">{files.filter(file => ["quarantined", "scanning", "rejected"].includes(file.state)).map(file => <li key={file.id}><span>{file.name}</span><span>{stateLabel(file.state)}</span>{file.validationError && <span className="muted">{file.validationError}</span>}</li>)}</ul>}
  </section>;
}
export function CourseFileChoice({ label, value, change, files, multiple = false, accept, path, error }: { label: string; value: string[]; change: (value: string[]) => void; files: CourseFile[]; multiple?: boolean; accept?: "image" | "video"; path: string; error?: string }) {
  const options = files.filter(file => file.state !== "deleted" && (!accept || file.mime.startsWith(`${accept}/`)));
  return <div data-course-path={path}><Field label={label} error={error}><select multiple={multiple} value={multiple ? value : value[0] || ""} onChange={event => change(multiple ? Array.from(event.target.selectedOptions).map(option => option.value) : event.target.value ? [event.target.value] : [])}>
    {!multiple && <option value="">Select a File</option>}
    {value.filter(id => !options.some(file => file.id === id)).map(id => <option key={id} value={id}>Unavailable File</option>)}
    {options.map(file => <option key={file.id} value={file.id}>{file.name}{file.state !== "clean" ? ` · ${stateLabel(file.state)}` : ""}</option>)}
  </select></Field></div>;
}
