import { useEffect, useId, useRef, useState } from "react";
import { DotsThree, ArrowUp, ArrowDown, LockSimple, WarningCircle } from "@/components/icons";
import { useAlloy, useResource } from "./state";
import { ErrorNotice, Select } from "./ui";
import { ActionPopover } from "./ActionPopover";
import {
  boardApi,
  type BoardColumn,
  type BoardColumnTitles,
  type BoardOption,
  type TaskSummary,
  type TaskSource
} from "./boardApi";
import { BlockLoader } from "../components/loading/Loaders";
import "./workbench.css";

export const titleCase = (value: string) =>
  value.replace(/(^|[- ])\w/g, part => part.replace("-", " ").toUpperCase());
/** A due date; the year shows only when it is not the current year. */
export const formatTaskDate = (value: string, now = new Date()) => {
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: date.getUTCFullYear() === now.getUTCFullYear() ? undefined : "numeric",
    timeZone: "UTC"
  }).format(date);
};
export const initials = (value: string) =>
  value
    .split(/\s+/)
    .slice(0, 2)
    .map(part => Array.from(part)[0] || "")
    .join("");

const optionsLoadingLabels = {
  people: "Loading People…",
  rooms: "Loading Rooms…",
  message: "Loading Messages…",
  anchor: "Loading Anchors…",
  artifact: "Loading Contributions…"
};
export function Options({
  hub,
  kind,
  roomId,
  select
}: {
  hub: string;
  kind: keyof typeof optionsLoadingLabels;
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
        <BlockLoader label={optionsLoadingLabels[kind]} />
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
            const next = state.data?.next;
            if (!next) return;
            setHistory([...history, after]);
            setAfter(next);
          }}
        >
          Next
        </button>
      </div>
    </div>
  );
}
export function ColumnNameInput({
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
export function TaskMoveMenu({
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
            <span>Move to Column</span>
            <Select
              value={column}
              disabled={moving}
              onChange={event => void perform(event.target.value as BoardColumn)}
            >
              {columns.map(value => (
                <option key={value} value={value}>
                  {titles[value]}
                </option>
              ))}
            </Select>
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
export function FilterChoice({
  hub,
  kind,
  label,
  value,
  change
}: {
  hub: string;
  kind: "people";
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
        {value ? name || `${label} Selected` : "All Assignees"}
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
export function ScopeLocksFilterChip({
  active,
  lockCount,
  conflictCount,
  toggle
}: {
  active: boolean;
  lockCount: number;
  conflictCount: number;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`alloy-board-quick-chip${active ? " is-active" : ""}${conflictCount > 0 ? " has-conflict" : ""}`}
      aria-pressed={active}
      onClick={toggle}
    >
      {conflictCount > 0 ? (
        <WarningCircle size={14} weight="fill" aria-hidden="true" />
      ) : (
        <LockSimple size={14} aria-hidden="true" />
      )}
      <span>Scope Locks</span>
      {lockCount > 0 && <span className="alloy-count">{lockCount}</span>}
    </button>
  );
}
export function SourcePicker({ hub, add }: { hub: string; add: (source: TaskSource) => void }) {
  const [room, setRoom] = useState<BoardOption>(),
    [kind, setKind] = useState<TaskSource["kind"]>("message");
  return (
    <div className="alloy-task-source-picker">
      <label>
        <span>Source Type</span>
        <Select value={kind} onChange={event => setKind(event.target.value as TaskSource["kind"])}>
          <option value="message">Room Message</option>
          <option value="anchor">Anchor</option>
          <option value="artifact">Workbench Contribution</option>
        </Select>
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
