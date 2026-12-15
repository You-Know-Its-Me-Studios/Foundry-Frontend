import {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent
} from "react";
import { useLocation } from "react-router-dom";
import {
  BookOpen,
  Flask,
  Folder,
  GameController,
  MagnifyingGlass,
  ShoppingBag,
  Stack,
  Users,
  X,
  type Icon
} from "@/components/icons";
import { AppContext } from "../../app/state";
import { ServiceError } from "../../domain/models";
import { alloyPath, foundryUrl, glintUrl } from "../../domain/origins";
import { useGlintMobileScreen } from "../../glint/surface";
import { isRequestCancelled } from "../../services/connection";
import { Link, useNavigate } from "../ApplicationNavigation";
import { InlineLoader } from "../loading/Loaders";
import { SEARCH_SOURCES, type SearchGroup, type SearchHit } from "./sources";
import "./PlatformSearch.css";

/** Which app's bar holds the search. Glint Studio is part of Glint and signs in with Foundry. */
export type PlatformSearchApp = "foundry" | "alloy" | "glint" | "studio";
type Scope = "all" | SearchGroup;

const GROUPS: { id: SearchGroup; label: string; Icon: Icon }[] = [
  { id: "projects", label: "Projects", Icon: Folder },
  { id: "testing", label: "UX Testing", Icon: Flask },
  { id: "people", label: "Creators", Icon: Users },
  { id: "marketplace", label: "Marketplace", Icon: ShoppingBag },
  { id: "courses", label: "Courses", Icon: BookOpen },
  { id: "hubs", label: "Hubs", Icon: Stack },
  { id: "games", label: "Games", Icon: GameController }
];
const LABELS = Object.fromEntries(GROUPS.map(group => [group.id, group.label])) as Record<
  SearchGroup,
  string
>;
/** Under All, each app's own results come first, then the rest in scope order. */
const LEADING: Record<PlatformSearchApp, SearchGroup[]> = {
  foundry: [],
  alloy: ["hubs"],
  glint: ["games"],
  studio: ["games"]
};
/** All shows this many of each group; a group's own scope shows everything it loaded. */
const ALL_PER_GROUP = 4;
/** A search waits for a pause in typing. Every group's read counts toward the API's search budget,
 * which is sized for this typeahead: 40 searches a minute for a member (six groups each) and 30 for
 * a visitor (five, without Hubs), under an hourly ceiling (Backend src/rate-policy.ts). */
const DEBOUNCE_MS = 300;

type Option = { key: string; to: string };
type QuickLink = Option & { label: string; app: string; Icon: Icon };
/** A refusal (PERMISSION) stays a refusal, so it offers no retry. */
type Failure = { message: string; retry: boolean };
type Results = {
  /** The search these results answer. An earlier search's stay shown until the next one starts. */
  key: string;
  hits: Partial<Record<SearchGroup, SearchHit[]>>;
  pending: SearchGroup[];
  errors: Partial<Record<SearchGroup, Failure>>;
};
const NO_RESULTS: Results = { key: "", hits: {}, pending: [], errors: {} };

/** Where each destination lives, so a link opens it in the same tab on any app's host. */
function quickLinks(): QuickLink[] {
  return [
    { key: "quick:projects", label: "Projects", app: "Foundry", Icon: Folder, to: foundryUrl("/projects") },
    { key: "quick:testing", label: "UX Testing", app: "Foundry", Icon: Flask, to: foundryUrl("/testing") },
    { key: "quick:people", label: "Creators", app: "Foundry", Icon: Users, to: foundryUrl("/people") },
    { key: "quick:marketplace", label: "Marketplace", app: "Foundry", Icon: ShoppingBag, to: foundryUrl("/marketplace") },
    { key: "quick:courses", label: "Courses", app: "Foundry", Icon: BookOpen, to: foundryUrl("/learning/courses") },
    { key: "quick:hubs", label: "Explore Hubs", app: "Alloy", Icon: Stack, to: alloyPath("/alloy/communities") },
    { key: "quick:games", label: "Games", app: "Glint", Icon: GameController, to: glintUrl("/") }
  ];
}

const failure = (error: unknown): Failure => ({
  message:
    error instanceof Error && error.message ? error.message : "Search is unavailable right now.",
  retry: !(error instanceof ServiceError && error.code === "PERMISSION")
});

/**
 * The one search in every app's bar: Foundry's projects, testing, people, Marketplace and courses,
 * Alloy's Hubs and Glint's games. Matches drop down under the field as the person types; arrow keys
 * move through them, Enter opens one and Escape closes the list. Global `/` and Cmd/Ctrl+K focus
 * the field when not inside a text input. Every result opens in the same tab, on its own app's host
 * where that differs.
 */
