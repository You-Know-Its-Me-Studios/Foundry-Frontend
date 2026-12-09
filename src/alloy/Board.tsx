import { Fragment, useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  DotsThree,
  DotsSixVertical,
  CalendarBlank,
  Check,
  CheckSquare,
  Archive,
  MagnifyingGlass,
  SlidersHorizontal,
  FileText,
  Flag,
  PencilSimple,
  X,
  Cube,
  LockSimple,
  Package,
  WarningCircle
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { useAlloy, useResource, useTaskScope, errorText } from "./state";
import { ErrorNotice, Loading, Select } from "./ui";
import { ActionPopover } from "./ActionPopover";
import {
  boardApi,
  boardColumns,
  buildGateLabel,
  columnTitles,
  conflictCard,
  lockingColumns,
  type BoardColumn,
  type BoardColumnTitles,
  type BoardPage,
  type TaskSummary
} from "./boardApi";
import "./workbench.css";

import {
  titleCase,
  formatTaskDate,
  initials,
  ColumnNameInput,
  TaskMoveMenu,
  FilterChoice,
  ScopeLocksFilterChip
} from "./BoardControls";
import { hiveApi, type SessionCapsule } from "./hiveApi";
import { TaskDialog } from "./BoardTaskDialog";
import { ContextPackDialog } from "./Hive";
export function HubBoard({ communityId }: { communityId: string }) {
  const [params, setParams] = useSearchParams(),
    { messaging, home, routeContext } = useAlloy(),
    isCurrent = useTaskScope(communityId);
  const hubName =
    home?.communities.find(hub => hub.id === communityId)?.name ||
    (routeContext?.community?.id === communityId ? routeContext.community.name : undefined);
  const query = {
    q: params.get("q") || "",
    assigneeId: params.get("assignee") || undefined,
    priority: params.get("priority") || undefined,
    blocked: params.get("blocked") || undefined,
    archived: params.get("archived") || "false"
  };
  const [search, setSearch] = useState(query.q),
    searchId = useId();
  const submittedSearch = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (query.q === submittedSearch.current) {
      submittedSearch.current = undefined;
      return;
    }
    setSearch(query.q);
  }, [query.q, communityId]);
  useEffect(() => {
    if (search === query.q) return;
    const timer = window.setTimeout(() => {
      submittedSearch.current = search;
      setParams(
        current => {
          const next = new URLSearchParams(current);
          search ? next.set("q", search) : next.delete("q");
          return next;
        },
        { replace: true, preventScrollReset: true }
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, query.q, communityId, setParams]);
  const key = JSON.stringify(query),
    state = useResource(
      signal => boardApi.list(communityId, query, signal),
      `board:${communityId}:${key}`,
      { hubId: communityId }
    );
  const hubCapsules = useResource(
    signal => hiveApi.capsules(communityId, undefined, signal),
    `hive-capsules:${communityId}:all`,
    { hubId: communityId }
  );
  const capsulesByTaskId = new Map<string, SessionCapsule[]>();
  for (const capsule of hubCapsules.data?.items || []) {
    const taskId = capsule.taskId || capsule.task?.id;
    if (!taskId) continue;
    const list = capsulesByTaskId.get(taskId) || [];
    list.push(capsule);
    capsulesByTaskId.set(taskId, list);
  }
  const lockedOnly = params.get("locked") === "yes";
  const [error, setError] = useState(""),
    [moving, setMoving] = useState(false),
    [announcement, setAnnouncement] = useState(""),
    [lastMove, setLastMove] = useState<{ task: TaskSummary; from: BoardColumn; to: BoardColumn } | null>(null),
    [mobileColumn, setMobileColumn] = useState<BoardColumn>("backlog"),
    [grabbed, setGrabbed] = useState<string>(),
    [loadingMore, setLoadingMore] = useState<BoardColumn>();
  // While a card is dragged: which card it is, its height, and where it would land.
  const [dragging, setDragging] = useState<{ id: string; height: number }>(),
    [landing, setLanding] = useState<{ column: BoardColumn; beforeId?: string }>();
  const endDrag = () => {
    setDragging(undefined);
    setLanding(undefined);
  };
  const aim = (column: BoardColumn, beforeId?: string) =>
    setLanding(current =>
      current?.column === column && current.beforeId === beforeId ? current : { column, beforeId }
    );
  const moveLock = useRef(false),
    generation = useRef(0),
    currentKey = useRef(key);
  const boardRoot = useRef<HTMLDivElement>(null);
  currentKey.current = key;
  const [packOpen, setPackOpen] = useState(false);
  const [filters, setFilters] = useState<HTMLButtonElement | null>(null),
    [boardMenu, setBoardMenu] = useState<HTMLButtonElement | null>(null);
  const [editingColumn, setEditingColumn] = useState<BoardColumn>(),
    [renamed, setRenamed] = useState<Partial<BoardColumnTitles>>({}),
    [columnErrors, setColumnErrors] = useState<Partial<BoardColumnTitles>>({});
  const [drawerDirty, setDrawerDirty] = useState(false),
    [requestedTask, setRequestedTask] = useState<{ id: string; column?: BoardColumn }>();
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width:767px)").matches
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width:767px)");
    if (!query) return;
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(
    () =>
      messaging.onEvent(event => {
        if (
          event.type === "reset" ||
          /^(access|membership|community)\./.test(event.type) ||
          event.type === "conversation.revoked"
        ) {
          generation.current++;
        } else if (event.communityId === communityId && event.type.startsWith("task.")) {
          generation.current++;
        }
      }),
    [messaging, communityId, state.refresh, state.invalidate]
  );
  // Applied filters appear in the bar so each can be removed in place.
  const assignee = state.data?.people.find(person => person.id === query.assigneeId);
  const activeFilters = [
    query.assigneeId && { key: "assignee", label: `Assignee: ${assignee?.name || "Selected"}` },
    query.priority && { key: "priority", label: `Priority: ${titleCase(query.priority)}` },
    query.blocked && { key: "blocked", label: query.blocked === "yes" ? "Blocked" : "Not Blocked" },
    query.archived === "true" && { key: "archived", label: "Archived" }
  ].filter((filter): filter is { key: string; label: string } => !!filter);
  const change = (name: string, value?: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(name, value) : next.delete(name);
    setParams(next, { replace: name === "q", preventScrollReset: true });
    setGrabbed(undefined);
  };
  const openTask = (id: string, column?: BoardColumn) => {
    setRequestedTask(undefined);
    setDrawerDirty(false);
    const next = new URLSearchParams(params);
    next.set("task", id);
    column ? next.set("column", column) : next.delete("column");
    setParams(next);
    setGrabbed(undefined);
  };
  const open = (id: string, column?: BoardColumn) => {
    if (drawerDirty && params.get("task") && params.get("task") !== id)
      setRequestedTask({ id, column });
    else openTask(id, column);
  };
  const close = () => {
    const next = new URLSearchParams(params);
    next.delete("task");
    next.delete("column");
    setParams(next);
  };
  const displayColumns: readonly BoardColumn[] =
    state.data?.columnDefinitions?.length === 4
      ? state.data.columnDefinitions.map(item => item.key as BoardColumn)
      : boardColumns;
  const titles: BoardColumnTitles = { ...columnTitles(state.data?.columnDefinitions), ...renamed },
    canRename = !!state.data?.canWrite && !!state.data?.canManage;
  const allRows = (column: BoardColumn) => state.data?.columns[column]?.items || [];
  const rows = (column: BoardColumn) => {
    const items = allRows(column);
    return lockedOnly ? items.filter(item => (item.scopePaths?.length ?? 0) > 0) : items;
  };
  const columnTotal = (column: BoardColumn) =>
    lockedOnly ? rows(column).length : state.data?.columns[column]?.total || 0;
  const activeLockedTasks = lockingColumns.flatMap(column =>
    allRows(column).filter(task => !task.archivedAt && (task.scopePaths?.length ?? 0) > 0)
  );
  const scopedTaskCount = boardColumns.reduce(
    (sum, column) => sum + allRows(column).filter(task => (task.scopePaths?.length ?? 0) > 0).length,
    0
  );
  const lockCount = activeLockedTasks.length || scopedTaskCount;
  const conflictCount = activeLockedTasks.filter(
    task => (task.scopeConflicts?.length ?? 0) > 0
  ).length;
  const focusRename = (column: BoardColumn) =>
    requestAnimationFrame(() =>
      Array.from(boardRoot.current?.querySelectorAll<HTMLElement>("[data-column-rename]") || [])
        .find(element => element.dataset.columnRename === column)
        ?.focus()
    );
  async function rename(column: BoardColumn, value: string, refocus: boolean) {
    const title = value.trim(),
      previous = titles[column];
    setEditingColumn(undefined);
    if (refocus) focusRename(column);
    if (title === previous) {
      setColumnErrors(errors => ({ ...errors, [column]: undefined }));
      return;
    }
    if (!title || title.length > 40) {
      setColumnErrors(errors => ({ ...errors, [column]: "Column names need 1 to 40 characters." }));
      return;
    }
    setColumnErrors(errors => ({ ...errors, [column]: undefined }));
    setRenamed(names => ({ ...names, [column]: title }));
    try {
      const result = await boardApi.renameColumns(communityId, [{ id: column, title }]);
      if (!isCurrent()) return;
      state.setData(page =>
        page ? { ...page, columnDefinitions: result.columnDefinitions } : page
      );
      setAnnouncement(`${previous} Renamed to ${title}.`);
    } catch (cause) {
      if (isCurrent())
        setColumnErrors(errors => ({
          ...errors,
          [column]: `${errorText(cause)} The name was not changed.`
        }));
    } finally {
      if (mounted.current)
        setRenamed(names => {
          const next = { ...names };
          if (next[column] === title) delete next[column];
          return next;
        });
    }
  }
  async function move(task: TaskSummary, column: BoardColumn, beforeId?: string, afterId?: string) {
    if (
      moveLock.current ||
      !state.data?.canWrite ||
      query.archived === "true" ||
      beforeId === task.id ||
      afterId === task.id
    )
      return;
    moveLock.current = true;
    setMoving(true);
    setError("");
    const restoreGrip =
      document.activeElement instanceof HTMLElement &&
      document.activeElement.dataset.taskGrip === task.id;
    const snapshot = state.data,
      origin = key,
      epoch = generation.current;
    state.setData(previous => {
      if (!previous) return previous;
      const copy: BoardPage = { ...previous, columns: { ...previous.columns } };
      for (const name of boardColumns) {
        const page = previous.columns[name];
        if (page)
          copy.columns[name] = {
            ...page,
            items: page.items.filter(item => item.id !== task.id),
            total:
              page.total -
              (name === task.column && name !== column ? 1 : 0) +
              (name === column && name !== task.column ? 1 : 0)
          };
      }
      const page = copy.columns[column];
      if (page) {
        const index = beforeId
          ? page.items.findIndex(item => item.id === beforeId)
          : afterId
            ? page.items.findIndex(item => item.id === afterId) + 1
            : page.items.length;
        page.items.splice(index < 0 ? page.items.length : index, 0, { ...task, column });
      }
      return copy;
    });
    const optimisticRevision = state.requestGeneration();
    try {
      await boardApi.move(communityId, task, column, beforeId, afterId);
      if (isCurrent() && origin === currentKey.current) {
        setAnnouncement(`${task.title} Moved to ${titles[column]}.`);
        if (task.column !== column) {
          setLastMove({ task: { ...task, column }, from: task.column, to: column });
        }
        await state.refresh();
      }
    } catch (cause) {
      if (isCurrent() && origin === currentKey.current) {
        if (epoch === generation.current) state.setData(snapshot, optimisticRevision);
        setError(`${errorText(cause)} Reloading the saved Kanban Board.`);
        await state.refresh();
      }
    } finally {
      moveLock.current = false;
      if (mounted.current) setMoving(false);
      if (isCurrent() && restoreGrip)
        requestAnimationFrame(() => {
          if (document.querySelector('[role="dialog"]')) return;
          Array.from(boardRoot.current?.querySelectorAll<HTMLElement>("[data-task-grip]") || [])
            .find(element => element.dataset.taskGrip === task.id)
            ?.focus();
        });
    }
  }
  function keyboard(event: KeyboardEvent, task: TaskSummary) {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.keyCode === 229 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.repeat
    )
      return;
    if (event.key === " " && state.data?.canWrite && query.archived !== "true") {
      event.preventDefault();
      setGrabbed(grabbed === task.id ? undefined : task.id);
      setAnnouncement(
        grabbed === task.id
          ? "Move Mode Closed."
          : "Move Mode. Use Arrow Keys to Move This Task. Press Space to Finish."
      );
      return;
    }
    if (event.key === "Escape") {
      setGrabbed(undefined);
      return;
    }
    if (grabbed !== task.id || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const index = rows(task.column).findIndex(item => item.id === task.id);
    if (event.key === "ArrowUp" && index > 0)
      void move(task, task.column, rows(task.column)[index - 1].id);
    if (event.key === "ArrowDown" && index >= 0 && index < rows(task.column).length - 1)
      void move(task, task.column, undefined, rows(task.column)[index + 1].id);
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const next =
        displayColumns[displayColumns.indexOf(task.column) + (event.key === "ArrowLeft" ? -1 : 1)];
      if (next) void move(task, next);
    }
  }
  function drop(event: DragEvent, column: BoardColumn, beforeId?: string) {
    const id = event.dataTransfer.getData("application/x-alloy-task");
    endDrag();
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    const task = boardColumns.flatMap(rows).find(row => row.id === id);
    if (task) void move(task, column, beforeId);
  }
  async function more(column: BoardColumn) {
    const cursor = state.data?.columns[column]?.next;
    if (!cursor || loadingMore) return;
    setLoadingMore(column);
    try {
      await state.loadMore(
        signal => boardApi.list(communityId, { ...query, column, after: cursor }, signal),
        (previous, page) =>
          previous
            ? {
                ...previous,
                people: [
                  ...new Map(
                    [...previous.people, ...page.people].map(person => [person.id, person])
                  ).values()
                ],
                columns: {
                  ...previous.columns,
                  [column]: {
                    ...page.columns[column],
                    items: [
                      ...new Map(
                        [
                          ...(previous.columns[column]?.items || []),
                          ...(page.columns[column]?.items || [])
                        ].map(task => [task.id, task])
                      ).values()
                    ]
                  }
                }
              }
            : page
      );
    } catch (cause) {
      if (isCurrent()) setError(errorText(cause));
    } finally {
      if (mounted.current) setLoadingMore(undefined);
    }
  }
  const count = boardColumns.reduce((sum, column) => sum + columnTotal(column), 0),
    selectedTask = params.get("task"),
    initialColumn = boardColumns.includes(params.get("column") as BoardColumn)
      ? (params.get("column") as BoardColumn)
      : "backlog";
  return (
    <div className={`alloy-board${selectedTask ? " has-task-drawer" : ""}`}>
      <div
        className="alloy-board-working alloy-page"
        ref={boardRoot}
        inert={!!selectedTask && narrow}
      >
        {/* The pane header: what is on the board, how to narrow it, and what to do next. */}
        <header className="alloy-board-bar">
          <div className="alloy-board-heading">
            <h1>Kanban Board</h1>
            <span className="alloy-board-count">
              {hubName ? `${hubName} · ` : ""}
              {state.data
                ? `${count} ${query.archived === "true" ? "Archived " : ""}${count === 1 ? "Task" : "Tasks"}`
                : "Hub Tasks"}
            </span>
          </div>
          <span className="alloy-board-bar-actions">
            <button
              type="button"
              className="alloy-secondary"
              aria-haspopup="dialog"
              aria-expanded={!!filters}
              onClick={event => setFilters(filters ? null : event.currentTarget)}
            >
              <SlidersHorizontal size={16} />
              Filters
              {[query.assigneeId, query.priority, query.blocked].filter(Boolean).length > 0 && (
                <span className="alloy-count">
                  {[query.assigneeId, query.priority, query.blocked].filter(Boolean).length}
                </span>
              )}
            </button>
            <button
              type="button"
              className="alloy-icon"
              aria-label="Kanban Board Options"
              aria-haspopup="menu"
              aria-expanded={!!boardMenu}
              onClick={event => setBoardMenu(boardMenu ? null : event.currentTarget)}
            >
              <DotsThree size={16} />
            </button>
            {state.data?.canWrite && (
              <button type="button" className="alloy-primary" onClick={() => open("new", "backlog")}>
                <Plus size={16} />
                Create Task
              </button>
            )}
          </span>
        </header>
        <div className="alloy-board-body">
          <div className="alloy-board-toolbar">
            <div className="alloy-board-search">
              <label htmlFor={searchId}>Search Tasks</label>
              <span className="alloy-compound-search">
                <MagnifyingGlass size={16} aria-hidden="true" />
                <input
                  id={searchId}
                  type="search"
                  placeholder="Search tasks…"
                  value={search}
                  maxLength={160}
                  onChange={event => setSearch(event.target.value)}
                />
              </span>
            </div>
            <div className="alloy-board-quick-filters" aria-label="Quick Filters">
              <ScopeLocksFilterChip
                active={lockedOnly}
                lockCount={lockCount}
                conflictCount={conflictCount}
                toggle={() => change("locked", lockedOnly ? undefined : "yes")}
              />
            </div>
            {activeFilters.length > 0 && (
              <div className="alloy-board-chips" aria-label="Active Filters">
                {activeFilters.map(filter => (
                  <button
                    key={filter.key}
                    type="button"
                    className="alloy-board-chip"
                    aria-label={`Remove Filter: ${filter.label}`}
                    onClick={() => change(filter.key, undefined)}
                  >
                    {filter.label}
                    <X size={12} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
          {packOpen && <ContextPackDialog hubId={communityId} close={() => setPackOpen(false)} />}
          <ActionPopover
            anchor={filters}
            title="Filter Tasks"
            width={330}
            close={() => setFilters(null)}
          >
            <div className="alloy-board-filters">
              <FilterChoice
                hub={communityId}
                kind="people"
                label="Assignee"
                value={query.assigneeId}
                change={value => change("assignee", value)}
              />
              <label>
                <span className="alloy-task-property-label">
                  <Flag size={18} />
                  Priority
                </span>
                <Select
                  value={query.priority || ""}
                  onChange={event => change("priority", event.target.value)}
                >
                  <option value="">All Priorities</option>
                  {["low", "medium", "high", "urgent"].map(value => (
                    <option key={value} value={value}>
                      {titleCase(value)}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                <span>Blocked Status</span>
                <Select
                  value={query.blocked || ""}
                  onChange={event => change("blocked", event.target.value)}
                >
                  <option value="">All Tasks</option>
                  <option value="yes">Blocked</option>
                  <option value="no">Not Blocked</option>
                </Select>
              </label>
            </div>
          </ActionPopover>
          <ActionPopover
            anchor={boardMenu}
            title="Kanban Board Options"
            menu
            close={() => setBoardMenu(null)}
          >
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                change("archived", query.archived === "true" ? undefined : "true");
                setBoardMenu(null);
              }}
            >
              <Archive size={18} />
              {query.archived === "true" ? "Show Current Tasks" : "Show Archived Tasks"}
            </button>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setBoardMenu(null);
                setPackOpen(true);
              }}
            >
              <FileText size={18} />
              Team Context Pack
            </button>
          </ActionPopover>
          <ErrorNotice error={error || state.error} retry={() => void state.refresh()} />
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
          {lastMove && (
            <div className="alloy-board-undo" role="status">
              <span>
                Moved <strong>{lastMove.task.title}</strong> to {titles[lastMove.to]}.
              </span>
              <button
                type="button"
                className="alloy-secondary"
                disabled={moving}
                onClick={() => {
                  const undo = lastMove;
                  setLastMove(null);
                  void move(undo.task, undo.from);
                }}
              >
                Undo
              </button>
              <button
                type="button"
                className="alloy-icon"
                aria-label="Dismiss move notice"
                onClick={() => setLastMove(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
          {state.loading && !state.data ? (
            <Loading page label="Opening Kanban Board…" />
          ) : (
            state.data && (
              <>
                <div className="alloy-board-status-switcher-wrap">
                  <div
                    className="alloy-board-status-switcher"
                    role="tablist"
                    aria-label="Task status columns"
                  >
                    {displayColumns.map(col => (
                      <button
                        key={col}
                        type="button"
                        role="tab"
                        aria-selected={mobileColumn === col}
                        className={mobileColumn === col ? "is-active" : undefined}
                        data-column={col}
                        onClick={() => setMobileColumn(col)}
                      >
                        <span className="alloy-column-dot" aria-hidden="true" />
                        <span>{titles[col]}</span>
                        <span className="alloy-count">{columnTotal(col)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="alloy-board-columns" aria-label="Kanban Board Columns">
                  {displayColumns.map(column => (
                    <section
                      className={`alloy-board-column${mobileColumn === column ? " is-mobile-active" : ""}`}
                      data-column={column}
                    aria-labelledby={`column-${column}`}
                    key={column}
                    onDragOver={event => {
                      if (
                        state.data?.canWrite &&
                        query.archived !== "true" &&
                        event.dataTransfer.types.includes("application/x-alloy-task")
                      ) {
                        event.preventDefault();
                        // Over the column's open space, the task would land at the end.
                        if (event.target === event.currentTarget || !(event.target as Element).closest(".alloy-task-card, .alloy-task-ghost"))
                          aim(column);
                      }
                    }}
                    onDragLeave={event => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                        setLanding(current => (current?.column === column ? undefined : current));
                    }}
                    onDrop={event => drop(event, column, landing?.column === column ? landing.beforeId : undefined)}
                  >
                    <header>
                      <h2 id={`column-${column}`}>
                        <span className="alloy-column-dot" />
                        {editingColumn === column ? (
                          <ColumnNameInput
                            title={titles[column]}
                            save={(value, refocus) => void rename(column, value, refocus)}
                            cancel={() => {
                              setEditingColumn(undefined);
                              focusRename(column);
                            }}
                          />
                        ) : canRename ? (
                          <button
                            type="button"
                            className="alloy-column-title"
                            tabIndex={-1}
                            title="Rename Column"
                            onClick={() => setEditingColumn(column)}
                          >
                            {titles[column]}
                          </button>
                        ) : (
                          <span className="alloy-column-title">{titles[column]}</span>
                        )}{" "}
                        <span className="alloy-count">{columnTotal(column)}</span>
                      </h2>
                      {canRename && editingColumn !== column && (
                        <button
                          type="button"
                          className="alloy-icon alloy-column-rename-trigger"
                          data-column-rename={column}
                          aria-label={`Rename ${titles[column]} Column`}
                          onClick={() => setEditingColumn(column)}
                        >
                          <PencilSimple size={14} />
                        </button>
                      )}
                      {state.data!.canWrite && query.archived !== "true" && (
                        <button
                          type="button"
                          className="alloy-icon"
                          aria-label={`Create Task in ${titles[column]}`}
                          onClick={() => open("new", column)}
                        >
                          <Plus size={16} />
                        </button>
                      )}
                    </header>
                    {columnErrors[column] && (
                      <p className="alloy-column-error" role="alert">
                        {columnErrors[column]}
                      </p>
                    )}
                    <div className="alloy-board-cards">
                      {rows(column).map((task, index) => (
                        <Fragment key={task.id}>
                        {dragging && landing?.column === column && landing.beforeId === task.id && landing.beforeId !== dragging.id && (
                          <div
                            className="alloy-task-ghost"
                            style={{ height: dragging.height }}
                            aria-hidden="true"
                            onDragOver={event => event.preventDefault()}
                            onDrop={event => drop(event, column, task.id)}
                          />
                        )}
                        <article
                          className={`alloy-task-card${grabbed === task.id ? " is-grabbed" : ""}${selectedTask === task.id ? " is-selected" : ""}`}
                          key={task.id}
                          draggable={state.data!.canWrite && !moving && query.archived !== "true"}
                          onDragStart={event => {
                            event.dataTransfer.setData("application/x-alloy-task", task.id);
                            event.dataTransfer.effectAllowed = "move";
                            setDragging({ id: task.id, height: event.currentTarget.offsetHeight });
                          }}
                          onDragEnd={endDrag}
                          onDragOver={event => {
                            if (event.dataTransfer.types.includes("application/x-alloy-task")) {
                              event.preventDefault();
                              aim(column, task.id);
                            }
                          }}
                          onDrop={event => drop(event, column, task.id)}
                        >
                          <div className="alloy-task-card-head">
                            <button
                              type="button"
                              className="alloy-task-open"
                              aria-pressed={selectedTask === task.id}
                              onClick={() => open(task.id)}
                            >
                              {column === "done" && (
                                <span className="alloy-task-completed" aria-label={titles.done}>
                                  <Check size={14} weight="bold" aria-hidden="true" />
                                </span>
                              )}
                              <span className="alloy-task-title">{task.title}</span>
                            </button>
                            {state.data!.canWrite && query.archived !== "true" && (
                              <div className="alloy-task-controls">
                                <button
                                  type="button"
                                  className="alloy-task-grip"
                                  data-task-grip={task.id}
                                  aria-label={`Move ${task.title}`}
                                  aria-pressed={grabbed === task.id}
                                  aria-keyshortcuts="Space ArrowLeft ArrowRight ArrowUp ArrowDown"
                                  onKeyDown={event => keyboard(event, task)}
                                  onClick={() => {
                                    setGrabbed(grabbed === task.id ? undefined : task.id);
                                    setAnnouncement(
                                      "Use Arrow Keys to Move the Task. Press Space to Finish."
                                    );
                                  }}
                                >
                                  <DotsSixVertical size={15} />
                                </button>
                                <TaskMoveMenu
                                  task={task}
                                  column={column}
                                  columns={displayColumns}
                                  titles={titles}
                                  moving={moving}
                                  previousId={rows(column)[index - 1]?.id}
                                  nextId={rows(column)[index + 1]?.id}
                                  move={(destination, before, after) =>
                                    move(task, destination, before, after)
                                  }
                                />
                              </div>
                            )}
                          </div>
                          {(task.labels.length > 0 ||
                            task.blocked ||
                            (task.buildGateStatus !== "none" && task.buildGateHref)) && (
                            <div className="alloy-task-labels">
                              {task.labels.slice(0, 2).map(label => (
                                <span key={label}>{label}</span>
                              ))}
                              {task.labels.length > 2 && (
                                <span
                                  className="alloy-task-more"
                                  data-tooltip={task.labels.slice(2).join(", ")}
                                  aria-label={`${task.labels.length - 2} more: ${task.labels.slice(2).join(", ")}`}
                                >
                                  +{task.labels.length - 2}
                                </span>
                              )}
                              {task.blocked && <span className="alloy-task-blocked">Blocked</span>}
                              {task.buildGateStatus !== "none" && task.buildGateHref && (
                                <Link
                                  className={`alloy-task-gate gate-${task.buildGateStatus}`}
                                  to={task.buildGateHref}
                                  draggable={false}
                                >
                                  <Cube size={13} aria-hidden="true" />
                                  {buildGateLabel[task.buildGateStatus]}
                                </Link>
                              )}
                            </div>
                          )}
                          <footer>
                            {column !== "done" && (
                              <span
                                className={`alloy-task-priority priority-${task.priority}`}
                                data-tooltip={`${titleCase(task.priority)} Priority`}
                                aria-label={`${titleCase(task.priority)} Priority`}
                              >
                                <span />
                              </span>
                            )}
                            {task.number && <span>ALLOY-{task.number}</span>}
                            {/* Read with defaults: during a deploy the board can briefly come from a server without file scopes. */}
                            {column !== "done" && (task.scopePaths?.length ?? 0) > 0 && (() => {
                              const count = task.scopePaths.length,
                                conflicts = task.scopeConflicts ?? [],
                                locked = lockingColumns.includes(column) && !task.archivedAt,
                                label = `${count} ${count === 1 ? "Path" : "Paths"} ${locked ? "Locked" : "in Scope"}`,
                                overlap = conflicts.length
                                  ? `Overlaps ${conflicts.map(conflictCard).join(", ")}`
                                  : "";
                              return (
                                <span
                                  className={`alloy-task-scope${overlap ? " has-conflict" : ""}`}
                                  data-tooltip={[task.scopePaths.join(", "), overlap]
                                    .filter(Boolean)
                                    .join(" · ")}
                                  aria-label={[label, overlap].filter(Boolean).join(". ")}
                                >
                                  {overlap ? (
                                    <WarningCircle size={14} weight="fill" />
                                  ) : (
                                    <LockSimple size={14} />
                                  )}
                                  {label}
                                </span>
                              );
                            })()}
                            {(() => {
                              const taskCapsules = capsulesByTaskId.get(task.id);
                              if (!taskCapsules?.length) return null;
                              const latest = taskCapsules[0];
                              const label = latest.agentLabel
                                ? `Capsule · ${latest.agentLabel}`
                                : `${taskCapsules.length} ${taskCapsules.length === 1 ? "Capsule" : "Capsules"}`;
                              return (
                                <span
                                  className="alloy-task-capsule-badge"
                                  data-tooltip={latest.summary}
                                  aria-label={`${taskCapsules.length} Session ${taskCapsules.length === 1 ? "Capsule" : "Capsules"}${latest.agentLabel ? ` from ${latest.agentLabel}` : ""}`}
                                >
                                  <Package size={13} aria-hidden="true" />
                                  {label}
                                </span>
                              );
                            })()}
                            {column !== "done" && task.checklist.total > 0 && (
                              <span>
                                <CheckSquare size={14} />
                                {task.checklist.done}/{task.checklist.total}
                              </span>
                            )}
                            {task.dueDate && (
                              <span className="alloy-task-due">
                                <CalendarBlank size={14} />
                                <time dateTime={task.dueDate}>{formatTaskDate(task.dueDate)}</time>
                              </span>
                            )}
                            <span className="alloy-task-assignees">
                              {(() => {
                                const people = task.assigneeIds.flatMap(id => {
                                  const person = state.data!.people.find(person => person.id === id);
                                  return person ? [person] : [];
                                });
                                const hidden = people.slice(2);
                                return [
                                  ...people.slice(0, 2).map(person => (
                                    <span
                                      key={person.id}
                                      data-tooltip={person.name}
                                      aria-label={person.name}
                                    >
                                      {initials(person.name)}
                                    </span>
                                  )),
                                  ...(hidden.length
                                    ? [
                                        <span
                                          key="more"
                                          data-tooltip={hidden.map(person => person.name).join(", ")}
                                          aria-label={`${hidden.length} more: ${hidden.map(person => person.name).join(", ")}`}
                                        >
                                          +{hidden.length}
                                        </span>
                                      ]
                                    : [])
                                ];
                              })()}
                            </span>
                          </footer>
                        </article>
                        </Fragment>
                      ))}
                      {dragging && landing?.column === column && !landing.beforeId && (
                        <div
                          className="alloy-task-ghost"
                          style={{ height: dragging.height }}
                          aria-hidden="true"
                          onDragOver={event => event.preventDefault()}
                          onDrop={event => drop(event, column)}
                        />
                      )}
                      {!rows(column).length && !(dragging && landing?.column === column) && (
                        <p className="alloy-board-empty">No Tasks</p>
                      )}
                      {state.data!.columns[column]?.next && (
                        <button
                          type="button"
                          className="alloy-secondary"
                          disabled={!!loadingMore || moving}
                          onClick={() => void more(column)}
                        >
                          {loadingMore === column ? "Loading…" : (
                            "Load More Tasks"
                          )}
                        </button>
                      )}
                    </div>
                  </section>
                ))}
                </div>
              </>
            )
          )}
        </div>
      </div>
      {selectedTask && (
        <TaskDialog
          key={`${communityId}:${selectedTask}`}
          hub={communityId}
          id={selectedTask}
          initialColumn={initialColumn}
          columns={displayColumns}
          titles={titles}
          people={state.data?.people || []}
          canCreate={!!state.data?.canWrite}
          close={close}
          onDirty={setDrawerDirty}
          switching={!!requestedTask}
          cancelSwitch={() => setRequestedTask(undefined)}
          confirmSwitch={() => {
            if (requestedTask) openTask(requestedTask.id, requestedTask.column);
          }}
          onCapsulePosted={() => void hubCapsules.refresh?.()}
          saved={async (id, beforeNavigate) => {
            await state.refresh();
            if (!isCurrent()) return;
            beforeNavigate?.();
            if (id) {
              const next = new URLSearchParams(params);
              next.set("task", id);
              next.delete("column");
              setParams(next, { replace: true });
            } else close();
          }}
        />
      )}
    </div>
  );
}
