import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Field, Modal } from "../components/ui";
import {
  LESSON_KINDS,
  LESSON_KIND_LABELS,
  lessonKind,
  type CourseData,
  type CourseExercise,
  type CourseLesson,
  type LessonKind
} from "../domain/courses";
import { CourseContentEditor } from "./CourseContentEditor";
import { removeDocumentNode, setLessonKind } from "./courseOutline";
import { LessonKindIcon } from "./LessonKindIcon";
import { CourseLessonActions } from "./CourseOutlineEditor";
import type { CourseMediaKind } from "./course-content";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";
import "./course-lesson-editor.css";

export function CourseLessonsFields({
  data,
  change,
  files,
  error,
  courseId,
  lessonId,
  selectLesson,
  selectAssessment,
  requestMedia,
  issuePath,
  issueRequest,
  disabled
}: EditorFields & {
  courseId: string;
  lessonId?: string;
  selectLesson?: (id: string) => void;
  selectAssessment: (id: string) => void;
  requestMedia: (kind: CourseMediaKind) => Promise<string | string[] | undefined>;
  issuePath?: string;
  issueRequest?: number;
  disabled?: boolean;
}) {
  const selected = data.lessons.find(item => item.id === lessonId) || data.lessons[0];
  const selectedId = selected?.id,
    selectedTitle = selected?.title;
  const [exerciseId, setExerciseId] = useState<string>(),
    [exerciseIssue, setExerciseIssue] = useState<{ path: string; request?: number }>(),
    [removeExercise, setRemoveExercise] = useState<string>();
  // The validation jump that opened the exercise, if any. Opening it any other way clears it.
  const openExercise = (id?: string, issue?: { path: string; request?: number }) => {
    setExerciseId(id);
    setExerciseIssue(issue);
  };
  const handledIssue = useRef<number | undefined>(undefined);
  const titleControl = useRef<HTMLTextAreaElement>(null),
    lastLesson = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const control = titleControl.current;
    if (control) {
      control.style.height = "auto";
      control.style.height = `${control.scrollHeight}px`;
    }
  }, [selected?.id, selected?.title]);
  useEffect(() => {
    if (selectedId === lastLesson.current) return;
    lastLesson.current = selectedId;
    openExercise(undefined);
    if (selectedId && !selectedTitle && !disabled)
      titleControl.current?.focus({ preventScroll: true });
  }, [selectedId, selectedTitle, disabled]);
  // A jump is handled once, so later edits to the exercises never reopen a stale one.
  useEffect(() => {
    const match = /^exercises\.(\d+)/.exec(issuePath || "");
    if (!match || !issuePath || issueRequest === handledIssue.current) return;
    const item = data.exercises[Number(match[1])];
    if (item?.lessonId !== selected?.id) return;
    handledIssue.current = issueRequest;
    openExercise(item.id, { path: issuePath, request: issueRequest });
  }, [issuePath, issueRequest, selected?.id, data.exercises]);
  if (!selected) return null;
  const index = data.lessons.findIndex(item => item.id === selected.id),
    path = `lessons.${index}`;
  const lesson = (patch: Partial<CourseLesson>) =>
    change(current => ({
      ...current,
      lessons: current.lessons.map(item => (item.id === selected.id ? { ...item, ...patch } : item))
    }));
  function createExercise() {
    const id = crypto.randomUUID();
    change(current => ({
      ...current,
      exercises: [
        ...current.exercises,
        {
          id,
          lessonId: selected.id,
          title: "",
          instructions: "",
          solution: "",
          checkingCriteria: "",
          expectedResult: "",
          hints: ""
        }
      ]
    }));
    openExercise(id);
    return id;
  }
  function createAssessment(kind: "quiz" | "test") {
    const id = crypto.randomUUID();
    change(current => ({
      ...current,
      assessments: [
        ...current.assessments,
        {
          id,
          kind,
          title: "",
          afterLessonId: selected.id,
          sectionId: selected.sectionId,
          questions: [],
          requiredForCompletion: false
        }
      ],
      outlineOrder: [...current.outlineOrder, id]
    }));
    return id;
  }

  const exercise = data.exercises.find(item => item.id === exerciseId);
  return (
    <section className="course-lesson-canvas" key={selected.id} data-course-path={path}>
      <header className="lesson-canvas-heading">
        <div className="lesson-title-editor">
          <div data-course-path={`${path}.kind`}>
            <label className="lesson-kind-control">
              <LessonKindIcon kind={lessonKind(selected)} size={15} />
              <span>Unit Type</span>
              <select
                value={lessonKind(selected)}
                disabled={disabled}
                aria-invalid={!!error(`${path}.kind`) || undefined}
                onChange={event =>
                  change(current =>
                    setLessonKind(current, selected.id, event.target.value as LessonKind)
                  )
                }
              >
                {LESSON_KINDS.map(kind => (
                  <option key={kind} value={kind}>
                    {LESSON_KIND_LABELS[kind]}
                  </option>
                ))}
              </select>
            </label>
            {error(`${path}.kind`) && (
              <p className="field-error" role="alert">
                {error(`${path}.kind`)}
              </p>
            )}
          </div>
          <div data-course-path={`${path}.title`}>
            <div className="lesson-title-line">
              <textarea
                ref={titleControl}
                aria-label="Lesson title (required)"
                aria-required="true"
                aria-invalid={!!error(`${path}.title`)}
                aria-describedby={
                  error(`${path}.title`) ? `lesson-title-error-${selected.id}` : undefined
                }
                rows={1}
                placeholder="Untitled lesson"
                value={selected.title}
                disabled={disabled}
                maxLength={200}
                onChange={event => lesson({ title: event.target.value.replace(/[\r\n]+/g, " ") })}
                onKeyDown={event => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </div>
            {error(`${path}.title`) && (
              <p id={`lesson-title-error-${selected.id}`} className="field-error" role="alert">
                {error(`${path}.title`)}
              </p>
            )}
          </div>
        </div>
        <CourseLessonActions
          data={data}
          lessonId={selected.id}
          change={change}
          selectLesson={selectLesson}
          rename={() => {
            titleControl.current?.focus();
            titleControl.current?.select();
          }}
          disabled={disabled}
        />
      </header>
      <div className="lesson-canvas-body" data-course-path={`${path}.body`}>
        <p className="lesson-content-label">
          Lesson content{" "}
          <span className="required" aria-hidden="true">
            *
          </span>
        </p>
        <CourseContentEditor
          key={selected.id}
          courseId={courseId}
          lessonId={selected.id}
          value={selected.body}
          onChange={body => lesson({ body })}
          files={files}
          exercises={data.exercises.filter(item => item.lessonId === selected.id)}
          assessments={data.assessments}
          downloadNames={data.downloadNames}
          requestMedia={requestMedia}
          onCreateExercise={createExercise}
          onEditExercise={id => openExercise(id)}
          onCreateAssessment={createAssessment}
          onEditAssessment={selectAssessment}
          label="Lesson Content (required)"
          error={error(`${path}.body`)}
          issuePath={
            issuePath === `${path}.body`
              ? ""
              : issuePath?.startsWith(`${path}.body.`)
                ? issuePath.slice(`${path}.body.`.length)
                : undefined
          }
          issueRequest={issueRequest}
          disabled={disabled}
        />
        {error(`${path}.body`) && (
          <p className="field-error" role="alert">
            {error(`${path}.body`)}
          </p>
        )}
      </div>
      {exercise && (
        <Modal
          title={exercise.title || "Practical Exercise (Optional)"}
          onClose={() => openExercise(undefined)}
          className="course-exercise-modal"
        >
          <div className="course-exercise-body">
            <CourseExerciseFields
              key={exercise.id}
              data={data}
              change={change}
              exercise={exercise}
              error={error}
              issuePath={exerciseIssue?.path}
              issueRequest={exerciseIssue?.request}
            />
          </div>
          <footer className="course-exercise-footer">
            <button
              type="button"
              className="button subtle danger"
              disabled={disabled}
              onClick={() => setRemoveExercise(exercise.id)}
            >
              Remove Exercise
            </button>
            <button type="button" className="button" onClick={() => openExercise(undefined)}>
              Done
            </button>
          </footer>
        </Modal>
      )}
      {removeExercise && (
        <Modal title="Remove Exercise" onClose={() => setRemoveExercise(undefined)}>
          <p>
            Remove this exercise and its placements from this lesson's working draft? Published
            versions and previous learner records are preserved.
          </p>
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              autoFocus
              onClick={() => setRemoveExercise(undefined)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() => {
                change(current => ({
                  ...current,
                  exercises: current.exercises.filter(item => item.id !== removeExercise),
                  lessons: current.lessons.map(item => ({
                    ...item,
                    body: removeDocumentNode(
                      item.body,
                      "courseExercise",
                      "exerciseId",
                      removeExercise
                    )
                  }))
                }));
                setRemoveExercise(undefined);
                openExercise(undefined);
              }}
            >
              Remove Exercise
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
type GuidanceField = "expectedResult" | "hints" | "checkingCriteria" | "solution";
const guidanceFields: { key: GuidanceField; tab: string; label: string }[] = [
  { key: "expectedResult", tab: "Expected Result", label: "Expected Result (Optional)" },
  { key: "hints", tab: "Hints", label: "Hints (Optional)" },
  { key: "checkingCriteria", tab: "Criteria", label: "Result-Checking Criteria (Optional)" },
  { key: "solution", tab: "Solution", label: "Explained Solution (Optional)" }
];
export function CourseExerciseFields({
  data,
  change,
  exercise,
  error,
  issuePath,
  issueRequest
}: {
  data: CourseData;
  change: (update: (data: CourseData) => CourseData) => void;
  exercise: CourseExercise;
  error: (path: string) => string | undefined;
  issuePath?: string;
  issueRequest?: number;
}) {
  const path = `exercises.${data.exercises.findIndex(item => item.id === exercise.id)}`;
  const ids = useId();
  const tabId = (key: GuidanceField) => `${ids}-${key}-tab`,
    panelId = (key: GuidanceField) => `${ids}-${key}-panel`;
  const [tab, setTab] = useState<GuidanceField>(
    () => guidanceFields.find(item => error(`${path}.${item.key}`))?.key || "expectedResult"
  );
  // A validation link to a guidance field opens its tab before the editor focuses the field.
  useEffect(() => {
    const target = guidanceFields.find(
      item => issuePath === `${path}.${item.key}` || issuePath?.startsWith(`${path}.${item.key}.`)
    );
    if (target) setTab(target.key);
  }, [issuePath, issueRequest, path]);
  const update = (patch: Partial<CourseExercise>) =>
    change(current => ({
      ...current,
      exercises: current.exercises.map(item =>
        item.id === exercise.id ? { ...item, ...patch } : item
      )
    }));
  const moveTab = (key: string) => {
    const index = guidanceFields.findIndex(item => item.key === tab);
    const next =
      key === "ArrowRight"
        ? index + 1
        : key === "ArrowLeft"
          ? index - 1
          : key === "Home"
            ? 0
            : key === "End"
              ? guidanceFields.length - 1
              : undefined;
    if (next === undefined) return false;
    const item = guidanceFields[(next + guidanceFields.length) % guidanceFields.length];
    setTab(item.key);
    document.getElementById(tabId(item.key))?.focus();
    return true;
  };
  return (
    <div className="course-exercise-editor" data-course-path={path}>
      <p className="small muted course-exercise-intro">
        Exercises are optional. When you add one, give it a title and clear instructions. Add only
        the supporting guidance learners need.
      </p>
      <div className="course-exercise-columns">
        <div className="course-exercise-primary">
          <TextField
            label="Exercise Title"
            required
            path={`${path}.title`}
            value={exercise.title}
            change={title => update({ title })}
            error={error(`${path}.title`)}
          />
          <TextField
            label="Instructions"
            area
            required
            path={`${path}.instructions`}
            value={exercise.instructions}
            change={instructions => update({ instructions })}
            error={error(`${path}.instructions`)}
          />
        </div>
        <div className="course-exercise-support">
          <section className="course-exercise-guidance" aria-labelledby={`${ids}-guidance`}>
            <h3 id={`${ids}-guidance`} className="sr-only">
              Supporting Guidance
            </h3>
            <div
              className="course-exercise-tabs"
              role="tablist"
              aria-labelledby={`${ids}-guidance`}
              onKeyDown={event => {
                if (moveTab(event.key)) event.preventDefault();
              }}
            >
              {guidanceFields.map(item => {
                const filled = !!exercise[item.key]?.trim(),
                  invalid = !!error(`${path}.${item.key}`);
                return (
                  <button
                    key={item.key}
                    id={tabId(item.key)}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    aria-controls={panelId(item.key)}
                    tabIndex={tab === item.key ? 0 : -1}
                    onClick={() => setTab(item.key)}
                  >
                    {item.tab}
                    {(invalid || filled) && (
                      <span
                        className="course-exercise-tab-dot"
                        data-error={invalid || undefined}
                        aria-hidden="true"
                      />
                    )}
                    {(invalid || filled) && (
                      <span className="sr-only">
                        {invalid ? ", needs attention" : ", has content"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {guidanceFields.map(item => (
              // Every panel stays mounted, so switching tabs keeps each editor's undo history.
              <div
                key={item.key}
                id={panelId(item.key)}
                className="course-exercise-tabpanel"
                role="tabpanel"
                aria-labelledby={tabId(item.key)}
                hidden={tab !== item.key}
              >
                <TextField
                  label={item.label}
                  area
                  path={`${path}.${item.key}`}
                  value={exercise[item.key] || ""}
                  change={value => update({ [item.key]: value })}
                  error={error(`${path}.${item.key}`)}
                />
              </div>
            ))}
          </section>
          <section className="course-exercise-feedback" aria-labelledby={`${ids}-feedback`}>
            <h3 id={`${ids}-feedback`}>Private Feedback</h3>
            <CheckField
              label="Offer private exercise feedback"
              path={`${path}.feedback`}
              checked={!!exercise.feedback}
              change={enabled => update({ feedback: enabled ? { responseHours: 24 } : undefined })}
            />
            {exercise.feedback && (
              <div className="course-exercise-feedback-grid">
                <div data-course-path={`${path}.feedback.responseHours`}>
                  <Field
                    label="Response Time (Hours)"
                    required
                    error={error(`${path}.feedback.responseHours`)}
                  >
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={exercise.feedback.responseHours}
                      onChange={event =>
                        update({
                          feedback: {
                            ...exercise.feedback!,
                            responseHours: Number(event.target.value)
                          }
                        })
                      }
                    />
                  </Field>
                </div>
                <div data-course-path={`${path}.feedback.maxRounds`}>
                  <Field label="Max Rounds (Optional)" error={error(`${path}.feedback.maxRounds`)}>
                    <input
                      type="number"
                      min={1}
                      value={exercise.feedback.maxRounds || ""}
                      onChange={event =>
                        update({
                          feedback: {
                            ...exercise.feedback!,
                            maxRounds: event.target.value ? Number(event.target.value) : undefined
                          }
                        })
                      }
                    />
                  </Field>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
