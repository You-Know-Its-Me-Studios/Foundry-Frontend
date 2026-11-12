import type { ReactNode } from "react";
import type { CourseExercise } from "../domain/courses";
import { LearningInstruction } from "./LearningInstruction";

export function CourseExerciseContent({
  exercise,
  feedback
}: {
  exercise: CourseExercise;
  feedback?: ReactNode;
}) {
  return (
    <section className="course-practical-activity">
      <h2>{exercise.title || "Practical Exercise"}</h2>
      <LearningInstruction text={exercise.instructions} />
      {exercise.expectedResult && (
        <section>
          <h3>Expected Result</h3>
          <LearningInstruction text={exercise.expectedResult} />
        </section>
      )}
      {exercise.hints && (
        <details className="learning-check-result">
          <summary>Hints</summary>
          <LearningInstruction text={exercise.hints} />
        </details>
      )}
      {(exercise.checkingCriteria || exercise.solution) && (
        <details className="learning-check-result">
          <summary>Check Your Result</summary>
          {exercise.checkingCriteria && <LearningInstruction text={exercise.checkingCriteria} />}
          {exercise.solution && (
            <>
              <h3>Explained Solution</h3>
              <LearningInstruction text={exercise.solution} />
            </>
          )}
        </details>
      )}
      {feedback}
    </section>
  );
}
