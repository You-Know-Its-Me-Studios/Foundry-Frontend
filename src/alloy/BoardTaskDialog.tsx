import { useUpgradeDraft } from "../components/UsageWarnings";
import { useEffect, useId, useRef, useState } from "react";
import { useBeforeUnload, useBlocker, useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  Plus,
  DotsThree,
  CalendarBlank,
  CheckSquare,
  X,
  Circle,
  Flag,
  UsersThree,
  Cube,
  ChatCircle,
  LinkSimple,
  ArrowUpRight,
  Tag,
  WarningCircle,
  TextAlignLeft,
  TextT,
  LockSimple,
  Package,
  Terminal
} from "@/components/icons";
import { ServiceError } from "../domain/models";
import { usePerson } from "../app/state";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { useAlloy, useResource, useTaskScope, errorText } from "./state";
import { Avatar, ErrorNotice, Loading, Select } from "./ui";
import { ActionPopover } from "./ActionPopover";
import {
  boardApi,
  buildGateLabel,
  conflictCard,
  newTask,
  taskFields,
  type BoardColumn,
  type BoardColumnTitles,
  type ScopeConflict,
  type TaskDetail,
  type TaskFields,
  type BoardPerson,
  type TaskSource
} from "./boardApi";
import { hiveApi } from "./hiveApi";
import "./workbench.css";

import { titleCase, Options, SourcePicker } from "./BoardControls";
import { CardPromptDialog, SessionCapsuleCard, SessionCapsuleDialog } from "./Hive";
import { TaskComments } from "./BoardTaskComments";

/** A path as the server stores it, so the list shows what will be saved. */
const scopeEntry = (value: string) =>
  value
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/{2,}/g, "/")
    .replace(/^(?:\.\/)+/, "")
    .replace(/\/+$/, "");

