import { useEffect, useRef, useState } from "react";
import { courseFileUrl } from "../services/courses";
import { ErrorBox, Field } from "../components/ui";
import type { CourseFile } from "../domain/courses";
import { useUploadPicker } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";

const stateLabel = (state: CourseFile["state"]) => ({ preparing: "Preparing", uploading: "Uploading", quarantined: "Awaiting Validation", scanning: "Validating", clean: "Ready", rejected: "Rejected", deleted: "Removed" })[state];
export type CourseUploadContext = { courseId: string; refresh: () => Promise<void>; setBusy: (key: string, value: boolean) => void };
export function CourseFiles({ courseId, files, refresh, onBusy }: { courseId: string; files: CourseFile[]; refresh: () => Promise<void>; onBusy: (value: boolean) => void }) {
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh), [error, setError] = useState<Error>();
  const pendingIds = files.filter(file => ["quarantined", "scanning"].includes(file.state)).map(file => file.id).sort().join(":");
  useEffect(() => { onBusy(upload.progress !== undefined); return () => onBusy(false); }, [upload.progress, onBusy]);
  useEffect(() => { if (upload.completed) upload.finish(); }, [upload.completed]);
  useEffect(() => {
    if (!pendingIds) return;
    const started = Date.now(); let busy = false, mounted = true;
    const timer = setInterval(() => {
      if (busy || document.visibilityState !== "visible" || Date.now() - started > 40 * 60000) return;
      busy = true;
      void refresh().then(() => { if (mounted) setError(undefined); }, value => { if (mounted) setError(value as Error); }).finally(() => { busy = false; });
    }, 5000);
    return () => { mounted = false; clearInterval(timer); };
  }, [pendingIds, refresh]);
  return <section className="course-files" aria-label="Course Files"><Field label="Upload Course Files"><button type="button" className="button subtle" onClick={() => openPicker({ destination: "Course Files", accept: ".png,.jpg,.jpeg,.webp,.gif,.pdf,.zip,.txt,.md,.js,.ts,.py,.json,.csv,.yaml,.yml,.toml,.html,.css,.mp4,.webm", multiple: true, hint: "Lesson material, images, video, and supplementary files.", choose: files => Promise.all(files.map(file => upload.upload(file))) })}>Upload File(s)</button></Field><UploadState upload={upload} /><ErrorBox error={error} />{error && <button className="text-link" type="button" onClick={() => void refresh().then(() => setError(undefined), value => setError(value as Error))}>Refresh File Status</button>}{files.some(file => ["quarantined", "scanning", "rejected"].includes(file.state)) && <ul className="course-file-status">{files.filter(file => ["quarantined", "scanning", "rejected"].includes(file.state)).map(file => <li key={file.id}><span>{file.name}</span><span>{stateLabel(file.state)}</span>{file.validationError && <span className="muted">{file.validationError}</span>}</li>)}</ul>}</section>;
}
function UploadState({ upload }: { upload: ReturnType<typeof useCourseUpload> }) {
  return <>{upload.progress !== undefined && <div className="actions"><span role="status">{upload.progress === 100 ? "Finishing Upload…" : `Uploading ${upload.progress}%`}</span><button type="button" className="button subtle" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={upload.error} />{upload.error && upload.retryable && <button type="button" className="text-link" onClick={() => void upload.upload()}>Retry Upload</button>}</>;
}
export function CourseMediaPicker({ label, path, value, change, files, kind, error, courseId, refresh, setBusy }: CourseUploadContext & { label: string; path: string; value?: string; change: (value?: string) => void; files: CourseFile[]; kind: "image" | "video"; error?: string }) {
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh, path), [validationError, setValidationError] = useState<Error>(), [local, setLocal] = useState<{ id: string; url: string }>();
  const previousUrl = useRef<string | undefined>(undefined), applied = useRef<string | undefined>(undefined);
  const candidate = upload.completed && (files.find(file => file.id === upload.completed!.record.id) || upload.completed.record);
  const validating = !!candidate && ["quarantined", "scanning"].includes(candidate.state), busy = upload.progress !== undefined || validating;
  useEffect(() => { setBusy(path, busy); return () => setBusy(path, false); }, [setBusy, path, busy]);
  useEffect(() => () => { if (previousUrl.current) URL.revokeObjectURL(previousUrl.current); }, []);
  useEffect(() => {
    if (!candidate || applied.current === candidate.id) return;
    if (["rejected", "deleted"].includes(candidate.state)) { applied.current = candidate.id; setValidationError(new Error(candidate.validationError || "This file did not pass validation. Choose another file.")); return; }
    if (candidate.state !== "clean") return;
    if (!candidate.mime.startsWith(`${kind}/`) || kind === "video" && (!candidate.duration || candidate.duration < 60 || candidate.duration > 180)) { applied.current = candidate.id; setValidationError(new Error(kind === "video" ? "Choose an introductory video between 1 and 3 minutes." : "Choose a supported thumbnail image.")); return; }
    applied.current = candidate.id;
    if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
    const url = URL.createObjectURL(upload.completed!.file); previousUrl.current = url;
    setLocal({ id: candidate.id, url }); setValidationError(undefined); change(candidate.id); upload.finish();
  }, [candidate, change, kind, upload.completed]);
  const selected = files.find(file => file.id === value), source = value ? local?.id === value ? local.url : courseFileUrl(courseId, value, undefined, true) : undefined;
  return <div className="course-media-picker" data-course-path={path}><Field label={label} error={error}><button type="button" className="button subtle" disabled={busy} onClick={() => openPicker({ destination: label, accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm", multiple: false, hint: kind === "video" ? "MP4 or WebM. Introductory videos must be 1–3 minutes." : "PNG, JPEG, WebP, or GIF.", choose: files => { setValidationError(undefined); return upload.upload(files[0]); } })}>Upload File(s)</button></Field>{source && <div className="course-media-preview">{kind === "image" ? <img src={source} alt="Course Thumbnail Preview" /> : <video src={source} controls controlsList="nodownload" preload="metadata" aria-label="Introductory Video Preview" />}{selected && <p className="small muted">{selected.name}</p>}<button className="text-link" type="button" disabled={busy} onClick={() => { change(undefined); setLocal(undefined); if (previousUrl.current) { URL.revokeObjectURL(previousUrl.current); previousUrl.current = undefined; } }}>Remove {kind === "image" ? "Thumbnail" : "Introductory Video"}</button></div>}<UploadState upload={upload} />{validating && <div className="actions"><span role="status">Validating {candidate!.name}…</span><button type="button" className="text-link" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={validationError} /></div>;
}
export function CourseFileChoice({ label, value, change, files, multiple = false, accept, path, error }: { label: string; value: string[]; change: (value: string[]) => void; files: CourseFile[]; multiple?: boolean; accept?: "image" | "video"; path: string; error?: string }) {
  const options = files.filter(file => file.state !== "deleted" && (!accept || file.mime.startsWith(`${accept}/`)));
  return <div data-course-path={path}><Field label={label} error={error}><select multiple={multiple} value={multiple ? value : value[0] || ""} onChange={event => change(multiple ? Array.from(event.target.selectedOptions).map(option => option.value) : event.target.value ? [event.target.value] : [])}>{!multiple && <option value="">Select a File</option>}{value.filter(id => !options.some(file => file.id === id)).map(id => <option key={id} value={id}>Unavailable File</option>)}{options.map(file => <option key={file.id} value={file.id}>{file.name}{file.state !== "clean" ? ` · ${stateLabel(file.state)}` : ""}</option>)}</select></Field></div>;
}