export function PlatformSearch({
  app,
  id,
  className,
  disableCommandK = false
}: {
  app: PlatformSearchApp;
  /** The field's id, for a label or a shortcut elsewhere. One is made when it is left out. */
  id?: string;
  className?: string;
  /** Yield Cmd+K / Ctrl+K when the host shell binds it to its own palette (e.g. signed-in Alloy). */
  disableCommandK?: boolean;
}) {
  const context = useContext(AppContext);
  const catalog = context?.services.catalog;
  const account = context?.account;
  // Hubs are a member's search, like Explore Hubs: a verified account is needed to search them.
  const hubAccess = context?.appLoading
    ? "loading"
    : !account
      ? "signed-out"
      : !account.emailVerified
        ? "unverified"
        : "ready";
  // Results belong to the account that asked: a different account searches again.
  const viewer = hubAccess === "ready" ? `member:${account!.email}` : hubAccess;
  const mobile = useGlintMobileScreen();
  const navigate = useNavigate();
  const location = useLocation();
  const madeId = useId();
  const inputId = id || `${madeId}-input`;
  const listboxId = `${madeId}-results`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** The search in flight: what it asks for and as whom, its number, and the groups requested. */
  const search = useRef({ key: "", seq: 0, requested: new Set<SearchGroup>() });

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Results>(NO_RESULTS);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const trimmed = query.trim();

  const close = () => {
    setOpen(false);
    setActiveKey(null);
  };

  useEffect(() => {
    setOpen(false);
    setActiveKey(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey;
      const isCmdK =
        !disableCommandK &&
        event.key.toLowerCase() === "k" &&
        event.metaKey !== event.ctrlKey;
      if (!isSlash && !isCmdK) return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'
        )
      )
        return;
      if (document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) return;
      const input = inputRef.current;
      if (!input || input.closest('[hidden], [inert], [aria-hidden="true"]')) return;
      const bar = input.closest<HTMLElement>(".family-bar");
      const compactClosed =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(max-width: 767px)").matches &&
        bar &&
        bar.dataset.search !== "open";
      if (compactClosed) {
        const toggle = bar.querySelector<HTMLButtonElement>(".family-bar-search-toggle");
        if (!toggle) return;
        event.preventDefault();
        toggle.click();
        return;
      }
      event.preventDefault();
      input.focus();
      input.select();
      setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [disableCommandK]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveKey(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Results belong to the text, the account that asked and the screen (Glint's Mobile Only games):
  // a change to any of them is a new search.
  const searchKey = trimmed ? JSON.stringify([trimmed, viewer, mobile]) : "";

  // A new search waits for a pause in typing, then reads only the groups the scope shows. Moving
  // to another scope reads just the groups not read yet for the same search; Try again rereads
  // the groups that failed.
  useEffect(() => {
    const current = search.current;
    if (!searchKey) {
      search.current = { key: "", seq: current.seq + 1, requested: new Set() };
      setResults(NO_RESULTS);
      return;
    }
    const fresh = current.key !== searchKey;
    const wanted = (scope === "all" ? GROUPS.map(group => group.id) : [scope]).filter(
      group => group !== "hubs" || hubAccess === "ready"
    );
    const missing = fresh ? wanted : wanted.filter(group => !current.requested.has(group));
    if (!missing.length) {
      // Nothing to read (Hubs while signed out): the search is answered as it stands.
      if (fresh) {
        search.current = { key: searchKey, seq: current.seq + 1, requested: new Set() };
        setResults({ key: searchKey, hits: {}, pending: [], errors: {} });
      }
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (fresh) {
          search.current = { key: searchKey, seq: current.seq + 1, requested: new Set() };
          setResults({ key: searchKey, hits: {}, pending: missing, errors: {} });
        } else setResults(previous => ({ ...previous, pending: [...previous.pending, ...missing] }));
        const { seq, requested } = search.current;
        const live = () => search.current.seq === seq;
        for (const group of missing) {
          requested.add(group);
          SEARCH_SOURCES[group](trimmed, { catalog, mobile })
            .then(
              hits => {
                if (live())
                  setResults(previous => ({ ...previous, hits: { ...previous.hits, [group]: hits } }));
              },
              (error: unknown) => {
                // A cancelled read belongs to a session that changed; the next search replaces it.
                if (!live() || isRequestCancelled(error)) return;
                setResults(previous => ({
                  ...previous,
                  errors: { ...previous.errors, [group]: failure(error) }
                }));
              }
            )
            .finally(() => {
              if (live())
                setResults(previous => ({
                  ...previous,
                  pending: previous.pending.filter(item => item !== group)
                }));
            });
        }
      },
      fresh ? DEBOUNCE_MS : 0
    );
    return () => window.clearTimeout(timer);
  }, [searchKey, scope, hubAccess, trimmed, catalog, mobile, attempt]);

  const order = useMemo(
    () => [...LEADING[app], ...GROUPS.map(group => group.id).filter(group => !LEADING[app].includes(group))],
    [app]
  );
  const visibleGroups = useMemo(
    () => order.filter(group => scope === "all" || scope === group),
    [order, scope]
  );
  const sections = useMemo(
    () =>
      visibleGroups.flatMap(group => {
        const loaded = results.hits[group] || [];
        const items = scope === "all" ? loaded.slice(0, ALL_PER_GROUP) : loaded;
        const { label, Icon } = GROUPS.find(item => item.id === group)!;
        return items.length ? [{ group, label, Icon, items, total: loaded.length }] : [];
      }),
    [visibleGroups, results.hits, scope]
  );
  const quick = useMemo(() => quickLinks(), []);
  const options: Option[] = trimmed ? sections.flatMap(section => section.items) : quick;
  const activeIndex = activeKey ? options.findIndex(option => option.key === activeKey) : -1;
  const optionId = (index: number) => `${listboxId}-${index}`;

  const counts = Object.fromEntries(
    GROUPS.map(group => [group.id, results.hits[group.id]?.length || 0])
  ) as Record<SearchGroup, number>;
  const total = GROUPS.reduce((sum, group) => sum + counts[group.id], 0);
  /** False while the results on screen still answer an earlier search. */
  const answered = results.key === searchKey;
  const searching =
    !answered ||
    visibleGroups.some(group => results.pending.includes(group)) ||
    (hubAccess === "loading" && visibleGroups.includes("hubs"));
  // Failures that a retry can fix, grouped by message. A refusal shows only in its own scope.
  const failures = new Map<string, SearchGroup[]>();
  let retryable = false;
  for (const group of visibleGroups) {
    const failed = answered ? results.errors[group] : undefined;
    if (!failed || (!failed.retry && scope !== group)) continue;
    failures.set(failed.message, [...(failures.get(failed.message) || []), group]);
    retryable ||= failed.retry;
  }
  const hubNotice =
    scope === "hubs" && (hubAccess === "signed-out" || hubAccess === "unverified")
      ? hubAccess === "signed-out"
        ? "Sign in to search Hubs."
        : "Verify your email to search Hubs."
      : "";
  const showList = open && options.length > 0;

  // Keeps the option the arrow keys reach in view inside the scrolling panel.
  useEffect(() => {
    if (activeIndex >= 0)
      document.getElementById(`${listboxId}-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listboxId]);

  const go = (option: Option) => {
    close();
    navigate(option.to);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Without a chosen option, Enter opens the first match only once this search has answered.
    const chosen =
      activeIndex >= 0 ? options[activeIndex] : trimmed && answered ? options[0] : undefined;
    if (chosen) go(chosen);
    else setOpen(true);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    if (!options.length) return;
    const next =
      event.key === "ArrowDown"
        ? (activeIndex + 1) % options.length
        : activeIndex <= 0
          ? options.length - 1
          : activeIndex - 1;
    setActiveKey(options[next].key);
  };

  // Escape closes the list from the field or a scope. With the list closed it is left alone, so
  // the bar's phone search sheet closes on the next Escape.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    event.stopPropagation();
    // Focus first: returning focus from a scope to the field opens the list, so closing must come
    // after it or the list reopens.
    inputRef.current?.focus();
    close();
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) close();
  };

  const retry = () => {
    const failed = visibleGroups.filter(group => results.errors[group]?.retry);
    for (const group of failed) search.current.requested.delete(group);
    setResults(previous => ({
      ...previous,
      errors: Object.fromEntries(
        Object.entries(previous.errors).filter(([group]) => !failed.includes(group as SearchGroup))
      )
    }));
    setAttempt(value => value + 1);
  };

  const clear = () => {
    setQuery("");
    setScope("all");
    setActiveKey(null);
    setOpen(true);
    inputRef.current?.focus();
  };

  const optionProps = (option: Option, index: number) => ({
    id: optionId(index),
    role: "option" as const,
    "aria-selected": index === activeIndex,
    tabIndex: -1,
    to: option.to,
    onMouseEnter: () => setActiveKey(option.key),
    onClick: close
  });

  return (
    <div
      ref={rootRef}
      className={`platform-search${className ? ` ${className}` : ""}`}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <form
        className="platform-search-field"
        role="search"
        aria-label="Search Foundry, Alloy and Glint"
        onSubmit={handleSubmit}
      >
        <MagnifyingGlass className="platform-search-icon" size={16} aria-hidden="true" />
        <label className="sr-only" htmlFor={inputId}>
          Search Foundry, Alloy and Glint
        </label>
        <input
          ref={inputRef}
          id={inputId}
          className="platform-search-input"
          name="q"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? listboxId : undefined}
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          value={query}
          maxLength={200}
          placeholder="Search Foundry, Alloy and Glint"
          onFocus={() => setOpen(true)}
          onChange={event => {
            setQuery(event.target.value);
            setActiveKey(null);
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
        />
        {query ? (
          <button type="button" className="platform-search-clear" aria-label="Clear search" onClick={clear}>
            <X size={16} aria-hidden="true" />
          </button>
        ) : (
          <kbd className="platform-search-kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </form>

      {open && (
        // Pressing inside the panel keeps focus in the field, so the list stays open.
        <div
          className="family-popover platform-search-panel"
          onMouseDown={event => event.preventDefault()}
        >
          {trimmed && (
            <div className="platform-search-scopes" role="group" aria-label="Show results from">
              {(["all", ...GROUPS.map(group => group.id)] as Scope[]).map(item => {
                const count = item === "all" ? total : counts[item];
                return (
                  <button
                    key={item}
                    type="button"
                    className="platform-search-scope"
                    aria-pressed={scope === item}
                    onClick={() => {
                      setScope(item);
                      setActiveKey(null);
                    }}
                  >
                    {item === "all" ? "All" : LABELS[item]}
                    {count > 0 && <span className="platform-search-count">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {showList && (
            <div
              id={listboxId}
              role="listbox"
              aria-label={trimmed ? "Search results" : "Quick jump"}
              className="platform-search-list"
            >
              {trimmed ? (
                sections.map(section => {
                  const labelId = `${listboxId}-${section.group}`;
                  return (
                    <div key={section.group} role="group" aria-labelledby={labelId} className="platform-search-group">
                      <div id={labelId} role="presentation" className="platform-search-group-label">
                        <section.Icon size={14} aria-hidden="true" />
                        <span>{section.label}</span>
                        {section.total > section.items.length && (
                          <span className="platform-search-group-more">
                            {section.items.length} of {section.total}
                          </span>
                        )}
                      </div>
                      {section.items.map(hit => {
                        const index = options.indexOf(hit);
                        return (
                          <Link
                            key={hit.key}
                            {...optionProps(hit, index)}
                            className={`platform-search-option${index === activeIndex ? " platform-search-option-active" : ""}`}
                          >
                            <span className="platform-search-option-copy">
                              <span className="platform-search-option-title">{hit.title}</span>
                              <span className="platform-search-option-meta">{hit.meta}</span>
                            </span>
                            {hit.tag && <span className="platform-search-option-tag">{hit.tag}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  );
                })
              ) : (
                <div role="group" aria-labelledby={`${listboxId}-quick`} className="platform-search-group">
                  <div id={`${listboxId}-quick`} role="presentation" className="platform-search-group-label">
                    <span>Quick jump</span>
                  </div>
                  {quick.map((link, index) => (
                    <Link
                      key={link.key}
                      {...optionProps(link, index)}
                      className={`platform-search-option platform-search-quick${index === activeIndex ? " platform-search-option-active" : ""}`}
                    >
                      <link.Icon className="platform-search-quick-icon" size={16} aria-hidden="true" />
                      <span className="platform-search-option-title">{link.label}</span>
                      <span className="platform-search-quick-app">{link.app}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {trimmed && (
            <>
              {searching && (
                <div className="platform-search-status" role="status">
                  <InlineLoader
                    label={
                      answered && options.length
                        ? "Searching for more…"
                        : `Searching for “${trimmed}”…`
                    }
                    size={16}
                  />
                </div>
              )}
              {failures.size > 0 && (
                <div className="platform-search-notice" role="status">
                  {[...failures].map(([message, groups]) => (
                    <p key={message}>
                      Couldn’t search {groups.map(group => LABELS[group]).join(", ")}: {message}
                    </p>
                  ))}
                  {retryable && (
                    <button type="button" className="platform-search-retry" onClick={retry}>
                      Try again
                    </button>
                  )}
                </div>
              )}
              {hubNotice && (
                <p className="platform-search-status" role="status">
                  {hubNotice}
                </p>
              )}
              {!searching && !options.length && !failures.size && !hubNotice && (
                <p className="platform-search-status" role="status">
                  No matches for “{trimmed}”. Try another word or another scope.
                </p>
              )}
            </>
          )}
        </div>
      )}

      <p className="sr-only" role="status">
        {showList && trimmed && !searching
          ? `${options.length} ${options.length === 1 ? "result" : "results"}`
          : ""}
      </p>
    </div>
  );
}
