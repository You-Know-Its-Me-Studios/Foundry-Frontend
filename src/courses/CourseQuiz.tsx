import { useId, useRef, useState } from "react";
import type { LearnerAssessment, LearnerQuestion } from "../domain/courses";
import { courseServices } from "../services/courses";
import { ErrorBox } from "../components/ui";
import { LearningInstruction as CourseInstruction } from "./LearningInstruction";
import { InlineLoader } from "../components/loading/Loaders";
export function CourseQuiz({
  courseId,
  version,
  assessment,
  preview = false
}: {
  courseId: string;
  version: number;
  assessment: LearnerAssessment;
  preview?: boolean;
}) {
  return (
    <section className="course-quiz">
      <h2>{assessment.title}</h2>
      {assessment.questions.map((question, index) => (
        <QuizQuestion
          key={question.id}
          courseId={courseId}
          version={version}
          assessmentId={assessment.id}
          question={question}
          index={index}
          preview={preview}
        />
      ))}
    </section>
  );
}
function QuizQuestion({
  courseId,
  version,
  assessmentId,
  question,
  index,
  preview
}: {
  courseId: string;
  version: number;
  assessmentId: string;
  question: LearnerQuestion;
  index: number;
  preview: boolean;
}) {
  const name = useId(),
    busy = useRef(false),
    [answers, setAnswers] = useState<string[]>([]),
    [result, setResult] = useState<{ correct: boolean; explanation?: string }>(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  const check = async () => {
    if (busy.current) return;
    if (!answers.length) {
      setError(new Error("Choose an answer."));
      return;
    }
    busy.current = true;
    setPending(true);
    setError(undefined);
    const selected = [...answers];
    try {
      const next = await courseServices.quiz(
        courseId,
        version,
        assessmentId,
        question.id,
        selected,
        preview
      );
      setResult(next);
    } catch (e) {
      setError(e instanceof Error ? e : new Error("The answer could not be checked. Retry."));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        void check();
      }}
    >
      <fieldset disabled={pending}>
        <legend>Question {index + 1}</legend>
        <CourseInstruction text={question.prompt} />
        {question.kind === "multiple" && <p className="small muted">Select all that apply.</p>}
        {question.choices.map(choice => (
          <label key={choice.id}>
            <input
              name={name}
              type={question.kind === "multiple" ? "checkbox" : "radio"}
              checked={answers.includes(choice.id)}
              onChange={() => {
                setResult(undefined);
                setError(undefined);
                setAnswers(current =>
                  question.kind === "multiple"
                    ? current.includes(choice.id)
                      ? current.filter(id => id !== choice.id)
                      : [...current, choice.id]
                    : [choice.id]
                );
              }}
            />
            <span>{choice.text}</span>
          </label>
        ))}
      </fieldset>
      <button className="button subtle" disabled={pending}>
        {pending ? <InlineLoader label="Checking…" /> : "Check Answer"}
      </button>
      <ErrorBox error={error} />
      {result && (
        <div className="course-quiz-feedback" role="status">
          {result.correct ? (
            <>
              <strong>Correct</strong>
              {result.explanation && <CourseInstruction text={result.explanation} />}
            </>
          ) : (
            <p>Not quite. Try again.</p>
          )}
        </div>
      )}
    </form>
  );
}
