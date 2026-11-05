import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { Link } from "react-router-dom";
import { fileReady, inspectionPending, inspectionBlocked, inspectionFailed, inspectionNeedsReview, fileInspectionLabel, fileInspectionMessage } from "../domain/file-inspection";
import { useApp, useTask } from "../app/state";
import { useEffect, useRef, useState } from "react";
import { courseFileUrl, courseServices } from "../services/courses";
import { ErrorBox, Field } from "../components/ui";
import type { CourseFile } from "../domain/courses";
import { useUploadPicker, uploadFiles } from "../uploads/hooks";
import { useCourseUpload } from "./useCourseUpload";

export type CourseUploadContext = { courseId: string; refresh: () => Promise<void>; setBusy: (key: string, value: boolean) => void };
export function CourseFiles({ courseId, files, refresh, onBusy }: { courseId: string; files: CourseFile[]; refresh: () => Promise<void>; onBusy: (value: boolean) => void }) {
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh), [error, setError] = useState<Error>();
  const pendingIds = files.filter(inspectionPending).map(file => file.id).sort().join(":");
  useEffect(() => { onBusy(upload.progress !== undefined); return () => onBusy(false); }, [upload.progress, onBusy]);
  useEffect(() => { if (upload.completed) upload.finish(); }, [upload.completed]);
  useEffect(() => {
    if (!pendingIds) return;
    const started = Date.now(); let busy = false, mounted = true;
    const timer = setInterval(() => {
      if (busy || document.visibilityState !== "visible" || Date.now() - started > 40 * 60000) return;
      busy = true;
      void refresh().then(() => { if (mounted) setError(undefined); }, value => { if (mounted) setError(value as Error); }).finally(() => { busy = false; });
    }, 3000);
    return () => { mounted = false; clearInterval(timer); };
  }, [pendingIds, refresh]);
  return <section className="course-files" aria-label="Course Files"><Field label="Upload Course Files"><button type="button" className="button subtle" onClick={() => openPicker({ destination: "Course Files", accept: ".png,.jpg,.jpeg,.webp,.gif,.pdf,.zip,.txt,.md,.js,.ts,.py,.json,.csv,.yaml,.yml,.toml,.html,.css,.mp4,.webm", hint: "Lesson material, images, video, and supplementary files.", choose: files => uploadFiles(files, file => upload.upload(file)) })}>Upload File(s)</button></Field><UploadState upload={upload} /><ErrorBox error={error} />{error && <button className="text-link" type="button" onClick={() => void refresh().then(() => setError(undefined), value => setError(value as Error))}>Refresh File Status</button>}{files.some(file => inspectionPending(file) || inspectionBlocked(file)) && <ul className="course-file-status">{files.filter(file => inspectionPending(file) || inspectionBlocked(file)).map(file => <CourseInspectionStatus key={file.id} file={file} refresh={refresh} />)}</ul>}{!files.some(file => file.state !== "deleted") ? <p className="muted">No course files uploaded yet.</p> : <ul className="course-file-list">{files.filter(file => file.state !== "deleted").map(file => <li key={file.id}>{fileReady(file) ? <a href={courseFileUrl(courseId, file.id, undefined, true)} target="_blank" rel="noopener noreferrer">{file.name}</a> : <span>{file.name}</span>}<small>{fileInspectionLabel(file)}</small></li>)}</ul>}</section>;
}
function CourseInspectionStatus({ file, refresh }: { file: CourseFile; refresh: () => Promise<void> }) {
  const task = useTask();
  return <li><span>{file.name}</span><span>{fileInspectionLabel(file)}</span><span className="muted">{fileInspectionMessage(file)}</span>{inspectionFailed(file) && <button type="button" className="text-link" disabled={task.pending} onClick={() => void task.run(async () => { await courseServices.retryInspection(file.id); await refresh(); })}>{task.pending ? "Requesting Inspection…" : "Retry Inspection"}</button>}{inspectionNeedsReview(file) && <Link to="/help">Help &amp; Support</Link>}<ErrorBox error={task.error} /></li>;
}
function UploadState({ upload }: { upload: ReturnType<typeof useCourseUpload> }) {
  return <>{upload.progress !== undefined && <div className="actions"><span role="status">{upload.progress === 100 ? "Finishing Upload…" : `Uploading ${upload.progress}%`}</span><button type="button" className="button subtle" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={upload.error} />{upload.error && upload.retryable && <button type="button" className="text-link" onClick={() => void upload.upload()}>Retry Upload</button>}</>;
}
export function CourseMediaPicker({ label, path, value, change, files, kind, error, courseId, refresh, setBusy }: CourseUploadContext & { label: string; path: string; value?: string; change: (value?: string) => void; files: CourseFile[]; kind: "image" | "video"; error?: string }) {
  const { application, data } = useApp(), scopeKey = `${application}:${data.session.profileId}:${courseId}:${path}`;
  const openPicker = useUploadPicker(), upload = useCourseUpload(courseId, refresh, path), [validationError, setValidationError] = useState<Error>(), [local, setLocal] = useState<{ id: string; url: string }>();
  const [batchUploading, setBatchUploading] = useState(false), [batchError, setBatchError] = useState<Error>();
  const scope = useRef(scopeKey), alive = useRef(true); scope.current = scopeKey;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setBatchUploading(false); setBatchError(undefined); setValidationError(undefined); }, [scopeKey]);
  const previousUrl = useRef<string | undefined>(undefined), applied = useRef<string | undefined>(undefined);
  const candidate = upload.completed && (files.find(file => file.id === upload.completed!.record.id) || upload.completed.record);
  const validating = !!candidate && inspectionPending(candidate), busy = batchUploading || upload.progress !== undefined || validating;
  useEffect(() => { setBusy(path, busy); return () => setBusy(path, false); }, [setBusy, path, busy]);
  useEffect(() => () => { if (previousUrl.current) URL.revokeObjectURL(previousUrl.current); }, []);
  useEffect(() => {
    if (!candidate || applied.current === candidate.id) return;
    if (inspectionBlocked(candidate)) { setValidationError(new Error(fileInspectionMessage(candidate))); return; }
    if (!fileReady(candidate)) return;
    if (!candidate.mime.startsWith(`${kind}/`) || kind === "video" && (!candidate.duration || candidate.duration < 60 || candidate.duration > 180)) { applied.current = candidate.id; setValidationError(new Error(kind === "video" ? "Choose an introductory video between 1 and 3 minutes." : "Choose a supported thumbnail image.")); return; }
    applied.current = candidate.id;
    if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
    const url = URL.createObjectURL(upload.completed!.file); previousUrl.current = url;
    setLocal({ id: candidate.id, url }); setValidationError(undefined); change(candidate.id); upload.finish();
  }, [candidate, change, kind, upload.completed]);
  const selected = files.find(file => file.id === value), source = value ? local?.id === value ? local.url : courseFileUrl(courseId, value, undefined, true) : undefined;
  const hint = `The first file becomes the ${kind === "image" ? "thumbnail" : "introductory video"}; additional files are saved in Course Files. ${kind === "video" ? "MP4 or WebM. Introductory videos must be 1–3 minutes." : "PNG, JPEG, WebP, or GIF."}`;
  const choose = async (selectedFiles: File[]) => {
    const selectedScope = scope.current, current = () => alive.current && scope.current === selectedScope;
    setValidationError(undefined); setBatchError(undefined); setBatchUploading(true);
    try { await uploadFiles(selectedFiles, (file, index) => upload.upload(file, index === 0 ? path : "files")); }
    catch (cause) { if (current()) setBatchError(cause instanceof Error ? cause : new Error("Some files could not upload. Review the upload queue.")); throw cause; }
    finally { if (current()) { setBatchUploading(false); void refresh().catch(cause => { if (current()) setBatchError(cause instanceof Error ? cause : new Error("Course Files could not be refreshed.")); }); } }
  };
  return <div className="course-media-picker" data-course-path={path}><Field label={label} error={error} hint={hint}><button type="button" className="button subtle" disabled={busy} onClick={() => openPicker({ destination: label, accept: kind === "image" ? ".png,.jpg,.jpeg,.webp,.gif" : ".mp4,.webm", hint, choose })}>Upload File(s)</button></Field>{source && <div className="course-media-preview">{kind === "image" ? <ResponsiveMedia src={source} alt="Course Thumbnail Preview" /> : <video src={source} crossOrigin={mediaCrossOrigin(source)} controls controlsList="nodownload" preload="metadata" aria-label="Introductory Video Preview" />}{selected && <p className="small muted">{selected.name}</p>}<button className="text-link" type="button" disabled={busy} onClick={() => { change(undefined); setLocal(undefined); if (previousUrl.current) { URL.revokeObjectURL(previousUrl.current); previousUrl.current = undefined; } }}>Remove {kind === "image" ? "Thumbnail" : "Introductory Video"}</button></div>}<UploadState upload={upload} />{batchUploading && upload.progress === undefined && <p role="status">Uploading additional files to Course Files…</p>}{validating && <div className="actions"><span role="status">Inspecting {candidate!.name}…</span><button type="button" className="text-link" onClick={() => void upload.cancel()}>Cancel Upload</button></div>}<ErrorBox error={validationError} /><ErrorBox error={batchError} /></div>;
}
export function CourseFileChoice({ label, value, change, files, multiple = false, accept, path, error, required = false }: { label: string; value: string[]; change: (value: string[]) => void; files: CourseFile[]; multiple?: boolean; accept?: "image" | "video"; path: string; error?: string; required?: boolean }) {
  const options = files.filter(file => file.state !== "deleted" && (!accept || file.mime.startsWith(`${accept}/`)));
  return <div data-course-path={path}><Field label={label} error={error} required={required}><select multiple={multiple} value={multiple ? value : value[0] || ""} onChange={event => change(multiple ? Array.from(event.target.selectedOptions).map(option => option.value) : event.target.value ? [event.target.value] : [])}>{!multiple && <option value="">Select a File</option>}{value.filter(id => !options.some(file => file.id === id)).map(id => <option key={id} value={id}>Unavailable File</option>)}{options.map(file => <option key={file.id} value={file.id} disabled={!fileReady(file)}>{file.name}{!fileReady(file) ? ` · ${fileInspectionLabel(file)}` : ""}</option>)}</select></Field></div>;
}
