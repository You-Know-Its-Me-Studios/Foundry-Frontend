import { request } from "../services/api";
export const boardColumns = ["backlog", "in-progress", "in-review", "done"] as const;
export type BoardColumn = (typeof boardColumns)[number];
export const columnName: Record<BoardColumn, string> = {
  backlog: "Backlog",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done"
};
export type TaskSource = {
  kind: "message" | "anchor" | "artifact";
  id: string;
  title?: string;
  href?: string;
  conversationId?: string;
};
export type TaskFields = {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  assigneeIds: string[];
  dueDate: string | null;
  labels: string[];
  checklist: { id: string; text: string; done: boolean }[];
  projectId: string | null;
  sources: TaskSource[];
  blocked: boolean;
  blockedReason: string;
};
export type TaskSummary = Omit<
  TaskFields,
  "description" | "blockedReason" | "sources" | "projectId" | "checklist"
> & {
  id: string;
  communityId: string;
  column: BoardColumn;
  rank: string;
  revision: number;
  orderRevision: number;
  createdBy: string;
  updatedAt: string;
  archivedAt?: string;
  checklist: { done: number; total: number };
};
export type BoardPerson = { id: string; name: string; handle?: string; avatarMediaId?: string };
export type TaskDetail = Omit<TaskSummary, "checklist"> &
  TaskFields & {
    createdAt: string;
    project?: { id: string; name: string } | null;
    people: BoardPerson[];
    canWrite: boolean;
    canManage: boolean;
  };
export type BoardColumnDefinition = { key: string; title: string };
export type BoardColumnTitles = Record<BoardColumn, string>;
/** Display names come from the Hub's saved layout; keys and storage stay native. */
export const columnTitles = (definitions?: BoardColumnDefinition[]): BoardColumnTitles =>
  Object.fromEntries(
    boardColumns.map(column => [
      column,
      definitions?.find(item => item.key === column)?.title?.trim() || columnName[column]
    ])
  ) as BoardColumnTitles;
export type BoardPage = {
  columnDefinitions?: BoardColumnDefinition[];
  columns: Partial<Record<BoardColumn, { items: TaskSummary[]; total: number; next?: string }>>;
  people: BoardPerson[];
  canWrite: boolean;
  canManage: boolean;
};
export type BoardOption = {
  id: string;
  name?: string;
  title?: string;
  kind?: TaskSource["kind"];
  href?: string;
};
export type BoardQuery = {
  q?: string;
  projectId?: string;
  assigneeId?: string;
  priority?: string;
  blocked?: string;
  archived?: string;
  column?: BoardColumn;
  after?: string;
};
const path = (hub: string) => `/alloy/communities/${encodeURIComponent(hub)}/board`;
const params = (input: Record<string, string | undefined>) =>
  new URLSearchParams(
    Object.entries(input).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== ""
    )
  );
export const boardApi = {
  list: (hub: string, query: BoardQuery, signal?: AbortSignal) =>
    request<BoardPage>(`${path(hub)}?${params(query)}`, "GET", undefined, { signal }),
  detail: (hub: string, id: string, signal?: AbortSignal) =>
    request<TaskDetail>(`${path(hub)}/tasks/${encodeURIComponent(id)}`, "GET", undefined, {
      signal
    }),
  create: (hub: string, clientId: string, column: BoardColumn, data: TaskFields) =>
    request<TaskDetail>(`${path(hub)}/tasks`, "POST", { clientId, column, data: taskFields(data) }),
  save: (hub: string, id: string, revision: number, data: Partial<TaskFields>) =>
    request<TaskDetail>(`${path(hub)}/tasks/${encodeURIComponent(id)}`, "PATCH", {
      revision,
      data: {
        ...data,
        ...(data.sources !== undefined
          ? { sources: data.sources.map(({ kind, id }) => ({ kind, id })) }
          : {})
      }
    }),
  move: (
    hub: string,
    task: TaskSummary,
    column: BoardColumn,
    beforeId?: string,
    afterId?: string
  ) =>
    request<TaskDetail>(`${path(hub)}/tasks/${encodeURIComponent(task.id)}/move`, "POST", {
      column,
      orderRevision: task.orderRevision,
      beforeId,
      afterId
    }),
  lifecycle: (hub: string, task: TaskDetail, action: "archive" | "restore" | "delete") =>
    request(`${path(hub)}/tasks/${encodeURIComponent(task.id)}/lifecycle`, "POST", {
      action,
      revision: task.revision,
      orderRevision: task.orderRevision
    }),
  renameColumns: (hub: string, columns: { id: BoardColumn; title: string }[]) =>
    request<{ columnDefinitions: BoardColumnDefinition[] }>(`${path(hub)}/columns`, "PATCH", {
      columns
    }),
  options: (
    hub: string,
    kind: "people" | "projects" | "rooms" | "message" | "anchor" | "artifact",
    q = "",
    after?: string,
    roomId?: string,
    signal?: AbortSignal
  ) =>
    request<{ items: BoardOption[]; next?: string }>(
      `${path(hub)}/options?${params({ kind, q, after, roomId })}`,
      "GET",
      undefined,
      { signal }
    )
};
export const newTask = (): TaskFields => ({
  title: "",
  description: "",
  priority: "medium",
  assigneeIds: [],
  dueDate: null,
  labels: [],
  checklist: [],
  projectId: null,
  sources: [],
  blocked: false,
  blockedReason: ""
});
export const taskFields = (task: TaskFields): TaskFields => ({
  title: task.title,
  description: task.description,
  priority: task.priority,
  assigneeIds: task.assigneeIds,
  dueDate: task.dueDate,
  labels: task.labels,
  checklist: task.checklist,
  projectId: task.projectId,
  sources: task.sources.map(({ kind, id }) => ({ kind, id })),
  blocked: task.blocked,
  blockedReason: task.blockedReason
});
