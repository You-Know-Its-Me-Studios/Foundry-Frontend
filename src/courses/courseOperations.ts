import { applicationUrl } from "../services/application";
import { request } from "../services/api";
import type { Course, CourseData, LearnerAssessment, CourseFile } from "../domain/courses";
import { API_ROOT } from "../services/connection";
import type { RefundRequest, Order } from "../domain/expansion";
const id = encodeURIComponent,
  root = "/courses";
export type CourseReview = {
  id: string;
  courseId: string;
  profileId: string;
  rating: number;
  text: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  author?: { id: string; name: string; handle: string };
  reply?: { authorId: string; text: string; at: string };
  hidden?: { reason: string };
};
export type LessonProblem = {
  id: string;
  courseId: string;
  version: number;
  lessonId: string;
  ownerId: string;
  reporterId: string;
  reporter?: { id: string; name: string; handle: string };
  reason: string;
  details: string;
  lessonTitle: string;
  courseTitle: string;
  status: "open" | "resolved";
  createdAt: string;
  resolution?: string;
  resolvedAt?: string;
};
export type ExerciseSubmission = {
  id: string;
  courseId: string;
  version: number;
  exerciseId: string;
  lessonId: string;
  learnerId: string;
  learner?: { id: string; name: string; handle: string };
  ownerId: string;
  round: number;
  text: string;
  exerciseTitle: string;
  courseTitle: string;
  createdAt: string;
  dueAt: string;
  promise: { responseHours: number; maxRounds?: number };
  feedback?: { text: string; authorId: string; createdAt: string };
  overdueReportId?: string;
};
export type CourseModerationRecord = {
  id: string;
  kind: "courses" | "courseReviews";
  targetId: string;
  courseId: string;
  reporterId: string;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  note?: string;
  evidence: {
    title?: string;
    version?: number;
    review?: CourseReview;
    exerciseTitle?: string;
    dueAt?: string;
  };
};
export type ManagedCourse = Course & {
  enrollmentLock?: { checklist: string[]; reason: string; at: string };
  takedown?: { reason: string; at: string };
};
export type CourseDashboardData = {
  course: ManagedCourse;
  version: number;
  enrollments: number;
  completions: number;
  ratings: { count: number; average: number | null };
  sales: { purchases: number; gross: number; refunded: number; net: number };
  lessonProblems: LessonProblem[];
  submissions: ExerciseSubmission[];
  problemCounts: { open: number; resolved: number };
  submissionCount: number;
  tests: {
    id: string;
    title: string;
    questions: { id: string; prompt: string; submitted: number; correct: number }[];
  }[];
};
export const courseOperations = {
  reviews: (courseId: string, page = 1) =>
    request<{
      items: CourseReview[];
      next?: number;
      rating: { count: number; average: number | null };
      own: CourseReview | null;
      eligible: boolean;
    }>(`${root}/${id(courseId)}/reviews?page=${page}`),
  review: (
    courseId: string,
    input: { rating: number; text: string; revision: number; requestId: string }
  ) => request<CourseReview>(`${root}/${id(courseId)}/reviews`, "PUT", input),
  reply: (
    courseId: string,
    reviewId: string,
    input: { text: string; revision: number; requestId: string }
  ) =>
    request<CourseReview>(`${root}/${id(courseId)}/reviews/${id(reviewId)}/reply`, "POST", input),
  report: (
    courseId: string,
    input: { reason: string; details: string; requestId: string; reviewId?: string }
  ) => request<{ id: string; status: string }>(`${root}/${id(courseId)}/reports`, "POST", input),
  problems: (courseId: string, page = 1, version?: number) =>
    request<{ items: LessonProblem[]; next?: number; total: number }>(
      `${root}/${id(courseId)}/lesson-problems?page=${page}${version ? `&version=${version}` : ""}`
    ),
  problem: (courseId: string, problemId: string) =>
    request<LessonProblem>(`${root}/${id(courseId)}/lesson-problems/${id(problemId)}`),
  courseSubmissions: (courseId: string, page = 1, version?: number) =>
    request<{ items: ExerciseSubmission[]; next?: number; total: number }>(
      `${root}/${id(courseId)}/submissions?page=${page}${version ? `&version=${version}` : ""}`
    ),
  submission: (courseId: string, submissionId: string) =>
    request<ExerciseSubmission>(`${root}/${id(courseId)}/submissions/${id(submissionId)}`),
  reportProblem: (
    courseId: string,
    input: { version: number; lessonId: string; reason: string; details: string; requestId: string }
  ) => request<LessonProblem>(`${root}/${id(courseId)}/lesson-problems`, "POST", input),
  resolveProblem: (
    courseId: string,
    problemId: string,
    input: { resolution: string; requestId: string }
  ) => request(`${root}/${id(courseId)}/lesson-problems/${id(problemId)}/resolve`, "POST", input),
  submissions: (courseId: string, exerciseId: string, page = 1, learnerId?: string) =>
    request<{
      items: ExerciseSubmission[];
      next?: number;
      promise: { responseHours: number; maxRounds?: number } | null;
      enrolledVersion: number;
      maySubmit: boolean;
    }>(
      `${root}/${id(courseId)}/exercises/${id(exerciseId)}/submissions?page=${page}${learnerId ? `&learnerId=${id(learnerId)}` : ""}`
    ),
  submit: (
    courseId: string,
    exerciseId: string,
    input: { version: number; text: string; requestId: string }
  ) =>
    request<ExerciseSubmission>(
      `${root}/${id(courseId)}/exercises/${id(exerciseId)}/submissions`,
      "POST",
      input
    ),
  feedback: (submissionId: string, input: { text: string; requestId: string }) =>
    request<ExerciseSubmission>(`${root}/feedback/${id(submissionId)}`, "POST", input),
  overdue: (submissionId: string, requestId: string) =>
    request(`${root}/feedback/${id(submissionId)}/overdue`, "POST", { requestId }),
  dashboard: (courseId: string, version?: number) =>
    request<CourseDashboardData>(
      `${root}/${id(courseId)}/dashboard${version ? `?version=${version}` : ""}`
    ),
  moderation: (page = 1) =>
    request<{ items: CourseModerationRecord[]; next?: number }>(`${root}/moderation?page=${page}`),
  moderationDetail: (courseId: string) =>
    request<{ course: ManagedCourse; reports: CourseModerationRecord[] }>(
      `${root}/moderation/${id(courseId)}`
    ),
  moderationContent: (courseId: string, version?: number) =>
    request<{
      course: ManagedCourse;
      version: number;
      publishedAt: string;
      data: Omit<CourseData, "assessments"> & { assessments: LearnerAssessment[] };
    }>(`${root}/moderation/${id(courseId)}/content${version ? `?version=${version}` : ""}`),
  moderationFile: (courseId: string, fileId: string, version: number) =>
    request<Pick<CourseFile, "id" | "name" | "mime" | "size">>(
      `${root}/moderation/${id(courseId)}/files/${id(fileId)}?version=${version}`
    ),
  moderate: (
    courseId: string,
    input: {
      requestId: string;
      revision: number;
      action: "pause-enrollments" | "reopen-enrollments" | "takedown" | "restore";
      reason: string;
      checklist: string[];
      reportId?: string;
    }
  ) => request(`${root}/moderation/${id(courseId)}`, "POST", input),
  moderateReview: (
    reviewId: string,
    input: { requestId: string; action: "hide" | "restore"; reason: string }
  ) => request(`${root}/review-moderation/${id(reviewId)}`, "POST", input),
  dismiss: (reportId: string, input: { requestId: string; reason: string }) =>
    request(`${root}/reports/${id(reportId)}/dismiss`, "POST", input),
  refundStatus: (orderId: string) =>
    request<{
      orderId: string;
      status: Order["status"];
      refunded: number;
      totalPaid: number;
      requests: Pick<
        RefundRequest,
        "key" | "reason" | "amount" | "status" | "createdAt" | "decision"
      >[];
      evidence: { id: string; authorId: string; text: string; createdAt: string }[];
      mayRequest: boolean;
      mayProvideEvidence: boolean;
    }>(`${root}/purchases/${id(orderId)}/refund-request`),
  refund: (orderId: string, input: { requestId: string; reason: string }) =>
    request(`${root}/purchases/${id(orderId)}/refund-request`, "POST", input),
  refundEvidence: (orderId: string, input: { requestId: string; text: string }) =>
    request(`${root}/purchases/${id(orderId)}/refund-evidence`, "POST", input)
};
export const moderationCourseFileUrl = (courseId: string, fileId: string, version: number) =>
  applicationUrl(
    `${API_ROOT}${root}/moderation/${id(courseId)}/files/${id(fileId)}/content?version=${version}`
  );
