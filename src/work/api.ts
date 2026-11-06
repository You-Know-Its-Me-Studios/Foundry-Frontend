import { request } from "../services/api";
import type {
  WorkDetail,
  WorkVersion,
  FeedbackRequest,
  WorkFeedback,
  LearningSubmission,
  WorkActivityPage,
  WorkReportListing,
  WorkReviewExamples,
  ReviewAvailability,
} from "./models";
import type { WorkListing } from "./models";
export type { WorkCard, WorkListing } from "./models";
export const workApi = {
  metric: (event: { type: string; sessionId: string; workId?: string; versionId?: string }) => request("/work/events", "POST", event),
  measurement: (signal?: AbortSignal) => request<{ since: string; groups: { type: string; source: string; cohort: string; events: number; people: number }[]; definition: string; limits: string }>("/work/measurement", "GET", undefined, { signal }),
  reviewAvailability: (page = 1, signal?: AbortSignal) => request<ReviewAvailability>(`/work/review-availability?page=${page}`, "GET", undefined, { signal }),
  saveReviewAvailability: (input: unknown) => request("/work/review-availability", "PUT", input),
  triageRequest: (workId: string, requestId: string, input: unknown) => request(`/work/${workId}/requests/${requestId}/triage`, "PATCH", input),
  reviewExamples: (profileId: string, page = 1, signal?: AbortSignal) => request<WorkReviewExamples>(`/work/people/${profileId}/reviews?page=${page}`, "GET", undefined, { signal }),
  reports: (queue: boolean, page = 1, signal?: AbortSignal) => request<WorkReportListing>(`/work/reports/${queue ? "queue" : "mine"}?page=${page}`, "GET", undefined, { signal }),
  reportFeedback: (workId: string, feedbackId: string, input: unknown) => request(`/work/${workId}/feedback/${feedbackId}/report`, "POST", input),
  reportAction: (id: string, action: "appeal" | "resolve", input: unknown) => request(`/work/reports/${id}/${action}`, "POST", input),
  activity: (page = 1, signal?: AbortSignal) => request<WorkActivityPage>(`/work/activity?page=${page}`, "GET", undefined, { signal }),
  publication: (id: string, visibility: "public" | "private", versionId?: string) => request(`/work/${id}/publication`, "PATCH", { visibility, versionId }),
  learning: (id: string, page = 1, signal?: AbortSignal) => request<{ items: LearningSubmission[]; next?: number }>(`/work/${id}/learning?page=${page}`, "GET", undefined, { signal }),
  submitLearning: (id: string, value: unknown) => request<LearningSubmission>(`/work/${id}/learning`, "POST", value),
  learningQueue: (id: string, page = 1, signal?: AbortSignal) => request<{ items: LearningSubmission[]; next?: number }>(`/work/learning/reviews/${id}?page=${page}`, "GET", undefined, { signal }),
  reviewLearning: (id: string, note: string) => request(`/work/learning/submissions/${id}/review`, "POST", { note }),
  share: (value: unknown) => request<{ workId: string; revision: number; versionId?: string; requestId?: string }>("/work/share", "POST", value),
  draft: <T>(id: string, signal?: AbortSignal) => request<T>(`/work/drafts/${encodeURIComponent(id)}`, "GET", undefined, { signal }),
  mine: (page = 1, signal?: AbortSignal) => request<{ items: { id: string; name: string; overview: string; visibility: string; status: string; stage: string; hasDraft: boolean; version?: number }[]; next?: number }>(`/work/mine?page=${page}`, "GET", undefined, { signal }),
  workspaces: (id: string, signal?: AbortSignal) => request<{ items: { id: string; name: string; canWrite: boolean }[] }>(`/work/${id}/workspaces`, "GET", undefined, { signal }),
  createWorkspace: (id: string, clientId: string) => request<{ id: string }>(`/work/${id}/workspaces`, "POST", { clientId }),
  task: (id: string, feedback: string, input: { clientId: string; workspaceId: string }) => request<{ id: string; communityId: string }>(`/work/${id}/feedback/${feedback}/task`, "POST", input),
  tasks: (id: string, feedback: string, signal?: AbortSignal) => request<{ items: { id: string; communityId: string; title: string; column: string }[] }>(`/work/${id}/feedback/${feedback}/tasks`, "GET", undefined, { signal }),
  list: (query: string, signal?: AbortSignal) =>
    request<WorkListing>(`/work?${query}`, "GET", undefined, { signal }),
  get: (id: string, signal?: AbortSignal, query = "") =>
    request<WorkDetail>(`/work/${encodeURIComponent(id)}?${query}`, "GET", undefined, {
      signal,
    }),
  version: (id: string, value: unknown) =>
    request<WorkVersion>(
      `/work/${encodeURIComponent(id)}/versions`,
      "POST",
      value,
    ),
  visibility: (id: string, version: string, visibility: "public" | "private") =>
    request(`/work/${id}/versions/${version}`, "PATCH", { visibility }),
  ask: (id: string, value: unknown) =>
    request<FeedbackRequest>(`/work/${id}/requests`, "POST", value),
  requestState: (id: string, item: string, state: FeedbackRequest["state"]) =>
    request(`/work/${id}/requests/${item}`, "PATCH", { state }),
  feedback: (id: string, value: unknown) =>
    request<Pick<WorkFeedback, "id" | "workId" | "versionId" | "requestId">>(`/work/${id}/feedback`, "POST", value),
  respond: (id: string, feedback: string, value: unknown) =>
    request(`/work/${id}/feedback/${feedback}`, "PATCH", value),
  recheck: (id: string, feedback: string, value: unknown) =>
    request(`/work/${id}/feedback/${feedback}/rechecks`, "POST", value),
  follow: (id: string, following: boolean, muted = false) =>
    request(`/work/${id}/follow`, "PUT", { following, muted }),
};
