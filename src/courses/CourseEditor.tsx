import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CaretDown,
  CaretUp,
  Plus,
  SidebarSimple
} from "@/components/icons";
import { useBlocker, useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { shareState } from "../components/ShareToAlloyModal";
import { useApp } from "../app/state";
import { useExpansion } from "../app/expansion";
import { Badge, ErrorBox, Modal } from "../components/ui";
import { LoadingIcon, PublishingOverlay } from "../components/loading/Loaders";
import { ListingMigrationModal } from "../components/ListingMigrationModal";
import { ServiceError } from "../domain/models";
import type {
  CourseArea,
  CourseChecklist,
  CourseData,
  CourseFile,
  CourseIssue
} from "../domain/courses";
import { courseServices } from "../services/courses";
import {
  courseChecklistForForm,
  courseErrorPath,
  courseIssueText,
  courseFieldMessage,
  courseFormError
} from "./courseFormErrors";
import { useCourseDraft } from "./useCourseDraft";
import { CourseFiles, CourseMaterialPicker } from "./CourseFiles";
import { CoursePageFields, CourseEditorPendingContext } from "./CourseEditorFields";
import { CourseLessonsFields } from "./CourseLessonEditor";
import { CourseOutlineEditor } from "./CourseOutlineEditor";
import { CourseAssessmentFields } from "./CourseAssessmentFields";
import { CoursePublish, courseSellItems } from "./CoursePublish";
import { CourseListingCard } from "./CourseListingCard";
import { readyToSell, useSellingReadiness } from "../components/ReadyToSell";
import { CourseWorkspaceMenu } from "./CourseWorkspaceMenu";
import { CourseDeleteDialog } from "./CourseDeleteDialog";
import { courseAuthoringTitle } from "./courseAuthoring";
import { addLesson, removeDocumentNode } from "./courseOutline";
import { coursePath } from "./coursePaths";
import type { CourseMediaKind } from "./course-content";
import "./courses.css";
import "./foundry-learning.css";
import "./course-authoring.css";
import { SellingRequirements, sellingRequirementsOf } from "../components/SellingRequirements";
import { trackWorkflow } from "../app/siteActivity";
import { PageLoader } from "../components/loading/Loaders";

/** Two editor tabs. The course page and publishing share the first; older "publish" links
 * open it too. */
const areas = [
  { id: "course-page", label: "1. Course Details & Pricing" },
  { id: "lessons", label: "2. Lessons" }
] as const;
const areaFor = (path: string): CourseArea =>
  /^(lessons|sections|exercises|assessments|outlineOrder|materialIds|downloadIds|downloadNames)\b/.test(
    path
  )
    ? "lessons"
    : /^(pricing|reuse|attribution|rightsAttested|testedAttested|outcomeCompleteAttested|updateMessage)\b/.test(
          path
        )
      ? "course-page"
      : "course-page";
export function CourseEditor() {
  const { courseId = "" } = useParams();
  const { data } = useApp();
  return (
    <CourseEditorBody
      key={`${data.session.profileId}:${courseId}`}
      id={courseId}
      profileId={data.session.profileId || ""}
    />
  );
}
function CourseEditorBody({ id, profileId }: { id: string; profileId: string }) {
  const { toast } = useApp();
  const editor = useCourseDraft(id),
    navigate = useNavigate(),
    location = useLocation(),
    [query, setQuery] = useSearchParams();
  const options = useExpansion("course-options", () => courseServices.options());
  const sellReadiness = useSellingReadiness(
    "learning",
    editor.form?.pricing.mode === "paid"
  );
  const requestedArea = query.get("area");
  const oldArea: Record<string, CourseArea> = {
    details: "course-page",
    pricing: "course-page",
    review: "course-page",
    publish: "course-page"
  };
  const oldStage: CourseArea[] = ["course-page", "lessons", "lessons", "course-page", "course-page"];
  const area: CourseArea = areas.some(item => item.id === requestedArea)
    ? (requestedArea as CourseArea)
    : oldArea[requestedArea || ""] ||
      (query.has("stage") ? oldStage[Number(query.get("stage"))] : undefined) ||
      "course-page";
  const observedArea = useRef<CourseArea | undefined>(undefined);
  useEffect(() => {
    if (observedArea.current === area) return;
    trackWorkflow("course-publish", area, observedArea.current === undefined ? "enter" : "step");
    observedArea.current = area;
  }, [area]);
  const [files, setFiles] = useState<CourseFile[]>([]),
    [uploads, setUploads] = useState<Set<string>>(() => new Set());
  const [checklist, setChecklist] = useState<CourseChecklist>(),
    [issues, setIssues] = useState<CourseIssue[]>([]),
    [error, setError] = useState<Error>(),
    [checkError, setCheckError] = useState<Error>(),
    [checking, setChecking] = useState(false),
    [pending, setPending] = useState(false),
    [publishing, setPublishing] = useState(false),
    [migrateOpen, setMigrateOpen] = useState(false),
    [replacing, setReplacing] = useState(false),
    [readinessOpen, setReadinessOpen] = useState(false);
  const [focus, setFocus] = useState<{ path: string; request: number }>(),
    [removeAssessment, setRemoveAssessment] = useState<string>(),
    [discard, setDiscard] = useState(false),
    [recoveryOpen, setRecoveryOpen] = useState(false),
    [deleteOpen, setDeleteOpen] = useState(false),
    [unpublishOpen, setUnpublishOpen] = useState(false),
    [unpublishPending, setUnpublishPending] = useState(false),
    [unpublishError, setUnpublishError] = useState<Error>(),
    [sidebarHidden, setSidebarHidden] = useState(false),
    [sidebarTab, setSidebarTab] = useState<"outline" | "files">("outline");
  const [picker, setPicker] = useState<{
    kind: CourseMediaKind;
    resolve: (id?: string | string[]) => void;
  }>();
  const unpublishBusy = useRef(false),
    cancelUnpublish = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (unpublishOpen) cancelUnpublish.current?.focus();
  }, [unpublishOpen]);
  const allowLeave = useRef(false),
    alive = useRef(true),
    lock = useRef(false),
    form = useRef<HTMLDivElement>(null),
    validation = useRef(0),
    latest = useRef(editor.form),
    pickerRef = useRef(picker);
  latest.current = editor.form;
  pickerRef.current = picker;
  const uploading = uploads.size > 0,
    editingLocked = publishing || replacing;
  const setBusy = useCallback(
    (key: string, value: boolean) =>
      setUploads(current => {
        const next = new Set(current);
        if (value) next.add(key);
        else next.delete(key);
        return next;
      }),
    []
  );
  const onBusy = useCallback((value: boolean) => setBusy("materials", value), [setBusy]);
  const onPickerBusy = useCallback(
    (value: boolean) => setBusy("material-picker", value),
    [setBusy]
  );
  const refresh = useCallback(async () => {
    const result = await courseServices.uploads(id);
    if (alive.current) setFiles(result.files);
  }, [id]);
  const validateForm = useCallback(
    async (input: CourseData, visible = input) => {
      try {
        return courseChecklistForForm(await courseServices.validate(id, input), visible);
      } catch (cause) {
        throw courseFormError(cause, visible);
      }
    },
    [id]
  );
  useEffect(() => {
    alive.current = true;
    void refresh().catch(value => setError(value as Error));
    return () => {
      alive.current = false;
      pickerRef.current?.resolve(undefined);
    };
  }, [refresh]);
  useEffect(() => {
    if (editor.checklist) setChecklist(editor.checklist);
  }, [editor.checklist]);
  useEffect(() => {
    if (!editor.form) return;
    const validationSequence = validation;
    setChecking(true);
    const run = ++validation.current,
      input = editor.form;
    const timer = setTimeout(() => {
      void validateForm(input).then(
        result => {
          if (alive.current && run === validation.current) {
            setChecklist(result);
            setCheckError(undefined);
            setChecking(false);
            setIssues(current =>
              current.flatMap(issue => {
                const updated = result.issues.find(item => item.path === issue.path);
                return updated ? [updated] : [];
              })
            );
          }
        },
        value => {
          if (alive.current && run === validation.current) {
            setCheckError(value as Error);
            setChecking(false);
          }
        }
      );
    }, 650);
    return () => {
      clearTimeout(timer);
      validationSequence.current++;
    };
  }, [validateForm, editor.form]);
  useEffect(() => {
    if (query.has("stage") || (requestedArea && requestedArea !== area)) {
      const next = new URLSearchParams(query);
      next.delete("stage");
      next.set("area", area);
      setQuery(next, { replace: true, preventScrollReset: true });
    }
  }, [area, query, requestedArea, setQuery]);
  const hasEditorForm = !!editor.form;
  const positionKey = `foundry:course-position:${profileId}:${id}`;
  useLayoutEffect(() => {
    if (editor.loading || options.loading || !hasEditorForm || !form.current) return;
    let frame = 0;
    try {
      const raw = sessionStorage.getItem(positionKey);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.url === location.pathname + location.search && Number.isFinite(saved.y)) {
          frame = requestAnimationFrame(() => {
            window.scrollTo({ top: saved.y, behavior: "instant" });
            sessionStorage.removeItem(positionKey);
          });
        }
      }
    } catch {
      /* Position recovery is optional; course recovery is handled separately. */
    }
    return () => cancelAnimationFrame(frame);
  }, [
    editor.loading,
    options.loading,
    hasEditorForm,
    positionKey,
    location.pathname,
    location.search
  ]);
  const change = (fn: (data: CourseData) => CourseData) => {
    setError(undefined);
    setIssues([]);
    editor.update(fn);
  };
  const select = (kind: "lesson" | "assessment", selected: string) => {
    const next = new URLSearchParams(query);
    next.set("area", "lessons");
    next.delete(kind === "lesson" ? "assessment" : "lesson");
    next.set(kind, selected);
    setQuery(next, { replace: true, preventScrollReset: true });
  };
  const setArea = (value: CourseArea) => {
    const next = new URLSearchParams(query);
    next.set("area", value);
    setQuery(next, { replace: true, preventScrollReset: true });
  };
  const selectedLesson =
    editor.form?.lessons.find(item => item.id === query.get("lesson"))?.id ||
    editor.form?.lessons[0]?.id;
  const selectedAssessment = editor.form?.assessments.find(
    item => item.id === query.get("assessment")
  )?.id;
  function jump(path: string) {
    const next = new URLSearchParams(query);
    next.set("area", areaFor(path));
    const data = latest.current;
    const lesson = /^lessons\.(\d+)/.exec(path),
      exercise = /^exercises\.(\d+)/.exec(path),
      assessment = /^assessments\.(\d+)/.exec(path);
    if (lesson || exercise) {
      const value = lesson
        ? data?.lessons[Number(lesson[1])]?.id
        : data?.exercises[Number(exercise![1])]?.lessonId;
      if (value) next.set("lesson", value);
      next.delete("assessment");
    }
    if (assessment) {
      const value = data?.assessments[Number(assessment[1])]?.id;
      if (value) next.set("assessment", value);
      next.delete("lesson");
    }
    setQuery(next, { replace: true, preventScrollReset: true });
    setFocus(current => ({ path, request: (current?.request || 0) + 1 }));
  }
  useLayoutEffect(() => {
    if (!focus || pending || /^lessons\.\d+\.body\./.test(focus.path)) return;
    const timer = setTimeout(() => {
      let path = focus.path === "thumbnailId" ? "imageIds" : focus.path;
      let target: HTMLElement | null | undefined;
      while (path && !target) {
        target = form.current?.querySelector<HTMLElement>(
          `[data-course-path="${CSS.escape(path)}"]`
        );
        path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : "";
      }
      if (!target) return;
      let details = target.closest("details");
      while (details) {
        details.open = true;
        details = details.parentElement?.closest("details") || null;
      }
      const first = target.querySelector<HTMLElement>(
        '[contenteditable="true"],input,select,textarea,button'
      );
      // A rich text field's toolbar comes before its text, so its first control is Text Style.
      const control =
        (first?.closest(".foundry-rich-text-toolbar") &&
          target.querySelector<HTMLElement>('[contenteditable="true"]')) ||
        first ||
        target;
      if (control === target) control.tabIndex = -1;
      control.focus({ preventScroll: true });
      control.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
    return () => clearTimeout(timer);
  }, [focus, area, selectedLesson, selectedAssessment, pending]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allowLeave.current &&
      (editor.hasUnsaved() || uploading) &&
      currentLocation.pathname !== nextLocation.pathname
  );
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    try {
      await action();
    } catch (value) {
      if (alive.current && !(value instanceof DOMException && value.name === "AbortError")) {
        const failure = courseFormError(value);
        setError(failure);
        if (failure instanceof ServiceError) {
          const entries = Object.entries(failure.fields).map(([path, message]) => ({
            path: courseErrorPath(path),
            message: courseFieldMessage(message)
          }));
          setIssues(entries);
          if (entries[0]) jump(entries[0].path);
        }
      }
    } finally {
      lock.current = false;
      if (alive.current) setPending(false);
    }
  }
  async function saveDraft() {
    await editor.flush();
    toast?.("Course Draft Saved");
  }
  function createFirstLesson() {
    const lessonId = crypto.randomUUID();
    change(current => addLesson(current, undefined, undefined, lessonId).data);
    select("lesson", lessonId);
  }
  /** Reloads the course after an action outside the draft (unpublishing, a sale), saving the
   * latest edits first so none are lost. */
  async function reloadCourse() {
    await editor.flush();
    await editor.reload();
  }
  async function unpublish() {
    if (!editor.course || unpublishBusy.current) return;
    unpublishBusy.current = true;
    setUnpublishPending(true);
    setUnpublishError(undefined);
    try {
      await courseServices.action(id, editor.course.revision, "unpublish");
      setUnpublishOpen(false);
      await reloadCourse();
    } catch (e) {
      setUnpublishError(e instanceof Error ? e : new Error("The course could not be updated. Retry."));
    } finally {
      unpublishBusy.current = false;
      setUnpublishPending(false);
    }
  }
  const closeUnpublish = () => {
    if (unpublishBusy.current) return;
    setUnpublishOpen(false);
    setUnpublishError(undefined);
  };
  /** Opens the learner preview of the whole course; the catalog card previews beside the form. */
  async function preview() {
    await editor.flush();
    if (editor.hasUnsaved()) throw new Error("Save your latest changes before previewing.");
    const returnTo = location.pathname + location.search;
    try {
      sessionStorage.setItem(positionKey, JSON.stringify({ url: returnTo, y: window.scrollY }));
    } catch {
      /* Position recovery does not affect the saved draft. */
    }
    navigate(coursePath(id, { preview: true, returnTo }));
  }
  // A paid course opens Selling Requirements instead of a generic error; the draft stays saved.
  // "publish" retries the publish after setup; "setup" only completes the requirements.
  const [sellingOpen, setSellingOpen] = useState<false | "publish" | "setup">(false);
  async function publishCourse() {
    setPublishing(true);
    let navigatingAway = false;
    try {
      if (uploading)
        throw new Error("Wait for files to finish uploading.");
      const saved = await editor.flush();
      const result = await validateForm(saved.data, latest.current || saved.data);
      setChecklist(result);
      setIssues(result.issues);
      if (result.issues.length) {
        jump(result.issues[0].path);
        return;
      }
      const republishing = !!editor.course?.publishedVersion;
      try {
        await courseServices.publish(id, saved.revision, saved.data.updateMessage);
      } catch (cause) {
        if (sellingRequirementsOf(cause)) {
          setSellingOpen("publish");
          return;
        }
        throw cause;
      }
      // Like the Marketplace editor, a successful publish opens the live page.
      allowLeave.current = true;
      navigatingAway = true;
      editor.forgetRecovery();
      toast(republishing ? "Course changes published." : "Course published.");
      // The live course page offers a post on Alloy Home; an update names its new version.
      navigate(coursePath(id), {
        state: shareState({
          kind: "course",
          id,
          title: saved.data.title.trim(),
          ...(republishing ? { version: String((editor.course?.publishedVersion ?? 0) + 1) } : {})
        })
      });
    } finally {
      if (!navigatingAway) setPublishing(false);
    }
  }
  function requestMedia(kind: CourseMediaKind) {
    return new Promise<string | string[] | undefined>(resolve => {
      pickerRef.current?.resolve(undefined);
      setPicker({ kind, resolve });
    });
  }
  function closePicker(fileId?: string | string[]) {
    picker?.resolve(fileId);
    setPicker(undefined);
  }
  if (editor.loading || options.loading)
    return (
      <div className="course-editor-opening">
        <PageLoader label="Opening Course Workspace…" />
      </div>
    );
  if (!editor.form || !editor.course || !options.data)
    return (
      <div className="course-editor-opening">
        <ErrorBox error={editor.error || options.error} />
        <button
          className="button subtle"
          onClick={() => {
            void editor.reload().catch(() => undefined);
            void options.refresh();
          }}
        >
          Retry
        </button>
      </div>
    );
  const data = editor.form,
    course = editor.course;
  const failure = error || (editor.error ? courseFormError(editor.error) : undefined);
  const fields = Object.fromEntries([
    ...issues.map(issue => [issue.path, courseFieldMessage(issue.message)]),
    ...(failure instanceof ServiceError
      ? Object.entries(failure.fields).map(([path, message]) => [
          courseErrorPath(path),
          courseFieldMessage(message)
        ])
      : [])
  ]);
  const fieldError = (path: string): string | undefined =>
    fields[path] || Object.entries(fields).find(([key]) => key.startsWith(`${path}.`))?.[1];
  const props = { data, change, files, options: options.data, error: fieldError };
  const status = editor.saving
    ? "Saving"
    : editor.error
      ? "Save Failed"
      : editor.dirty
        ? "Unsaved Changes"
        : editor.lastSavedAt
          ? "Saved"
          : "Draft ready";
  const canDiscard = !!course.publishedVersion && (editor.hasDraft || editor.dirty);
  const publication =
    (course.state === "published"
      ? `Published · Version ${course.publishedVersion}`
      : course.publishedVersion
        ? "Unpublished"
        : "Draft") + (canDiscard ? " · Unpublished Changes" : "");
  const published = course.state === "published";
  const readinessIssues = [
    ...new Map(
      (checklist?.issues || []).map(issue => {
        const text = courseIssueText(issue, data, files);
        return [issue.path || text, { issue, text }] as const;
      })
    ).values()
  ];
  const sellBlocked = data.pricing.mode === "paid" && !readyToSell(sellReadiness, courseSellItems(data.rightsAttested));
  const blockers = [
    ...readinessIssues.map(item => item.text),
    ...(sellBlocked ? ["The Paid Course Checklist"] : [])
  ];
  const blockerLabels = blockers.map(item => item.split(":")[0].trim());
  // Step 1 ownership uses the same mapping as jump(), so the redirect lands on the tab that owns the field.
  const firstDetailsIssue = readinessIssues.find(({ issue }) => areaFor(issue.path) === "course-page")?.issue;
  const detailsBlocked = !!firstDetailsIssue || sellBlocked;
  // A published course with nothing unpublished has nothing to publish, so What Changed is not asked for.
  const upToDate = course.state === "published" && !editor.hasDraft && !editor.dirty;
  const blockedReason = uploading
    ? "Wait for files to finish uploading."
    : editor.conflict
      ? "Resolve the draft conflict before publishing."
      : undefined;
  const retryChecklist = () =>
    void run(async () => {
      const input = latest.current!;
      setChecking(true);
      try {
        const result = await validateForm(input);
        if (input === latest.current) {
          setChecklist(result);
          setCheckError(undefined);
        }
      } finally {
        setChecking(false);
      }
    });
  return (
    <div
      ref={form}
      className="course-editor course-operational operational-page course-authoring-workspace"
      data-area={area}
    >
      <header className="course-workspace-header">
        <div className="course-workspace-identity">
          <Link className="back-link" to="/workspace/store?tab=courses">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Courses
          </Link>
          <h1 className="course-workspace-title">{courseAuthoringTitle(data.title)}</h1>
          <div className="course-workspace-status">
            {course.demo && <Badge>Sample</Badge>}
            <Badge>{publication}</Badge>
            <span
              role="status"
              aria-live="polite"
              className={editor.error ? "is-error" : undefined}
            >
              {status}
            </span>
            {editor.error && !editor.conflict && (
              <button
                type="button"
                className="text-link"
                disabled={pending || editor.saving}
                onClick={() => void run(saveDraft)}
              >
                Retry
              </button>
            )}
            {upToDate ? (
              <span className="course-footer-status" data-ready="true">
                ✓ Published
              </span>
            ) : checking && !checklist ? (
              <span className="course-footer-status">Checking requirements…</span>
            ) : checkError ? (
              <span className="course-footer-status">
                Requirements could not be checked.{" "}
                <button type="button" className="text-link" onClick={retryChecklist}>
                  Retry
                </button>
              </span>
            ) : blockers.length ? (
              <div className="course-readiness-group">
                <details
                  className="course-readiness"
                  open={readinessOpen}
                  onToggle={e => setReadinessOpen(e.currentTarget.open)}
                >
                  <summary>
                    {blockers.length} Required {blockers.length === 1 ? "Item" : "Items"} Left
                    {readinessOpen ? <CaretUp size={14} /> : <CaretDown size={14} />}
                  </summary>
                  <ul className="course-readiness-popover" aria-label="Publication Readiness">
                    {readinessIssues.map(({ issue, text }) => (
                      <li key={issue.path || text}>
                        <button
                          type="button"
                          onClick={() => {
                            setReadinessOpen(false);
                            setIssues(checklist?.issues || [issue]);
                            jump(issue.path);
                          }}
                        >
                          {text}
                        </button>
                      </li>
                    ))}
                    {sellBlocked && (
                      <li className="course-readiness-static">Complete the Paid Course Checklist</li>
                    )}
                  </ul>
                </details>
                <p className="course-missing">
                  Missing: {blockerLabels.slice(0, 3).join(", ")}
                  {blockerLabels.length > 3 && `, and ${blockerLabels.length - 3} more`}
                </p>
              </div>
            ) : (
              <span className="course-footer-status" data-ready="true">
                ✓ Ready to Publish
              </span>
            )}
            {blockedReason && <span className="small muted">{blockedReason}</span>}
          </div>
        </div>
        <div className="course-workspace-header-actions">
          {area === "lessons" && (
            <button
              type="button"
              className="icon-button course-sidebar-toggle"
              aria-controls="course-workspace-sidebar"
              aria-expanded={!sidebarHidden}
              aria-label={sidebarHidden ? "Show Course Sidebar" : "Hide Course Sidebar"}
              title={sidebarHidden ? "Show Course Sidebar" : "Hide Course Sidebar"}
              onClick={() => setSidebarHidden(!sidebarHidden)}
            >
              <SidebarSimple size={18} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="button subtle"
            disabled={pending || editor.saving || !!editor.conflict}
            onClick={() => void run(saveDraft)}
          >
            Save Draft
          </button>
          {area === "course-page" && blockers.length > 0 && !data.lessons.length ? (
            <button
              type="button"
              className="button"
              onClick={() => {
                setArea("lessons");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Next: Lessons →
            </button>
          ) : area === "lessons" && detailsBlocked && !upToDate ? (
            <button
              type="button"
              className="button primary"
              disabled={pending || publishing || !!blockedReason}
              onClick={() => {
                toast("Complete the remaining required fields in Course Details before publishing.");
                setIssues(checklist?.issues || []);
                if (firstDetailsIssue) jump(firstDetailsIssue.path);
                else {
                  setArea("course-page");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            >
              Finish Course Details
            </button>
          ) : (
            <button
              type="button"
              className="button primary"
              disabled={upToDate || publishing || pending || !!blockedReason || blockers.length > 0}
              onClick={() => void run(publishCourse)}
            >
              {upToDate ? (
                "Published"
              ) : publishing ? (
                <>
                  <LoadingIcon size={16} />
                  Publishing…
                </>
              ) : course.publishedVersion ? (
                "Publish Changes"
              ) : data.pricing.mode === "paid" ? (
                "Publish Paid Course"
              ) : (
                "Publish Free Course"
              )}
            </button>
          )}
          <CourseWorkspaceMenu label="More">
            <button
              type="button"
              disabled={pending || uploading || !!editor.conflict}
              onClick={() => void run(preview)}
            >
              Preview Course
            </button>
            <Link to={`/workspace/courses/${encodeURIComponent(id)}/dashboard`}>Dashboard</Link>
            {course.publishedVersion > 0 && (
              <Link to={coursePath(id)}>View Published Course</Link>
            )}
            <button
              type="button"
              disabled={pending || uploading}
              onClick={() => setMigrateOpen(true)}
            >
              Move Listing
            </button>
            {published && (
              <button
                type="button"
                disabled={unpublishPending}
                onClick={() => {
                  setUnpublishError(undefined);
                  setUnpublishOpen(true);
                }}
              >
                Unpublish Course
              </button>
            )}
            {canDiscard && (
              <button
                type="button"
                disabled={pending || editor.saving || uploading}
                onClick={() => setDiscard(true)}
              >
                Discard Unpublished Changes
              </button>
            )}
            <button
              type="button"
              className="danger-text"
              disabled={pending || editor.saving || uploading}
              onClick={() => setDeleteOpen(true)}
            >
              {course.publishedVersion ? "Delete Course" : "Delete Draft"}
            </button>
          </CourseWorkspaceMenu>
        </div>
      </header>
      <nav className="tab-bar course-editor-tabs" aria-label="Course Editor">
        {areas.map(({ id: areaId, label }) => (
          <button
            key={areaId}
            type="button"
            className={area === areaId ? "active" : undefined}
            aria-current={area === areaId ? "page" : undefined}
            onClick={() => setArea(areaId)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div
        className="course-workspace-layout"
        data-area={area}
        data-sidebar={sidebarHidden || area !== "lessons" ? "hidden" : undefined}
      >
        {/* The sidebar is the Lessons tab's; it stays mounted so a file upload carries on. */}
        <aside
          id="course-workspace-sidebar"
          className="course-workspace-sidebar"
          inert={editingLocked}
          hidden={area !== "lessons"}
        >
          {area === "lessons" && (
            <div
              className="sub-filter-pills course-sidebar-tabs"
              role="tablist"
              aria-label="Course Sidebar"
              onKeyDown={event => {
                // Arrow keys move between the two tabs, following the tab pattern.
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const next =
                  event.key === "Home" ? "outline" : event.key === "End" ? "files" : sidebarTab === "outline" ? "files" : "outline";
                setSidebarTab(next);
                event.currentTarget.querySelector<HTMLElement>(`#course-sidebar-tab-${next}`)?.focus();
              }}
            >
              {(
                [
                  ["outline", "Outline"],
                  ["files", "Files"]
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={`course-sidebar-tab-${tab}`}
                  aria-controls={`course-sidebar-panel-${tab}`}
                  aria-selected={sidebarTab === tab}
                  tabIndex={sidebarTab === tab ? 0 : -1}
                  className={sidebarTab === tab ? "active" : undefined}
                  onClick={() => setSidebarTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {area === "lessons" && (
            <div
              role="tabpanel"
              id="course-sidebar-panel-outline"
              aria-labelledby="course-sidebar-tab-outline"
              hidden={sidebarTab !== "outline"}
            >
              <CourseOutlineEditor
                courseId={id}
                data={data}
                change={change}
                selected={selectedAssessment || selectedLesson}
                select={select}
                disabled={editingLocked}
              />
            </div>
          )}
          {/* Files stay mounted while the Outline tab shows, so an upload in progress carries on. */}
          <div
            role={area === "lessons" ? "tabpanel" : undefined}
            id="course-sidebar-panel-files"
            aria-labelledby={area === "lessons" ? "course-sidebar-tab-files" : undefined}
            hidden={area === "lessons" && sidebarTab !== "files"}
          >
            <CourseFiles
              courseId={id}
              data={data}
              change={change}
              persist={editor.persist}
              files={files}
              refresh={refresh}
              onBusy={onBusy}
              error={fieldError("materialIds") || fieldError("downloadIds")}
              fieldError={fieldError}
              onSelectLesson={lesson => select("lesson", lesson)}
            />
          </div>
        </aside>
        <div className="course-workspace-main">
          <div className="course-workspace-feedback">
            {editor.recoveryNotice && (
              <p className="notice" role="status">
                {editor.recoveryNotice}
              </p>
            )}
            {editor.recoveryError && (
              <p role="alert" className="field-error">
                {editor.recoveryError}
              </p>
            )}
            {editor.conflict && (
              <div className="notice" role="alert">
                A newer draft was saved elsewhere. Your unsaved edits are still on this device.{" "}
                <button type="button" className="text-link" onClick={() => setRecoveryOpen(true)}>
                  Review Saved and Local Work
                </button>
              </div>
            )}
            {issues.length > 0 && (
              <div className="error-box course-validation-summary" role="alert">
                <strong>Check these fields. Your work is still here.</strong>
                <ul>
                  {issues.map((issue, index) => (
                    <li key={`${issue.path}:${index}`}>
                      <button type="button" className="text-link" onClick={() => jump(issue.path)}>
                        {courseIssueText(issue, data, files)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ErrorBox error={failure} hideFields />
          </div>
          <CourseEditorPendingContext.Provider value={editingLocked}>
            <fieldset disabled={editingLocked} className="course-workspace-fields">
              {area === "course-page" && (
                <div className="course-details-layout">
                  <div className="course-details-main">
                    <CoursePageFields
                      {...props}
                      courseId={id}
                      refresh={refresh}
                      setBusy={setBusy}
                      persist={editor.persist}
                    />
                    <CoursePublish
                      {...props}
                      course={course}
                      setupSelling={() => setSellingOpen("setup")}
                      onSaleSaved={() => void reloadCourse().catch(() => undefined)}
                    />
                    <div
                      className="actions end"
                      style={{
                        paddingTop: 16,
                        marginTop: 8,
                        borderTop: "1px solid var(--line)"
                      }}
                    >
                      <button
                        type="button"
                        className="button subtle"
                        disabled={pending || editor.saving || !!editor.conflict}
                        onClick={() => void run(saveDraft)}
                      >
                        Save Draft
                      </button>
                      {blockers.length > 0 && !data.lessons.length ? (
                        <button
                          type="button"
                          className="button"
                          onClick={() => {
                            setArea("lessons");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          Next: Lessons →
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="button primary"
                          disabled={
                            upToDate || publishing || pending || !!blockedReason || blockers.length > 0
                          }
                          onClick={() => void run(publishCourse)}
                        >
                          {upToDate ? (
                            "Published"
                          ) : publishing ? (
                            <>
                              <LoadingIcon size={16} />
                              Publishing…
                            </>
                          ) : course.publishedVersion ? (
                            "Publish Changes"
                          ) : data.pricing.mode === "paid" ? (
                            "Publish Paid Course"
                          ) : (
                            "Publish Free Course"
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <aside className="course-details-aside" aria-label="Live Catalog Card Preview">
                    <p className="small muted">Live Catalog Card Preview</p>
                    <CourseListingCard
                      preview
                      lessonCount={data.lessons.length}
                      course={{
                        ...course,
                        title: data.title,
                        summary: data.summary,
                        thumbnailId: data.imageIds?.[0] ?? data.thumbnailId,
                        difficulty: data.difficulty,
                        pricingMode: data.pricing.mode,
                        price: { amount: data.pricing.amount, currency: "usd" }
                      }}
                    />
                  </aside>
                </div>
              )}
              {area === "lessons" &&
                (selectedAssessment ? (
                  <CourseAssessmentFields
                    key={selectedAssessment}
                    {...props}
                    selectedId={selectedAssessment}
                    onRemove={setRemoveAssessment}
                  />
                ) : selectedLesson ? (
                  <CourseLessonsFields
                    {...props}
                    courseId={id}
                    lessonId={selectedLesson}
                    selectLesson={value => select("lesson", value)}
                    selectAssessment={value => select("assessment", value)}
                    requestMedia={requestMedia}
                    issuePath={focus?.path}
                    issueRequest={focus?.request}
                    disabled={editingLocked}
                  />
                ) : (
                  <section className="course-first-lesson" data-course-path="lessons">
                    <BookOpen size={34} weight="light" aria-hidden="true" />
                    <h2>Start with your first lesson.</h2>
                    <button type="button" className="button primary" onClick={createFirstLesson}>
                      <Plus size={17} aria-hidden="true" />
                      Add Lesson
                    </button>
                    {fields.lessons && (
                      <p role="alert" className="field-error">
                        {fields.lessons}
                      </p>
                    )}
                  </section>
                ))}
            </fieldset>
          </CourseEditorPendingContext.Provider>
        </div>
      </div>
      {unpublishOpen && (
        <Modal title="Unpublish Course" onClose={closeUnpublish} dismissible={!unpublishPending}>
          <p>
            Unpublish <strong>{courseAuthoringTitle(data.title)}</strong>? It will leave the public
            catalogue. Existing learners retain access.
          </p>
          <ErrorBox error={unpublishError} />
          <div className="actions end">
            <button
              ref={cancelUnpublish}
              type="button"
              className="button subtle"
              autoFocus
              disabled={unpublishPending}
              onClick={closeUnpublish}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              disabled={unpublishPending}
              onClick={() => void unpublish()}
            >
              {unpublishPending ? "Unpublishing…" : "Unpublish Course"}
            </button>
          </div>
        </Modal>
      )}
      {deleteOpen && (
        <CourseDeleteDialog
          courseId={id}
          title={courseAuthoringTitle(data.title)}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            allowLeave.current = true;
            editor.forgetRecovery();
            navigate("/workspace/courses", {
              replace: true,
              state: { deletedCourse: courseAuthoringTitle(data.title) }
            });
          }}
        />
      )}
      {sellingOpen && (
        <SellingRequirements
          scope="learning"
          close={() => setSellingOpen(false)}
          resume={sellingOpen === "setup" ? async () => undefined : publishCourse}
        />
      )}
      {picker && (
        <CourseMaterialPicker
          courseId={id}
          files={files}
          kind={picker.kind}
          refresh={refresh}
          persist={editor.persist}
          onChoose={fileId => closePicker(fileId)}
          onClose={() => closePicker()}
          onBusy={onPickerBusy}
          data={data}
        />
      )}
      {removeAssessment && (
        <Modal title="Delete Assessment" onClose={() => setRemoveAssessment(undefined)}>
          <p>
            Remove this assessment and its placements from the working draft? Published versions and
            previous learner records remain unchanged until publication.
          </p>
          <div className="actions">
            <button
              className="button subtle"
              autoFocus
              onClick={() => setRemoveAssessment(undefined)}
            >
              Cancel
            </button>
            <button
              className="button danger"
              onClick={() => {
                change(current => ({
                  ...current,
                  assessments: current.assessments.filter(item => item.id !== removeAssessment),
                  outlineOrder: current.outlineOrder.filter(value => value !== removeAssessment),
                  lessons: current.lessons.map(item => ({
                    ...item,
                    body: removeDocumentNode(
                      item.body,
                      "courseAssessment",
                      "assessmentId",
                      removeAssessment
                    )
                  }))
                }));
                setRemoveAssessment(undefined);
                const next = new URLSearchParams(query);
                next.delete("assessment");
                setQuery(next, { replace: true, preventScrollReset: true });
              }}
            >
              Delete Assessment
            </button>
          </div>
        </Modal>
      )}
      {discard && (
        <Modal
          title="Discard Unpublished Changes"
          onClose={() => setDiscard(false)}
          dismissible={!pending}
        >
          <p>
            Replace the working draft with the currently published course? Published lessons and
            learner records will remain available.
          </p>
          <ErrorBox error={failure} hideFields />
          <div className="actions">
            <button
              className="button subtle"
              autoFocus
              disabled={pending}
              onClick={() => setDiscard(false)}
            >
              Cancel
            </button>
            <button
              className="button danger"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  if (uploading)
                    throw new Error(
                      "Wait for file uploads to finish before discarding changes."
                    );
                  setReplacing(true);
                  try {
                    const saved = await editor.flush();
                    await courseServices.discard(id, saved.revision);
                    await editor.reload(true);
                    setDiscard(false);
                  } finally {
                    setReplacing(false);
                  }
                })
              }
            >
              Discard Changes
            </button>
          </div>
        </Modal>
      )}
      {recoveryOpen && (
        <Modal
          title="Review Conflicting Drafts"
          onClose={() => setRecoveryOpen(false)}
          dismissible={!pending}
        >
          <p>
            Your local work: <strong>{courseAuthoringTitle(data.title)}</strong>,{" "}
            {data.lessons.length} lessons.
          </p>
          <p>
            Newer saved draft:{" "}
            <strong>{courseAuthoringTitle(editor.remoteDraft?.data.title)}</strong>,{" "}
            {editor.remoteDraft?.data.lessons.length ?? "—"} lessons. Saving local work replaces
            that reviewed revision and keeps published content unchanged.
          </p>
          <ErrorBox error={failure} hideFields />
          <div className="actions">
            <button
              className="button subtle"
              autoFocus
              disabled={pending}
              onClick={() => setRecoveryOpen(false)}
            >
              Keep Reviewing
            </button>
            <button
              className="button subtle"
              disabled={pending || !editor.remoteDraft}
              onClick={() =>
                void run(async () => {
                  setReplacing(true);
                  try {
                    await editor.resolveRecovery("saved");
                    setRecoveryOpen(false);
                  } finally {
                    setReplacing(false);
                  }
                })
              }
            >
              Use Saved Draft
            </button>
            <button
              className="button"
              disabled={pending || !editor.remoteDraft}
              onClick={() =>
                void run(async () => {
                  setReplacing(true);
                  try {
                    await editor.resolveRecovery("local");
                    setRecoveryOpen(false);
                  } finally {
                    setReplacing(false);
                  }
                })
              }
            >
              Save Local Work
            </button>
          </div>
        </Modal>
      )}
      {blocker.state === "blocked" && (
        <Modal title="Save Before Leaving?" onClose={() => blocker.reset()} dismissible={!pending}>
          <p>
            {uploading
              ? "Files are still uploading. Stay on this page until they finish."
              : "You have unsaved changes. A local copy is kept in this browser when possible."}
          </p>
          <ErrorBox error={failure} hideFields />
          <div className="actions">
            <button
              className="button subtle"
              autoFocus
              disabled={pending}
              onClick={() => blocker.reset()}
            >
              Stay
            </button>
            <button
              className="button"
              disabled={pending || uploading || !!editor.conflict}
              onClick={() =>
                void run(async () => {
                  await editor.flush();
                  blocker.proceed();
                })
              }
            >
              Save &amp; Leave
            </button>
            <button
              className="button subtle"
              disabled={pending || uploading}
              onClick={() => blocker.proceed()}
            >
              Leave Without Saving
            </button>
          </div>
        </Modal>
      )}
      <PublishingOverlay
        active={publishing}
        label={course.publishedVersion ? "Publishing changes…" : "Publishing course…"}
      />
      {migrateOpen && (
        <ListingMigrationModal
          sourceKind="course"
          sourceId={id}
          sourceTitle={data.title || course.title}
          onClose={() => setMigrateOpen(false)}
          onMigrated={() => {
            allowLeave.current = true;
          }}
        />
      )}
    </div>
  );
}
