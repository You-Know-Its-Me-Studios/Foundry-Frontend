import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { Badge, Confirm, ErrorBox, Pending } from "../components/ui";
import { ServiceError } from "../domain/models";
import type { CourseData, CourseFile, CourseChecklist } from "../domain/courses";
import { courseServices } from "../services/courses";
import { courseErrorPath, courseFieldLabel, courseFieldMessage, courseFormError } from "./courseFormErrors";
import { useCourseDraft } from "./useCourseDraft";
import { CourseFiles } from "./CourseFiles";
import { CheckField, CourseDetailsFields, CourseEditorPendingContext, CourseLessonsFields, TextField } from "./CourseEditorFields";
import { CourseAssessmentFields } from "./CourseAssessmentFields";
import { CoursePricingFields } from "./CoursePricingFields";
import "./courses.css";
import "./foundry-learning.css";

const stages = ["Course Details", "Lessons & Sections", "Quizzes & Tests", "Pricing & Permissions", "Preview & Publish"];
const stageFor = (path: string) => /^(lessons|sections|exercises)\b/.test(path) ? 1 : /^assessments\b/.test(path) ? 2 : /^(pricing|reuse|attribution)\b/.test(path) ? 3 : /^(rightsAttested|testedAttested|outcomeCompleteAttested|updateMessage)\b/.test(path) ? 4 : 0;
export function CourseEditor() { const { courseId = "" } = useParams(); return <CourseEditorBody key={courseId} id={courseId} />; }
function CourseEditorBody({ id }: { id: string }) {
  const editor = useCourseDraft(id), navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const options = useExpansion("course-options", () => courseServices.options());
  const requestedStage = Number(query.get("stage") || 0);
  const routeStage = Number.isInteger(requestedStage) && requestedStage >= 0 && requestedStage < stages.length ? requestedStage : 0;
  const setStage = (value: number) => { const next = new URLSearchParams(query); next.set("stage", String(value)); setQuery(next, { replace: true }); };
  const [files, setFiles] = useState<CourseFile[]>([]), [busyUploads, setBusyUploads] = useState<Set<string>>(() => new Set());
  const uploading = busyUploads.size > 0;
  const setUploadBusy = useCallback((key: string, value: boolean) => setBusyUploads(current => { if (current.has(key) === value) return current; const next = new Set(current); if (value) next.add(key); else next.delete(key); return next; }), []);
  const setGeneralUploadBusy = useCallback((value: boolean) => setUploadBusy("general", value), [setUploadBusy]);
  const [issues, setIssues] = useState<{ path: string; message: string }[]>(), [checkError, setCheckError] = useState<Error>(), [error, setError] = useState<Error>(), [notice, setNotice] = useState("");
  const [maximumStage, setMaximumStage] = useState(0), [attemptedStage, setAttemptedStage] = useState<number>(), [checking, setChecking] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const stage = Math.min(routeStage, maximumStage);
  const [pending, setPending] = useState(false), [focusPath, setFocusPath] = useState("");
  const [confirmation, setConfirmation] = useState<"reload" | "discard">();
  const alive = useRef(true), locked = useRef(false), form = useRef<HTMLDivElement>(null), validation = useRef(0), resumed = useRef(false), latestForm = useRef(editor.form), savedPosition = useRef<{ x: number; y: number } | undefined>(undefined);
  latestForm.current = editor.form;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const refreshFiles = useCallback(async () => { const result = await courseServices.uploads(id); if (alive.current) setFiles(result.files); }, [id]);
  useEffect(() => { void refreshFiles().catch(value => { if (alive.current) setError(value as Error); }); }, [refreshFiles]);
  function applyChecklist(result: CourseChecklist, resume = false) {
    setIssues(result.issues); setMaximumStage(result.maximumStage); setInitialized(true); setCheckError(undefined); setChecking(false);
    if (resume || routeStage > result.maximumStage) setStage(resume && !query.has("stage") ? result.earliestIncomplete ?? 4 : Math.min(routeStage, result.maximumStage));
  }
  useEffect(() => {
    if (editor.loading) { resumed.current = false; return; }
    if (!resumed.current && editor.checklist) { resumed.current = true; applyChecklist(editor.checklist, true); }
  }, [editor.loading, editor.checklist]);
  useEffect(() => { if (resumed.current && !checking && routeStage > maximumStage) setStage(maximumStage); }, [routeStage, maximumStage, checking]);
  useEffect(() => {
    if (!editor.form) return;
    const run = ++validation.current, input = editor.form; setChecking(true);
    const timer = setTimeout(() => {
      void courseServices.validate(id, input).then(result => { if (alive.current && run === validation.current && input === latestForm.current) applyChecklist(result); }, value => { if (alive.current && run === validation.current) { setCheckError(value as Error); setChecking(false); } });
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
    if (!focusPath || pending) return;
    let path = focusPath === "thumbnailId" ? "imageIds" : focusPath, target: HTMLElement | null | undefined;
    while (path && !target) { target = form.current?.querySelector<HTMLElement>(`[data-course-path="${CSS.escape(path)}"]`); path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : ""; }
    target ||= form.current?.querySelector<HTMLElement>(".course-editor-content");
    if (target) { let disclosure = target.closest("details"); while (disclosure) { disclosure.open = true; disclosure = disclosure.parentElement?.closest("details") || null; } const control = target.querySelector<HTMLElement>('[role="textbox"][contenteditable="true"]') || target.querySelector<HTMLElement>("input,select,textarea,button") || target; if (!control.matches('input,select,textarea,button,[role="textbox"]')) control.tabIndex = -1; control.focus({ preventScroll: true }); control.scrollIntoView({ block: "nearest" }); setFocusPath(""); }
  }, [focusPath, stage, pending]);
  useLayoutEffect(() => {
    if (pending || editor.saving || !savedPosition.current) return;
    const position = savedPosition.current; savedPosition.current = undefined;
    window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
  }, [pending, editor.saving]);
  const activeError = error || (editor.error ? courseFormError(editor.error) : undefined);
  const displayError = activeError || (checkError ? courseFormError(checkError) : undefined);
  const fields = { ...Object.fromEntries((issues || []).filter(issue => attemptedStage !== undefined && stageFor(issue.path) === attemptedStage).map(issue => [issue.path, courseFieldMessage(issue.message)])), ...(displayError instanceof ServiceError ? Object.fromEntries(Object.entries(displayError.fields).map(([path, value]) => [courseErrorPath(path), courseFieldMessage(value)])) : {}) };
  const change = (fn: (data: CourseData) => CourseData) => { setNotice(""); setError(undefined); setMaximumStage(current => Math.min(current, stage)); setChecking(true); editor.update(fn); };
  function jump(path: string, available = maximumStage) { const target = stageFor(path); if (target > available) return; const next = new URLSearchParams(query); next.set("stage", String(target)); const lessonIndex = /^lessons\.(\d+)/.exec(path), exerciseIndex = /^exercises\.(\d+)/.exec(path); const selectedLesson = lessonIndex ? latestForm.current?.lessons[Number(lessonIndex[1])]?.id : exerciseIndex ? latestForm.current?.exercises[Number(exerciseIndex[1])]?.lessonId : undefined; if (selectedLesson) next.set("lesson", selectedLesson); setQuery(next, { replace: true }); setFocusPath(path); }
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setPending(true); setError(undefined); setNotice("");
    try { await action(); }
    catch (value) { if (alive.current && !(value instanceof DOMException && value.name === "AbortError")) { const failure = courseFormError(value); setError(failure); if (failure instanceof ServiceError) { const path = Object.keys(failure.fields)[0]; if (path) jump(path); } } }
    finally { locked.current = false; if (alive.current) setPending(false); }
  }
  async function confirmChange() {
    if (locked.current) throw new Error("Wait for the current save to finish.");
    locked.current = true;
    setPending(true);
    try {
      if (confirmation === "discard" && editor.hasDraft) await courseServices.discard(id, editor.draft!.revision);
      await editor.reload(true);
    } finally {
      locked.current = false;
      if (alive.current) setPending(false);
    }
  }
  async function saveDraft() {
    const position = { x: window.scrollX, y: window.scrollY };
    setAttemptedStage(undefined); setFocusPath("");
    await editor.flush();
    if (alive.current) { savedPosition.current = position; setNotice(editor.hasUnsaved() ? "Draft Saved · New Changes Are Unsaved" : "Draft Saved"); }
  }
  async function preview() {
    const saved = await editor.flush(), result = await courseServices.editorStage(id, saved.revision, 4);
    if (!alive.current || editor.hasUnsaved()) throw new DOMException("The course changed.", "AbortError");
    applyChecklist(result);
    navigate(`/workspace/courses/${encodeURIComponent(id)}/preview?fromStage=${stage}`);
  }
  async function publish() { const saved = await editor.flush(); const result = await courseServices.publish(id, saved.revision, saved.data.updateMessage); if (alive.current) navigate(`/learning/courses/${encodeURIComponent(result.courseId)}`); }
  async function advance(target: number) {
    if (target <= stage) { setStage(target); return; }
    setAttemptedStage(stage);
    const saved = await editor.flush();
    if (!alive.current || editor.hasUnsaved()) throw new DOMException("The course changed.", "AbortError");
    setNotice("Draft Saved");
    const input = latestForm.current!;
    const check = await courseServices.validate(id, input);
    if (!alive.current || input !== latestForm.current) throw new DOMException("The course changed.", "AbortError");
    applyChecklist(check);
    if (target > check.maximumStage) { const issue = check.issues.find(item => stageFor(item.path) < target); if (issue) { setAttemptedStage(stageFor(issue.path)); jump(issue.path, check.maximumStage); } return; }
    const result = await courseServices.editorStage(id, saved.revision, target);
    if (!alive.current || editor.hasUnsaved()) throw new DOMException("The course changed.", "AbortError");
    applyChecklist(result); setAttemptedStage(undefined); setStage(result.stage);
  }
  if (editor.loading || options.loading) return <div className="course-editor-opening"><Pending label="Opening Course Editor…" /></div>;
  if (!editor.form || !editor.course || !options.data) return <div className="course-editor-opening"><ErrorBox error={editor.error || options.error} /><button className="button subtle" onClick={() => { void editor.reload(); void options.refresh(); }}>Retry</button></div>;
  if (!initialized) return <div className="course-editor-opening"><ErrorBox error={checkError ? courseFormError(checkError) : undefined} hideFields />{checkError ? <button className="button subtle" onClick={() => void editor.reload()}>Retry Opening Course Editor</button> : <Pending label="Opening Course Editor…" />}</div>;
  const data = editor.form, props = { data, change, files, options: options.data, error: (path: string) => fields[path] };
  const currentRequirements = !checking && !checkError ? (issues || []).filter(issue => stageFor(issue.path) === stage) : [];
  const savedChanges = !!editor.course.publishedVersion && !!editor.hasDraft;
  return <div className={`course-editor course-operational operational-page learning-course-editor learning-course-editor-stage-${stage}`} ref={form}>
    <header className="course-page-heading"><div><h1>{editor.course.publishedVersion ? "Edit Course" : "Create Course"}</h1><p className="muted">{data.title || "Private Draft"} · Draft</p>{editor.course.demo && <Badge>Demo</Badge>}</div><div className="actions"><button type="button" className="button subtle" disabled={pending || uploading || checking || maximumStage < 4} onClick={() => void run(preview)}>Preview Course</button><button type="button" className="button" disabled={pending || editor.saving} onClick={() => void run(saveDraft)}>Save Draft</button></div></header>
    <p className="hint">Fields marked * are required to continue or publish. You can save an incomplete draft at any time.</p>
    {Object.keys(fields).length > 0 ? <div className="error-box course-validation-summary" role="alert"><div><strong>{displayError?.message || "Complete these fields to continue."}</strong><ul>{Object.entries(fields).map(([path, message]) => <li key={path}><button type="button" className="text-link" onClick={() => jump(path)}>{courseFieldLabel(path)}</button>: {message}</li>)}</ul></div></div> : <ErrorBox error={displayError} hideFields />}
    {(error || editor.error) && <button type="button" className="text-link" disabled={pending || editor.saving} onClick={() => { if (editor.hasUnsaved()) setConfirmation("reload"); else void run(() => editor.reload()); }}>Reload Saved Draft</button>}
    {blocker.state === "blocked" && <div className="course-leave-warning" role="alert"><p>Leave without saving these edits?</p><div className="actions"><button type="button" className="button subtle" onClick={() => blocker.reset()}>Stay</button><button type="button" className="button subtle" onClick={() => blocker.proceed()}>Leave Without Saving</button></div></div>}
    <div className="course-editor-layout"><aside className="course-editor-navigation"><label className="mobile-editor-stage">Course Stage<select value={stage} disabled={pending || uploading} onChange={event => void run(() => advance(Number(event.target.value)))}>{stages.map((label, index) => <option key={index} value={index}>{index + 1}. {label}</option>)}</select></label><nav className="editor-steps" aria-label="Course Editor Stages">{stages.map((label, index) => <button key={label} type="button" disabled={pending || uploading} aria-current={stage === index ? "step" : undefined} className={stage === index ? "active" : ""} onClick={() => void run(() => advance(index))}><span>{index + 1}</span>{label}</button>)}</nav><h2>Course Files</h2><CourseFiles key={id} courseId={id} files={files} ids={data.downloadIds} onChange={update => change(current => ({ ...current, downloadIds: update(current.downloadIds) }))} error={fields.downloadIds} refresh={refreshFiles} onBusy={setGeneralUploadBusy} /></aside>
      <CourseEditorPendingContext.Provider value={pending}><fieldset className="course-editor-content" disabled={pending}>
        {stage === 0 && <CourseDetailsFields {...props} courseId={id} refresh={refreshFiles} setBusy={setUploadBusy} />}{stage === 1 && <CourseLessonsFields {...props} courseId={id} refresh={refreshFiles} setBusy={setUploadBusy} />}{stage === 2 && <CourseAssessmentFields {...props} />}{stage === 3 && <CoursePricingFields {...props} course={editor.course} />}
        {stage === 4 && <div className="form-stack"><h2>Preview &amp; Publish</h2><CheckField path="rightsAttested" label="I have the rights to publish all included material." required checked={data.rightsAttested} change={rightsAttested => change(current => ({ ...current, rightsAttested }))} error={fields.rightsAttested} />
          <CheckField path="testedAttested" label="I followed and tested these instructions with the supplied starting material and tool versions." required checked={data.testedAttested} change={testedAttested => change(current => ({ ...current, testedAttested }))} error={fields.testedAttested} />
          <CheckField path="outcomeCompleteAttested" label="All promised instruction and learning outcomes are complete." required checked={data.outcomeCompleteAttested} change={outcomeCompleteAttested => change(current => ({ ...current, outcomeCompleteAttested }))} error={fields.outcomeCompleteAttested} />
          {!!editor.course.publishedVersion && <TextField path="updateMessage" label="Update Message" required value={data.updateMessage} area change={updateMessage => change(current => ({ ...current, updateMessage }))} error={fields.updateMessage} />}
          <div className="actions"><button type="button" className="button subtle" disabled={uploading || checking || maximumStage < 4} onClick={() => void run(preview)}>Preview as Learner</button><button type="button" className="button primary" disabled={uploading || (!editor.dirty && !editor.hasDraft)} onClick={() => void run(publish)}>{editor.course.publishedVersion ? "Publish Update" : "Publish Course"}</button></div>
        </div>}
        <div className="course-stage-actions actions">{stage > 0 && <button type="button" className="button subtle" disabled={uploading} onClick={() => setStage(stage - 1)}>Previous Stage</button>}<span className="course-stage-save-state" role="status">{pending || editor.saving ? "Saving…" : activeError && editor.dirty ? "Could Not Save · Unsaved Changes" : editor.dirty ? "Unsaved Changes" : notice || "Draft Saved"}</span><button type="button" className="button subtle" disabled={pending || editor.saving} onClick={() => void run(saveDraft)}>Save Draft</button>{stage < stages.length - 1 && <button type="button" className="button" disabled={uploading || editor.saving} onClick={() => void run(() => advance(stage + 1))}>Save &amp; Continue</button>}</div>
      </fieldset></CourseEditorPendingContext.Provider>
      {currentRequirements.length > 0 && <aside className="course-publication-checklist" aria-label="Required to Continue"><h2>Required to Continue</h2><ul>{currentRequirements.map((issue, index) => <li key={`${issue.path}:${index}`}><button type="button" className="text-link" disabled={uploading || pending} onClick={() => { setAttemptedStage(stage); jump(issue.path); }}>{courseFieldLabel(issue.path)}: {courseFieldMessage(issue.message)}</button></li>)}</ul></aside>}
    </div>
    {!!editor.course.publishedVersion && (savedChanges || editor.dirty) && <div className="course-secondary-actions"><button type="button" className="button subtle" disabled={pending || editor.saving} onClick={() => setConfirmation("discard")}>Discard Changes</button></div>}

    {confirmation && <Confirm
      title={confirmation === "discard" ? "Discard Changes" : "Reload Saved Draft"}
      body={confirmation === "discard" ? "Discard unpublished changes? The published course will remain available." : "Replace your unsaved edits with the saved draft?"}
      confirmLabel={confirmation === "discard" ? "Discard Changes" : "Reload Saved Draft"}
      onClose={() => setConfirmation(undefined)}
      onConfirm={confirmChange}
    />}
  </div>;
}
