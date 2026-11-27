import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { MagnifyingGlass } from "@/components/icons";
import { useExpansion } from "../../app/expansion";
import { searchHelp, type HelpIndex, type HelpResult } from "../../domain/help";
import { helpService } from "../../services/help";

const KIND_LABEL: Record<HelpResult["kind"], string> = { article: "Article", heading: "Section", code: "Error code" };
const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';

/** Opens Help search with Cmd+K (Ctrl+K off Apple devices) anywhere on a Help page, or with "/"
 * outside text fields, while `scope` is on the page. Returns the shortcut for aria-keyshortcuts
 * once the platform is known. */
export function useHelpSearchShortcut(scope: RefObject<HTMLElement | null>, open: () => void) {
  const [mac, setMac] = useState<boolean>();
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  }, [open]);
  useEffect(() => {
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
    setMac(isMac);
    const handle = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey || !scope.current?.isConnected) return;
      const target = event.composedPath().find((entry): entry is Element => entry instanceof Element);
      if (target?.closest("dialog[open]")) return;
      const command = event.key.toLowerCase() === "k" && (isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
      const slash = event.key === "/" && !event.metaKey && !event.ctrlKey && !target?.closest(TYPING);
      if (!command && !slash) return;
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [scope]);
  return mac === undefined ? undefined : mac ? "Meta+K" : "Control+K";
}

/** A search field with its results below: articles, headings and error codes across the Help
 * Center. The heading and code index loads the first time someone types. */
export function HelpSearchPanel({
  index,
  inputRef,
  onNavigate,
  label = "Search the Help Center",
  shortcutHint
}: {
  index: HelpIndex;
  inputRef?: RefObject<HTMLInputElement | null>;
  onNavigate?: () => void;
  label?: string;
  shortcutHint?: string;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();
  const search = useExpansion("help-search", () => helpService.search(), { enabled: !!query.trim() });
  const results = useMemo(() => searchHelp(index, search.data, query), [index, search.data, query]);
  const showing = !!query.trim();
  useEffect(() => setActive(0), [query]);
  // The highlighted result stays visible while the arrow keys move through a long list.
  useEffect(() => {
    if (showing) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, showing, listId]);
  const go = (result: HelpResult) => {
    onNavigate?.();
    navigate(result.path);
  };
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!results.length) return;
      event.preventDefault();
      setActive(current => (current + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(results[active]);
    }
  };
  return (
    <div className="help-search">
      <label className="help-search-field">
        <span className="sr-only">{label}</span>
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showing}
          aria-controls={showing ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showing && results[active] ? `${listId}-${active}` : undefined}
          placeholder="Search articles, headings and error codes"
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={keyDown}
        />
        {shortcutHint && !query && (
          <kbd className="help-search-hint" aria-hidden="true">
            {shortcutHint}
          </kbd>
        )}
      </label>
      {showing && (
        <div className="help-search-results">
          <ul id={listId} role="listbox" aria-label="Search results">
            {results.map((result, position) => (
              <li
                key={`${result.kind}:${result.path}`}
                id={`${listId}-${position}`}
                role="option"
                aria-selected={position === active}
                onMouseEnter={() => setActive(position)}
                onClick={() => go(result)}
              >
                <span className="help-search-kind">{KIND_LABEL[result.kind]}</span>
                <strong>{result.title}</strong>
                <span className="help-search-context">{result.context}</span>
                {result.detail && <span className="help-search-detail">{result.detail}</span>}
              </li>
            ))}
          </ul>
          {!results.length && (
            <p className="help-search-empty" role="status">
              {search.loading && !search.data ? "Searching" : `Nothing matches "${query.trim()}". Try fewer or different words.`}
            </p>
          )}
          {search.error && !search.data && (
            <p className="help-search-empty" role="status">
              Headings and error codes couldn&apos;t load, so only article titles are searched.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The search panel in a modal, opened from the docs toolbar or the keyboard shortcut. */
export function HelpSearchDialog({ index, open, onClose }: { index: HelpIndex; open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      input.current?.focus();
    } else if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="help-search-dialog"
      aria-label="Search the Help Center"
      onClose={onClose}
      onClick={event => {
        // The dialog has no padding of its own, so only a click on the backdrop lands on it.
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="help-search-dialog-body">
        {open && <HelpSearchPanel index={index} inputRef={input} onNavigate={onClose} />}
        <button type="button" className="button subtle help-search-close" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
