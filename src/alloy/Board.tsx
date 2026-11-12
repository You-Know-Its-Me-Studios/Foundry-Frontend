import { TemplateControls, useUpgradeDraft } from "../components/MembershipTools";
import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useBeforeUnload, useBlocker, useLocation, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  Plus,
  DotsThree,
  DotsSixVertical,
  CalendarBlank,
  CheckSquare,
  X,
  Archive,
  ArrowUp,
  ArrowDown,
  MagnifyingGlass,
  SlidersHorizontal,
  Circle,
  Flag,
  UsersThree,
  Stack,
  Cube,
  ChatCircle,
  LinkSimple,
  ArrowUpRight,
  PencilSimple,
  Tag,
  WarningCircle,
  TextAlignLeft,
  TextT
} from "@phosphor-icons/react";
import { ServiceError } from "../domain/models";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useAlloy, useResource, useTaskScope, errorText } from "./state";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { ActionPopover } from "./ActionPopover";
import {
  boardApi,
  boardColumns,
  columnTitles,
  newTask,
  taskFields,
  type BoardColumn,
  type BoardColumnTitles,
  type BoardPage,
  type BoardOption,
  type TaskDetail,
  type TaskFields,
  type TaskSummary,
  type BoardPerson,
  type TaskSource
} from "./boardApi";
import { BlockLoader, InlineLoader } from "../components/loading/Loaders";
import "./workbench.css";

