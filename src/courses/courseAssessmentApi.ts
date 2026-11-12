import { request } from "../services/api";
import type { CourseAttempt, LearnerAssessment } from "../domain/courses";
export type TestResult = {
  score: number;
  total: number;
  passed: boolean;
  passingScore?: number;
  revisitLessonIds: string[];
};
export type TestStatus = {
  assessment: LearnerAssessment;
  attempt?: CourseAttempt;
  attemptsRemaining: number;
  cooldownUntil?: string;
  passed: boolean;
  preview: boolean;
};
const path = (value: string) => encodeURIComponent(value);
export const courseAssessmentApi = {
  status: (courseId: string, version: number, assessmentId: string, preview = false) =>
    request<TestStatus>(
      `/courses/${path(courseId)}/tests/${path(assessmentId)}?${preview ? "preview=true" : `version=${version}`}`
    ),
  preview: (courseId: string, assessmentId: string, answers: Record<string, string[]>) =>
    request<TestResult>(`/courses/${path(courseId)}/tests/${path(assessmentId)}/preview`, "POST", {
      answers
    })
};
