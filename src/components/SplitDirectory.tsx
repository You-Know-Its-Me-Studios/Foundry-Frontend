import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CaretRight } from "@/components/icons";
import { Modal } from "./ui";
import "./SplitDirectory.css";

const MOBILE_PREVIEW_QUERY = "(max-width: 859px)";

export type SplitDirectoryRowState = {
  selected: boolean;
  index: number;
};

export type SplitDirectoryPreviewState = {
  inModal: boolean;
};

/** Unified master-detail directory shell shared by People, Projects, Marketplace, and Learning.
 * Desktop (>= 860px): compact single-row list on the left + sticky preview card on the right.
 * Mobile (< 860px): full-width list; tapping a row opens the preview card inside a Modal. */
export function SplitDirectory<T extends { id: string }>({
  items,
  listLabel,
  detailLabel,
  modalTitle,
  renderRow,
  renderPreview,
  className = ""
}: {
  items: T[];
  listLabel: string;
  detailLabel: string;
  modalTitle: (item: T) => string;
  renderRow: (item: T, state: SplitDirectoryRowState) => ReactNode;
  renderPreview: (item: T, state: SplitDirectoryPreviewState) => ReactNode;
  className?: string;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => items[0]?.id ?? "");
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const rowRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const selected = items.find(item => item.id === selectedId) ?? items[0];

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(MOBILE_PREVIEW_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (!event.matches) setMobilePreviewOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function selectItem(id: string, openMobileIfNarrow: boolean) {
    setSelectedId(id);
    if (
      openMobileIfNarrow &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(MOBILE_PREVIEW_QUERY).matches
    ) {
      setMobilePreviewOpen(true);
    }
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") nextIndex = Math.min(items.length - 1, index + 1);
    else if (event.key === "ArrowUp") nextIndex = Math.max(0, index - 1);
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = items.length - 1;
    if (nextIndex === null || nextIndex === index) return;

    event.preventDefault();
    const nextItem = items[nextIndex];
    if (!nextItem) return;
    selectItem(nextItem.id, false);
    rowRefs.current.get(nextItem.id)?.focus();
  }

  if (!selected) return null;

  return (
    <div className={`split-directory${className ? ` ${className}` : ""}`}>
      <div className="split-directory-list-wrap">
        <ul className="split-directory-list" aria-label={listLabel}>
          {items.map((item, index) => {
            const isSelected = item.id === selected.id;
            return (
              <li key={item.id} className="split-directory-item">
                <button
                  ref={node => {
                    if (node) rowRefs.current.set(item.id, node);
                    else rowRefs.current.delete(item.id);
                  }}
                  type="button"
                  className={`split-directory-row${isSelected ? " is-selected" : ""}`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => selectItem(item.id, true)}
                  onKeyDown={event => handleRowKeyDown(event, index)}
                >
                  {renderRow(item, { selected: isSelected, index })}
                  <CaretRight size={15} className="split-row-caret" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="split-directory-detail" aria-label={detailLabel}>
        {renderPreview(selected, { inModal: false })}
      </aside>

      {mobilePreviewOpen && (
        <Modal
          title={modalTitle(selected)}
          onClose={() => setMobilePreviewOpen(false)}
          className="split-preview-modal"
        >
          {renderPreview(selected, { inModal: true })}
        </Modal>
      )}
    </div>
  );
}