/** Teammates' active locks that overlap the paths, as one line each. */
function ScopeWarnings({
  conflicts,
  selfId
}: {
  conflicts: ScopeConflict[];
  selfId?: string;
}) {
  if (!conflicts.length) return null;
  return (
    <div className="alloy-task-scope-warning" role="status">
      <WarningCircle size={18} aria-hidden="true" />
      <ul>
        {conflicts.map(conflict => (
          <li key={conflict.taskId}>
            Overlaps with {conflictCard(conflict)} owned by{" "}
            {conflict.owners
              .map(owner => (owner.id === selfId ? "you" : owner.name))
              .join(", ")}
            : {conflict.overlappingPaths.join(", ")}
          </li>
        ))}
      </ul>
    </div>
  );
}
export function TaskDialog({
  hub,
  id,
  initialColumn,
  columns,
  titles,
  people,
  canCreate,
  close,
  saved,
  onCapsulePosted,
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
  onCapsulePosted?: () => void;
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
    [picker, setPicker] = useState<"people" | "sources">(),
    [extraPeople, setExtraPeople] = useState<BoardPerson[]>([]),
    [sourceLabels, setSourceLabels] = useState<TaskSource[]>([]),
    [promptOpen, setPromptOpen] = useState(false),
    [capsuleOpen, setCapsuleOpen] = useState(false),
    [scopeText, setScopeText] = useState(""),
    [scopeCheck, setScopeCheck] = useState<{ conflicts: ScopeConflict[]; error: string }>({
      conflicts: [],
      error: ""
    });
  const self = usePerson();
  const capsules = useResource(
    signal => (creating ? Promise.resolve(undefined) : hiveApi.capsules(hub, id, signal)),
    `hive-capsules:${hub}:${id}`,
    { hubId: hub }
  );
  const installed = useRef(false),
    form = useRef<HTMLFormElement>(null),
    locked = useRef(false),
    permitExit = useRef(false);
  const location = useLocation();
  useEffect(() => {
    permitExit.current = false;
  }, [location.key]);
  const drawer = useRef<HTMLElement>(null),
    headingId = useId();
  const [taskMenu, setTaskMenu] = useState<HTMLButtonElement | null>(null),
    [column, setColumn] = useState<BoardColumn>(initialColumn),
    [activeTab, setActiveTab] = useState<"overview" | "agent" | "discussion">("overview"),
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
    setData(next);
    setBaseline(next);
    setRevision(task.revision);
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
        }
      }),
    [messaging, hub, id, creating, resource.refresh, resource.invalidate, resource.data?.sources]
  );
  useUpgradeDraft(
    `alloy-task:${hub}:${id}:${revision}`,
    data,
    // A draft saved before cards had a file scope has no scopePaths.
    value => setData({ ...newTask(), ...value }),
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
  // Overlaps are checked as paths are added, against teammates' locks saved on the server.
  const scopeKey = JSON.stringify([data.scopePaths, data.assigneeIds]);
  useEffect(() => {
    const [paths, ownerIds] = JSON.parse(scopeKey) as [string[], string[]];
    if (!paths.length) {
      setScopeCheck({ conflicts: [], error: "" });
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      boardApi
        .scopeCheck(
          hub,
          { paths, ...(creating ? {} : { taskId: id }), ownerIds },
          controller.signal
        )
        .then(
          result => setScopeCheck({ conflicts: result.conflicts, error: "" }),
          cause => {
            if (controller.signal.aborted) return;
            // A path the server refuses comes back as a field error that says why.
            const reason =
              cause instanceof ServiceError ? Object.values(cause.fields)[0] : undefined;
            setScopeCheck({ conflicts: [], error: reason || errorText(cause) });
          }
        );
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [hub, id, creating, scopeKey]);
  function changeScope(paths: string[]) {
    update("scopePaths", paths);
    setFieldErrors(previous =>
      Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith("scopePaths.")))
    );
  }
  function addScopePath() {
    const path = scopeEntry(scopeText);
    if (!path) return;
    if (!data.scopePaths.includes(path)) changeScope([...data.scopePaths, path]);
    setScopeText("");
  }
  const scopeError = Object.entries(fieldErrors).find(
    ([key]) => key === "scopePaths" || key.startsWith("scopePaths.")
  )?.[1];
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
      // A path typed but not yet added is saved with the card rather than dropped.
      const typed = scopeEntry(scopeText);
      const draft =
        typed && !data.scopePaths.includes(typed)
          ? { ...data, scopePaths: [...data.scopePaths, typed] }
          : data;
      const patch = Object.fromEntries(
        Object.entries(draft).filter(
          ([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(baseline[key as keyof TaskFields])
        )
      ) as Partial<TaskFields>;
      const task = creating
        ? await boardApi.create(hub, clientId, column, draft)
        : await boardApi.save(hub, id, revision, patch);
      if (!isCurrent()) return;
      setScopeText("");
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
        if (first) {
          setActiveTab(first === "scopePaths" || first.startsWith("scopePaths.") ? "agent" : "overview");
          requestAnimationFrame(() =>
            form.current
              ?.querySelector<HTMLElement>(`[data-task-field="${first.replace(/[^a-zA-Z]/g, "")}"]`)
              ?.focus()
          );
        }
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
  // Status moves the card through the board's ordered move, never through the field save.
  // Unsaved edits stay in the form; only the saved copy they are compared against moves on.
  const [moveStatus, setMoveStatus] = useState("");
  const statusId = `${fieldId}-status`;
  async function moveTo(next: BoardColumn) {
    const task = resource.data;
    if (!task || locked.current || next === task.column) return;
    const keepEdits = dirty;
    locked.current = true;
    setPending(true);
    setError("");
    setMoveStatus("");
    try {
      const moved = await boardApi.move(hub, task, next);
      if (!isCurrent()) return;
      resource.setData(moved);
      if (keepEdits) {
        setBaseline(taskFields(moved));
        setRevision(moved.revision);
      } else install(moved);
      setMoveStatus(`Moved to ${titles[next]}.`);
      await saved(moved.id);
    } catch (cause) {
      if (isCurrent()) setError(errorText(cause));
    } finally {
      locked.current = false;
      if (mounted.current) {
        setPending(false);
        // The status control is disabled while the move runs; give it focus back afterwards.
        requestAnimationFrame(() => document.getElementById(statusId)?.focus());
      }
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
  const capsuleCount = capsules.data?.items.length ?? 0;
  const agentBadgeCount = data.scopePaths.length + capsuleCount;
  const hasScopeConflict =
    scopeCheck.conflicts.length > 0 || (resource.data?.scopeConflicts?.length ?? 0) > 0;
  const shownTab = creating && activeTab === "discussion" ? "overview" : activeTab;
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
        <h2 id={headingId}>
          {creating ? "Create Task" : "Task Details"}
          {!creating && resource.data?.number && <small> ALLOY-{resource.data.number}</small>}
        </h2>
        {!creating && resource.data && (
          <button
            type="button"
            className="alloy-icon"
            aria-label="Task Actions"
            aria-haspopup="menu"
            aria-expanded={!!taskMenu}
            onClick={event => setTaskMenu(taskMenu ? null : event.currentTarget)}
          >
            <DotsThree size={16} />
          </button>
        )}
        <button
          type="button"
          className="alloy-icon"
          aria-label="Close Task Details"
          disabled={pending}
          onClick={requestClose}
        >
          <X size={16} />
        </button>
      </header>
      {!creating && resource.data && (
        <ActionPopover anchor={taskMenu} title="Task Actions" menu close={() => setTaskMenu(null)}>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={pending}
            onClick={() => {
              setTaskMenu(null);
              setPromptOpen(true);
            }}
          >
            Draft Coding-Agent Prompt
          </button>
          {resource.data.canWrite && !resource.data.archivedAt && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={pending}
              onClick={() => {
                setTaskMenu(null);
                setCapsuleOpen(true);
              }}
            >
              Post AI Handoff
            </button>
          )}
          {canManageTask && (
            <>
              <div role="separator" />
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
            </>
          )}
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
            <div
              className="alloy-task-drawer-tabs"
              role="tablist"
              aria-label="Task Sections"
            >
              <button
                type="button"
                role="tab"
                id={`${fieldId}-tab-overview`}
                aria-selected={shownTab === "overview"}
                aria-controls={`${fieldId}-panel-overview`}
                onClick={() => setActiveTab("overview")}
              >
                Overview
              </button>
              <button
                type="button"
                role="tab"
                id={`${fieldId}-tab-agent`}
                aria-selected={shownTab === "agent"}
                aria-controls={`${fieldId}-panel-agent`}
                onClick={() => setActiveTab("agent")}
              >
                <span>Agent &amp; Scope</span>
                {(agentBadgeCount > 0 || hasScopeConflict) && (
                  <span
                    className={`alloy-count${hasScopeConflict ? " is-warning" : ""}`}
                    aria-label={`${agentBadgeCount} scope and capsule items${hasScopeConflict ? ", overlapping lock" : ""}`}
                  >
                    {agentBadgeCount}
                  </span>
                )}
              </button>
              {!creating && resource.data && (
                <button
                  type="button"
                  role="tab"
                  id={`${fieldId}-tab-discussion`}
                  aria-selected={shownTab === "discussion"}
                  aria-controls={`${fieldId}-panel-discussion`}
                  onClick={() => setActiveTab("discussion")}
                >
                  Discussion
                </button>
              )}
            </div>
            <div className="alloy-task-scroll">
              <div
                role="tabpanel"
                id={`${fieldId}-panel-overview`}
                aria-labelledby={`${fieldId}-tab-overview`}
                hidden={shownTab !== "overview"}
                className="alloy-task-tabpanel"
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
                    <div className="alloy-task-meta-grid">
                      {creating ? (
                        <label className="alloy-task-field">
                          <span className="alloy-task-field-label">
                            <Circle size={16} />
                            Status
                          </span>
                          <Select
                            data-task-field="column"
                            value={column}
                            onChange={event => setColumn(event.target.value as BoardColumn)}
                          >
                            {columns.map(value => (
                              <option key={value} value={value}>
                                {titles[value]}
                              </option>
                            ))}
                          </Select>
                        </label>
                      ) : resource.data && writable && !resource.data.archivedAt ? (
                        <label className="alloy-task-field">
                          <span className="alloy-task-field-label">
                            <Circle size={16} />
                            Status
                          </span>
                          <Select
                            id={statusId}
                            data-task-field="column"
                            value={resource.data.column}
                            disabled={pending}
                            onChange={event => void moveTo(event.target.value as BoardColumn)}
                          >
                            {columns.map(value => (
                              <option key={value} value={value}>
                                {titles[value]}
                              </option>
                            ))}
                          </Select>
                          <small className="sr-only" role="status">
                            {moveStatus}
                          </small>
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
                      <label className="alloy-task-field">
                        <span className="alloy-task-field-label">
                          <Flag size={16} />
                          Priority
                        </span>
                        <Select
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
                        </Select>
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
                      <div
                        className="alloy-task-field"
                        role="group"
                        aria-labelledby={`${fieldId}-assignees`}
                      >
                        <span className="alloy-task-field-label" id={`${fieldId}-assignees`}>
                          <UsersThree size={16} />
                          Assignees
                        </span>
                        <button
                          type="button"
                          className="alloy-secondary alloy-task-assignees-trigger"
                          aria-expanded={picker === "people"}
                          data-task-field="assigneeIds"
                          onClick={() => setPicker(picker === "people" ? undefined : "people")}
                        >
                          <Plus size={14} />
                          {data.assigneeIds.length
                            ? `${data.assigneeIds.length} Assigned`
                            : "Choose Assignees"}
                        </button>
                      </div>
                    </div>
                    {data.assigneeIds.length > 0 && (
                      <ul className="alloy-task-chip-list alloy-task-chip-pills">
                        {data.assigneeIds.map(assigneeId => {
                          const person = taskPeople.find(person => person.id === assigneeId);
                          return (
                            <li key={assigneeId} className="alloy-task-chip">
                              {person && <Avatar person={person} small />}
                              <span>{person?.name || "Former Assignee"}</span>
                              <button
                                type="button"
                                className="alloy-icon"
                                aria-label={`Remove ${person?.name || "Assignee"}`}
                                onClick={() =>
                                  update(
                                    "assigneeIds",
                                    data.assigneeIds.filter(value => value !== assigneeId)
                                  )
                                }
                              >
                                <X size={14} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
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
                    {!creating && resource.data && resource.data.buildGateStatus !== "none" && (
                      <div className="alloy-task-field">
                        <span className="alloy-task-field-label">
                          <Cube size={16} />
                          Workbench Build
                        </span>
                        <span className="alloy-task-gate-row">
                          <span className={`alloy-task-gate gate-${resource.data.buildGateStatus}`}>
                            {buildGateLabel[resource.data.buildGateStatus]}
                          </span>
                          {resource.data.buildGateHref && (
                            <Link className="alloy-text-action" to={resource.data.buildGateHref}>
                              Open in Workbench
                            </Link>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="alloy-task-section">
                    <label className="alloy-task-field">
                      <span className="alloy-task-field-label">
                        <TextAlignLeft size={16} />
                        Description
                      </span>
                      <textarea
                        className="alloy-task-description-input"
                        data-task-field="description"
                        rows={5}
                        value={data.description}
                        maxLength={12000}
                        onChange={event => update("description", event.target.value)}
                        aria-invalid={!!fieldErrors.description}
                      />
                      {fieldErrors.description && (
                        <small className="alloy-task-error">{fieldErrors.description}</small>
                      )}
                    </label>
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
                    <section className="alloy-task-checklist">
                      <h3 className="alloy-task-subhead">
                        <CheckSquare size={18} aria-hidden="true" />
                        Checklist
                        <span className="alloy-count">
                          {data.checklist.filter(item => item.done).length}/{data.checklist.length}
                        </span>
                      </h3>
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
                    </section>
                    <section className="alloy-task-sources">
                      <h3 className="alloy-task-subhead">
                        <LinkSimple size={18} aria-hidden="true" />
                        Linked Sources
                        {data.sources.length > 0 && (
                          <span className="alloy-count">{data.sources.length}</span>
                        )}
                      </h3>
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
                    </section>
                  </div>
                </fieldset>
              </div>

              <div
                role="tabpanel"
                id={`${fieldId}-panel-agent`}
                aria-labelledby={`${fieldId}-tab-agent`}
                hidden={shownTab !== "agent"}
                className="alloy-task-tabpanel"
              >
                <fieldset className="alloy-task-form-body" disabled={pending || !writable}>
                  <div className="alloy-task-section">
                    <div
                      className="alloy-task-field"
                      role="group"
                      aria-labelledby={`${fieldId}-scope`}
                    >
                      <span className="alloy-task-field-label" id={`${fieldId}-scope`}>
                        <LockSimple size={16} />
                        Locked File Scope
                        <span className="alloy-task-optional">{data.scopePaths.length}/20</span>
                      </span>
                      {data.scopePaths.length ? (
                        <ul className="alloy-task-scope-list">
                          {data.scopePaths.map(path => (
                            <li key={path}>
                              <code>{path}</code>
                              <button
                                type="button"
                                className="alloy-icon"
                                aria-label={`Remove ${path}`}
                                onClick={() =>
                                  changeScope(data.scopePaths.filter(value => value !== path))
                                }
                              >
                                <X size={14} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="alloy-task-empty">No Locked Paths</p>
                      )}
                      <div className="alloy-task-scope-add">
                        <input
                          type="text"
                          data-task-field="scopePaths"
                          aria-label="Path or Glob to Lock"
                          aria-describedby={`${fieldId}-scope-hint`}
                          aria-invalid={!!scopeError}
                          placeholder="src/auth/*"
                          value={scopeText}
                          maxLength={160}
                          disabled={data.scopePaths.length >= 20}
                          onChange={event => setScopeText(event.target.value)}
                          onKeyDown={event => {
                            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                              event.preventDefault();
                              addScopePath();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="alloy-secondary alloy-task-add"
                          disabled={!scopeEntry(scopeText) || data.scopePaths.length >= 20}
                          onClick={addScopePath}
                        >
                          <Plus size={16} />
                          Add Path
                        </button>
                      </div>
                      <small className="alloy-task-hint" id={`${fieldId}-scope-hint`}>
                        Paths are relative to the repository root and include nested files. While the
                        card is {titles["in-progress"]} or {titles["in-review"]}, they are locked to
                        its assignees, or its creator if unassigned.
                      </small>
                      {scopeError && <small className="alloy-task-error">{scopeError}</small>}
                      <ScopeWarnings conflicts={scopeCheck.conflicts} selfId={self?.id} />
                      {scopeCheck.error && (
                        <small className="alloy-task-error">{scopeCheck.error}</small>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* Outside the fieldset so members who cannot edit the card can still copy briefs and handoffs. */}
                {!creating && resource.data && (
                  <>
                    <section className="alloy-task-section alloy-task-agent-actions">
                      <button
                        type="button"
                        className="alloy-secondary"
                        disabled={pending}
                        onClick={() => setPromptOpen(true)}
                      >
                        <Terminal size={15} aria-hidden="true" />
                        Draft Coding-Agent Prompt
                      </button>
                      {resource.data.canWrite && !resource.data.archivedAt && (
                        <button
                          type="button"
                          className="alloy-primary"
                          disabled={pending}
                          onClick={() => setCapsuleOpen(true)}
                        >
                          <Plus size={15} aria-hidden="true" />
                          Post AI Handoff
                        </button>
                      )}
                    </section>
                    <section
                      className="alloy-task-section alloy-task-capsules"
                      aria-labelledby={`${fieldId}-capsules`}
                    >
                      <span className="alloy-task-field-label" id={`${fieldId}-capsules`}>
                        <Package size={16} />
                        AI Handoffs
                        {!!capsules.data?.items.length && (
                          <span className="alloy-count">{capsules.data.items.length}</span>
                        )}
                      </span>
                      <ErrorNotice error={capsules.error} retry={() => void capsules.refresh()} />
                      {!capsules.data && !capsules.error && (
                        <Loading label="Loading Session Capsules…" />
                      )}
                      {capsules.data &&
                        (capsules.data.items.length ? (
                          capsules.data.items.map(capsule => (
                            <SessionCapsuleCard key={capsule.id} capsule={capsule} />
                          ))
                        ) : (
                          <p className="alloy-task-empty">
                            No Session Capsules yet. Post a structured handoff so teammates and
                            coding agents can resume in one click.
                          </p>
                        ))}
                      {capsules.data?.omitted && (
                        <p className="alloy-task-empty">Only the newest 20 are shown.</p>
                      )}
                    </section>
                  </>
                )}
              </div>

              {!creating && resource.data && (
                <div
                  role="tabpanel"
                  id={`${fieldId}-panel-discussion`}
                  aria-labelledby={`${fieldId}-tab-discussion`}
                  hidden={shownTab !== "discussion"}
                  className="alloy-task-tabpanel"
                >
                  <TaskComments hub={hub} taskId={id} />
                </div>
              )}
            </div>
            {!creating && resource.data && resource.data.revision !== revision && (
              <p className="alloy-task-conflict">
                This task changed elsewhere. Your edits are still here.{" "}
                <button type="button" onClick={() => setConfirm("reload")}>
                  Reload Latest
                </button>
              </p>
            )}
            <footer className="alloy-task-detail-actions">
              {writable && (
                <button className="alloy-primary" disabled={pending || !data.title.trim()}>
                  {creating ? (
                    "Create Task"
                  ) : (
                    "Save Changes"
                  )}
                </button>
              )}
              <button
                type="button"
                className="alloy-secondary"
                disabled={pending}
                onClick={requestClose}
              >
                Close
              </button>
            </footer>
          </form>
        )}
        {promptOpen && (
          <CardPromptDialog hubId={hub} taskId={id} close={() => setPromptOpen(false)} />
        )}
        {capsuleOpen && (
          <SessionCapsuleDialog
            hubId={hub}
            taskId={id}
            close={() => setCapsuleOpen(false)}
            posted={() => {
              setCapsuleOpen(false);
              void capsules.refresh();
              onCapsulePosted?.();
            }}
          />
        )}
        {confirm && (
          <div className="alloy-task-confirm" role="alert">
            <p>
              {confirm === "delete"
                ? "Delete this task? It will be removed from the Kanban Board and the Briefing."
                : "Your unsaved edits will be discarded."}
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
