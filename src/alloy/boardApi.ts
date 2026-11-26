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
  sources: TaskSource[];
  blocked: boolean;
  blockedReason: string;
  /** Repository paths or globs the card covers, locked while it is In Progress or In Review. */
  scopePaths: string[];
};
/** Another card's active lock that overlaps this card's file scope, with the overlapping paths. */
export type ScopeConflict = {
  taskId: string;
  cardNumber?: number;
  title: string;
  column: BoardColumn;
  owners: { id: string; name: string }[];
  overlappingPaths: string[];
};
/** Whether the latest Iteration of each Contribution linked to the card is accepted. */
export type BuildGateStatus = "none" | "pending_review" | "accepted";
export const lockingColumns: readonly BoardColumn[] = ["in-progress", "in-review"];
export const buildGateLabel: Record<Exclude<BuildGateStatus, "none">, string> = {
  pending_review: "Build Pending Review",
  accepted: "Build Accepted"
};
/** How a card is named in a conflict: its number, or its title before numbering. */
export const conflictCard = (conflict: Pick<ScopeConflict, "cardNumber" | "title">) =>
  conflict.cardNumber ? `ALLOY-${conflict.cardNumber}` : conflict.title;
export type TaskSummary = Omit<
  TaskFields,
  "description" | "blockedReason" | "sources" | "checklist"
> & {
  id: string;
  communityId: string;
  column: BoardColumn;
  rank: string;
  revision: number;
  orderRevision: number;
  /** The card's number in its Hub, written ALLOY-12. */
  number?: number;
  createdBy: string;
  updatedAt: string;
  archivedAt?: string;
  checklist: { done: number; total: number };
  scopeConflicts: ScopeConflict[];
  buildGateStatus: BuildGateStatus;
  /** Opens the linked Contribution still waiting for acceptance, or the first one. */
  buildGateHref?: string;
};
export type BoardPerson = { id: string; name: string; handle?: string; avatarMediaId?: string };
export type TaskDetail = Omit<TaskSummary, "checklist"> &
  TaskFields & {
    createdAt: string;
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
/** A comment on a card. Written by Hub members: shown as plain text. */
export type TaskComment = { id: string; taskId: string; authorId: string; body: string; createdAt: string; canDelete: boolean };
export type TaskCommentPage = { items: TaskComment[]; people: BoardPerson[]; canComment: boolean; next?: string };
export type BoardQuery = {
  q?: string;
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
    task: Pick<TaskSummary, "id" | "orderRevision">,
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
  comments: (hub: string, id: string, after?: string, signal?: AbortSignal) =>
    request<TaskCommentPage>(`${path(hub)}/tasks/${encodeURIComponent(id)}/comments?${params({ after })}`, "GET", undefined, { signal }),
  comment: (hub: string, id: string, clientId: string, body: string) =>
    request<TaskComment>(`${path(hub)}/tasks/${encodeURIComponent(id)}/comments`, "POST", { clientId, body }),
  removeComment: (hub: string, id: string, commentId: string) =>
    request(`${path(hub)}/tasks/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, "DELETE"),
  lifecycle: (hub: string, task: TaskDetail, action: "archive" | "restore" | "delete") =>
    request(`${path(hub)}/tasks/${encodeURIComponent(task.id)}/lifecycle`, "POST", {
      action,
      revision: task.revision,
      orderRevision: task.orderRevision
    }),
  scopeCheck: (
    hub: string,
    input: { paths: string[]; taskId?: string; ownerIds?: string[] },
    signal?: AbortSignal
  ) =>
    request<{ conflicts: ScopeConflict[]; omitted: boolean }>(
      `${path(hub)}/scope-check`,
      "POST",
      input,
      { signal, safeRead: true }
    ),
  renameColumns: (hub: string, columns: { id: BoardColumn; title: string }[]) =>
    request<{ columnDefinitions: BoardColumnDefinition[] }>(`${path(hub)}/columns`, "PATCH", {
      columns
    }),
  options: (
    hub: string,
    kind: "people" | "rooms" | "message" | "anchor" | "artifact",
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
  sources: [],
  blocked: false,
  blockedReason: "",
  scopePaths: []
});
export const taskFields = (task: TaskFields): TaskFields => ({
  title: task.title,
  description: task.description,
  priority: task.priority,
  assigneeIds: task.assigneeIds,
  dueDate: task.dueDate,
  labels: task.labels,
  checklist: task.checklist,
  sources: task.sources.map(({ kind, id }) => ({ kind, id })),
  blocked: task.blocked,
  blockedReason: task.blockedReason,
  scopePaths: task.scopePaths
});
