import { useEffect, useMemo, useState } from "react";
import { DownloadSimple, File, FileImage, FileText, Folder, FolderOpen } from "@phosphor-icons/react";
import type { MarketPackageContents, MarketPackageEntry, MarketPackageText } from "../domain/marketplace";
import { marketplaceServices as market } from "../services/marketplace";
import { readFoundryText } from "./foundry-rich-text-format";
import { FoundryDocument } from "./FoundryRichText";
import { IMMEDIATE_ACCESS_CONSENT, marketFileSize } from "./MarketplaceUI";
import { ErrorBox, Modal } from "./ui";
import { InlineLoader } from "./loading/Loaders";
import styles from "./PackageExplorer.module.css";

/** A file that can be explored: a ZIP package. */
export const isZipPackage = (file: { name: string; mime?: string }) =>
  /\.zip$/i.test(file.name) || ["application/zip", "application/x-zip-compressed"].includes(file.mime || "");

type Folder = { name: string; path: string; folders: Map<string, Folder>; files: MarketPackageEntry[] };

function buildTree(entries: MarketPackageEntry[]) {
  const root: Folder = { name: "", path: "", folders: new Map(), files: [] };
  for (const entry of entries) {
    const parts = entry.path.split("/");
    let folder = root;
    for (const part of parts.slice(0, -1)) {
      let next = folder.folders.get(part);
      if (!next) folder.folders.set(part, (next = { name: part, path: `${folder.path}${part}/`, folders: new Map(), files: [] }));
      folder = next;
    }
    folder.files.push(entry);
  }
  return root;
}

const fileName = (path: string) => path.split("/").pop() || path;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

/** The README to open first: the shallowest one, preferring Markdown. */
function firstReadme(entries: MarketPackageEntry[]) {
  return entries
    .filter(entry => entry.kind === "text" && /^readme(\.(md|markdown|txt|rst))?$/i.test(fileName(entry.path)))
    .sort((a, b) => a.path.split("/").length - b.path.split("/").length || Number(!/\.md$/i.test(a.path)) - Number(!/\.md$/i.test(b.path)))[0];
}

function FolderView({ folder, selected, onSelect, depth }: { folder: Folder; selected?: string; onSelect: (entry: MarketPackageEntry) => void; depth: number }) {
  return (
    <ul className={styles.tree} role={depth ? "group" : undefined}>
      {[...folder.folders.values()].sort(byName).map(child => (
        <li key={child.path}>
          <details open={depth === 0 || (!!selected && selected.startsWith(child.path))}>
            <summary className={styles.folder}>
              <Folder size={17} aria-hidden="true" className={styles.closed} />
              <FolderOpen size={17} aria-hidden="true" className={styles.open} />
              {child.name}
            </summary>
            <FolderView folder={child} selected={selected} onSelect={onSelect} depth={depth + 1} />
          </details>
        </li>
      ))}
      {folder.files
        .map(entry => ({ entry, name: fileName(entry.path) }))
        .sort(byName)
        .map(({ entry, name }) => (
          <li key={entry.path}>
            {entry.kind === "other" ? (
              <span className={`${styles.file} ${styles.inert}`} title="No preview available">
                <File size={17} aria-hidden="true" />
                <span className={styles.name}>{name}</span>
                <span className={styles.size}>{marketFileSize(entry.size)}</span>
              </span>
            ) : (
              <button
                type="button"
                className={styles.file}
                aria-current={selected === entry.path ? "true" : undefined}
                onClick={() => onSelect(entry)}
              >
                {entry.kind === "image" ? <FileImage size={17} aria-hidden="true" /> : <FileText size={17} aria-hidden="true" />}
                <span className={styles.name}>{name}</span>
                <span className={styles.size}>{marketFileSize(entry.size)}</span>
              </button>
            )}
          </li>
        ))}
    </ul>
  );
}

