import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { ErrorBox, Pending } from "../components/ui";
import { ServiceError } from "../domain/models";
import type { CourseData, CourseFile } from "../domain/courses";
import { courseServices } from "../services/courses";
import { useCourseDraft } from "./useCourseDraft";
import { CourseFiles } from "./CourseFiles";
import { CheckField, CourseDetailsFields, CourseLessonsFields, TextField } from "./CourseEditorFields";
import { CourseAssessmentFields } from "./CourseAssessmentFields";
import { CoursePricingFields } from "./CoursePricingFields";
import "./courses.css";

const stages = ["Course Details", "Lessons & Sections", "Quizzes & Tests", "Pricing & Permissions", "Preview & Publish"];
const stageFor = (path: string) => /^(lessons|sections|exercises)\b/.test(path) ? 1 : /^assessments\b/.test(path) ? 2 : /^(pricing|reuse|attribution|rightsAttested)\b/.test(path) ? 3 : /^(testedAttested|outcomeCompleteAttested|updateMessage)\b/.test(path) ? 4 : 0;
export function CourseEditor() { const { courseId = "" } = useParams(); return <CourseEditorBody key={courseId} id={courseId} />; }
function CourseEditorBody({ id }: { id: string }) {
  const editor = useCourseDraft(id), navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const options = useExpansion("course-options", () => courseServices.options());
  const requestedStage = Number(query.get("stage") || 0);
  const stage = Number.isInteger(requestedStage) && requestedStage >= 0 && requestedStage < stages.length ? requestedStage : 0;
  const setStage = (value: number) => { const next = new URLSearchParams(query); next.set("stage", String(value)); setQuery(next, { replace: true }); };
  const [files, setFiles] = useState<CourseFile[]>([]), [uploading, setUploading] = useState(false);
  const [issues, setIssues] = useState<{ path: string; message: string }[]>(), [checkError, setCheckError] = useState<Error>(), [error, setError] = useState<Error>(), [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false), [focusPath, setFocusPath] = useState(""), [showAll, setShowAll] = useState(false);
  const [checkOpen, setCheckOpen] = useState(() => window.matchMedia("(min-width:1101px)").matches);
  const alive = useRef(true), locked = useRef(false), form = useRef<HTMLDivElement>(null), validation = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const refreshFiles = useCallback(async () => { const result = await courseServices.files(id); if (alive.current) setFiles(result.files); }, [id]);
  useEffect(() => { void refreshFiles().catch(value => { if (alive.current) setError(value as Error); }); }, [refreshFiles]);
  useEffect(() => {
    if (!editor.form) return;
    const run = ++validation.current, input = editor.form;
    const timer = setTimeout(() => {
      void courseServices.validate(id, input).then(result => { if (alive.current && run === validation.current) { setIssues(result.issues); setCheckError(undefined); } }, value => { if (alive.current && run === validation.current) setCheckError(value as Error); });
    }, 700);
    return () => { clearTimeout(timer); validation.current++; };
  }, [id, editor.form, files]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => (editor.hasUnsaved() || uploading) && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);
  useLayoutEffect(() => {
    if (!focusPath) return;
    let path = focusPath, target: HTMLElement | null | undefined;
    while (path && !target) { target = form.current?.querySelector<HTMLElement>(`[data-course-path="${CSS.escape(path)}"]`); path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : ""; }
    target ||= form.current?.querySelector<HTMLElement>(".course-editor-content");
    if (target) { const control = target.querySelector<HTMLElement>("input,select,textarea,button") || target; if (!control.matches("input,select,textarea,button")) control.tabIndex = -1; control.focus(); control.scrollIntoView({ block: "nearest" }); setFocusPath(""); }
  }, [focusPath, stage]);
  const activeError = error || editor.error;
  const fields = activeError instanceof ServiceError ? Object.fromEntries(Object.entries(activeError.fields).map(([path, value]) => [path.replace(/^data\./, ""), value])) : {};
  const change = (fn: (data: CourseData) => CourseData) => { setNotice(""); editor.update(fn); };
  function jump(path: string) { setStage(stageFor(path)); setFocusPath(path); }
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    for (const control of form.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input,select,textarea") || []) if (!control.reportValidity()) return;
    locked.current = true; setPending(true); setError(undefined); setNotice("");
    try { await action(); }
    catch (value) { if (alive.current && !(value instanceof DOMException && value.name === "AbortError")) setError(value as Error); }
    finally { locked.current = false; if (alive.current) setPending(false); }
  }
  async function preview() { await editor.flush(); if (alive.current) navigate(`/workspace/courses/${encodeURIComponent(id)}/preview?fromStage=${stage}`); }
  async function publish() { const saved = await editor.flush(); const result = await courseServices.publish(id, saved.revision, saved.data.updateMessage); if (alive.current) navigate(`/learning/courses/${encodeURIComponent(result.courseId)}`); }
  if (editor.loading || options.loading) return <div className="container section"><Pending label="Opening Course Editor…" /></div>;
  if (!editor.form || !editor.course || !options.data) return <div className="container section"><ErrorBox error={editor.error || options.error} /><button className="button subtle" onClick={() => { void editor.reload(); void options.refresh(); }}>Retry</button></div>;
  const data = editor.form, props = { data, change, files, options: options.data, error: (path: string) => fields[path] };
  const savedChanges = !!editor.course.publishedVersion && !!editor.hasDraft;
  return <div className="container section course-editor" ref={form}>
    <header className="course-page-heading"><div><h1>{editor.course.publishedVersion ? "Edit Course" : "Create Course"}</h1><p className="muted">{data.title || "Private Draft"}</p></div><div className="actions"><button type="button" className="button subtle" disabled={pending || editor.saving} onClick={() => void run(async () => { await editor.flush(); if (alive.current) setNotice("Draft Saved"); })}>Save Draft</button><button type="button" className="button subtle" disabled={pending || uploading} onClick={() => void run(preview)}>Preview as Learner</button><Link to="/workspace/courses" className="text-link">My Courses</Link></div></header>
    <div className="course-save-state" role="status">{editor.saving ? "Saving Draft…" : editor.dirty ? "Unsaved Changes" : notice || "Draft Saved"}</div>
    <ErrorBox error={error || editor.error} />
    {(error || editor.error) && <button type="button" className="text-link" disabled={pending || editor.saving} onClick={() => { if (!editor.hasUnsaved() || window.confirm("Replace your unsaved edits with the saved draft?")) void editor.reload(); }}>Reload Saved Draft</button>}
    {blocker.state === "blocked" && <div className="course-leave-warning" role="alert"><p>Leave without saving these edits?</p><div className="actions"><button type="button" className="button subtle" onClick={() => blocker.reset()}>Stay</button><button type="button" className="button subtle" onClick={() => blocker.proceed()}>Leave Without Saving</button></div></div>}
    <CourseFiles key={id} courseId={id} files={files} refresh={refreshFiles} onBusy={setUploading} />
    <div className="course-editor-layout"><nav className="editor-steps" aria-label="Course Editor Stages">{stages.map((label, index) => <button key={label} type="button" aria-current={stage === index ? "step" : undefined} className={stage === index ? "active" : ""} onClick={() => setStage(index)}><span>{index + 1}</span>{label}</button>)}</nav>
      <fieldset className="course-editor-content" disabled={pending}>
        {stage === 0 && <CourseDetailsFields {...props} />}{stage === 1 && <CourseLessonsFields {...props} />}{stage === 2 && <CourseAssessmentFields {...props} />}{stage === 3 && <CoursePricingFields {...props} course={editor.course} />}
        {stage === 4 && <div className="form-stack"><h2>Preview &amp; Publish</h2>
          <CheckField path="testedAttested" label="I followed and tested these instructions with the supplied starting material and tool versions." checked={data.testedAttested} change={testedAttested => change(current => ({ ...current, testedAttested }))} error={fields.testedAttested} />
          <CheckField path="outcomeCompleteAttested" label="All promised instruction and learning outcomes are complete." checked={data.outcomeCompleteAttested} change={outcomeCompleteAttested => change(current => ({ ...current, outcomeCompleteAttested }))} error={fields.outcomeCompleteAttested} />
          {!!editor.course.publishedVersion && <TextField path="updateMessage" label="Update Message" value={data.updateMessage} area change={updateMessage => change(current => ({ ...current, updateMessage }))} error={fields.updateMessage} />}
          <div className="actions"><button type="button" className="button subtle" disabled={uploading} onClick={() => void run(preview)}>Preview as Learner</button><button type="button" className="button primary" disabled={uploading || (!editor.dirty && !editor.hasDraft)} onClick={() => void run(publish)}>{editor.course.publishedVersion ? "Publish Update" : "Publish Course"}</button></div>
        </div>}
        <div className="course-stage-actions actions">{stage > 0 && <button type="button" className="button subtle" onClick={() => setStage(stage - 1)}>Previous</button>}{stage < stages.length - 1 && <button type="button" className="button subtle" onClick={() => setStage(stage + 1)}>Next</button>}</div>
      </fieldset>
      <aside className="course-publication-checklist"><details open={checkOpen} onToggle={event => setCheckOpen(event.currentTarget.open)}><summary>Publication Checklist{issues ? ` (${issues.length})` : ""}</summary><ErrorBox error={checkError} />{issues ? issues.length ? <><ul>{(showAll ? issues : issues.slice(0, 12)).map((issue, index) => <li key={`${issue.path}:${index}`}><button type="button" className="text-link" onClick={() => jump(issue.path)}>{issue.message}</button></li>)}</ul>{issues.length > 12 && <button type="button" className="text-link" onClick={() => setShowAll(!showAll)}>{showAll ? "Show Fewer" : "Show All Items"}</button>}</> : <p>Ready for Publication</p> : <Pending label="Checking Publication…" />}</details></aside>
    </div>
    {!!editor.course.publishedVersion && (savedChanges || editor.dirty) && <div className="course-secondary-actions"><button type="button" className="button subtle" disabled={pending || editor.saving} onClick={() => { if (window.confirm("Discard unpublished changes? The published course will remain available.")) void run(async () => { if (editor.hasDraft) await courseServices.discard(id, editor.draft!.revision); await editor.reload(); }); }}>Discard Changes</button></div>}
  </div>;
}
