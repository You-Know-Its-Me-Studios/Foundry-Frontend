import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Field, Modal } from "../components/ui";
import type { CourseData, CourseExercise, CourseLesson } from "../domain/courses";
import { CourseContentEditor } from "./CourseContentEditor";
import { removeDocumentNode } from "./courseOutline";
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
    [removeExercise, setRemoveExercise] = useState<string>();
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
    setExerciseId(undefined);
    if (selectedId && !selectedTitle && !disabled)
      titleControl.current?.focus({ preventScroll: true });
  }, [selectedId, selectedTitle, disabled]);
  useEffect(() => {
    const match = /^exercises\.(\d+)/.exec(issuePath || "");
    if (match) {
      const item = data.exercises[Number(match[1])];
      if (item?.lessonId === selected?.id) setExerciseId(item.id);
    }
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
    setExerciseId(id);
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
        <div data-course-path={`${path}.title`} className="lesson-title-editor">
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
            <span className="required" aria-hidden="true">
              *
            </span>
          </div>
          {error(`${path}.title`) && (
            <p id={`lesson-title-error-${selected.id}`} className="field-error" role="alert">
              {error(`${path}.title`)}
            </p>
          )}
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
          onEditExercise={setExerciseId}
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
          onClose={() => setExerciseId(undefined)}
        >
          <CourseExerciseFields data={data} change={change} exercise={exercise} error={error} />
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={disabled}
              onClick={() => setExerciseId(undefined)}
            >
              Done
            </button>
            <button
              type="button"
              className="button subtle danger"
              disabled={disabled}
              onClick={() => setRemoveExercise(exercise.id)}
            >
              Remove Exercise
            </button>
          </div>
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
                setExerciseId(undefined);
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
export function CourseExerciseFields({
  data,
  change,
  exercise,
  error
}: {
  data: CourseData;
  change: (update: (data: CourseData) => CourseData) => void;
  exercise: CourseExercise;
  error: (path: string) => string | undefined;
}) {
  const path = `exercises.${data.exercises.findIndex(item => item.id === exercise.id)}`;
  const update = (patch: Partial<CourseExercise>) =>
    change(current => ({
      ...current,
      exercises: current.exercises.map(item =>
        item.id === exercise.id ? { ...item, ...patch } : item
      )
    }));
  return (
    <div className="form-stack" data-course-path={path}>
      <p className="small muted">
        Exercises are optional. When you add one, give it a title and clear instructions. Add only
        the supporting guidance learners need.
      </p>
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
      <TextField
        label="Expected Result (Optional)"
        area
        path={`${path}.expectedResult`}
        value={exercise.expectedResult || ""}
        change={expectedResult => update({ expectedResult })}
        error={error(`${path}.expectedResult`)}
      />
      <TextField
        label="Hints (Optional)"
        area
        path={`${path}.hints`}
        value={exercise.hints || ""}
        change={hints => update({ hints })}
      />
      <TextField
        label="Result-Checking Criteria (Optional)"
        area
        path={`${path}.checkingCriteria`}
        value={exercise.checkingCriteria}
        change={checkingCriteria => update({ checkingCriteria })}
      />
      <TextField
        label="Explained Solution (Optional)"
        area
        path={`${path}.solution`}
        value={exercise.solution}
        change={solution => update({ solution })}
      />
      <CheckField
        label="Offer private exercise feedback"
        path={`${path}.feedback`}
        checked={!!exercise.feedback}
        change={enabled => update({ feedback: enabled ? { responseHours: 24 } : undefined })}
      />
      {exercise.feedback && (
        <div className="form-grid">
          <div data-course-path={`${path}.feedback.responseHours`}>
            <Field
              label="Promised Response Time (Hours)"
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
                    feedback: { ...exercise.feedback!, responseHours: Number(event.target.value) }
                  })
                }
              />
            </Field>
          </div>
          <div data-course-path={`${path}.feedback.maxRounds`}>
            <Field
              label="Maximum Feedback Rounds (Optional)"
              error={error(`${path}.feedback.maxRounds`)}
            >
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
    </div>
  );
}