function Preview({ fileId, session, entry }: { fileId: string; session: string; entry: MarketPackageEntry }) {
  const [text, setText] = useState<MarketPackageText>();
  const [image, setImage] = useState<string>();
  const [error, setError] = useState<Error>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true,
      url = "";
    setText(undefined);
    setImage(undefined);
    setError(undefined);
    const load =
      entry.kind === "image"
        ? market.exploreImage(fileId, session, entry.path).then(blob => {
            url = URL.createObjectURL(blob);
            if (live) setImage(url);
            else URL.revokeObjectURL(url);
          })
        : market.exploreText(fileId, session, entry.path).then(result => live && setText(result));
    load.catch(reason => live && setError(reason instanceof Error ? reason : new Error("This file could not be loaded.")));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [fileId, session, entry, attempt]);
  const markdown = useMemo(() => (text && /\.(md|markdown)$/i.test(entry.path) ? readFoundryText(text.text, { keepBlankLines: false }).document : undefined), [text, entry.path]);
  return (
    <section className={styles.preview} aria-label={entry.path}>
      <header className={styles.previewHead}>
        <code>{entry.path}</code>
        <span className={styles.size}>{marketFileSize(entry.size)}</span>
      </header>
      {error ? (
        <ErrorBox error={error} retry={() => setAttempt(value => value + 1)} />
      ) : image ? (
        <div className={styles.image}>
          <img src={image} alt={fileName(entry.path)} />
        </div>
      ) : text ? (
        <>
          {markdown ? (
            <FoundryDocument document={markdown} className={styles.markdown} />
          ) : (
            <pre className={styles.sourceText}>
              <code>{text.text}</code>
            </pre>
          )}
          {text.truncated && <p className={`small muted ${styles.truncated}`}>Showing the first 256 KB.</p>}
        </>
      ) : (
        <InlineLoader label={`Opening ${fileName(entry.path)}…`} />
      )}
    </section>
  );
}

/** Browse a ZIP package as folders and files: read its README, inspect code or view images
 * before downloading the whole package. Only the files opened are read. */
export function PackageExplorer({
  file,
  paid,
  preview = false,
  onDownload,
  onClose
}: {
  file: { id: string; name: string };
  paid: boolean;
  preview?: boolean;
  onDownload?: () => void;
  onClose: () => void;
}) {
  const [consent, setConsent] = useState(false);
  const [contents, setContents] = useState<MarketPackageContents>();
  const [error, setError] = useState<Error>();
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<MarketPackageEntry>();
  const open = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await market.exploreContents(file.id, paid, preview);
      setContents(result);
      setSelected(firstReadme(result.entries) ?? result.entries.find(entry => entry.kind !== "other"));
    } catch (reason) {
      setError(reason instanceof Error ? reason : new Error("This package could not be opened."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (!paid) void open();
    // Opens once for free files; paid files wait for consent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tree = useMemo(() => (contents ? buildTree(contents.entries) : undefined), [contents]);
  return (
    <Modal title={file.name} onClose={onClose} wide className={styles.dialog}>
      {!contents && paid && (
        <div className={styles.gate}>
          <label className="checkbox-label market-consent">
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
            {IMMEDIATE_ACCESS_CONSENT}
          </label>
          <button type="button" className="button" disabled={!consent || loading} onClick={() => void open()}>
            Explore Contents
          </button>
        </div>
      )}
      <ErrorBox error={error} retry={paid && !consent ? undefined : () => void open()} />
      {loading && !contents && <InlineLoader label="Opening package…" status />}
      {contents && tree && (
        <>
          {contents.entries.length === 0 ? (
            <p className="muted">This package is empty.</p>
          ) : (
            <div className={styles.layout}>
              <nav className={styles.files} aria-label="Package files">
                <FolderView folder={tree} selected={selected?.path} onSelect={setSelected} depth={0} />
              </nav>
              {selected ? (
                <Preview key={selected.path} fileId={file.id} session={contents.session} entry={selected} />
              ) : (
                <p className={`muted ${styles.empty}`}>Choose a file.</p>
              )}
            </div>
          )}
          {onDownload && (
            <div className="actions">
              <button type="button" className="button" onClick={onDownload}>
                <DownloadSimple size={18} aria-hidden="true" />
                Download Package
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
