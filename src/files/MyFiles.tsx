import {
  ArrowLeft,
  CaretRight,
  Clock,
  CloudArrowUp,
  File as FileIcon,
  Folder,
  List,
  Plus,
  ShieldCheck,
  SquaresFour,
  Trash
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useResource } from "../app/useResource";
import { useApp } from "../app/state";
import { useSessionSelection } from "../app/useSessionSelection";
import { SectionLoader } from "../components/loading/Loaders";
import { UsageWarnings } from "../components/MembershipTools";
import { ErrorBox, Modal, RequireSession } from "../components/ui";
import { fileInspectionLabel } from "../domain/file-inspection";
import { uploadFiles, useUploadPicker } from "../uploads/hooks";
import { fileSize } from "../uploads/UploadManager";
import { fileApi, type FileRow } from "./api";
import {
  DestructiveDialog,
  FileActions,
  FileDetails,
  FileGlyph,
  FolderChooser,
  KeepToggle,
  NameDialog,
  Preview,
  fileType,
  readyFile,
  setKept,
  type Action
} from "./FileManagementComponents";
import "./files.css";
import "./foundry-files.css";
import { StorageRetention } from "./StorageRetention";

export function MyFiles() {
  return (
    <RequireSession>
      <FilesContent />
    </RequireSession>
  );
}
const fileViews = [
  { id: "files", label: "My Files", icon: Folder },
  { id: "recent", label: "Recent", icon: Clock },
  { id: "kept", label: "Kept", icon: ShieldCheck },
  { id: "bin", label: "Bin", icon: Trash }
];
function useNarrowFileLayout(maxWidth = 760) {
  const [narrow, setNarrow] = useState(
    () => typeof matchMedia === "function" && matchMedia(`(max-width: ${maxWidth}px)`).matches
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
  const { services, resources } = useApp(),
    location = useLocation(),
    [params, setParams] = useSearchParams();
  const view = ["files", "recent", "kept", "bin"].includes(params.get("view") || "")
      ? params.get("view")!
      : "files",
    folder = params.get("folder") || "",
    search = params.get("search") || "",
    page = Math.max(1, Number(params.get("page")) || 1),
    sort = params.get("sort") || "name",
    direction = params.get("direction") || "asc";
  const key = JSON.stringify({ view, folder, search, page, sort, direction });
  const state = useResource(
    signal =>
      fileApi.list({ view, ...(folder ? { folder } : {}), search, page, sort, direction }, signal),
    `my-files:${key}`
  );
  const [selected, setSelected] = useSessionSelection(`file-selection:${key}`, new Set<string>()),
    [grid, setGrid] = useSessionSelection("file-layout", false),
    [action, setAction] = useState<Action>(),
    [newFolder, setNewFolder] = useState(false),
    [preview, setPreview] = useState<FileRow>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false),
    [usageFilter, setUsageFilter] = useState<"all" | "unused" | "in-use">("all");
  const [detailKey, setDetailKey] = useState<string>();
  const detailTrigger = useRef<HTMLElement | null>(null);
  const openPicker = useUploadPicker(),
    narrowViewport = useNarrowFileLayout(),
    compactDetails = useNarrowFileLayout(1380);
  const narrow = narrowViewport;
  const change = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(values).forEach(([name, value]) =>
      value ? next.set(name, value) : next.delete(name)
    );
    setParams(next, {
      replace: Object.keys(values).length === 1 && Object.hasOwn(values, "search")
    });
  };
  const allRows = state.data?.items || [],
    rows =
      usageFilter === "all"
        ? allRows
        : usageFilter === "in-use"
          ? allRows.filter(row => row.kind === "file" && !!row.inUse)
          : allRows.filter(row => row.kind === "folder" || !row.inUse),
    chosen = rows.filter(row => selected.has(row.key));
  const detail = allRows.find(row => row.key === detailKey);
  useEffect(() => {
    setDetailKey(undefined);
  }, [key]);
  const closeDetails = () => {
    setDetailKey(undefined);
    requestAnimationFrame(() => detailTrigger.current?.focus({ preventScroll: true }));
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
      setError(cause instanceof Error ? cause : new Error("This change could not be saved."));
      await state.refresh();
    } finally {
      setBusy(false);
    }
  };
  const upload = (files: FileList | File[]) => {
    if (view === "bin") return;
    return uploadFiles(Array.from(files), file =>
      services.media.upload(file, {
        folderId: folder || null,
        destination: {
          key: `my-files:${folder || "root"}`,
          label: state.data?.folder?.name || "My Files",
          href: location.pathname + location.search
        }
      })
    ).finally(() => state.refresh());
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (view !== "bin" && event.dataTransfer.files.length)
      openPicker({
        destination: state.data?.folder?.name || "My Files",
        choose: upload,
        initialFiles: Array.from(event.dataTransfer.files)
      });
  };
  const open = (row: FileRow, imagePreview = false) => {
    if (row.kind === "folder") change({ folder: row.id, search: null });
    else {
      detailTrigger.current = document.activeElement as HTMLElement;
      void fileApi
        .open(row)
        .then(() =>
          resources.invalidate(
            key =>
              (key.startsWith("my-files:") && key.includes("view=recent")) ||
              (key.startsWith("my-files:") && key.includes('"view":"recent"'))
          )
        )
        .catch(cause => setError(cause));
      if (imagePreview) setPreview(row);
      else setDetailKey(row.key);
    }
  };
  return (
    <div
      data-application="foundry"
      className={`my-files${dragging ? " is-dragging" : ""}${detail ? " has-file-details" : ""}`}
      onDragOver={event => {
        if (view !== "bin" && event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={drop}
    >
      <div className="my-files-main" inert={compactDetails && !!detail ? true : undefined}>
        <UsageWarnings metric="storage" />
        <header className="my-files-heading">
          <div>
            <h1>My Files</h1>
            <p>Your uploaded files and folders.</p>
          </div>
          <StorageRetention />
          <div className="my-files-actions">
            {view !== "bin" && (
              <>
                <button type="button" className="button subtle" onClick={() => setNewFolder(true)}>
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
                      hint: "Images, PDF, ZIP, text or Markdown. Up to 10 MB per file."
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
        <div className="my-files-layout">
          <section className="my-files-workspace" aria-label="Files">
            {/* Views, search and the list or grid choice share one row. */}
            <div className="my-files-topbar">
              {!narrow && (
                <nav className="tab-bar my-files-views" aria-label="File Views">
                  {fileViews.map(item => (
                    <button
                      type="button"
                      className={view === item.id ? "active" : undefined}
                      aria-pressed={view === item.id}
                      key={item.id}
                      onClick={() =>
                        change({
                          view: item.id === "files" ? null : item.id,
                          folder: null,
                          search: null
                        })
                      }
                    >
                      <item.icon size={17} aria-hidden="true" />
                      {item.label}
                    </button>
                  ))}
                </nav>
              )}
              {chosen.length === 0 && (
                <div className="my-files-topbar-controls">
                  <div className="my-files-usage-filter" role="group" aria-label="Filter by usage">
                    {(
                      [
                        ["all", "All"],
                        ["unused", "Unused"],
                        ["in-use", "In Use"]
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={usageFilter === id ? "active" : undefined}
                        aria-pressed={usageFilter === id}
                        onClick={() => setUsageFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="my-files-search">
                    <span className="sr-only">Search Files</span>
                    <input
                      ref={browseSearch}
                      type="search"
                      placeholder="Search Files"
                      value={search}
                      onChange={event => change({ search: event.target.value || null })}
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
                </div>
              )}
            </div>
            {narrow && (
              <div className="my-files-mobile-locations">
                <label>
                  View
                  <select
                    value={view}
                    onChange={event =>
                      change({
                        view: event.target.value === "files" ? null : event.target.value,
                        folder: null,
                        search: null
                      })
                    }
                  >
                    {fileViews.map(item => (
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
                      onChange={event =>
                        change({
                          folder: event.target.value || null,
                          search: null
                        })
                      }
                    >
                      <option value="">My Files</option>
                      {[
                        ...new Map(
                          [
                            ...(state.data?.breadcrumbs || []),
                            ...rows.filter(row => row.kind === "folder")
                          ].map(item => [item.id, item])
                        ).values()
                      ].map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            {/* The path shows only inside a subfolder. */}
            {chosen.length === 0 && !!state.data?.breadcrumbs.length && (
              <div className="my-files-toolbar">
                <nav aria-label="Folder Breadcrumbs">
                  <button type="button" onClick={() => change({ folder: null, search: null })}>
                    {view === "bin"
                      ? "Bin"
                      : view === "recent"
                        ? "Recent"
                        : view === "kept"
                          ? "Kept"
                          : "My Files"}
                  </button>
                  {state.data?.breadcrumbs.map(item => (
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
              </div>
            )}
            <ErrorBox
              error={error || state.error}
              retry={state.error ? () => void state.refresh() : undefined}
            />
            {chosen.length > 0 && (
              <div className="my-files-bulk" role="toolbar" aria-label="Selected File Actions">
                <strong aria-live="polite">{chosen.length} Selected</strong>
                <button type="button" disabled={busy} onClick={clearSelection}>
                  Clear Selection
                </button>
                <button
                  type="button"
                  disabled={busy || chosen.length === rows.length}
                  onClick={() => setSelected(new Set(rows.map(row => row.key)))}
                >
                  Select Page
                </button>
                {(folder || view !== "files") && (
                  <span className="my-files-selection-context small muted">
                    {state.data?.breadcrumbs.length
                      ? state.data.breadcrumbs.map(item => item.name).join(" / ")
                      : fileViews.find(item => item.id === view)?.label}
                  </span>
                )}
                {search && (
                  <span className="my-files-selection-context small muted">Search: {search}</span>
                )}
                {view === "bin" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(() => fileApi.change(chosen, "restore"))}
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAction({ kind: "delete", rows: chosen })}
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
                    {chosen.some(row => row.kind === "file") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setKept(chosen, true, setError)}
                      >
                        Keep
                      </button>
                    )}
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
            {state.loading && !state.data && (
              <SectionLoader label={`Loading ${view === "bin" ? "Bin" : "Files"}…`} />
            )}
            {state.data && !state.error && !state.loading && !rows.length && (
              <div className="my-files-empty">
                <Folder size={30} />
                <h2>
                  {search
                    ? "No Matching Files"
                    : usageFilter !== "all" && allRows.length
                      ? usageFilter === "in-use"
                        ? "No Files in Use on This Page"
                        : "No Unused Files on This Page"
                      : view === "bin"
                        ? "Bin Is Empty"
                        : view === "kept"
                          ? "No Kept Files"
                          : view === "recent"
                            ? "No Recently Opened Files"
                            : "No Files Here"}
                </h2>
                {view === "files" && !allRows.length && (
                  <p>Upload files here or drag them onto this page.</p>
                )}
              </div>
            )}
            {rows.length > 0 && narrow && (
              <>
                {chosen.length === 0 && (
                  <div className="my-files-mobile-list-controls">
                    <label className="my-files-mobile-select">
                      <input
                        type="checkbox"
                        aria-label="Select This Page"
                        checked={rows.every(row => selected.has(row.key))}
                        onChange={event =>
                          setSelected(
                            event.target.checked ? new Set(rows.map(row => row.key)) : new Set()
                          )
                        }
                      />
                      Select Page
                    </label>
                    <label>
                      Sort Files
                      <select
                        value={`${sort}:${direction}`}
                        onChange={event => {
                          const [nextSort, nextDirection] = event.target.value.split(":");
                          change({ sort: nextSort, direction: nextDirection });
                        }}
                      >
                        <option value="name:asc">Name · A to Z</option>
                        <option value="name:desc">Name · Z to A</option>
                        <option value="size:asc">Size · Smallest First</option>
                        <option value="size:desc">Size · Largest First</option>
                        <option value="modified:desc">Modified · Newest First</option>
                        <option value="modified:asc">Modified · Oldest First</option>
                      </select>
                    </label>
                  </div>
                )}
                <ul className="my-files-mobile-cards" aria-label="Files and Folders">
                  {rows.map(row => (
                    <li key={row.key} data-selected={selected.has(row.key) || undefined}>
                      <label className="my-files-mobile-check">
                        <input
                          type="checkbox"
                          aria-label={`Select ${row.name}`}
                          checked={selected.has(row.key)}
                          onChange={event =>
                            setSelected(previous => {
                              const next = new Set(previous);
                              event.target.checked ? next.add(row.key) : next.delete(row.key);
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
                        {row.kind === "folder" ? <Folder size={24} /> : <FileIcon size={24} />}
                        <span>
                          {row.name}
                          <small>{fileType(row)}</small>
                          {row.kind === "file" && row.inUse && (
                            <span
                              className="my-files-in-use-badge"
                              title={row.usageLabels?.join(", ") || "In use"}
                            >
                              In Use{row.usageLabels?.[0] ? ` · ${row.usageLabels[0]}` : ""}
                            </span>
                          )}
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
                        <span>{row.kind === "file" ? fileSize(row.size || 0) : "Folder"}</span>
                        <time
                          dateTime={view === "recent" ? row.lastOpenedAt : row.modifiedAt}
                          title={new Date(
                            view === "recent" ? row.lastOpenedAt! : row.modifiedAt
                          ).toLocaleString()}
                        >
                          {new Date(
                            view === "recent" ? row.lastOpenedAt! : row.modifiedAt
                          ).toLocaleDateString()}
                        </time>
                        <KeepToggle row={row} onError={setError} />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {rows.length > 0 && !narrow && (
              <div className={grid ? "my-files-grid" : "my-files-table-wrap"}>
                <table className={grid ? "my-files-grid-table" : "my-files-table"}>
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Select This Page"
                          checked={rows.length > 0 && rows.every(row => selected.has(row.key))}
                          onChange={event =>
                            setSelected(
                              event.target.checked ? new Set(rows.map(row => row.key)) : new Set()
                            )
                          }
                        />
                      </th>
                      {[
                        { key: "name", label: "Name" },
                        ...(!grid ? [{ key: "type", label: "Type" }] : []),
                        { key: "size", label: "Size" },
                        { key: "modified", label: view === "recent" ? "Last Opened" : "Modified" }
                      ].map(column => (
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
                                    sort === column.key && direction === "asc" ? "desc" : "asc"
                                })
                              }
                            >
                              {column.label}
                              {sort === column.key ? (direction === "asc" ? " ↑" : " ↓") : ""}
                            </button>
                          )}
                        </th>
                      ))}
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(row => (
                      <tr key={row.key} data-selected={selected.has(row.key) || undefined}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.name}`}
                            checked={selected.has(row.key)}
                            onChange={event =>
                              setSelected(previous => {
                                const next = new Set(previous);
                                event.target.checked ? next.add(row.key) : next.delete(row.key);
                                return next;
                              })
                            }
                          />
                        </td>
                        <td>
                          <div className="my-files-name">
                            <button
                              type="button"
                              className="file-thumbnail-action"
                              aria-label={
                                row.kind === "file" &&
                                readyFile(row) &&
                                row.mime?.startsWith("image/")
                                  ? `Preview ${row.name}`
                                  : `Open ${row.name}`
                              }
                              onClick={() =>
                                open(
                                  row,
                                  !!(
                                    row.kind === "file" &&
                                    readyFile(row) &&
                                    row.mime?.startsWith("image/")
                                  )
                                )
                              }
                            >
                              <FileGlyph row={row} size={grid ? 144 : 72} />
                            </button>
                            <button
                              type="button"
                              className="file-name-action"
                              onClick={() => open(row)}
                            >
                              <span title={row.name}>
                                {row.name}
                                {grid && <small>{fileType(row)}</small>}
                              </span>
                            </button>
                            {row.kind === "file" && row.inUse && (
                              <span
                                className="my-files-in-use-badge"
                                title={row.usageLabels?.join(", ") || "In use"}
                              >
                                In Use{row.usageLabels?.[0] ? ` · ${row.usageLabels[0]}` : ""}
                              </span>
                            )}
                            <KeepToggle row={row} onError={setError} />
                          </div>
                        </td>
                        {!grid && (
                          <td className="my-files-type" title={row.mime || fileType(row)}>
                            {fileType(row)}
                          </td>
                        )}
                        <td>{row.kind === "file" ? fileSize(row.size || 0) : "—"}</td>
                        <td>
                          <time
                            dateTime={view === "recent" ? row.lastOpenedAt : row.modifiedAt}
                            title={new Date(
                              view === "recent" ? row.lastOpenedAt! : row.modifiedAt
                            ).toLocaleString()}
                          >
                            {new Date(
                              view === "recent" ? row.lastOpenedAt! : row.modifiedAt
                            ).toLocaleDateString()}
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
                  Page {page} ·{" "}
                  {usageFilter === "all"
                    ? `${state.data.total} Items`
                    : `${rows.length} of ${allRows.length} Items Shown on This Page`}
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
          narrow={compactDetails}
          close={closeDetails}
          run={run}
          onAction={setAction}
          preview={() => setPreview(detail)}
          onKeepError={setError}
        />
      )}
      {newFolder && (
        <NameDialog
          title="New Folder"
          submit="Create Folder"
          initial=""
          close={() => setNewFolder(false)}
          save={async name => {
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
          save={async name => {
            await fileApi.change(action.rows, "rename", { name });
            setAction(undefined);
            await state.refresh();
          }}
        />
      )}
      {action?.kind === "move" && (
        <FolderChooser
          close={() => setAction(undefined)}
          excluded={action.rows.filter(row => row.kind === "folder").map(row => row.id)}
          select={async target => {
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
/** Keep choices show immediately and save in the background. Saves for one file
 * run in order so the last choice wins; a failed save reverts that file. */
export function ExistingFilePicker({
  close,
  choose,
  accept,
  source = "media",
  busy = false,
  feedback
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
    signal =>
      fileApi.list(
        {
          view: "files",
          ...(source === "all" ? {} : { source }),
          ...(folder ? { folder } : {}),
          search,
          page,
          pageSize: 40
        },
        signal
      ),
    `existing-files:${source}:${folder || ""}:${search}:${page}`
  );
  return (
    <Modal
      title="Choose From My Files"
      onClose={() => {
        if (!busy) close();
      }}
      dismissible={!busy}
    >
      <div className="file-existing-picker">
        <label>
          Search Files
          <input
            type="search"
            disabled={busy}
            value={search}
            maxLength={120}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {folder && (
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
            Back to {state.data?.breadcrumbs.at(-2)?.name || "My Files"}
          </button>
        )}
        <ErrorBox error={state.error} />
        {feedback}
        {state.loading && <SectionLoader label="Loading Files…" />}
        {state.data?.items.map(row => (
          <button
            type="button"
            key={row.key}
            className="file-existing-option"
            disabled={
              busy ||
              (row.kind === "file" &&
                (!readyFile(row) ||
                  !accept.some(
                    type =>
                      type === "*" ||
                      type === row.mime ||
                      (type.endsWith("/*") && row.mime?.startsWith(type.slice(0, -1)))
                  )))
            }
            onClick={() => (row.kind === "folder" ? (setFolder(row.id), setPage(1)) : choose(row))}
          >
            {row.kind === "folder" ? <Folder size={18} /> : <FileIcon size={18} />}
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
