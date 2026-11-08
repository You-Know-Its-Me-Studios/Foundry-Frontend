import { StorageRetention } from "./StorageRetention";
import { UsageWarnings } from "../components/MembershipTools";
import { fileReady, inspectionPending, inspectionFailed, inspectionNeedsReview, inspectionBlocked, fileInspectionLabel, fileInspectionMessage } from "../domain/file-inspection";
import { useMediaSource } from "../components/ResponsiveMedia";
import { useSessionSelection } from "../app/useSessionSelection";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  Folder,
  DotsThree,
  File as FileIcon,
  Star,
  Clock,
  Trash,
  CloudArrowUp,
  Plus,
  List,
  SquaresFour,
  DownloadSimple,
  ArrowLeft,
  CaretRight,
  MagnifyingGlass,
  X,
  PencilSimple,
  CalendarBlank,
  FileImage,
  FileText,
} from "@phosphor-icons/react";
import { useApp, useTask } from "../app/state";
import { Modal, Field, ErrorBox, RequireSession } from "../components/ui";
import { useResource } from "../alloy/state";
import { fileApi, type FileRow, type FileReferences } from "./api";
import { useUploadPicker, uploadFiles } from "../uploads/hooks";
import { fileSize } from "../uploads/UploadManager";
import "./files.css";
import "./foundry-files.css";
import { applicationProfile } from "../services/api";
import { useAlloyBreadcrumbs } from "../alloy/PageContext";

