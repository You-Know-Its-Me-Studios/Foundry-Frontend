import { Field } from "../components/ui";
import { MultiSelect } from "../components/ProfileMultiSelect";
import { newCourseQuestion, type CourseAssessment, type CourseQuestion } from "../domain/courses";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";

export function CourseAssessmentFields({
  data,
  change,
  error,
  selectedId,
  onRemove
}: EditorFields & { selectedId?: string; onRemove: (id: string) => void }) {
  const assessment = data.assessments.find(item => item.id === selectedId);
  if (!assessment)
    return (
      <section className="course-assessment-empty">
        <h2>Choose an assessment</h2>
        <p>
          Select a quiz or test in the course outline, or insert one in a lesson. Assessments are
          optional.
        </p>
      </section>
    );
  const path = `assessments.${data.assessments.findIndex(item => item.id === assessment.id)}`;
  const update = (fn: (assessment: CourseAssessment) => CourseAssessment) =>
    change(current => ({
      ...current,
      assessments: current.assessments.map(item => (item.id === assessment.id ? fn(item) : item))
    }));
  const question = (id: string, patch: Partial<CourseQuestion>) =>
    update(current => ({
      ...current,
      questions: current.questions.map(item => (item.id === id ? { ...item, ...patch } : item))
    }));
  const label = assessment.kind === "quiz" ? "Quiz" : "Test";
  return (
    <section
      key={assessment.id}
      className="course-assessment-workspace form-stack"
      data-course-path={path}
    >
      <header className="course-area-heading">
        <div>
          <h2>Edit {label}</h2>
          <p>
            {assessment.kind === "quiz"
              ? "A practice quiz gives learners immediate feedback. It does not block course completion."
              : "A test lets learners check their understanding. Completion and a passing threshold are optional."}
          </p>
        </div>
        <button
          type="button"
          className="text-link danger-text"
          onClick={() => onRemove(assessment.id)}
        >
          Remove {label}
        </button>
      </header>
      <TextField
        label={`${label} Title`}
        required
        path={`${path}.title`}
        value={assessment.title}
        change={title => update(current => ({ ...current, title }))}
        error={error(`${path}.title`)}
      />
      {assessment.kind === "test" && (
        <section className="course-authoring-section form-stack">
          <h3>Completion &amp; Scoring</h3>
          <CheckField
            label="Require this test for course completion"
            path={`${path}.requiredForCompletion`}
            checked={!!assessment.requiredForCompletion}
            change={requiredForCompletion =>
              update(current => ({ ...current, requiredForCompletion }))
            }
            error={error(`${path}.requiredForCompletion`)}
          />
          <CheckField
            label="Set a passing score"
            path={`${path}.passingScore.enabled`}
            checked={assessment.passingScore !== undefined}
            change={enabled =>
              update(current => ({ ...current, passingScore: enabled ? 80 : undefined }))
            }
          />
          {assessment.passingScore !== undefined && (
            <div data-course-path={`${path}.passingScore`}>
              <Field
                label="Passing Score (%)"
                required
                error={error(`${path}.passingScore`)}
                hint="Each question is worth one point. Choose a whole percentage from 1 to 100."
              >
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={assessment.passingScore}
                  required
                  onChange={event =>
                    update(current => ({
                      ...current,
                      passingScore: event.target.value === "" ? 0 : Number(event.target.value)
                    }))
                  }
                />
              </Field>
            </div>
          )}
          <p className="small muted">
            {assessment.requiredForCompletion
              ? assessment.passingScore === undefined
                ? "Learners must submit this test to complete the course. There is no passing threshold."
                : "Learners must reach the passing score to complete the course."
              : "Learners may complete the course without taking this test."}
          </p>
        </section>
      )}
      <fieldset
        data-course-path={`${path}.questions`}
        className="course-assessment-questions form-stack"
      >
        <legend>
          Questions{" "}
          <span className="required" aria-hidden="true">
            *
          </span>
          <span className="sr-only"> (Required for this assessment)</span>
        </legend>
        {!assessment.questions.length && (
          <p className="small muted">
            Add a question to use this assessment, or remove the assessment if you do not need it.
          </p>
        )}
        {error(`${path}.questions`) && (
          <p className="field-error" role="alert">
            {error(`${path}.questions`)}
          </p>
        )}
        {assessment.questions.map((item, at) => {
          const qPath = `${path}.questions.${at}`;
          return (
            <fieldset className="course-question-editor" data-course-path={qPath} key={item.id}>
              <legend>Question {at + 1}</legend>
              <TextField
                required
                label="Question"
                path={`${qPath}.prompt`}
                value={item.prompt}
                area
                change={prompt => question(item.id, { prompt })}
                error={error(`${qPath}.prompt`)}
              />
              <div data-course-path={`${qPath}.kind`}>
                <Field required label="Question Type" error={error(`${qPath}.kind`)}>
                  <select
                    required
                    value={item.kind}
                    onChange={event => {
                      const kind = event.target.value as CourseQuestion["kind"];
                      question(item.id, {
                        kind,
                        correctIds: [],
                        ...(kind === "boolean"
                          ? {
                              choices: [
                                { id: "true", text: "True" },
                                { id: "false", text: "False" }
                              ]
                            }
                          : item.kind === "boolean"
                            ? {
                                choices: [
                                  { id: crypto.randomUUID(), text: "" },
                                  { id: crypto.randomUUID(), text: "" }
                                ]
                              }
                            : {})
                      });
                    }}
                  >
                    <option value="single">Single Answer</option>
                    <option value="multiple">Select All That Apply</option>
                    <option value="boolean">True or False</option>
                  </select>
                </Field>
              </div>
              <fieldset data-course-path={`${qPath}.choices`} className="course-assessment-answers">
                <legend>
                  Answers &amp; Correct Selection{" "}
                  <span className="required" aria-hidden="true">
                    *
                  </span>
                  <span className="sr-only"> (Required)</span>
                </legend>
                <p className="small muted">
                  {item.kind === "multiple"
                    ? "Label each answer and select every correct answer; at least one is required."
                    : "Label each answer and select the one correct answer."}
                </p>
                <div data-course-path={`${qPath}.correctIds`}>
                  {item.choices.map((choice, choiceIndex) => (
                    <div className="course-answer-editor" key={choice.id}>
                      <label>
                        <input
                          type={item.kind === "multiple" ? "checkbox" : "radio"}
                          name={`correct-${item.id}`}
                          checked={item.correctIds.includes(choice.id)}
                          onChange={event =>
                            question(item.id, {
                              correctIds:
                                item.kind !== "multiple"
                                  ? [choice.id]
                                  : event.target.checked
                                    ? [...item.correctIds, choice.id]
                                    : item.correctIds.filter(id => id !== choice.id)
                            })
                          }
                          required={item.kind !== "multiple"}
                          aria-required={item.kind !== "multiple" || undefined}
                          aria-invalid={!!error(`${qPath}.correctIds`) || undefined}
                          aria-describedby={
                            error(`${qPath}.correctIds`) ? `correct-${item.id}-error` : undefined
                          }
                          aria-label={`Correct Answer ${choiceIndex + 1}`}
                        />
                      </label>
                      <div data-course-path={`${qPath}.choices.${choiceIndex}.text`}>
                        <Field
                          required
                          label={`Answer ${choiceIndex + 1}`}
                          error={error(`${qPath}.choices.${choiceIndex}.text`)}
                        >
                          <input
                            required
                            maxLength={200}
                            value={choice.text}
                            readOnly={item.kind === "boolean"}
                            onChange={event =>
                              question(item.id, {
                                choices: item.choices.map(value =>
                                  value.id === choice.id
                                    ? { ...value, text: event.target.value }
                                    : value
                                )
                              })
                            }
                          />
                        </Field>
                      </div>
                      {item.kind !== "boolean" && (
                        <button
                          type="button"
                          className="text-link"
                          disabled={item.choices.length <= 2}
                          onClick={() =>
                            question(item.id, {
                              choices: item.choices.filter(value => value.id !== choice.id),
                              correctIds: item.correctIds.filter(id => id !== choice.id)
                            })
                          }
                        >
                          Remove Answer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {item.kind !== "boolean" && (
                  <button
                    type="button"
                    className="button subtle"
                    disabled={item.choices.length >= 12}
                    onClick={() =>
                      question(item.id, {
                        choices: [...item.choices, { id: crypto.randomUUID(), text: "" }]
                      })
                    }
                  >
                    Add Answer
                  </button>
                )}
                {error(`${qPath}.choices`) && (
                  <p className="field-error" role="alert">
                    {error(`${qPath}.choices`)}
                  </p>
                )}
                {error(`${qPath}.correctIds`) && (
                  <p className="field-error" role="alert" id={`correct-${item.id}-error`}>
                    {error(`${qPath}.correctIds`)}
                  </p>
                )}
              </fieldset>
              {assessment.kind === "quiz" && (
                <TextField
                  required
                  label="Correct-Answer Explanation"
                  path={`${qPath}.explanation`}
                  value={item.explanation}
                  area
                  change={explanation => question(item.id, { explanation })}
                  error={error(`${qPath}.explanation`)}
                />
              )}
              <div data-course-path={`${qPath}.lessonIds`}>
                <MultiSelect
                  label="Lessons to Revisit (Optional)"
                  error={error(`${qPath}.lessonIds`)}
                  options={data.lessons.map(lesson => ({
                    value: lesson.id,
                    label: lesson.title || "New lesson"
                  }))}
                  value={item.lessonIds}
                  onChange={lessonIds => question(item.id, { lessonIds })}
                />
              </div>
              <button
                type="button"
                className="text-link danger-text"
                onClick={() =>
                  update(current => ({
                    ...current,
                    questions: current.questions.filter(value => value.id !== item.id)
                  }))
                }
              >
                Remove Question
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="button subtle"
          disabled={assessment.questions.length >= 200}
          onClick={() =>
            update(current => ({
              ...current,
              questions: [...current.questions, newCourseQuestion()]
            }))
          }
        >
          Add Question
        </button>
      </fieldset>
    </section>
  );
}
