import {
  CalendarBlank,
  CaretRight,
  DotsThree,
  DownloadSimple,
  File as FileIcon,
  FileImage,
  FileText,
  Folder,
  PencilSimple,
  ShieldCheck,
  X
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useResource } from "../app/useResource";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useApp, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";
import { useMediaSource } from "../components/ResponsiveMedia";
import { ErrorBox, Field, Modal } from "../components/ui";
import {
  fileInspectionLabel,
  fileInspectionMessage,
  fileReady,
  inspectionBlocked,
  inspectionFailed,
  inspectionNeedsReview,
  inspectionPending
} from "../domain/file-inspection";
import { applicationProfile } from "../services/api";
import { fileSize } from "../uploads/UploadManager";
import { fileApi, type FileReferences, type FileRow } from "./api";

export type Action = { kind: "rename" | "move" | "bin" | "delete"; rows: FileRow[] };
const keepChoices = new Map<string, boolean>(),
  keepListeners = new Set<() => void>(),
  keepSaves = new Map<string, Promise<unknown>>();
const notifyKeep = () => keepListeners.forEach(listener => listener());
const subscribeKeep = (listener: () => void) => {
  keepListeners.add(listener);
  return () => {
    keepListeners.delete(listener);
  };
};
function useKept(row: FileRow) {
  const choice = useSyncExternalStore(subscribeKeep, () => keepChoices.get(row.key));
  return choice ?? !!row.keep;
}
export function setKept(rows: FileRow[], keep: boolean, onError: (error: Error) => void) {
  const files = rows.filter(row => row.kind === "file" && row.source !== "folder");
  if (!files.length) return;
  const previous = new Map(files.map(row => [row.key, keepChoices.get(row.key) ?? !!row.keep]));
  files.forEach(row => keepChoices.set(row.key, keep));
  notifyKeep();
  const keys = files.map(row => row.key);
  const save = Promise.all(keys.map(key => keepSaves.get(key)))
    .catch(() => undefined)
    .then(() => fileApi.keep(files, keep));
  keys.forEach(key => keepSaves.set(key, save));
  save
    .catch(cause => {
      // Revert only files whose latest choice is still this one.
      let reverted = false;
      for (const key of keys)
        if (keepChoices.get(key) === keep) {
          keepChoices.set(key, previous.get(key)!);
          reverted = true;
        }
      if (reverted) notifyKeep();
      onError(
        cause instanceof Error ? cause : new Error("Your Keep choice couldn’t be saved. Try again.")
      );
    })
    .finally(() =>
      keys.forEach(key => {
        if (keepSaves.get(key) === save) keepSaves.delete(key);
      })
    );
}
/** Kept files are retained first if storage goes over the allowance. Folders have no storage of their own. */
export function KeepToggle({ row, onError }: { row: FileRow; onError: (error: Error) => void }) {
  const kept = useKept(row);
  if (row.kind !== "file" || row.source === "folder") return null;
  return (
    <button
      type="button"
      className="my-files-keep"
      aria-pressed={kept}
      aria-label={`Keep ${row.name}`}
      title={
        kept
          ? "Kept: this file won’t be removed if you go over your storage."
          : "Keep this file if you go over your storage."
      }
      onClick={() => setKept([row], !kept, onError)}
    >
      <ShieldCheck size={16} weight={kept ? "fill" : "regular"} aria-hidden="true" />
      <span>{kept ? "Kept" : "Keep"}</span>
    </button>
  );
}
export function fileType(row: FileRow) {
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
  if (
    [
      "application/zip",
      "application/x-zip-compressed",
      "application/x-7z-compressed",
      "application/gzip",
      "application/x-tar"
    ].includes(row.mime || "")
  )
    return "Archive";
  if (row.mime === "application/json") return "JSON Document";
  if (row.mime === "application/wasm") return "WebAssembly File";
  return "File";
}
export function FileGlyph({ row, size }: { row: FileRow; size: number }) {
  const Icon =
    row.kind === "folder"
      ? Folder
      : row.mime?.startsWith("image/")
        ? FileImage
        : row.mime?.startsWith("text/")
          ? FileText
          : FileIcon;
  const [failed, setFailed] = useState(false);
  const mediaId =
    row.source === "media" &&
    row.kind === "file" &&
    readyFile(row) &&
    row.mime?.startsWith("image/")
      ? row.id
      : undefined;
  const image = row.kind === "file" && readyFile(row) && row.mime?.startsWith("image/");
  const preview = useMediaSource(mediaId, image ? fileApi.content(row) : undefined, 256);
  useEffect(() => setFailed(false), [row.key]);
  return image && preview.src && !failed ? (
    <img
      className="file-thumbnail"
      src={preview.src}
      width={size}
      height={size}
      loading="lazy"
      alt=""
      onError={() => setFailed(true)}
    />
  ) : (
    <Icon size={size} data-folder={row.kind === "folder" || undefined} />
  );
}
function FileValidationRecovery({ row, after }: { row: FileRow; after?: () => Promise<void> }) {
  const task = useTask(),
    [notice, setNotice] = useState("");
  if (row.kind !== "file" || fileReady(row) || row.binnedAt || row.deletionPending) return null;
  const canRetry = inspectionFailed(row);
  return (
    <div className="form-stack">
      <p role="status">{notice || fileInspectionMessage(row)}</p>
      {canRetry && (
        <button
          type="button"
          className="button subtle"
          disabled={task.pending}
          onClick={() =>
            void task.run(async () => {
              const file = await fileApi.retryInspection(row);
              setNotice(fileInspectionMessage(file));
              await after?.();
            })
          }
        >
          {task.pending ? "Requesting Inspection…" : "Retry Inspection"}
        </button>
      )}
      {inspectionNeedsReview(row) && (
        <Link className="text-link" to="/help">
          Help &amp; Support
        </Link>
      )}
      <ErrorBox error={task.error} />
    </div>
  );
}
export function FileDetails({
  row,
  view,
  busy,
  narrow,
  close,
  run,
  onAction,
  preview,
  onKeepError
}: {
  row: FileRow;
  onKeepError: (error: Error) => void;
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
  const image = useMediaSource(
    ready && row.source === "media" && row.mime?.startsWith("image/") ? row.id : undefined,
    fileApi.content(row),
    512
  );
  return (
    <aside
      className="my-files-details"
      aria-labelledby="my-files-details-title"
      role={narrow ? "dialog" : undefined}
      aria-modal={narrow || undefined}
      ref={root}
      tabIndex={-1}
      onKeyDown={event => {
        if (shouldDismissOnEscape(event.nativeEvent, event.currentTarget)) {
          event.preventDefault();
          const menu = event.currentTarget.querySelector<HTMLDetailsElement>("details[open]");
          if (menu) {
            menu.open = false;
            menu.querySelector("summary")?.focus();
          } else close();
        }
        if (
          narrow &&
          event.key === "Tab" &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          !hasCommandModifier(event)
        ) {
          const controls = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              "button:not(:disabled),a[href],summary"
            )
          ].filter(element => element.getClientRects().length > 0);
          const first = controls[0],
            last = controls.at(-1);
          if (
            event.shiftKey &&
            (document.activeElement === first || document.activeElement === root.current)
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
            {row.deletionPending ? "Deletion is pending." : fileInspectionMessage(row)}
          </p>
        ) : failed ? (
          <div className="my-files-preview-unavailable" role="status">
            <FileImage size={36} />
            <p>This preview could not load. You can still try Download if you have access.</p>
            <button
              type="button"
              className="button subtle"
              disabled={attempt >= 2}
              onClick={() => {
                setAttempt(value => value + 1);
                setFailed(false);
              }}
            >
              Retry Preview
            </button>
            {attempt >= 2 && (
              <small>Preview is still unavailable. Try again after reopening this file.</small>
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
          <button type="button" className="my-files-format-preview" onClick={preview}>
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
              year: "numeric"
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
          <KeepToggle row={row} onError={onKeepError} />
        </div>
      )}
    </aside>
  );
}
export function FileActions({
  row,
  view,
  busy,
  run,
  onAction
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
      root.current?.querySelector<HTMLElement>("summary")?.focus({ preventScroll: true });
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
      onToggle={event => setExpanded(event.currentTarget.open)}
    >
      <summary aria-label="File Actions" title="File Actions">
        <DotsThree size={22} weight="bold" />
      </summary>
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
            <button type="button" disabled={busy} onClick={() => choose("delete")}>
              Delete Permanently
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => choose("rename")}>
              Rename
            </button>
            <button type="button" disabled={busy} onClick={() => choose("move")}>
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
export function NameDialog({
  title,
  submit,
  initial,
  close,
  save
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
        onSubmit={event => {
          event.preventDefault();
          setBusy(true);
          setError(undefined);
          void save(value.trim())
            .catch(cause =>
              setError(cause instanceof Error ? cause : new Error("This name could not be saved."))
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
            onChange={event => setValue(event.target.value)}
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
export function FolderChooser({
  close,
  select,
  excluded = []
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
    signal =>
      fileApi.list(
        {
          view: "files",
          kind: "folder",
          ...(folder ? { folder } : {}),
          page,
          pageSize: 50
        },
        signal
      ),
    `file-folder-picker:${folder || "root"}:${page}`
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
          {state.data?.breadcrumbs.map(row => (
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
        {state.loading && <SectionLoader label="Loading Folders…" />}
        {state.data?.items
          .filter(row => row.kind === "folder")
          .map(row => (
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
          <button type="button" className="text-link" onClick={() => setPage(page - 1)}>
            Previous Folders
          </button>
        )}
        {state.data && page * 50 < state.data.total && (
          <button type="button" className="text-link" onClick={() => setPage(page + 1)}>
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
                .catch(cause =>
                  setError(
                    cause instanceof Error ? cause : new Error("The items could not be moved.")
                  )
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
export function DestructiveDialog({
  action,
  close,
  done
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
  const [references, setReferences] = useState<{ row: FileRow; uses: FileReferences }[]>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0),
    [agreed, setAgreed] = useState(false),
    [acknowledged, setAcknowledged] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    setAgreed(false);
    setAcknowledged(new Set());
  }, [action]);
  useEffect(() => {
    let active = true;
    void Promise.all(
      action.rows
        .filter(row => row.kind === "file")
        .map(async row => ({ row, uses: await fileApi.references(row) }))
    ).then(
      value => {
        if (active) setReferences(value);
      },
      cause => {
        if (active)
          setError(
            cause instanceof Error ? cause : new Error("File references could not be checked.")
          );
      }
    );
    return () => {
      active = false;
    };
  }, [action, retry]);
  const deleting = action.kind === "delete",
    inUseKeys = new Set(
      (references || []).filter(item => item.uses.used).map(item => item.row.key)
    ),
    inUseList = [...inUseKeys],
    allInUseAcknowledged = inUseList.every(key => acknowledged.has(key)),
    canSubmit =
      !busy &&
      !!references &&
      (!deleting || (agreed && allInUseAcknowledged));
  return (
    <Modal
      title={deleting ? "Delete Permanently?" : "Move to Bin?"}
      onClose={close}
      dismissible={!busy}
    >
      <div className="content-stack">
        <p>
          {deleting
            ? "Do you agree to permanently delete these files? They are not recoverable after this point."
            : "Files in Bin stay available to existing attachments and published content. You can restore them later."}
        </p>
        {deleting && inUseList.length > 1 && (
          <label className="checkbox-label file-delete-agree">
            <input
              type="checkbox"
              checked={allInUseAcknowledged}
              disabled={busy}
              onChange={event =>
                setAcknowledged(event.target.checked ? new Set(inUseList) : new Set())
              }
            />
            <span>
              Acknowledge all {inUseList.length} in-use files (will need to be replaced with new
              files)
            </span>
          </label>
        )}
        <ul className="file-reference-list">
          {action.rows.map(row => {
            const refEntry = references?.find(item => item.row.key === row.key);
            const isInUse = deleting && !!refEntry?.uses.used;
            return (
              <li key={row.key} className={isInUse ? "is-in-use" : undefined}>
                {isInUse ? (
                  <label className="file-reference-check">
                    <input
                      type="checkbox"
                      checked={acknowledged.has(row.key)}
                      disabled={busy}
                      onChange={event =>
                        setAcknowledged(prev => {
                          const next = new Set(prev);
                          if (event.target.checked) next.add(row.key);
                          else next.delete(row.key);
                          return next;
                        })
                      }
                    />
                    <span>
                      <strong>{row.name}</strong>
                      {refEntry.uses.items.map((item, index) => (
                        <small key={index}>
                          {item.href ? <Link to={item.href}>{item.label}</Link> : item.label}
                        </small>
                      ))}
                      <small className="file-reference-replace-note">
                        In use: deleting this file means it will need to be replaced with a new
                        file.
                      </small>
                    </span>
                  </label>
                ) : (
                  <>
                    <strong>{row.name}</strong>
                    {row.kind === "folder" && (
                      <small>
                        {deleting
                          ? "Folders must be empty before permanent deletion."
                          : "The folder and its contents move to Bin together."}
                      </small>
                    )}
                    {refEntry?.uses.items.map((item, index) => (
                      <small key={index}>
                        {item.href ? <Link to={item.href}>{item.label}</Link> : item.label}
                      </small>
                    ))}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {!references && !error && <p role="status">Checking Where Files Are Used…</p>}
        {deleting && references && (
          <label className="checkbox-label file-delete-agree">
            <input
              type="checkbox"
              checked={agreed}
              disabled={busy}
              onChange={event => setAgreed(event.target.checked)}
            />
            <span>
              I agree to permanently delete{" "}
              {action.rows.length === 1 ? "this item" : `these ${action.rows.length} items`} and
              understand {action.rows.length === 1 ? "it is" : "they are"} not recoverable.
            </span>
          </label>
        )}
        <ErrorBox error={error} />
        {error && !references && (
          <button type="button" className="text-link" onClick={() => setRetry(value => value + 1)}>
            Retry Reference Check
          </button>
        )}
        <div className="actions end">
          <button type="button" className="button subtle" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className={deleting ? "button danger" : "button"}
            disabled={!canSubmit}
            onClick={() => {
              setBusy(true);
              setError(undefined);
              void (async () => {
                if (!deleting) await fileApi.change(action.rows, "bin");
                else {
                  const pendingRows = [
                    ...action.rows.filter(row => row.kind === "file"),
                    ...action.rows.filter(row => row.kind === "folder")
                  ].filter(row => !removed.current.has(row.key));
                  if (pendingRows.length) {
                    if (
                      controller.current.signal.aborted ||
                      applicationProfile(application) !== ownerId
                    )
                      throw new Error(
                        "The account changed. Reopen My Files before deleting more files."
                      );
                    await fileApi.removeBatch(
                      pendingRows.map(row => ({
                        source: row.source,
                        id: row.id,
                        ...(row.kind === "folder"
                          ? { revision: row.revision }
                          : inUseKeys.has(row.key)
                            ? { force: true }
                            : {})
                      })),
                      {
                        application,
                        signal: controller.current.signal
                      }
                    );
                    for (const row of pendingRows) removed.current.add(row.key);
                  }
                }
                await done();
              })()
                .catch(cause =>
                  setError(
                    cause instanceof Error
                      ? cause
                      : new Error(
                          "Some items could not be changed. Refresh My Files before retrying."
                        )
                  )
                )
                .finally(() => setBusy(false));
            }}
          >
            {busy
              ? deleting
                ? "Deleting…"
                : "Moving…"
              : deleting
                ? "Delete Permanently"
                : "Move to Bin"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
export const readyFile = (row: FileRow) => !row.deletionPending && !row.binnedAt && fileReady(row);
export function Preview({ row, close }: { row: FileRow; close: () => void }) {
  const src = fileApi.content(row),
    mime = row.mime || "";
  const [failed, setFailed] = useState<string>(),
    [loadedPreview, setLoadedPreview] = useState<string>(),
    [attempt, setAttempt] = useState(0);
  const image = useMediaSource(
    readyFile(row) && row.source === "media" && mime.startsWith("image/") ? row.id : undefined,
    src,
    1920
  );
  const previewKey = `${src}:${attempt}`,
    unavailable = failed === previewKey;
  const mediaEvents = { onError: () => setFailed(previewKey) };
  if (!readyFile(row))
    return (
      <Modal title={row.name} onClose={close}>
        <FileValidationRecovery key={row.key} row={row} />
        <p>{row.deletionPending ? "Deletion is pending." : fileInspectionMessage(row)}</p>
      </Modal>
    );
  return (
    <Modal title={row.name} onClose={close} wide>
      <div className="my-files-preview">
        {!unavailable && mime.startsWith("image/") && loadedPreview !== previewKey && (
          <p className="file-preview-loading">
            <InlineLoader status label="Loading Preview…" />
          </p>
        )}
        {unavailable ? (
          <ErrorBox
            error="This preview could not load. Try again, or use Download if you still have access to the file."
            retry={() => {
              setAttempt(value => value + 1);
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