export function MyFiles() {
  return (
    <RequireSession>
      <FilesContent />
    </RequireSession>
  );
}
type Action = { kind: "rename" | "move" | "bin" | "delete"; rows: FileRow[] };
const fileViews = [
  { id: "files", label: "My Files", icon: Folder },
  { id: "recent", label: "Recent", icon: Clock },
  { id: "starred", label: "Starred", icon: Star },
  { id: "bin", label: "Bin", icon: Trash },
];
function useNarrowFileLayout(maxWidth = 760) {
  const [narrow, setNarrow] = useState(
    () =>
      typeof matchMedia === "function" &&
      matchMedia(`(max-width: ${maxWidth}px)`).matches,
  );
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const media = matchMedia(`(max-width: ${maxWidth}px)`),
      change = () => setNarrow(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [maxWidth]);
  return narrow;
}
function FilesContent() {
  const browseSearch = useRef<HTMLInputElement>(null);
  const { services, data, application, resources } = useApp(),
    location = useLocation(),
    [params, setParams] = useSearchParams();
  const view = ["files", "recent", "starred", "bin"].includes(
      params.get("view") || "",
    )
      ? params.get("view")!
      : "files",
    folder = params.get("folder") || "",
    search = params.get("search") || "",
    page = Math.max(1, Number(params.get("page")) || 1),
    sort = params.get("sort") || "name",
    direction = params.get("direction") || "asc";
  const key = JSON.stringify({ view, folder, search, page, sort, direction });
  const state = useResource(
    (signal) =>
      fileApi.list(
        { view, ...(folder ? { folder } : {}), search, page, sort, direction },
        signal,
      ),
    `my-files:${key}`,
  );
  const [selected, setSelected] = useSessionSelection(
      `file-selection:${key}`,
      new Set<string>(),
    ),
    [grid, setGrid] = useSessionSelection("file-layout", false),
    [action, setAction] = useState<Action>(),
    [newFolder, setNewFolder] = useState(false),
    [preview, setPreview] = useState<FileRow>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false);
  const [detailKey, setDetailKey] = useState<string>();
  const detailTrigger = useRef<HTMLElement | null>(null);
  const openPicker = useUploadPicker(),
    narrowViewport = useNarrowFileLayout(),
    compactDetails = useNarrowFileLayout(1100);
  const narrow = narrowViewport;
  const change = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(values).forEach(([name, value]) =>
      value ? next.set(name, value) : next.delete(name),
    );
    setParams(next, {
      replace:
        Object.keys(values).length === 1 && Object.hasOwn(values, "search"),
    });
  };
  const rows = state.data?.items || [],
    chosen = rows.filter((row) => selected.has(row.key));
  const alloy = application === "alloy",
    detail = rows.find((row) => row.key === detailKey);
  useAlloyBreadcrumbs(
    alloy
      ? [
          { label: "My Files", to: "/alloy/files" },
          ...(state.data?.folder ? [{ label: state.data.folder.name }] : []),
        ]
      : undefined,
  );
  useEffect(() => {
    setDetailKey(undefined);
  }, [key]);
  const closeDetails = () => {
    setDetailKey(undefined);
    requestAnimationFrame(() =>
      detailTrigger.current?.focus({ preventScroll: true }),
    );
  };
  const clearSelection = () => {
    setSelected(new Set());
    requestAnimationFrame(() => browseSearch.current?.focus({ preventScroll: true }));
  };
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
      if (chosen.length) clearSelection();
      await state.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause
          : new Error("This change could not be saved."),
      );
      await state.refresh();
    } finally {
      setBusy(false);
    }
  };
  const upload = (files: FileList | File[]) => {
    if (view === "bin") return;
    return uploadFiles(Array.from(files), file => services.media.upload(file, {
      folderId: folder || null,
      destination: { key: `my-files:${folder || "root"}`, label: state.data?.folder?.name || "My Files", href: location.pathname + location.search },
    })).finally(() => state.refresh());
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (view !== "bin" && event.dataTransfer.files.length)
      openPicker({
        destination: state.data?.folder?.name || "My Files",
        choose: upload,
        initialFiles: Array.from(event.dataTransfer.files),
      });
  };
  const open = (row: FileRow, imagePreview = false) => {
    if (row.kind === "folder") change({ folder: row.id, search: null });
    else {
      detailTrigger.current = document.activeElement as HTMLElement;
      void fileApi.open(row).then(() => resources.invalidate(key => key.startsWith("my-files:") && key.includes("view=recent") || key.startsWith("my-files:") && key.includes('"view":"recent"'))).catch(cause => setError(cause));
      if (imagePreview) setPreview(row);
      else { setDetailKey(row.key); setSelected(new Set([row.key])); }
    }
  };
  return (
    <div
      data-application={application}
      className={`my-files${dragging ? " is-dragging" : ""}${detail ? " has-file-details" : ""}`}
      onDragOver={(event) => {
        if (view !== "bin" && event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={drop}
    >
      <div
        className="my-files-main"
        inert={(alloy ? narrow : compactDetails) && !!detail ? true : undefined}
      >
        <UsageWarnings metric="storage" />
        <StorageRetention />
        <header className="my-files-heading">
          <div>
            <h1>My Files</h1>
            <p>Your uploaded files and folders.</p>
          </div>
          <div className="my-files-actions">
            {view !== "bin" && (
              <>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setNewFolder(true)}
                >
                  <Plus size={17} />
                  New Folder
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    openPicker({
                      destination: state.data?.folder?.name || "My Files",
                                    choose: upload,
                      hint: "Images, PDF, ZIP, text or Markdown. Up to 10 MB per file.",
                    })
                  }
                >
                  <CloudArrowUp size={17} />
                  Upload Files
                </button>
              </>
            )}
          </div>
        </header>
        {alloy && !narrow && (
          <nav className="my-files-tabs" aria-label="File Views">
            {fileViews.map((item) => (
              <button
                type="button"
                aria-pressed={view === item.id}
                key={item.id}
                onClick={() =>
                  change({
                    view: item.id === "files" ? null : item.id,
                    folder: null,
                    search: null,
                  })
                }
              >
                <item.icon size={22} />
                {item.id === "files" ? "Files" : item.label}
              </button>
            ))}
          </nav>
        )}
        <div className="my-files-layout">
          {!alloy && !narrow && (
            <aside className="my-files-sidebar" aria-label="File Views">
              {fileViews.map((item) => (
                <button
                  type="button"
                  className={view === item.id ? "selected" : ""}
                  aria-pressed={view === item.id}
                  key={item.id}
                  onClick={() =>
                    change({
                      view: item.id === "files" ? null : item.id,
                      folder: null,
                      search: null,
                    })
                  }
                >
                  <item.icon size={18} />
                  {item.label}
                </button>
              ))}
              {view === "files" &&
                rows
                  .filter((row) => row.kind === "folder")
                  .map((row) => (
                    <button
                      type="button"
                      className="my-files-tree-folder"
                      key={row.id}
                      onClick={() => open(row)}
                    >
                      <CaretRight size={12} />
                      <Folder size={16} />
                      <span title={row.name}>{row.name}</span>
                    </button>
                  ))}
            </aside>
          )}
          <section className="my-files-workspace" aria-label="Files">
            {narrow && (
              <div className="my-files-mobile-locations">
                <label>
                  View
                  <select
                    value={view}
                    onChange={(event) =>
                      change({
                        view:
                          event.target.value === "files"
                            ? null
                            : event.target.value,
                        folder: null,
                        search: null,
                      })
                    }
                  >
                    {fileViews.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                {view === "files" && (
                  <label>
                    Go to Folder
                    <select
                      value={folder}
                      onChange={(event) =>
                        change({
                          folder: event.target.value || null,
                          search: null,
                        })
                      }
                    >
                      <option value="">My Files</option>
                      {[
                        ...new Map(
                          [
                            ...(state.data?.breadcrumbs || []),
                            ...rows.filter((row) => row.kind === "folder"),
                          ].map((item) => [item.id, item]),
                        ).values(),
                      ].map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            {chosen.length === 0 && <div className="my-files-toolbar">
              <nav aria-label="Folder Breadcrumbs">
                <button
                  type="button"
                  onClick={() => change({ folder: null, search: null })}
                >
                  {view === "bin"
                    ? "Bin"
                    : view === "recent"
                      ? "Recent"
                      : view === "starred"
                        ? "Starred"
                        : alloy
                          ? "All Files"
                          : "My Files"}
                </button>
                {state.data?.breadcrumbs.map((item) => (
                  <span key={item.id}>
                    <CaretRight size={13} />
                    <button
                      type="button"
                      onClick={() => change({ folder: item.id, search: null })}
                    >
                      {item.name}
                    </button>
                  </span>
                ))}
              </nav>
              <label className="my-files-search">
                {alloy && <MagnifyingGlass size={22} />}
                <span className="sr-only">Search Files</span>
                <input
                  ref={browseSearch}
                  type="search"
                  placeholder="Search Files"
                  value={search}
                  onChange={(event) =>
                    change({ search: event.target.value || null })
                  }
                  maxLength={120}
                />
              </label>
              {!narrow && (
                <div className="my-files-view">
                  <button
                    type="button"
                    aria-label="List View"
                    aria-pressed={!grid}
                    onClick={() => setGrid(false)}
                  >
                    <List size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label="Grid View"
                    aria-pressed={grid}
                    onClick={() => setGrid(true)}
                  >
                    <SquaresFour size={19} />
                  </button>
                </div>
              )}
            </div>}
            <ErrorBox error={error || state.error} retry={state.error ? () => void state.refresh() : undefined} />
            {chosen.length > 0 && (
              <div
                className="my-files-bulk"
                role="toolbar"
                aria-label="Selected File Actions"
              >
                <strong aria-live="polite">{chosen.length} Selected</strong>
                <button type="button" disabled={busy} onClick={clearSelection}>Clear Selection</button>
                <button type="button" disabled={busy || chosen.length === rows.length} onClick={() => setSelected(new Set(rows.map(row => row.key)))}>Select Page</button>
                {(folder || view !== "files") && <span className="my-files-selection-context small muted">{state.data?.breadcrumbs.length ? state.data.breadcrumbs.map(item => item.name).join(" / ") : fileViews.find(item => item.id === view)?.label}</span>}
                {search && <span className="my-files-selection-context small muted">Search: {search}</span>}
                {view === "bin" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(() => fileApi.change(chosen, "restore"))
                      }
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setAction({ kind: "delete", rows: chosen })
                      }
                    >
                      Delete Permanently
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAction({ kind: "move", rows: chosen })}
                    >
                      Move
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          fileApi.change(chosen, "star", { starred: true }),
                        )
                      }
                    >
                      Star
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAction({ kind: "bin", rows: chosen })}
                    >
                      Move to Bin
                    </button>
                  </>
                )}
              </div>
            )}
            {state.loading && !state.data && <div className="content-skeleton" role="status"><span>Loading {view === "bin" ? "Bin" : "Files"}…</span><i /><i /><i /></div>}
            {state.data && !state.error && !state.loading && !rows.length && (
              <div className="my-files-empty">
                <Folder size={30} />
                <h2>
                  {search
                    ? "No Matching Files"
                    : view === "bin"
                      ? "Bin Is Empty"
                      : view === "starred"
                        ? "No Starred Files"
                        : view === "recent" ? "No Recently Opened Files" : "No Files Here"}
                </h2>
                {view === "files" && (
                  <p>
                    Upload files here or from the place you want to use them.
                    Existing Course and Marketplace files keep their original
                    upload requirements.
                  </p>
                )}
              </div>
            )}
            {rows.length > 0 && narrow && (
              <>
                {chosen.length === 0 && <div className="my-files-mobile-list-controls">
                  <label className="my-files-mobile-select">
                    <input
                      type="checkbox"
                      aria-label="Select This Page"
                      checked={rows.every((row) => selected.has(row.key))}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? new Set(rows.map((row) => row.key))
                            : new Set(),
                        )
                      }
                    />
                    Select Page
                  </label>
                  <label>
                    Sort Files
                    <select
                      value={`${sort}:${direction}`}
                      onChange={(event) => {
                        const [nextSort, nextDirection] =
                          event.target.value.split(":");
                        change({ sort: nextSort, direction: nextDirection });
                      }}
                    >
                      <option value="name:asc">Name · A to Z</option>
                      <option value="name:desc">Name · Z to A</option>
                      <option value="size:asc">Size · Smallest First</option>
                      <option value="size:desc">Size · Largest First</option>
                      <option value="modified:desc">
                        Modified · Newest First
                      </option>
                      <option value="modified:asc">
                        Modified · Oldest First
                      </option>
                    </select>
                  </label>
                </div>}
                <ul
                  className="my-files-mobile-cards"
                  aria-label="Files and Folders"
                >
                  {rows.map((row) => (
                    <li
                      key={row.key}
                      data-selected={selected.has(row.key) || undefined}
                    >
                      <label className="my-files-mobile-check">
                        <input
                          type="checkbox"
                          aria-label={`Select ${row.name}`}
                          checked={selected.has(row.key)}
                          onChange={(event) =>
                            setSelected((previous) => {
                              const next = new Set(previous);
                              event.target.checked
                                ? next.add(row.key)
                                : next.delete(row.key);
                              return next;
                            })
                          }
                        />
                        <span className="sr-only">Select {row.name}</span>
                      </label>
                      <button
                        type="button"
                        className="my-files-mobile-open"
                        onClick={() => open(row)}
                      >
                        {alloy ? (
                          <FileGlyph row={row} size={24} />
                        ) : row.kind === "folder" ? (
                          <Folder size={24} />
                        ) : (
                          <FileIcon size={24} />
                        )}
                        <span>
                          {row.name}
                          <small>
                            {fileType(row)}
                          </small>
                        </span>
                      </button>
                      <FileActions
                        row={row}
                        view={view}
                        busy={busy}
                        run={run}
                        onAction={setAction}
                      />
                      <div className="my-files-mobile-meta">
                        <span>
                          {row.kind === "file"
                            ? fileSize(row.size || 0)
                            : "Folder"}
                        </span>
                        <time
                          dateTime={view === "recent" ? row.lastOpenedAt : row.modifiedAt}
                          title={new Date(view === "recent" ? row.lastOpenedAt! : row.modifiedAt).toLocaleString()}
                        >
                          {alloy
                            ? fileDate(view === "recent" ? row.lastOpenedAt! : row.modifiedAt)
                            : new Date(view === "recent" ? row.lastOpenedAt! : row.modifiedAt).toLocaleDateString()}
                        </time>
                        <button
                          type="button"
                          className="my-files-star"
                          aria-label={`${row.starred ? "Unstar" : "Star"} ${row.name}`}
                          aria-pressed={row.starred}
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              fileApi.change([row], "star", {
                                starred: !row.starred,
                              }),
                            )
                          }
                        >
                          <Star
                            size={18}
                            weight={row.starred ? "fill" : "regular"}
                          />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {rows.length > 0 && !narrow && (
              <div className={grid ? "my-files-grid" : "my-files-table-wrap"}>
                <table
                  className={grid ? "my-files-grid-table" : "my-files-table"}
                >
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Select This Page"
                          checked={
                            rows.length > 0 &&
                            rows.every((row) => selected.has(row.key))
                          }
                          onChange={(event) =>
                            setSelected(
                              event.target.checked
                                ? new Set(rows.map((row) => row.key))
                                : new Set(),
                            )
                          }
                        />
                      </th>
                      {[
                        { key: "name", label: "Name" },
                        ...(alloy || !grid ? [{ key: "type", label: "Type" }] : []),
                        { key: "size", label: "Size" },
                        { key: "modified", label: view === "recent" ? "Last Opened" : "Modified" },
                      ].map((column) => (
                        <th key={column.key}>
                          {column.key === "type" ? (
                            "Type"
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                change({
                                  sort: column.key,
                                  direction:
                                    sort === column.key && direction === "asc"
                                      ? "desc"
                                      : "asc",
                                })
                              }
                            >
                              {column.label}
                              {sort === column.key
                                ? direction === "asc"
                                  ? " ↑"
                                  : " ↓"
                                : ""}
                            </button>
                          )}
                        </th>
                      ))}
                      <th>
                        {alloy ? (
                          <span className="sr-only">Actions</span>
                        ) : (
                          "Actions"
                        )}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.key}
                        data-selected={selected.has(row.key) || undefined}
                      >
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.name}`}
                            checked={selected.has(row.key)}
                            onChange={(event) =>
                              setSelected((previous) => {
                                const next = new Set(previous);
                                event.target.checked
                                  ? next.add(row.key)
                                  : next.delete(row.key);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td>
                          <div className="my-files-name">
                            <button type="button" className="file-thumbnail-action" aria-label={row.kind === "file" && readyFile(row) && row.mime?.startsWith("image/") ? `Preview ${row.name}` : `Open ${row.name}`} onClick={() => open(row, !!(row.kind === "file" && readyFile(row) && row.mime?.startsWith("image/")))}><FileGlyph row={row} size={grid ? 144 : 72} /></button>
                            <button type="button" className="file-name-action" onClick={() => open(row)}>
                              <span title={row.name}>
                                {row.name}
                                {!alloy && grid && (
                                  <small>
                                    {fileType(row)}
                                  </small>
                                )}
                              </span>
                            </button>
                            <button
                              type="button"
                              className="my-files-star"
                              aria-label={`${row.starred ? "Unstar" : "Star"} ${row.name}`}
                              aria-pressed={row.starred}
                              disabled={busy}
                              onClick={() =>
                                void run(() =>
                                  fileApi.change([row], "star", {
                                    starred: !row.starred,
                                  }),
                                )
                              }
                            >
                              <Star
                                size={17}
                                weight={row.starred ? "fill" : "regular"}
                              />
                            </button>
                          </div>
                        </td>
                        {(alloy || !grid) && <td className={alloy ? undefined : "my-files-type"} title={alloy ? undefined : row.mime || fileType(row)}>{fileType(row)}</td>}
                        <td>
                          {row.kind === "file" ? fileSize(row.size || 0) : "—"}
                        </td>
                        <td>
                          <time
                            dateTime={view === "recent" ? row.lastOpenedAt : row.modifiedAt}
                            title={new Date(view === "recent" ? row.lastOpenedAt! : row.modifiedAt).toLocaleString()}
                          >
                            {alloy
                              ? fileDate(view === "recent" ? row.lastOpenedAt! : row.modifiedAt)
                              : new Date(view === "recent" ? row.lastOpenedAt! : row.modifiedAt).toLocaleDateString()}
                          </time>
                        </td>
                        <td>
                          <FileActions
                            row={row}
                            view={view}
                            busy={busy}
                            run={run}
                            onAction={setAction}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {state.data && state.data.total > state.data.pageSize && (
              <nav className="my-files-pagination" aria-label="File Pages">
                <button
                  type="button"
                  className="button subtle"
                  disabled={page <= 1}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    next.set("page", String(page - 1));
                    setParams(next);
                  }}
                >
                  Previous
                </button>
                <span>
                  Page {page} · {state.data.total} Items
                </span>
                <button
                  type="button"
                  className="button subtle"
                  disabled={page * state.data.pageSize >= state.data.total}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    next.set("page", String(page + 1));
                    setParams(next);
                  }}
                >
                  Next
                </button>
              </nav>
            )}
            {dragging && (
              <div className="my-files-drop">
                <CloudArrowUp size={30} />
                Drop Files to Upload Here
              </div>
            )}
          </section>
        </div>
      </div>
      {detail && (
        <FileDetails
          row={detail}
          view={view}
          busy={busy}
          narrow={alloy ? narrow : compactDetails}
          close={closeDetails}
          run={run}
          onAction={setAction}
          preview={() => setPreview(detail)}
        />
      )}
      {newFolder && (
        <NameDialog
          title="New Folder"
          submit="Create Folder"
          initial=""
          close={() => setNewFolder(false)}
          save={async (name) => {
            await fileApi.folder(name, folder || null);
            setNewFolder(false);
            await state.refresh();
          }}
        />
      )}
      {action?.kind === "rename" && (
        <NameDialog
          title="Rename"
          submit="Save Name"
          initial={action.rows[0].name}
          close={() => setAction(undefined)}
          save={async (name) => {
            await fileApi.change(action.rows, "rename", { name });
            setAction(undefined);
            await state.refresh();
          }}
        />
      )}
      {action?.kind === "move" && (
        <FolderChooser
          close={() => setAction(undefined)}
          excluded={action.rows
            .filter((row) => row.kind === "folder")
            .map((row) => row.id)}
          select={async (target) => {
            await fileApi.change(action.rows, "move", { target });
            setAction(undefined);
            await state.refresh();
          }}
        />
      )}
      {action && ["bin", "delete"].includes(action.kind) && (
        <DestructiveDialog
          action={action}
          close={() => setAction(undefined)}
          done={async () => {
            setAction(undefined);
            clearSelection();
            await state.refresh();
          }}
        />
      )}
      {preview && <Preview row={preview} close={() => setPreview(undefined)} />}
    </div>
  );
}
const fileDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function fileType(row: FileRow) {
  if (row.kind === "folder") return "Folder";
  if (row.deletionPending) return "Deletion Pending";
  if (inspectionPending(row) || inspectionBlocked(row)) return fileInspectionLabel(row);
  if (row.mime?.startsWith("image/")) return "Image";
  if (row.mime === "text/markdown") return "Markdown";
  if (row.mime?.startsWith("text/")) return "Text";
  if (row.mime === "application/pdf") return "PDF";
  if (row.mime?.startsWith("audio/")) return "Audio";
  if (row.mime?.startsWith("video/")) return "Video";
  if (row.mime?.startsWith("model/")) return "3D Model";
  if (row.mime?.startsWith("font/")) return "Font";
  if (["application/zip", "application/x-zip-compressed", "application/x-7z-compressed", "application/gzip", "application/x-tar"].includes(row.mime || "")) return "Archive";
  if (row.mime === "application/json") return "JSON Document";
  if (row.mime === "application/wasm") return "WebAssembly File";
  return "File";
}
function FileGlyph({ row, size }: { row: FileRow; size: number }) {
  const Icon =
    row.kind === "folder"
      ? Folder
      : row.mime?.startsWith("image/")
        ? FileImage
        : row.mime?.startsWith("text/")
          ? FileText
          : FileIcon;
  const [failed, setFailed] = useState(false);
  const mediaId = row.source === "media" && row.kind === "file" && readyFile(row) && row.mime?.startsWith("image/") ? row.id : undefined;
  const image = row.kind === "file" && readyFile(row) && row.mime?.startsWith("image/");
  const preview = useMediaSource(mediaId, image ? fileApi.content(row) : undefined, 256);
  useEffect(() => setFailed(false), [row.key]);
  return image && preview.src && !failed ? <img className="file-thumbnail" src={preview.src} width={size} height={size} loading="lazy" alt="" onError={() => setFailed(true)} /> : <Icon size={size} data-folder={row.kind === "folder" || undefined} />;
}
function FileValidationRecovery({ row, after }: { row: FileRow; after?: () => Promise<void> }) {
  const task = useTask(), [notice, setNotice] = useState("");
  if (row.kind !== "file" || fileReady(row) || row.binnedAt || row.deletionPending) return null;
  const canRetry = inspectionFailed(row);
  return <div className="form-stack"><p role="status">{notice || fileInspectionMessage(row)}</p>{canRetry && <button type="button" className="button subtle" disabled={task.pending} onClick={() => void task.run(async () => { const file = await fileApi.retryInspection(row); setNotice(fileInspectionMessage(file)); await after?.(); })}>{task.pending ? "Requesting Inspection…" : "Retry Inspection"}</button>}{inspectionNeedsReview(row) && <Link className="text-link" to="/help">Help &amp; Support</Link>}<ErrorBox error={task.error} /></div>;
}
function FileDetails({
  row,
  view,
  busy,
  narrow,
  close,
  run,
  onAction,
  preview,
}: {
  row: FileRow;
  view: string;
  busy: boolean;
  narrow: boolean;
  close: () => void;
  run: (work: () => Promise<unknown>) => Promise<void>;
  onAction: (action: Action) => void;
  preview: () => void;
}) {
  const root = useRef<HTMLElement>(null),
    [attempt, setAttempt] = useState(0),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    root.current?.focus({ preventScroll: true });
  }, [row.key]);
  const ready = readyFile(row);
  const image = useMediaSource(ready && row.source === "media" && row.mime?.startsWith("image/") ? row.id : undefined, fileApi.content(row), 512);
  return (
    <aside
      className="my-files-details"
      aria-labelledby="my-files-details-title"
      role={narrow ? "dialog" : undefined}
      aria-modal={narrow || undefined}
      ref={root}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (shouldDismissOnEscape(event.nativeEvent, event.currentTarget)) {
          event.preventDefault();
          const menu =
            event.currentTarget.querySelector<HTMLDetailsElement>(
              "details[open]",
            );
          if (menu) {
            menu.open = false;
            menu.querySelector("summary")?.focus();
          } else close();
        }
        if (narrow && event.key === "Tab" && !event.defaultPrevented && !event.nativeEvent.isComposing && !hasCommandModifier(event)) {
          const controls = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              "button:not(:disabled),a[href],summary",
            ),
          ].filter((element) => element.getClientRects().length > 0);
          const first = controls[0],
            last = controls.at(-1);
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === root.current)
          ) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }
      }}
    >
      <header>
        <h2 id="my-files-details-title">File details</h2>
        <FileActions
          row={row}
          view={view}
          busy={busy}
          run={run}
          onAction={onAction}
        />
        <button
          type="button"
          className="my-files-detail-close"
          aria-label="Close File Details"
          onClick={close}
        >
          <X size={21} />
        </button>
      </header>
      <FileValidationRecovery key={row.key} row={row} after={() => run(async () => {})} />
      <div className="my-files-detail-preview">
        {!ready ? (
          <p role="status">
            {row.deletionPending
              ? "Deletion is pending."
              : fileInspectionMessage(row)}
          </p>
        ) : failed ? (
          <div className="my-files-preview-unavailable" role="status">
            <FileImage size={36} />
            <p>
              This preview could not load. You can still try Download if you
              have access.
            </p>
            <button
              type="button"
              className="button subtle"
              disabled={attempt >= 2}
              onClick={() => {
                setAttempt((value) => value + 1);
                setFailed(false);
              }}
            >
              Retry Preview
            </button>
            {attempt >= 2 && (
              <small>
                Preview is still unavailable. Try again after reopening this
                file.
              </small>
            )}
          </div>
        ) : row.mime?.startsWith("image/") ? (
          <button
            type="button"
            className="my-files-image-preview"
            aria-label={`Open Preview of ${row.name}`}
            onClick={preview}
          >
            <img
              key={`${row.key}:${attempt}`}
              crossOrigin="use-credentials"
              src={image.src}
              srcSet={image.srcSet}
              sizes="(max-width: 768px) 80vw, 320px"
              width={image.width}
              height={image.height}
              decoding="async"
              alt={row.name}
              onError={() => setFailed(true)}
            />
          </button>
        ) : (
          <button
            type="button"
            className="my-files-format-preview"
            onClick={preview}
          >
            <FileText size={60} />
            <span>Open Preview</span>
          </button>
        )}
      </div>
      <h3>{row.name}</h3>
      <p>
        {fileType(row)} · {fileSize(row.size || 0)}
      </p>
      <p className="my-files-uploaded">
        <CalendarBlank size={20} />
        <span>
          Uploaded{" "}
          <time dateTime={row.createdAt}>
            {new Date(row.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </span>
      </p>
      {ready && (
        <a
          className="button my-files-detail-download"
          href={fileApi.content(row, true)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <DownloadSimple size={20} />
          Download
        </a>
      )}
      {view === "bin" ? (
        <button
          type="button"
          className="button subtle"
          disabled={busy}
          onClick={() => void run(() => fileApi.change([row], "restore"))}
        >
          Restore
        </button>
      ) : (
        <div className="my-files-detail-actions">
          <button
            type="button"
            className="button subtle"
            disabled={busy}
            onClick={() => onAction({ kind: "rename", rows: [row] })}
          >
            <PencilSimple size={20} />
            Rename
          </button>
          <button
            type="button"
            className="button subtle"
            aria-label={`${row.starred ? "Unstar" : "Star"} ${row.name}`}
            aria-pressed={row.starred}
            disabled={busy}
            onClick={() =>
              void run(() =>
                fileApi.change([row], "star", { starred: !row.starred }),
              )
            }
          >
            <Star size={22} weight={row.starred ? "fill" : "regular"} />
          </button>
        </div>
      )}
    </aside>
  );
}
function FileActions({
  row,
  view,
  busy,
  run,
  onAction,
}: {
  row: FileRow;
  view: string;
  busy: boolean;
  run: (work: () => Promise<unknown>) => Promise<void>;
  onAction: (action: Action) => void;
}) {
  const root = useRef<HTMLDetailsElement>(null),
    [expanded, setExpanded] = useState(false);
  const close = (restore = false) => {
    if (root.current) root.current.open = false;
    setExpanded(false);
    if (restore)
      root.current
        ?.querySelector<HTMLElement>("summary")
        ?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!expanded) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, root.current)) {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  const choose = (kind: Action["kind"]) => {
    close(true);
    onAction({ kind, rows: [row] });
  };
  return (
    <details
      ref={root}
      className="my-files-row-menu"
      data-shortcut-boundary
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary aria-label="File Actions" title="File Actions"><DotsThree size={22} weight="bold" /></summary>
      <div>
        {row.kind === "file" && readyFile(row) && (
          <a
            href={fileApi.content(row, true)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => close(true)}
          >
            Download
          </a>
        )}
        {view === "bin" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                close(true);
                void run(() => fileApi.change([row], "restore"));
              }}
            >
              Restore
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => choose("delete")}
            >
              Delete Permanently
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => choose("rename")}
            >
              Rename
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => choose("move")}
            >
              Move
            </button>
            <button type="button" disabled={busy} onClick={() => choose("bin")}>
              Move to Bin
            </button>
          </>
        )}
      </div>
    </details>
  );
}
function NameDialog({
  title,
  submit,
  initial,
  close,
  save,
}: {
  title: string;
  submit: string;
  initial: string;
  close: () => void;
  save: (value: string) => Promise<void>;
}) {
  const [value, setValue] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>();
  return (
    <Modal title={title} onClose={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setError(undefined);
          void save(value.trim())
            .catch((cause) =>
              setError(
                cause instanceof Error
                  ? cause
                  : new Error("This name could not be saved."),
              ),
            )
            .finally(() => setBusy(false));
        }}
      >
        <Field label="Name" required>
          <input
            autoFocus
            value={value}
            maxLength={200}
            required
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <ErrorBox error={error} />
        <div className="actions end">
          <button type="button" className="button subtle" onClick={close}>
            Cancel
          </button>
          <button className="button" disabled={busy || !value.trim()}>
            {submit}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function FolderChooser({
  close,
  select,
  excluded = [],
}: {
  close: () => void;
  select: (id: string | null) => Promise<void>;
  excluded?: string[];
}) {
  const [folder, setFolder] = useState<string>(),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>();
  const state = useResource(
    (signal) =>
      fileApi.list(
        {
          view: "files",
          kind: "folder",
          ...(folder ? { folder } : {}),
          page,
          pageSize: 50,
        },
        signal,
      ),
    `file-folder-picker:${folder || "root"}:${page}`,
  );
  return (
    <Modal title="Move to Folder" onClose={close}>
      <div className="file-folder-chooser">
        <nav aria-label="Choose Folder">
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setFolder(undefined);
              setPage(1);
            }}
          >
            My Files
          </button>
          {state.data?.breadcrumbs.map((row) => (
            <button
              type="button"
              key={row.id}
              className="text-link"
              onClick={() => {
                setFolder(row.id);
                setPage(1);
              }}
            >
              {" "}
              / {row.name}
            </button>
          ))}
        </nav>
        <ErrorBox error={error || state.error} />
        {state.loading && <p role="status">Loading Folders…</p>}
        {state.data?.items
          .filter((row) => row.kind === "folder")
          .map((row) => (
            <button
              type="button"
              key={row.id}
              className="file-folder-option"
              disabled={excluded.includes(row.id)}
              onClick={() => {
                setFolder(row.id);
                setPage(1);
              }}
            >
              <Folder size={19} />
              {row.name}
              <CaretRight size={15} />
            </button>
          ))}
        {page > 1 && (
          <button
            type="button"
            className="text-link"
            onClick={() => setPage(page - 1)}
          >
            Previous Folders
          </button>
        )}
        {state.data && page * 50 < state.data.total && (
          <button
            type="button"
            className="text-link"
            onClick={() => setPage(page + 1)}
          >
            More Folders
          </button>
        )}
        <div className="actions end">
          <button type="button" className="button subtle" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="button"
            disabled={busy || state.loading}
            onClick={() => {
              setBusy(true);
              void select(folder || null)
                .catch((cause) =>
                  setError(
                    cause instanceof Error
                      ? cause
                      : new Error("The items could not be moved."),
                  ),
                )
                .finally(() => setBusy(false));
            }}
          >
            Move Here
          </button>
        </div>
      </div>
    </Modal>
  );
}
function DestructiveDialog({
  action,
  close,
  done,
}: {
  action: Action;
  close: () => void;
  done: () => Promise<void>;
}) {
  const { application, data } = useApp(),
    ownerId = data.session.profileId,
    controller = useRef(new AbortController()),
    removed = useRef(new Set<string>());
  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    return () => current.abort();
  }, []);
  const [references, setReferences] =
      useState<{ row: FileRow; uses: FileReferences }[]>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    void Promise.all(
      action.rows
        .filter((row) => row.kind === "file")
        .map(async (row) => ({ row, uses: await fileApi.references(row) })),
    ).then(
      (value) => {
        if (active) setReferences(value);
      },
      (cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause
              : new Error("File references could not be checked."),
          );
      },
    );
    return () => {
      active = false;
    };
  }, [action, retry]);
  const deleting = action.kind === "delete",
    blocked = deleting && references?.some((item) => item.uses.used);
  return (
    <Modal
      title={deleting ? "Delete Permanently?" : "Move to Bin?"}
      onClose={close}
      dismissible={!busy}
    >
      <div className="content-stack">
        <p>
          {deleting
            ? "Permanent deletion removes these stored files and cannot be undone. Unfinished transfers are stopped. Referenced and published files remain protected."
            : "Files in Bin stay available to existing attachments and published content. You can restore them later."}
        </p>
        <ul className="file-reference-list">
          {action.rows.map((row) => (
            <li key={row.key}>
              <strong>{row.name}</strong>
              {row.kind === "folder" && (
                <small>
                  {deleting
                    ? "Folders must be empty before permanent deletion."
                    : "The folder and its contents move to Bin together."}
                </small>
              )}
              {references
                ?.find((item) => item.row.key === row.key)
                ?.uses.items.map((item, index) => (
                  <small key={index}>
                    {item.href ? (
                      <Link to={item.href}>{item.label}</Link>
                    ) : (
                      item.label
                    )}
                  </small>
                ))}
            </li>
          ))}
        </ul>
        {!references && !error && (
          <p role="status">Checking Where Files Are Used…</p>
        )}
        {blocked && (
          <p>
            Remove editable references first. Published versions and shared
            history retain their files.
          </p>
        )}
        <ErrorBox error={error} />
        {error && !references && (
          <button
            type="button"
            className="text-link"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry Reference Check
          </button>
        )}
        <div className="actions end">
          <button
            type="button"
            className="button subtle"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button
            type="button"
            className={deleting ? "button danger" : "button"}
            disabled={busy || !references || !!blocked}
            onClick={() => {
              setBusy(true);
              setError(undefined);
              void (async () => {
                if (!deleting) await fileApi.change(action.rows, "bin");
                else
                  for (const row of [
                    ...action.rows.filter((row) => row.kind === "file"),
                    ...action.rows.filter((row) => row.kind === "folder"),
                  ]) {
                    if (removed.current.has(row.key)) continue;
                    if (
                      controller.current.signal.aborted ||
                      applicationProfile(application) !== ownerId
                    )
                      throw new Error(
                        "The account changed. Reopen My Files before deleting more files.",
                      );
                    await fileApi.remove(row, {
                      application,
                      signal: controller.current.signal,
                    });
                    removed.current.add(row.key);
                  }
                await done();
              })()
                .catch((cause) =>
                  setError(
                    cause instanceof Error
                      ? cause
                      : new Error(
                          "Some items could not be changed. Refresh My Files before retrying.",
                        ),
                  ),
                )
                .finally(() => setBusy(false));
            }}
          >
            {deleting ? "Delete Permanently" : "Move to Bin"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
const readyFile = (row: FileRow) =>
  !row.deletionPending && !row.binnedAt && fileReady(row);
function Preview({ row, close }: { row: FileRow; close: () => void }) {
  const src = fileApi.content(row),
    mime = row.mime || "";
  const [failed, setFailed] = useState<string>(),
    [loadedPreview, setLoadedPreview] = useState<string>(),
    [attempt, setAttempt] = useState(0);
  const image = useMediaSource(readyFile(row) && row.source === "media" && mime.startsWith("image/") ? row.id : undefined, src, 1920);
  const previewKey = `${src}:${attempt}`,
    unavailable = failed === previewKey;
  const mediaEvents = { onError: () => setFailed(previewKey) };
  if (!readyFile(row))
    return (
      <Modal title={row.name} onClose={close}>
        <FileValidationRecovery key={row.key} row={row} />
        <p>
          {row.deletionPending
            ? "Deletion is pending."
            : fileInspectionMessage(row)}
        </p>
      </Modal>
    );
  return (
    <Modal title={row.name} onClose={close} wide>
      <div className="my-files-preview">
        {!unavailable && mime.startsWith("image/") && loadedPreview !== previewKey && <p className="file-preview-loading" role="status">Loading Preview…</p>}
        {unavailable ? (
          <ErrorBox
            error="This preview could not load. Try again, or use Download if you still have access to the file."
            retry={() => {
              setAttempt((value) => value + 1);
              setFailed(undefined);
            }}
          />
        ) : mime.startsWith("image/") ? (
          <img
            key={previewKey}
            crossOrigin="use-credentials"
            src={image.src}
            srcSet={image.srcSet}
            sizes="90vw"
            width={image.width}
            height={image.height}
            decoding="async"
            alt={row.name}
            aria-busy={loadedPreview !== previewKey}
            onLoad={() => setLoadedPreview(previewKey)}
            {...mediaEvents}
          />
        ) : mime.startsWith("video/") ? (
          <video
            key={previewKey}
            crossOrigin="use-credentials"
            controls
            src={src}
            {...mediaEvents}
          />
        ) : mime.startsWith("audio/") ? (
          <audio
            key={previewKey}
            crossOrigin="use-credentials"
            controls
            src={src}
            {...mediaEvents}
          />
        ) : mime === "application/pdf" || mime.startsWith("text/") ? (
          <iframe
            key={previewKey}
            title={`Preview ${row.name}`}
            src={src}
            sandbox=""
            {...mediaEvents}
          />
        ) : (
          <p>Preview is not available for this format.</p>
        )}
        <a
          className="button subtle"
          href={fileApi.content(row, true)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <DownloadSimple size={17} />
          Download
        </a>
      </div>
    </Modal>
  );
}
export function ExistingFilePicker({
  close,
  choose,
  accept,
  source = "media",
  busy = false,
  feedback,
}: {
  close: () => void;
  choose: (row: FileRow) => void;
  accept: readonly string[];
  source?: "media" | "course" | "market" | "all";
  busy?: boolean;
  feedback?: ReactNode;
}) {
  const [folder, setFolder] = useState<string>(),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const state = useResource(
    (signal) =>
      fileApi.list(
        {
          view: "files",
          ...(source === "all" ? {} : { source }),
          ...(folder ? { folder } : {}),
          search,
          page,
          pageSize: 40,
        },
        signal,
      ),
    `existing-files:${source}:${folder || ""}:${search}:${page}`,
  );
  return (
    <Modal title="Choose From My Files" onClose={() => { if (!busy) close(); }} dismissible={!busy}>
      <div className="file-existing-picker">
        <label>
          Search Files
          <input
            type="search"
            disabled={busy}
            value={search}
            maxLength={120}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() => {
            const previous = state.data?.breadcrumbs.at(-2);
            setFolder(previous?.id);
            setPage(1);
          }}
        >
          <ArrowLeft size={15} />
          {state.data?.folder?.name || "My Files"}
        </button>
        <ErrorBox error={state.error} />
        {feedback}
        {state.loading && <p role="status">Loading Files…</p>}
        {state.data?.items.map((row) => (
          <button
            type="button"
            key={row.key}
            className="file-existing-option"
            disabled={
              busy || row.kind === "file" &&
              (!readyFile(row) || !accept.some(type => type === "*" || type === row.mime || type.endsWith("/*") && row.mime?.startsWith(type.slice(0,-1))))
            }
            onClick={() =>
              row.kind === "folder"
                ? (setFolder(row.id), setPage(1))
                : choose(row)
            }
          >
            {row.kind === "folder" ? (
              <Folder size={18} />
            ) : (
              <FileIcon size={18} />
            )}
            <span title={row.name}>{row.name}</span>
            {row.kind === "file" && (
              <small>
                {fileSize(row.size || 0)} ·{" "}
                {row.deletionPending ? "Unavailable" : fileInspectionLabel(row)}
              </small>
            )}
          </button>
        ))}
        {page > 1 && (
          <button
            type="button"
            className="button subtle"
            disabled={busy}
            onClick={() => setPage(page - 1)}
          >
            Previous Files
          </button>
        )}
        {state.data && page * 40 < state.data.total && (
          <button
            type="button"
            className="button subtle"
            disabled={busy}
            onClick={() => setPage(page + 1)}
          >
            More Files
          </button>
        )}
        <div className="actions end">
          <button type="button" className="button subtle" disabled={busy} onClick={close}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
