import { ArrowLeft, File as FileIcon, Folder } from "@/components/icons";
import { useState, type ReactNode } from "react";
import { useResource } from "../app/useResource";
import { SectionLoader } from "../components/loading/Loaders";
import { Modal } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import { fileInspectionLabel, fileReady } from "../domain/file-inspection";
import { fileSize } from "../uploads/UploadManager";
import { fileApi, type FileRow } from "./api";
import "./files.css";

const readyFile = (row: FileRow) => !row.deletionPending && !row.binnedAt && fileReady(row);

/** Shared picker for choosing an existing uploaded file across Alloy and Foundry. */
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
