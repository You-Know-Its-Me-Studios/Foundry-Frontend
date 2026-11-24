import { request, API_BASE } from "../services/api";
import { applicationUrl, currentApplication } from "../services/application";
export type FileSource = "media" | "course" | "market";
export type FileRow = {
  key: string;
  id: string;
  source: FileSource | "folder";
  kind: "file" | "folder";
  name: string;
  originalName?: string;
  mime?: string;
  size?: number;
  state?: string;
  inspectionState?: import("../domain/file-inspection").InspectionState;
  scanState?: string;
  validationError?: string;
  modifiedAt: string;
  lastOpenedAt?: string;
  createdAt: string;
  folderId: string | null;
  keep?: boolean;
  inUse?: boolean;
  usageLabels?: string[];
  binnedAt?: string;
  revision: number;
  deletionPending?: boolean;
  courseId?: string;
  productId?: string;
  releaseId?: string;
};
export type FilePage = {
  items: FileRow[];
  total: number;
  page: number;
  pageSize: number;
  folder: { id: string; name: string; revision: number } | null;
  breadcrumbs: { id: string; name: string }[];
};
export type FileReferences = {
  used: boolean;
  items: { label: string; href?: string }[];
  binConsequence: string;
  deleteConsequence: string;
};
export const fileApi = {
  list: (query: Record<string, string | number>, signal?: AbortSignal) =>
    request<FilePage>(
      `/files?${new URLSearchParams(Object.entries(query).map(([key, value]) => [key, String(value)]))}`,
      "GET",
      undefined,
      { signal }
    ),
  open: (row: Pick<FileRow, "source" | "id">) =>
    request<{ lastOpenedAt: string }>(
      "/files/open",
      "POST",
      { source: row.source, id: row.id },
      { safeRead: true }
    ),
  folder: (name: string, parentId: string | null) =>
    request("/files/folders", "POST", { name, parentId }),
  change: (
    items: Pick<FileRow, "source" | "id" | "revision">[],
    action: "rename" | "move" | "bin" | "restore",
    values: { name?: string; target?: string | null } = {}
  ) =>
    request("/files/actions", "POST", {
      items: items.map(({ source, id, revision }) => ({ source, id, revision })),
      action,
      ...values
    }),
  /** Kept files are retained first if storage goes over the allowance. */
  keep: (rows: Pick<FileRow, "source" | "id">[], keep: boolean) =>
    request("/files/retention/choices", "POST", {
      items: rows.map(({ source, id }) => ({ source, id, keep }))
    }),
  references: (row: FileRow) =>
    request<FileReferences>(
      "/files/references",
      "POST",
      { source: row.source, id: row.id },
      { safeRead: true }
    ),
  remove: (
    row: FileRow,
    options?: {
      application: import("../domain/application").Application;
      signal: AbortSignal;
      force?: boolean;
    }
  ) =>
    request(
      row.source === "folder"
        ? `/files/folders/${encodeURIComponent(row.id)}`
        : `/files/${row.source}/${encodeURIComponent(row.id)}${options?.force ? "?force=1" : ""}`,
      "DELETE",
      row.source === "folder" ? { revision: row.revision } : undefined,
      options ? { application: options.application, signal: options.signal } : undefined
    ),
  removeBatch: (
    items: { source: FileRow["source"]; id: string; force?: boolean; revision?: number }[],
    options?: {
      application: import("../domain/application").Application;
      signal: AbortSignal;
    }
  ) => request("/files/delete", "POST", { items }, options),
  retryInspection: (row: Pick<FileRow, "source" | "id">) =>
    request<import("../domain/file-inspection").InspectedFile>(
      row.source === "media"
        ? `/media/${encodeURIComponent(row.id)}/validation/retry`
        : row.source === "course"
          ? `/courses/files/${encodeURIComponent(row.id)}/inspection/retry`
          : `/marketplace/uploads/${encodeURIComponent(row.id)}/inspection/retry`,
      "POST"
    ),
  content: (row: Pick<FileRow, "source" | "id">, download = false) =>
    applicationUrl(
      `${API_BASE}/files/${row.source}/${encodeURIComponent(row.id)}/content${download ? "?download=1" : ""}`,
      currentApplication()
    )
};
