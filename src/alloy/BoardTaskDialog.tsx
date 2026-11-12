import { TemplateControls, useUpgradeDraft } from "../components/MembershipTools";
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
  Stack,
  Cube,
  ChatCircle,
  LinkSimple,
  ArrowUpRight,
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
  newTask,
  taskFields,
  type BoardColumn,
  type BoardColumnTitles,
  type TaskDetail,
  type TaskFields,
  type BoardPerson,
  type TaskSource
} from "./boardApi";
import { InlineLoader } from "../components/loading/Loaders";
import "./workbench.css";

import { titleCase, Options, SourcePicker } from "./BoardControls";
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
