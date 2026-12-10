import { applicationUrl } from "./application";
import type { Application } from "../domain/application";
import type { RequestOptions } from "./connection";
import { request } from "./api";
import { API_ROOT } from "./connection";
import type {
  Course,
  CourseData,
  CourseDraft,
  CourseFile,
  CourseOverview,
  CourseProgress,
  CourseLesson,
  CourseExercise,
  CourseAttempt,
  LearnerAssessment,
  CourseChecklist
} from "../domain/courses";
const path = (id: string) => encodeURIComponent(id);
const query = (version?: number, preview = false) => {
  const value = new URLSearchParams();
  if (version) value.set("version", String(version));
  if (preview) value.set("preview", "true");
  return value.size ? `?${value}` : "";
};
const root = "/courses";
export type CourseLibraryItem =
  | {
      course: Pick<Course, "id" | "title" | "thumbnailId" | "difficulty" | "state" | "demo">;
      version: number;
      progress: CourseProgress;
      historicalCompletion?: { version: number; completedAt: string };
      updatedAvailable: boolean;
      continueLessonId?: string;
      status: "not-started" | "in-progress" | "completed";
    }
  | {
      course: { id: string; title: string; state: "unavailable"; demo?: boolean };
      version: number;
      status: "unavailable";
      unavailable: true;
      unavailableReason: string;
      orderId?: string;
      historicalCompletion?: { version: number; completedAt: string };
    };
export type CourseCatalogueItem = Course & { saved: boolean; hasDraft?: boolean };
export type CourseCatalogueResult = {
  items: CourseCatalogueItem[];
  next?: number;
  total: number;
  page: number;
  pageSize: number;
};
export type CourseCatalogueFilters = {
  q?: string;
  difficulty?: CourseData["difficulty"];
  savedOnly?: boolean;
};
export type CourseBookmarkItem =
  | (CourseCatalogueItem & { available: true })
  | { id: string; title: string; summary: string; saved: true; available: false };