export function HubBoard({ communityId }: { communityId: string }) {
  const [params, setParams] = useSearchParams(),
    { messaging, home, routeContext } = useAlloy(),
    isCurrent = useTaskScope(communityId);
  const hubName =
    home?.communities.find(hub => hub.id === communityId)?.name ||
    (routeContext?.community?.id === communityId ? routeContext.community.name : undefined);
  const query = {
    q: params.get("q") || "",
    projectId: params.get("project") || undefined,
    assigneeId: params.get("assignee") || undefined,
    priority: params.get("priority") || undefined,
    blocked: params.get("blocked") || undefined,
    archived: params.get("archived") || "false"
  };
  const key = JSON.stringify(query),
    state = useResource(
      signal => boardApi.list(communityId, query, signal),
      `board:${communityId}:${key}`
    );
  const [error, setError] = useState(""),
    [moving, setMoving] = useState(false),
    [announcement, setAnnouncement] = useState(""),
    [grabbed, setGrabbed] = useState<string>(),
    [loadingMore, setLoadingMore] = useState<BoardColumn>();
  const moveLock = useRef(false),
    generation = useRef(0),
    currentKey = useRef(key);
  currentKey.current = key;
  const [filters, setFilters] = useState<HTMLButtonElement | null>(null),
    [boardMenu, setBoardMenu] = useState<HTMLButtonElement | null>(null);
  const [editingColumn, setEditingColumn] = useState<BoardColumn>(),
    [renamed, setRenamed] = useState<Partial<BoardColumnTitles>>({}),
    [columnErrors, setColumnErrors] = useState<Partial<BoardColumnTitles>>({});
  const [drawerDirty, setDrawerDirty] = useState(false),
    [requestedTask, setRequestedTask] = useState<{ id: string; column?: BoardColumn }>();
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width:899px)").matches
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width:899px)");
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
  const rows = (column: BoardColumn) => state.data?.columns[column]?.items || [];
  const focusRename = (column: BoardColumn) =>
    requestAnimationFrame(() =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-column-rename]"))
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
        await state.refresh();
      }
    } catch (cause) {
      if (isCurrent() && origin === currentKey.current) {
        if (epoch === generation.current) state.setData(snapshot, optimisticRevision);
        setError(`${errorText(cause)} The saved Kanban Board will be reloaded.`);
        await state.refresh();
      }
    } finally {
      moveLock.current = false;
      if (mounted.current) setMoving(false);
      if (isCurrent() && restoreGrip)
        requestAnimationFrame(() => {
          if (document.querySelector('[role="dialog"]')) return;
          Array.from(document.querySelectorAll<HTMLElement>("[data-task-grip]"))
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
  const count = boardColumns.reduce(
      (sum, column) => sum + (state.data?.columns[column]?.total || 0),
      0
    ),
    selectedTask = params.get("task"),
    initialColumn = boardColumns.includes(params.get("column") as BoardColumn)
      ? (params.get("column") as BoardColumn)
      : "backlog";
  return (
    <div className={`alloy-board${selectedTask ? " has-task-drawer" : ""}`}>
      <div className="alloy-board-working alloy-page" inert={!!selectedTask && narrow}>
        <header className="alloy-board-heading">
          <div>
            <h1>Kanban Board</h1>
            <p>
              {hubName && (
                <>
                  {hubName}
                  <span aria-hidden="true"> · </span>
                </>
              )}
              {state.data
                ? `${count} ${query.archived === "true" ? "Archived " : ""}${count === 1 ? "Task" : "Tasks"}`
                : "Hub Tasks"}
            </p>
          </div>
          {state.data?.canWrite && (
            <button type="button" className="alloy-primary" onClick={() => open("new", "backlog")}>
              <Plus size={18} />
              Create Task
            </button>
          )}
        </header>
        <div className="alloy-board-toolbar">
          <label className="alloy-compound-search">
            <MagnifyingGlass size={20} />
            <span className="sr-only">Search Tasks</span>
            <input
              type="search"
              placeholder="Search tasks…"
              value={query.q}
              maxLength={160}
              onChange={event => change("q", event.target.value)}
            />
          </label>
          <button
            type="button"
            className="alloy-secondary"
            aria-haspopup="dialog"
            aria-expanded={!!filters}
            onClick={event => setFilters(filters ? null : event.currentTarget)}
          >
            <SlidersHorizontal size={20} />
            Filters
            {[query.projectId, query.assigneeId, query.priority, query.blocked].filter(Boolean)
              .length > 0 && (
              <span className="alloy-count">
                {
                  [query.projectId, query.assigneeId, query.priority, query.blocked].filter(Boolean)
                    .length
                }
              </span>
            )}
          </button>
          <button
            type="button"
            className="alloy-secondary alloy-icon"
            aria-label="Kanban Board Options"
            aria-haspopup="menu"
            aria-expanded={!!boardMenu}
            onClick={event => setBoardMenu(boardMenu ? null : event.currentTarget)}
          >
            <DotsThree size={22} />
          </button>
        </div>
        <ActionPopover
          anchor={filters}
          title="Filter Tasks"
          width={330}
          close={() => setFilters(null)}
        >
          <div className="alloy-board-filters">
            <FilterChoice
              hub={communityId}
              kind="projects"
              label="Project"
              value={query.projectId}
              change={value => change("project", value)}
            />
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
              <select
                value={query.priority || ""}
                onChange={event => change("priority", event.target.value)}
              >
                <option value="">All Priorities</option>
                {["low", "medium", "high", "urgent"].map(value => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Blocked Status
              <select
                value={query.blocked || ""}
                onChange={event => change("blocked", event.target.value)}
              >
                <option value="">All Tasks</option>
                <option value="yes">Blocked</option>
                <option value="no">Not Blocked</option>
              </select>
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
        </ActionPopover>
        <ErrorNotice error={error || state.error} retry={() => void state.refresh()} />
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
        {state.loading && !state.data ? (
          <Loading page label="Opening Kanban Board…" />
        ) : (
          state.data && (
            <div className="alloy-board-columns" aria-label="Kanban Board Columns">
              {displayColumns.map(column => (
                <section
                  className="alloy-board-column"
                  data-column={column}
                  aria-labelledby={`column-${column}`}
                  key={column}
                  onDragOver={event => {
                    if (
                      state.data?.canWrite &&
                      query.archived !== "true" &&
                      event.dataTransfer.types.includes("application/x-alloy-task")
                    )
                      event.preventDefault();
                  }}
                  onDrop={event => drop(event, column)}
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
                      <span className="alloy-count">{state.data!.columns[column]?.total || 0}</span>
                    </h2>
                    {canRename && editingColumn !== column && (
                      <button
                        type="button"
                        className="alloy-icon alloy-column-rename-trigger"
                        data-column-rename={column}
                        aria-label={`Rename ${titles[column]} Column`}
                        onClick={() => setEditingColumn(column)}
                      >
                        <PencilSimple size={15} />
                      </button>
                    )}
                    {state.data!.canWrite && query.archived !== "true" && (
                      <button
                        type="button"
                        className="alloy-icon"
                        aria-label={`Create Task in ${titles[column]}`}
                        onClick={() => open("new", column)}
                      >
                        <Plus size={17} />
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
                      <article
                        className={`alloy-task-card${grabbed === task.id ? " is-grabbed" : ""}${selectedTask === task.id ? " is-selected" : ""}`}
                        key={task.id}
                        draggable={state.data!.canWrite && !moving && query.archived !== "true"}
                        onDragStart={event => {
                          event.dataTransfer.setData("application/x-alloy-task", task.id);
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={event => {
                          if (event.dataTransfer.types.includes("application/x-alloy-task"))
                            event.preventDefault();
                        }}
                        onDrop={event => drop(event, column, task.id)}
                      >
                        <button
                          type="button"
                          className="alloy-task-open"
                          aria-pressed={selectedTask === task.id}
                          onClick={() => open(task.id)}
                        >
                          {column === "done" && (
                            <span className="alloy-task-completed" aria-label={titles.done}>
                              ✓
                            </span>
                          )}
                          {task.title}
                        </button>
                        <div className="alloy-task-labels">
                          {task.labels.map(label => (
                            <span key={label}>{label}</span>
                          ))}
                          {task.blocked && <span className="alloy-task-blocked">Blocked</span>}
                        </div>
                        {column !== "done" && (
                          <div className="alloy-task-card-top">
                            <span className={`alloy-task-priority priority-${task.priority}`}>
                              <span />
                              {titleCase(task.priority)}
                            </span>
                            {task.checklist.total > 0 && (
                              <span>
                                <CheckSquare size={14} />
                                {task.checklist.done}/{task.checklist.total}
                              </span>
                            )}
                          </div>
                        )}
                        <footer>
                          {task.dueDate && (
                            <span className="alloy-task-due">
                              <CalendarBlank size={16} />
                              <time dateTime={task.dueDate}>{formatTaskDate(task.dueDate)}</time>
                            </span>
                          )}
                          <span className="alloy-task-assignees">
                            {task.assigneeIds.flatMap(id => {
                              const person = state.data!.people.find(person => person.id === id);
                              return person
                                ? [
                                    <span
                                      key={id}
                                      data-tooltip={person.name}
                                      aria-label={person.name}
                                    >
                                      {initials(person.name)}
                                    </span>
                                  ]
                                : [];
                            })}
                          </span>
                        </footer>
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
                      </article>
                    ))}
                    {!rows(column).length && <p className="alloy-board-empty">No Tasks</p>}
                    {state.data!.columns[column]?.next && (
                      <button
                        type="button"
                        className="alloy-secondary"
                        disabled={!!loadingMore || moving}
                        onClick={() => void more(column)}
                      >
                        {loadingMore === column ? (
                          <InlineLoader label="Loading…" />
                        ) : (
                          "Load More Tasks"
                        )}
                      </button>
                    )}
                  </div>
                </section>
              ))}
            </div>
          )
        )}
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
const titleCase = (value: string) =>
  value.replace(/(^|[- ])\w/g, part => part.replace("-", " ").toUpperCase());
const formatTaskDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(value.length === 10 ? `${value}T00:00:00Z` : value));
const initials = (value: string) =>
  value
    .split(/\s+/)
    .slice(0, 2)
    .map(part => Array.from(part)[0] || "")
    .join("");

function Options({
  hub,
  kind,
  roomId,
  select
}: {
  hub: string;
  kind: "people" | "projects" | "rooms" | "message" | "anchor" | "artifact";
  roomId?: string;
  select: (item: BoardOption) => void;
}) {
  const [q, setQ] = useState(""),
    [after, setAfter] = useState<string>(),
    [history, setHistory] = useState<(string | undefined)[]>([]);
  const state = useResource(
    signal => boardApi.options(hub, kind, q, after, roomId, signal),
    `board-options:${hub}:${kind}:${roomId || ""}:${q}:${after || ""}`
  );
  return (
    <div className="alloy-board-options">
      <input
        autoFocus
        type="search"
        value={q}
        maxLength={160}
        placeholder="Search"
        aria-label={`Search ${titleCase(kind)}`}
        onChange={event => {
          setQ(event.target.value);
          setAfter(undefined);
          setHistory([]);
        }}
      />
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading && !state.data ? (
        <BlockLoader label="Loading Tasks…" />
      ) : state.data?.items.length ? (
        <ul>
          {state.data.items.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => select(item)}>
                {item.name || item.title || "Source"}
              </button>
            </li>
          ))}
        </ul>
      ) : state.data ? (
        <p>No Matches</p>
      ) : null}
      <div className="alloy-actions">
        <button
          type="button"
          className="alloy-secondary"
          disabled={!history.length}
          onClick={() => {
            setAfter(history.at(-1));
            setHistory(history.slice(0, -1));
          }}
        >
          Previous
        </button>
        <button
          type="button"
          className="alloy-secondary"
          disabled={!state.data?.next}
          onClick={() => {
            setHistory([...history, after]);
            setAfter(state.data!.next);
          }}
        >
          Next
        </button>
      </div>
    </div>
  );
}
function ColumnNameInput({
  title,
  save,
  cancel
}: {
  title: string;
  save: (value: string, refocus: boolean) => void;
  cancel: () => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    finished = useRef(false),
    [value, setValue] = useState(title);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const finish = (commit: boolean, refocus: boolean) => {
    if (finished.current) return;
    finished.current = true;
    if (commit) save(value, refocus);
    else cancel();
  };
  return (
    <input
      ref={input}
      className="alloy-column-rename"
      aria-label="Column Name"
      value={value}
      maxLength={40}
      onChange={event => setValue(event.target.value)}
      onBlur={() => finish(true, false)}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") {
          event.preventDefault();
          finish(true, true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finish(false, true);
        }
      }}
    />
  );
}
function TaskMoveMenu({
  task,
  column,
  columns,
  titles,
  moving,
  previousId,
  nextId,
  move
}: {
  task: TaskSummary;
  column: BoardColumn;
  columns: readonly BoardColumn[];
  titles: BoardColumnTitles;
  moving: boolean;
  previousId?: string;
  nextId?: string;
  move: (column: BoardColumn, beforeId?: string, afterId?: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false),
    trigger = useRef<HTMLButtonElement>(null);
  const perform = async (destination: BoardColumn, beforeId?: string, afterId?: string) => {
    await move(destination, beforeId, afterId);
    setOpen(false);
  };
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="alloy-icon alloy-task-move-trigger"
        aria-label={`Move Options for ${task.title}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <DotsThree size={17} />
      </button>
      {open && (
        <ActionPopover
          anchor={trigger.current}
          title="Move Task"
          width={230}
          className="alloy-task-move-popover"
          close={() => setOpen(false)}
        >
          <label>
            Move to Column
            <select
              value={column}
              disabled={moving}
              onChange={event => void perform(event.target.value as BoardColumn)}
            >
              {columns.map(value => (
                <option key={value} value={value}>
                  {titles[value]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="alloy-secondary"
            disabled={moving || !previousId}
            onClick={() => void perform(column, previousId)}
          >
            <ArrowUp size={14} />
            Move Earlier
          </button>
          <button
            type="button"
            className="alloy-secondary"
            disabled={moving || !nextId}
            onClick={() => void perform(column, undefined, nextId)}
          >
            <ArrowDown size={14} />
            Move Later
          </button>
        </ActionPopover>
      )}
    </>
  );
}
function FilterChoice({
  hub,
  kind,
  label,
  value,
  change
}: {
  hub: string;
  kind: "people" | "projects";
  label: string;
  value?: string;
  change: (id?: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  const { messaging } = useAlloy();
  useEffect(
    () =>
      messaging.onEvent(event => {
        if (
          /^(access|membership)\./.test(event.type) ||
          event.type === "sources.changed" ||
          event.type === "conversation.revoked"
        ) {
          setOpen(false);
          setName("");
        }
      }),
    [messaging]
  );
  const optionsId = useId();
  return (
    <div className="alloy-board-filter-choice">
      <button
        type="button"
        className="alloy-secondary"
        aria-controls={optionsId}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {value
          ? name || `${label} Selected`
          : `All ${label === "Assignee" ? "Assignees" : "Projects"}`}
      </button>
      {open && (
        <div id={optionsId} className="alloy-board-filter-options">
          <button
            type="button"
            className="alloy-secondary"
            onClick={() => {
              change();
              setName("");
              setOpen(false);
            }}
          >
            Clear Filter
          </button>
          <Options
            hub={hub}
            kind={kind}
            select={item => {
              change(item.id);
              setName(item.name || "");
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
function TaskDialog({
  hub,
  id,
  initialColumn,
  columns,
  titles,
  people,
  canCreate,
  close,
  saved,
  onDirty,
  switching,
  cancelSwitch,
  confirmSwitch
}: {
  hub: string;
  id: string;
  initialColumn: BoardColumn;
  columns: readonly BoardColumn[];
  titles: BoardColumnTitles;
  people: BoardPerson[];
  canCreate: boolean;
  close: () => void;
  saved: (id?: string, beforeNavigate?: () => void) => Promise<void>;
  onDirty: (dirty: boolean) => void;
  switching: boolean;
  cancelSwitch: () => void;
  confirmSwitch: () => void;
}) {
  const creating = id === "new",
    { messaging } = useAlloy(),
    isCurrent = useTaskScope(`${hub}:${id}`),
    [clientId] = useState(() => crypto.randomUUID());
  const resource = useResource(
    signal => (creating ? Promise.resolve(undefined) : boardApi.detail(hub, id, signal)),
    `board-task:${hub}:${id}`
  );
  const [labelsText, setLabelsText] = useState(""),
    [data, setData] = useState<TaskFields>(newTask),
    [baseline, setBaseline] = useState<TaskFields>(newTask),
    [revision, setRevision] = useState(0),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [confirm, setConfirm] = useState<"delete" | "reload">(),
    [picker, setPicker] = useState<"people" | "projects" | "sources">(),
    [projectName, setProjectName] = useState(""),
    [extraPeople, setExtraPeople] = useState<BoardPerson[]>([]),
    [sourceLabels, setSourceLabels] = useState<TaskSource[]>([]);
  const installed = useRef(false),
    form = useRef<HTMLFormElement>(null),
    locked = useRef(false),
    originalProject = useRef<string | null>(null),
    permitExit = useRef(false);
  const location = useLocation();
  useEffect(() => {
    permitExit.current = false;
  }, [location.key]);
  const drawer = useRef<HTMLElement>(null),
    headingId = useId();
  const [taskMenu, setTaskMenu] = useState<HTMLButtonElement | null>(null),
    [column, setColumn] = useState<BoardColumn>(initialColumn),
    fieldId = useId();
  useEffect(() => {
    setColumn(initialColumn);
  }, [initialColumn]);
  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    drawer.current?.focus({ preventScroll: true });
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const install = (task: TaskDetail) => {
    const next = taskFields(task);
    originalProject.current = task.projectId;
    setData(next);
    setBaseline(next);
    setRevision(task.revision);
    setProjectName(task.project?.name || "");
    setLabelsText(task.labels.join(", "));
    setSourceLabels([]);
    setError("");
    setFieldErrors({});
  };
  useEffect(() => {
    if (resource.data && !installed.current) {
      installed.current = true;
      install(resource.data);
    }
  }, [resource.data]);
  useEffect(() => {
    if (resource.data && originalProject.current && !resource.data.projectId) {
      const hidden = originalProject.current;
      originalProject.current = null;
      setData(previous =>
        previous.projectId === hidden ? { ...previous, projectId: null } : previous
      );
      setBaseline(previous => ({ ...previous, projectId: null }));
      setProjectName("");
    }
  }, [resource.data]);
  useEffect(() => {
    if (resource.data?.project?.id === data.projectId)
      setProjectName(resource.data?.project?.name || "");
  }, [resource.data?.project, data.projectId]);
  useEffect(
    () =>
      messaging.onEvent(event => {
        if (
          /^(access|membership)\./.test(event.type) ||
          event.type === "sources.changed" ||
          event.type === "conversation.revoked"
        ) {
          setPicker(undefined);
          setSourceLabels([]);
          setExtraPeople([]);
          setProjectName("");
        }
      }),
    [messaging, hub, id, creating, resource.refresh, resource.invalidate, resource.data?.sources]
  );
  useUpgradeDraft(
    `alloy-task:${hub}:${id}:${revision}`,
    data,
    value => setData(value),
    creating || !!resource.data
  );
  const dirty = JSON.stringify(data) !== JSON.stringify(baseline),
    writable = creating ? canCreate : !!resource.data?.canWrite;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (permitExit.current || (!dirty && !pending)) return false;
    const current = new URLSearchParams(currentLocation.search),
      next = new URLSearchParams(nextLocation.search);
    return (
      currentLocation.pathname !== nextLocation.pathname ||
      current.get("task") !== next.get("task") ||
      current.get("view") !== next.get("view")
    );
  });
  const blockerState = blocker.state;
  const resetBlocker = blocker.reset;
  useEffect(() => {
    if (blockerState === "blocked" && !dirty && !pending) resetBlocker?.();
  }, [blockerState, resetBlocker, dirty, pending]);
  useBeforeUnload(event => {
    if (dirty || pending) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  useEffect(() => {
    onDirty(dirty || pending);
  }, [dirty, pending, onDirty]);
  const update = <K extends keyof TaskFields>(name: K, value: TaskFields[K]) => {
    setData(previous => ({ ...previous, [name]: value }));
    setFieldErrors(previous => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };
  const taskPeople = [
    ...new Map(
      [...people, ...(resource.data?.people || []), ...extraPeople].map(person => [
        person.id,
        person
      ])
    ).values()
  ];
  const linkLabels = [
    ...new Map(
      [...sourceLabels, ...(resource.data?.sources || [])].map(source => [
        `${source.kind}:${source.id}`,
        source
      ])
    ).values()
  ];
  async function submit() {
    if (locked.current || !writable) return;
    locked.current = true;
    setPending(true);
    setError("");
    setFieldErrors({});
    try {
      const patch = Object.fromEntries(
        Object.entries(data).filter(
          ([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(baseline[key as keyof TaskFields])
        )
      ) as Partial<TaskFields>;
      const task = creating
        ? await boardApi.create(hub, clientId, column, data)
        : await boardApi.save(hub, id, revision, patch);
      if (!isCurrent()) return;
      install(task);
      await saved(task.id, () => {
        permitExit.current = true;
      });
    } catch (cause) {
      if (isCurrent()) {
        setError(errorText(cause));
        const fields =
          cause instanceof ServiceError
            ? Object.fromEntries(
                Object.entries(cause.fields).map(([key, value]) => [
                  key.replace(/^data\./, ""),
                  value
                ])
              )
            : {};
        setFieldErrors(fields);
        const first = Object.keys(fields)[0];
        if (first)
          requestAnimationFrame(() =>
            form.current
              ?.querySelector<HTMLElement>(`[data-task-field="${first.replace(/[^a-zA-Z]/g, "")}"]`)
              ?.focus()
          );
      }
    } finally {
      locked.current = false;
      if (mounted.current) setPending(false);
    }
  }
  async function lifecycle(action: "archive" | "restore" | "delete") {
    if (!resource.data || locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      await boardApi.lifecycle(hub, resource.data, action);
      if (isCurrent())
        await saved(undefined, () => {
          permitExit.current = true;
        });
    } catch (cause) {
      if (isCurrent()) setError(errorText(cause));
    } finally {
      locked.current = false;
      if (mounted.current) setPending(false);
    }
  }
  const requestClose = () => {
    if (pending) return;
    if (dirty) {
      setConfirm("reload");
      return;
    }
    close();
  };
  const canManageTask = !creating && !!resource.data?.canManage;
  return (
    <aside
      ref={drawer}
      className="alloy-task-drawer"
      tabIndex={-1}
      aria-labelledby={headingId}
      onKeyDown={event => {
        if (shouldDismissOnEscape(event.nativeEvent, event.currentTarget)) {
          event.preventDefault();
          requestClose();
        }
      }}
    >
      <header className="alloy-task-drawer-header">
        <h2 id={headingId}>{creating ? "Create Task" : "Task Details"}</h2>
        {canManageTask && (
          <button
            type="button"
            className="alloy-icon"
            aria-label="Task Actions"
            aria-haspopup="menu"
            aria-expanded={!!taskMenu}
            onClick={event => setTaskMenu(taskMenu ? null : event.currentTarget)}
          >
            <DotsThree size={21} />
          </button>
        )}
        <button
          type="button"
          className="alloy-icon"
          aria-label="Close Task Details"
          disabled={pending}
          onClick={requestClose}
        >
          <X size={20} />
        </button>
      </header>
      {canManageTask && resource.data && (
        <ActionPopover anchor={taskMenu} title="Task Actions" menu close={() => setTaskMenu(null)}>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={pending || dirty}
            onClick={() => {
              setTaskMenu(null);
              void lifecycle(resource.data?.archivedAt ? "restore" : "archive");
            }}
          >
            {resource.data.archivedAt ? "Restore Task" : "Archive Task"}
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="alloy-danger"
            disabled={pending || dirty}
            onClick={() => {
              setTaskMenu(null);
              setConfirm("delete");
            }}
          >
            Delete Task
          </button>
        </ActionPopover>
      )}
      <div className="alloy-task-detail">
        <ErrorNotice error={error || resource.error} retry={() => void resource.refresh()} />
        {!creating && resource.loading && !resource.data ? (
          <Loading label="Opening Task…" />
        ) : !creating && !resource.data ? (
          <p className="alloy-task-unavailable">This Task Is Unavailable.</p>
        ) : (
          <form
            ref={form}
            onSubmit={event => {
              event.preventDefault();
              void submit();
            }}
          >
            <fieldset className="alloy-task-form-body" disabled={pending || !writable}>
              <div className="alloy-task-section">
                <label className="alloy-task-field">
                  <span className="alloy-task-field-label">
                    <TextT size={16} />
                    Task Title
                  </span>
                  <input
                    type="text"
                    className="alloy-task-title-input"
                    data-task-field="title"
                    value={data.title}
                    maxLength={160}
                    required
                    onChange={event => update("title", event.target.value)}
                    aria-invalid={!!fieldErrors.title}
                  />
                  {fieldErrors.title && (
                    <small className="alloy-task-error">{fieldErrors.title}</small>
                  )}
                </label>
                <label className="alloy-task-field">
                  <span className="alloy-task-field-label">
                    <TextAlignLeft size={16} />
                    Description
                  </span>
                  <textarea
                    className="alloy-task-description-input"
                    data-task-field="description"
                    rows={6}
                    value={data.description}
                    maxLength={12000}
                    onChange={event => update("description", event.target.value)}
                    aria-invalid={!!fieldErrors.description}
                  />
                  {fieldErrors.description && (
                    <small className="alloy-task-error">{fieldErrors.description}</small>
                  )}
                </label>
              </div>
              <div className="alloy-task-section">
                {creating ? (
                  <label className="alloy-task-field">
                    <span className="alloy-task-field-label">
                      <Circle size={16} />
                      Status
                    </span>
                    <select
                      data-task-field="column"
                      value={column}
                      onChange={event => setColumn(event.target.value as BoardColumn)}
                    >
                      {columns.map(value => (
                        <option key={value} value={value}>
                          {titles[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  resource.data && (
                    <div className="alloy-task-field">
                      <span className="alloy-task-field-label">
                        <Circle size={16} />
                        Status
                      </span>
                      <span className={`alloy-task-column-value column-${resource.data.column}`}>
                        {titles[resource.data.column]}
                      </span>
                    </div>
                  )
                )}
                <div className="alloy-task-field-row">
                  <label className="alloy-task-field">
                    <span className="alloy-task-field-label">
                      <Flag size={16} />
                      Priority
                    </span>
                    <select
                      data-task-field="priority"
                      value={data.priority}
                      onChange={event =>
                        update("priority", event.target.value as TaskFields["priority"])
                      }
                    >
                      {["low", "medium", "high", "urgent"].map(value => (
                        <option key={value} value={value}>
                          {titleCase(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="alloy-task-field">
                    <span className="alloy-task-field-label">
                      <CalendarBlank size={16} />
                      Due Date
                    </span>
                    <input
                      type="date"
                      data-task-field="dueDate"
                      value={data.dueDate || ""}
                      onChange={event => update("dueDate", event.target.value || null)}
                      aria-invalid={!!fieldErrors.dueDate}
                    />
                    {fieldErrors.dueDate && (
                      <small className="alloy-task-error">{fieldErrors.dueDate}</small>
                    )}
                  </label>
                </div>
              </div>
              <div className="alloy-task-section">
                <div
                  className="alloy-task-field"
                  role="group"
                  aria-labelledby={`${fieldId}-assignees`}
                >
                  <span className="alloy-task-field-label" id={`${fieldId}-assignees`}>
                    <UsersThree size={16} />
                    Assignees
                  </span>
                  {data.assigneeIds.length ? (
                    <ul className="alloy-task-chip-list">
                      {data.assigneeIds.map(id => {
                        const person = taskPeople.find(person => person.id === id);
                        return (
                          <li key={id} className="alloy-task-chip">
                            {person && <Avatar person={person} small />}
                            <span>{person?.name || "Former Assignee"}</span>
                            <button
                              type="button"
                              className="alloy-icon"
                              aria-label={`Remove ${person?.name || "Assignee"}`}
                              onClick={() =>
                                update(
                                  "assigneeIds",
                                  data.assigneeIds.filter(value => value !== id)
                                )
                              }
                            >
                              <X size={14} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="alloy-task-empty">No Assignees</p>
                  )}
                  <button
                    type="button"
                    className="alloy-secondary alloy-task-add"
                    aria-expanded={picker === "people"}
                    data-task-field="assigneeIds"
                    onClick={() => setPicker(picker === "people" ? undefined : "people")}
                  >
                    <Plus size={16} />
                    Choose Assignees
                  </button>
                  {fieldErrors.assigneeIds && (
                    <small className="alloy-task-error">{fieldErrors.assigneeIds}</small>
                  )}
                  {picker === "people" && (
                    <Options
                      hub={hub}
                      kind="people"
                      select={person => {
                        setExtraPeople(previous => [
                          ...previous,
                          { id: person.id, name: person.name || "Member" }
                        ]);
                        update("assigneeIds", [...new Set([...data.assigneeIds, person.id])]);
                      }}
                    />
                  )}
                </div>
                <div
                  className="alloy-task-field"
                  role="group"
                  aria-labelledby={`${fieldId}-project`}
                >
                  <span className="alloy-task-field-label" id={`${fieldId}-project`}>
                    <Stack size={16} />
                    Project<small className="alloy-task-optional">Optional</small>
                  </span>
                  {data.projectId ? (
                    <ul className="alloy-task-chip-list">
                      <li className="alloy-task-chip">
                        <span>{projectName || "Selected Project"}</span>
                        <button
                          type="button"
                          className="alloy-icon"
                          aria-label="Remove Project"
                          onClick={() => {
                            update("projectId", null);
                            setProjectName("");
                          }}
                        >
                          <X size={14} />
                        </button>
                      </li>
                    </ul>
                  ) : (
                    <p className="alloy-task-empty">No Project</p>
                  )}
                  <button
                    type="button"
                    className="alloy-secondary alloy-task-add"
                    aria-expanded={picker === "projects"}
                    data-task-field="projectId"
                    onClick={() => setPicker(picker === "projects" ? undefined : "projects")}
                  >
                    <Plus size={16} />
                    {data.projectId ? "Change Project" : "Choose Project"}
                  </button>
                  {fieldErrors.projectId && (
                    <small className="alloy-task-error">{fieldErrors.projectId}</small>
                  )}
                  {picker === "projects" && (
                    <Options
                      hub={hub}
                      kind="projects"
                      select={project => {
                        update("projectId", project.id);
                        setProjectName(project.name || "");
                        setPicker(undefined);
                      }}
                    />
                  )}
                </div>
              </div>
              <div className="alloy-task-section">
                <label className="alloy-task-field">
                  <span className="alloy-task-field-label">
                    <Tag size={16} />
                    Labels
                  </span>
                  <input
                    type="text"
                    data-task-field="labels"
                    placeholder="Separate Labels With Commas"
                    value={labelsText}
                    onChange={event => {
                      setLabelsText(event.target.value);
                      update(
                        "labels",
                        event.target.value
                          .split(",")
                          .map(value => value.trim())
                          .filter(Boolean)
                      );
                    }}
                    aria-invalid={!!fieldErrors.labels}
                  />
                  {fieldErrors.labels && (
                    <small className="alloy-task-error">{fieldErrors.labels}</small>
                  )}
                </label>
                <label className="alloy-task-check">
                  <input
                    type="checkbox"
                    data-task-field="blocked"
                    checked={data.blocked}
                    onChange={event => update("blocked", event.target.checked)}
                  />
                  Blocked
                </label>
                {data.blocked && (
                  <label className="alloy-task-field">
                    <span className="alloy-task-field-label">
                      <WarningCircle size={16} />
                      Blocker Reason
                    </span>
                    <textarea
                      className="alloy-task-reason-input"
                      data-task-field="blockedReason"
                      value={data.blockedReason}
                      rows={3}
                      maxLength={2000}
                      required
                      onChange={event => update("blockedReason", event.target.value)}
                      aria-invalid={!!fieldErrors.blockedReason}
                    />
                    {fieldErrors.blockedReason && (
                      <small className="alloy-task-error">{fieldErrors.blockedReason}</small>
                    )}
                  </label>
                )}
              </div>
              <div className="alloy-task-section">
                <details className="alloy-task-checklist">
                  <summary>
                    <CheckSquare size={18} />
                    Checklist
                    <span className="alloy-count">
                      {data.checklist.filter(item => item.done).length}/{data.checklist.length}
                    </span>
                  </summary>
                  {data.checklist.map((item, index) => (
                    <div key={item.id}>
                      <input
                        type="checkbox"
                        aria-label={`Complete ${item.text || `Checklist Item ${index + 1}`}`}
                        checked={item.done}
                        onChange={event =>
                          update(
                            "checklist",
                            data.checklist.map(row =>
                              row.id === item.id ? { ...row, done: event.target.checked } : row
                            )
                          )
                        }
                      />
                      <input
                        value={item.text}
                        required
                        maxLength={500}
                        aria-label={`Checklist Item ${index + 1}`}
                        onChange={event =>
                          update(
                            "checklist",
                            data.checklist.map(row =>
                              row.id === item.id ? { ...row, text: event.target.value } : row
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        className="alloy-icon"
                        aria-label={`Remove Checklist Item ${index + 1}`}
                        onClick={() =>
                          update(
                            "checklist",
                            data.checklist.filter(row => row.id !== item.id)
                          )
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="alloy-secondary"
                    data-task-field="checklist"
                    onClick={() =>
                      update("checklist", [
                        ...data.checklist,
                        { id: crypto.randomUUID(), text: "", done: false }
                      ])
                    }
                  >
                    <Plus size={15} />
                    Add Checklist Item
                  </button>
                  {fieldErrors.checklist && (
                    <small className="alloy-task-error">{fieldErrors.checklist}</small>
                  )}
                </details>
                <details className="alloy-task-sources" open>
                  <summary>
                    <LinkSimple size={18} />
                    Linked Sources
                    {data.sources.length > 0 && (
                      <span className="alloy-count">{data.sources.length}</span>
                    )}
                  </summary>
                  {data.sources.map(ref => {
                    const source = linkLabels.find(
                      source => source.kind === ref.kind && source.id === ref.id
                    );
                    return (
                      <div key={`${ref.kind}:${ref.id}`}>
                        {source?.href ? (
                          <Link to={source.href}>
                            {source.kind === "artifact" ? (
                              <Cube size={24} />
                            ) : source.kind === "message" ? (
                              <ChatCircle size={24} />
                            ) : (
                              <LinkSimple size={24} />
                            )}
                            <span>
                              {source.title || titleCase(source.kind)}
                              <small>
                                {source.kind === "artifact"
                                  ? "Workbench"
                                  : source.kind === "message"
                                    ? "Room Message"
                                    : "Room Anchor"}
                              </small>
                            </span>
                            <ArrowUpRight size={18} />
                          </Link>
                        ) : (
                          <span className="alloy-muted">Unavailable Source</span>
                        )}
                        <button
                          type="button"
                          className="alloy-icon"
                          aria-label={`Remove ${source?.title || "Unavailable Source"}`}
                          onClick={() =>
                            update(
                              "sources",
                              data.sources.filter(
                                value => value.kind !== ref.kind || value.id !== ref.id
                              )
                            )
                          }
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    className="alloy-secondary"
                    data-task-field="sources"
                    onClick={() => setPicker(picker === "sources" ? undefined : "sources")}
                  >
                    Link a Source
                  </button>
                  {picker === "sources" && (
                    <SourcePicker
                      hub={hub}
                      add={source => {
                        update("sources", [
                          ...new Map(
                            [...data.sources, { kind: source.kind, id: source.id }].map(ref => [
                              `${ref.kind}:${ref.id}`,
                              ref
                            ])
                          ).values()
                        ]);
                        setSourceLabels(previous => [...previous, source]);
                      }}
                    />
                  )}
                  {fieldErrors.sources && (
                    <small className="alloy-task-error">{fieldErrors.sources}</small>
                  )}
                </details>
                {writable && (
                  <details className="alloy-task-more">
                    <summary>
                      <DotsThree size={18} />
                      More Options
                    </summary>
                    <TemplateControls
                      content={{
                        kind: "task",
                        task: {
                          title: data.title,
                          description: data.description,
                          priority: data.priority,
                          labels: data.labels,
                          checklist: data.checklist.map(item => item.text)
                        }
                      }}
                      apply={content => {
                        if (content.kind === "task") {
                          setData({
                            ...data,
                            ...content.task,
                            checklist: content.task.checklist.map(text => ({
                              id: crypto.randomUUID(),
                              text,
                              done: false
                            }))
                          });
                          setLabelsText(content.task.labels.join(", "));
                        }
                      }}
                    />
                  </details>
                )}
              </div>
            </fieldset>
            {!creating && resource.data && resource.data.revision !== revision && (
              <p className="alloy-task-conflict">
                This task changed elsewhere. Your edits are still here.{" "}
                <button type="button" onClick={() => setConfirm("reload")}>
                  Reload Latest
                </button>
              </p>
            )}
            <footer className="alloy-task-detail-actions">
              <button
                type="button"
                className="alloy-secondary"
                disabled={pending}
                onClick={requestClose}
              >
                Close
              </button>
              {writable && (
                <button className="alloy-primary" disabled={pending || !data.title.trim()}>
                  {pending ? (
                    <InlineLoader label="Saving…" />
                  ) : creating ? (
                    "Create Task"
                  ) : (
                    "Save Changes"
                  )}
                </button>
              )}
            </footer>
          </form>
        )}
        {confirm && (
          <div className="alloy-task-confirm" role="alert">
            <p>
              {confirm === "delete"
                ? "Delete This Task? It Will Be Removed From the Kanban Board and Briefing."
                : "Your Unsaved Edits Will Be Discarded."}
            </p>
            <button type="button" className="alloy-secondary" onClick={() => setConfirm(undefined)}>
              Keep Editing
            </button>
            <button
              type="button"
              className={confirm === "delete" ? "alloy-danger" : "alloy-primary"}
              disabled={pending}
              onClick={() => {
                if (confirm === "delete") void lifecycle("delete");
                else if (resource.data && resource.data.revision !== revision) {
                  install(resource.data);
                  setConfirm(undefined);
                } else {
                  permitExit.current = true;
                  close();
                }
              }}
            >
              {confirm === "delete"
                ? "Delete Task"
                : resource.data && resource.data.revision !== revision
                  ? "Reload Latest"
                  : "Discard and Close"}
            </button>
          </div>
        )}
        {switching && (
          <div className="alloy-task-confirm" role="alert">
            <p>Discard your unsaved edits before opening another task?</p>
            <button type="button" className="alloy-secondary" onClick={cancelSwitch}>
              Keep Editing
            </button>
            <button
              type="button"
              className="alloy-primary"
              disabled={pending}
              onClick={() => {
                permitExit.current = true;
                confirmSwitch();
              }}
            >
              Discard and Open Task
            </button>
          </div>
        )}
        {blocker.state === "blocked" && (
          <div className="alloy-task-confirm" role="alert">
            <p>
              {pending
                ? "Your task is saving. Wait for it to finish before leaving."
                : "Discard your unsaved task edits and leave this view?"}
            </p>
            <button type="button" className="alloy-secondary" onClick={() => blocker.reset()}>
              Keep Editing
            </button>
            <button
              type="button"
              className="alloy-primary"
              disabled={pending}
              onClick={() => blocker.proceed()}
            >
              Discard and Leave
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
function SourcePicker({ hub, add }: { hub: string; add: (source: TaskSource) => void }) {
  const [room, setRoom] = useState<BoardOption>(),
    [kind, setKind] = useState<TaskSource["kind"]>("message");
  return (
    <div className="alloy-task-source-picker">
      <label>
        Source Type
        <select value={kind} onChange={event => setKind(event.target.value as TaskSource["kind"])}>
          <option value="message">Room Message</option>
          <option value="anchor">Anchor</option>
          <option value="artifact">Workbench Contribution</option>
        </select>
      </label>
      {room ? (
        <>
          <button type="button" className="alloy-secondary" onClick={() => setRoom(undefined)}>
            Room: {room.name} · Change
          </button>
          <Options
            key={`${room.id}:${kind}`}
            hub={hub}
            kind={kind}
            roomId={room.id}
            select={item => add({ kind, id: item.id, title: item.title, href: item.href })}
          />
        </>
      ) : (
        <Options hub={hub} kind="rooms" select={setRoom} />
      )}
    </div>
  );
}