export const courseServices = {
  options: () =>
    request<{
      categories: { value: string; label: string }[];
      disciplines: { value: string; label: string; group?: string }[];
      aiUses: CourseData["aiUses"];
      reuse: { id: CourseData["reuse"]; title: string; version: string; text: string }[];
    }>(`${root}/options`),
  list: (page = 1, mine = false, filters: CourseCatalogueFilters = {}) => {
    const params = new URLSearchParams({ page: String(page) });
    if (!mine) {
      if (filters.q) params.set("q", filters.q);
      if (filters.difficulty) params.set("difficulty", filters.difficulty);
      if (filters.savedOnly) params.set("savedOnly", "true");
    }
    return request<CourseCatalogueResult>(`${root}${mine ? "/mine" : ""}?${params}`);
  },
  bookmark: (id: string, active: boolean) =>
    request<{ courseId: string; active: boolean }>(`${root}/${path(id)}/bookmark`, "PUT", {
      active
    }),
  bookmarks: (page = 1) =>
    request<{
      items: CourseBookmarkItem[];
      total: number;
      page: number;
      pageSize: number;
      next?: number;
    }>(`${root}/bookmarks?page=${page}`),
  library: (page = 1) =>
    request<{ items: CourseLibraryItem[]; next?: number }>(`${root}/library?page=${page}`),
  create: (requestId: string) => request<CourseDraft>(root, "POST", { requestId }),
  draft: (id: string) => request<CourseDraft>(`${root}/${path(id)}/draft`),
  manage: (id: string) =>
    request<{
      course: Course;
      draft: CourseDraft;
      hasDraft: boolean;
      checklist: CourseChecklist;
      deletion: { canDelete: boolean; reason?: string };
    }>(`${root}/${path(id)}/manage`),
  validate: (id: string, data: CourseData) =>
    request<CourseChecklist>(`${root}/${path(id)}/checklist`, "POST", data),
  save: (id: string, revision: number, data: CourseData, requestId: string = crypto.randomUUID()) =>
    request<CourseDraft>(`${root}/${path(id)}/draft`, "PUT", { requestId, revision, data }),
  discard: (id: string, revision: number) =>
    request<CourseDraft>(`${root}/${path(id)}/discard`, "POST", { revision }),
  checklist: (id: string) =>
    request<CourseChecklist & { revision: number }>(`${root}/${path(id)}/checklist`),
  publish: (id: string, revision: number, updateMessage: string) =>
    request<{ courseId: string; version: number; publishedAt: string }>(
      `${root}/${path(id)}/publish`,
      "POST",
      { revision, updateMessage }
    ),
  action: (id: string, revision: number, action: "unpublish" | "delete", deleteFiles?: boolean) =>
    request(`${root}/${path(id)}/actions`, "POST", {
      revision,
      action,
      ...(action === "delete" && deleteFiles !== undefined ? { deleteFiles } : {})
    }),
  overview: (id: string, version?: number, preview = false) =>
    request<CourseOverview>(`${root}/${path(id)}${query(version, preview)}`),
  lesson: (id: string, lessonId: string, version?: number, preview = false) =>
    request<{
      lesson: CourseLesson;
      version: number;
      preview: boolean;
      exercises: CourseExercise[];
      quizzes: LearnerAssessment[];
      downloadNames: Record<string, string>;
      downloadsAvailable: boolean;
    }>(`${root}/${path(id)}/lessons/${path(lessonId)}${query(version, preview)}`),
  assessment: (id: string, assessmentId: string, version?: number, preview = false) =>
    request<{ assessment: LearnerAssessment; version: number; preview: boolean }>(
      `${root}/${path(id)}/assessments/${path(assessmentId)}${query(version, preview)}`
    ),
  enroll: (id: string) => request(`${root}/${path(id)}/enroll`, "POST", {}),
  progress: (id: string, version: number) =>
    request<CourseProgress>(`${root}/${path(id)}/progress?version=${version}`),
  saveProgress: (
    id: string,
    version: number,
    input: { lessonId?: string; complete?: boolean; showOnProfile?: boolean }
  ) => request<CourseProgress>(`${root}/${path(id)}/progress`, "PUT", { version, ...input }),
  quiz: (
    id: string,
    version: number,
    assessmentId: string,
    questionId: string,
    answerIds: string[],
    preview = false
  ) =>
    request<{ correct: boolean; explanation?: string }>(
      `${root}/${path(id)}/quizzes/${path(assessmentId)}/answer`,
      "POST",
      { version, questionId, answerIds, preview }
    ),
  startTest: (id: string, version: number, assessmentId: string, requestId: string) =>
    request<{ attempt: CourseAttempt; assessment: LearnerAssessment }>(
      `${root}/${path(id)}/tests/${path(assessmentId)}/attempts`,
      "POST",
      { version, requestId }
    ),
  saveAttempt: (id: string, revision: number, answers: Record<string, string[]>, submit = false) =>
    request<{ attempt: CourseAttempt; assessment: LearnerAssessment }>(
      `${root}/attempts/${path(id)}`,
      "PUT",
      { revision, answers, submit }
    ),
  updates: (id: string, beforeVersion?: number, selectedVersion?: number) => {
    const params = new URLSearchParams();
    if (beforeVersion) params.set("beforeVersion", String(beforeVersion));
    if (selectedVersion) params.set("selectedVersion", String(selectedVersion));
    return request<{
      versions: { version: number; publishedAt: string; updateMessage: string }[];
      next?: number;
      selectedVersion?: { version: number; publishedAt: string; updateMessage: string };
    }>(`${root}/${path(id)}/updates?${params}`);
  },
  sale: (id: string, revision: number, sale?: Course["sale"]) =>
    request<Course>(`${root}/${path(id)}/sale`, "PUT", { revision, sale }),
  files: (id: string) =>
    request<{
      files: CourseFile[];
      scannerAvailable: boolean;
      inspectionAvailable?: boolean;
      maximumBytes: number;
    }>(`${root}/${path(id)}/files`),
  uploads: (id: string) =>
    request<{
      files: CourseFile[];
      scannerAvailable: boolean;
      inspectionAvailable?: boolean;
      maximumBytes: number;
    }>(`${root}/${path(id)}/uploads`),
  importFile: (
    id: string,
    source: "media" | "course" | "market",
    fileId: string,
    options?: RequestOptions
  ) =>
    request<CourseFile>(`${root}/${path(id)}/import-file`, "POST", { source, id: fileId }, options),
  fileStatus: (fileId: string, options?: RequestOptions) =>
    request<CourseFile>(`/files/course/${path(fileId)}/status`, "GET", undefined, options),
  file: (id: string, fileId: string, version?: number, preview = false) =>
    request<Pick<CourseFile, "id" | "name" | "mime" | "size">>(
      `${root}/${path(id)}/files/${path(fileId)}${query(version, preview)}`
    ),
  beginUpload: (id: string, clientId: string, file: File, options?: RequestOptions) =>
    request<CourseFile>(
      `${root}/${path(id)}/files`,
      "POST",
      { clientId, name: file.name, size: file.size },
      options
    ),
  uploadPart: (id: string, part: number, options?: RequestOptions) =>
    request<{ url: string }>(`${root}/files/${path(id)}/parts`, "POST", { part }, options),
  completeUpload: (
    id: string,
    parts: { number: number; etag: string }[],
    options?: RequestOptions
  ) => request<CourseFile>(`${root}/files/${path(id)}/complete`, "POST", { parts }, options),
  retryInspection: (id: string, options?: RequestOptions) =>
    request<CourseFile>(`${root}/files/${path(id)}/inspection/retry`, "POST", undefined, options),
  removeFile: (id: string, options?: RequestOptions) =>
    request(`${root}/files/${path(id)}`, "DELETE", undefined, options)
};
/** `application` names who asks; courses belong to Foundry, so a page elsewhere (an Alloy Home
 * card) asks as Foundry, or the API refuses the request. */
export const courseFileUrl = (
  courseId: string,
  fileId: string,
  version?: number,
  preview = false,
  apiBase = API_ROOT,
  application?: Application
) =>
  applicationUrl(
    `${apiBase}${root}/${path(courseId)}/files/${path(fileId)}/content${query(version, preview)}`,
    application
  );
