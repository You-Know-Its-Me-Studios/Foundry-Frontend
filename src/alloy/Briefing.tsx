import { alloyPath } from "../domain/origins";
import { useApp } from "../app/state";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { alloyApi, type BriefingEntry, type Community } from "./api";
import { boardApi, conflictCard, lockingColumns } from "./boardApi";
import { humanDate, useResource } from "./state";
import { Avatar, ErrorNotice, Loading, Status } from "./ui";
import {
  ArrowRight,
  BookmarkSimple,
  ChatCircle,
  Cube,
  Kanban,
  LockSimple,
  WarningCircle
} from "@/components/icons";
import "./workbench.css";

const DEFAULT_BOARD_QUERY = { q: "", archived: "false" };
const DEFAULT_BOARD_KEY = JSON.stringify(DEFAULT_BOARD_QUERY);

function distinctExcerpt(title: string, excerpt?: string): string {
  if (!excerpt) return "";
  const normalize = (value: string) =>
    value
      .replace(/\s+/g, " ")
      .replace(/[.…]+$/, "")
      .trim()
      .toLowerCase();
  const normTitle = normalize(title);
  const normExcerpt = normalize(excerpt);
  if (!normExcerpt || normExcerpt === normTitle) return "";
  if (normTitle.length >= 20 && normTitle.startsWith(normExcerpt)) return "";
  if (normExcerpt.length >= 20 && normExcerpt.startsWith(normTitle)) {
    return excerpt
      .trim()
      .slice(title.trim().length)
      .replace(/^[\s:.\-\u2013\u2014]+/, "")
      .trim();
  }
  return excerpt.trim();
}

const sections = [
  ["problems", "Problems and Blockers", "No Open Problems or Blockers"],
  ["work", "Current Work", "No Current Work"],
  ["catchUp", "Catch Up", "No Changes Since Your Previous Visit"],
  ["discussions", "Active Discussions", "No Recent Discussions"],
  ["decisions", "Decisions", "No Decisions or Anchors Yet"]
] as const;
export function HubBriefing({
  community,
  controls,
  purpose,
  visitId
}: {
  community: Community;
  controls: ReactNode;
  purpose: string;
  visitId: string;
}) {
  const { resources, data } = useApp();
  const canManage = Boolean(data.session.profileId && community.ownerId === data.session.profileId);
  const [paging, setPaging] = useState(() =>
    resources.selection(`briefing-pages:${community.id}`, { cursors: [""], page: 0 })
  );
  const { cursors, page } = paging;
  const changePage = (next: typeof paging) => {
    resources.select(`briefing-pages:${community.id}`, next);
    setPaging(next);
  };
  const startedVisit = useRef("");
  const visitFlight = useRef<{ key: string; promise: Promise<unknown> } | undefined>(undefined);
  const [expanded, setExpanded] = useState<string[]>([]);
  const state = useResource(
    signal => alloyApi.briefing(community.id, undefined, cursors[page], signal, "content"),
    `briefing:${community.id}:${cursors[page]}`,
    { hubId: community.id }
  );
  const catchUp = useResource(
    async signal => {
      const visitKey = `${community.id}:${visitId}`;
      if (startedVisit.current !== visitKey) {
        if (visitFlight.current?.key !== visitKey) {
          // Detach visit registration from this run's abort signal so StrictMode or cache
          // refreshes cannot abort the shared promise and poison the subsequent Catch Up run.
          const detached = new AbortController();
          const promise = alloyApi
            .startBriefingVisit(community.id, visitId, detached.signal)
            .then(() => {
              startedVisit.current = visitKey;
              if (visitFlight.current?.key === visitKey) visitFlight.current = undefined;
            })
            .catch(error => {
              if (visitFlight.current?.key === visitKey) visitFlight.current = undefined;
              throw error;
            });
          visitFlight.current = { key: visitKey, promise };
        }
        await visitFlight.current.promise;
      }
      if (signal.aborted) throw new DOMException("The visit changed.", "AbortError");
      return alloyApi.briefing(community.id, visitId, cursors[page], signal, "catchup");
    },
    `briefing-catchup:${community.id}:${visitId}:${cursors[page]}`,
    { hubId: community.id }
  );
  const boardState = useResource(
    signal => boardApi.list(community.id, DEFAULT_BOARD_QUERY, signal),
    `board:${community.id}:${DEFAULT_BOARD_KEY}`,
    { hubId: community.id }
  );
  const activeLocks = lockingColumns.flatMap(column =>
    (boardState.data?.columns[column]?.items || []).filter(
      task => !task.archivedAt && (task.scopePaths?.length ?? 0) > 0
    )
  );
  const lockConflicts = activeLocks.filter(task => (task.scopeConflicts?.length ?? 0) > 0).length;
  const person = (id?: string) =>
    state.data?.people.find(person => person.id === id) ||
    catchUp.data?.people.find(person => person.id === id) ||
    boardState.data?.people.find(person => person.id === id);
  const render = (item: BriefingEntry, section: string) => {
    const owner = person(item.ownerId) || person(item.authorId);
    const excerpt = distinctExcerpt(item.title, item.excerpt);
    return (
      <li key={item.id}>
        <Link className="alloy-briefing-item" to={item.href}>
          <span className="alloy-briefing-item-icon" aria-hidden="true">
            {section === "decisions" ? (
              <BookmarkSimple size={16} />
            ) : item.kind.includes("artifact") || item.iteration !== undefined ? (
              <Cube size={16} />
            ) : (
              <ChatCircle size={16} />
            )}
          </span>
          <div className="alloy-briefing-item-heading">
            <strong>
              {item.title}
              {item.iteration !== undefined && !item.title.includes(`Iteration ${item.iteration}`)
                ? ` · Iteration ${item.iteration}`
                : ""}
            </strong>
            {item.status && <Status value={item.status} />}
          </div>
          {(section === "problems" || section === "work") && owner && (
            <span className="alloy-briefing-owner">
              <Avatar small person={owner} />
              <span>{owner.name}</span>
            </span>
          )}
          {section === "problems" && item.room && (
            <span className="alloy-briefing-room">#{item.room.name}</span>
          )}
          {excerpt && <p>{excerpt}</p>}
          <div
            className={`alloy-briefing-meta${section === "problems" || section === "work" ? " sr-only" : ""}`}
          >
            {item.room ? <span>#{item.room.name}</span> : <span>Kanban Board</span>}
            <span>{item.kind}</span>
            {item.iteration !== undefined && <span>Iteration {item.iteration}</span>}
            {owner && <span>{owner.name}</span>}
            <time dateTime={item.at} data-tooltip={new Date(item.at).toLocaleString()}>
              {humanDate(item.at)}
            </time>
          </div>
          <ArrowRight className="alloy-briefing-open" size={16} aria-label="Open Source" />
        </Link>
      </li>
    );
  };
  const briefing = state.data;
  const nextCursor = briefing?.next;
  // Catch Up stays visible while it loads or fails; other sections show only with entries.
  const hasEntries = (key: (typeof sections)[number][0]) =>
    key === "catchUp"
      ? !catchUp.data || !!catchUp.error || !!catchUp.data.sections.catchUp?.length
      : !!briefing?.sections[key].length;
  const shownSections = sections.filter(([key]) => hasEntries(key)),
    quietSections = sections.filter(([key]) => !hasEntries(key));
  return (
    <section className="alloy-briefing" aria-labelledby="hub-briefing-heading">
      <header className="alloy-briefing-heading">
        <div>
          <h1 id="hub-briefing-heading">Briefing</h1>
          {purpose && (
            <p className="alloy-briefing-lead" title={purpose}>
              {purpose}
            </p>
          )}
        </div>
        {controls}
      </header>
      <div className="alloy-briefing-body">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        {activeLocks.length > 0 && (
          <section className="alloy-briefing-locks" aria-label="Active Agent Scope Locks">
            <div className="alloy-briefing-locks-head">
              <span className="alloy-briefing-locks-title">
                {lockConflicts > 0 ? (
                  <WarningCircle size={16} weight="fill" aria-hidden="true" />
                ) : (
                  <LockSimple size={16} aria-hidden="true" />
                )}
                <strong>Active Agent Scope Locks</strong>
                <span className="alloy-count">{activeLocks.length}</span>
                {lockConflicts > 0 && (
                  <span className="alloy-briefing-locks-conflict">
                    {lockConflicts} overlapping
                  </span>
                )}
              </span>
              <Link
                className="alloy-text-action"
                to={alloyPath(`/alloy/communities/${encodeURIComponent(community.id)}?view=board&locked=yes`)}
              >
                Inspect Locks on Board
              </Link>
            </div>
            <ul className="alloy-briefing-locks-list">
              {activeLocks.slice(0, 6).map(task => {
                const overlap = (task.scopeConflicts?.length ?? 0) > 0;
                const owner = task.assigneeIds[0] ? person(task.assigneeIds[0]) : undefined;
                return (
                  <li key={task.id}>
                    <Link
                      className={`alloy-briefing-lock-chip${overlap ? " has-conflict" : ""}`}
                      to={alloyPath(
                        `/alloy/communities/${encodeURIComponent(community.id)}?view=board&task=${encodeURIComponent(task.id)}`
                      )}
                      title={
                        overlap
                          ? `Overlaps ${task.scopeConflicts.map(conflictCard).join(", ")}`
                          : task.scopePaths.join(", ")
                      }
                    >
                      <span className="alloy-briefing-lock-card">
                        {task.number ? `ALLOY-${task.number}` : task.title}
                      </span>
                      <code>
                        {task.scopePaths[0]}
                        {task.scopePaths.length > 1 ? ` +${task.scopePaths.length - 1}` : ""}
                      </code>
                      {owner && <span className="alloy-briefing-lock-owner">{owner.name}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {state.loading && !state.data ? (
          <Loading page label="Opening Briefing…" />
        ) : (
          briefing && (
            <>
              <div className="alloy-briefing-grid">
                {shownSections.map(([key, title, empty]) => {
                  const entries =
                    key === "catchUp" ? catchUp.data?.sections.catchUp || [] : briefing.sections[key];
                  const showAll = expanded.includes(key),
                    visible = showAll ? entries : entries.slice(0, 3);
                  return (
                    <section
                      key={key}
                      className={`alloy-briefing-section ${key}`}
                      aria-labelledby={`briefing-${key}`}
                    >
                      <h2 id={`briefing-${key}`}>{title}</h2>
                      {key === "catchUp" && (
                        <p className="alloy-briefing-description">Updates since your last visit.</p>
                      )}
                      {key === "discussions" && (
                        <p className="alloy-briefing-description">
                          Ongoing conversations in this Hub.
                        </p>
                      )}
                      {key === "decisions" && (
                        <p className="alloy-briefing-description">
                          Recent decisions in this Hub.
                        </p>
                      )}
                      {key === "catchUp" && (
                        <ErrorNotice error={catchUp.error} retry={() => void catchUp.refresh()} />
                      )}
                      {key === "catchUp" && !catchUp.data ? (
                        <p className="alloy-muted" role="status">
                          {catchUp.error ? "Catch Up Is Unavailable" : "Preparing Catch Up…"}
                        </p>
                      ) : entries.length ? (
                        <ul id={`briefing-${key}-items`}>{visible.map(item => render(item, key))}</ul>
                      ) : (
                        <p className="alloy-muted">
                          {key === "catchUp" && !catchUp.data?.visit?.since
                            ? "No Previous Visit"
                            : empty}
                        </p>
                      )}
                      {!!entries.length && (
                        <footer className="alloy-briefing-section-links">
                          {entries.length > 3 && (
                            <button
                              type="button"
                              aria-expanded={showAll}
                              aria-controls={`briefing-${key}-items`}
                              onClick={() =>
                                setExpanded(previous =>
                                  showAll
                                    ? previous.filter(section => section !== key)
                                    : [...previous, key]
                                )
                              }
                            >
                              {showAll ? "Show Less" : `View All ${title}`}
                            </button>
                          )}
                          {key === "work" && (
                            <Link to={alloyPath(`/alloy/communities/${community.id}?view=work`)}>
                              Open Workbench
                            </Link>
                          )}
                          {key === "problems" && (
                            <Link to={alloyPath(`/alloy/communities/${community.id}?view=board`)}>
                              Open Kanban Board
                            </Link>
                          )}
                        </footer>
                      )}
                    </section>
                  );
                })}
              </div>
              {/* Role-aware empty Hub starter state (zero fake activity) or quiet footer */}
              {shownSections.length === 0 ? (
                <section className="alloy-briefing-starter" aria-label="Getting started">
                  <Kanban size={24} aria-hidden="true" />
                  <h2>
                    {canManage
                      ? "No work tracked yet"
                      : "No task assigned yet"}
                  </h2>
                  <p className="alloy-briefing-prose">
                    {canManage
                      ? "Add a task to the Kanban Board or upload a build in Workbench."
                      : "Browse open tasks on the Kanban Board or start a conversation in a Room."}
                  </p>
                  <div className="alloy-actions">
                    <Link
                      className="alloy-primary"
                      to={alloyPath(`/alloy/communities/${community.id}?view=board`)}
                    >
                      {canManage ? "Write the first objective" : "Open Kanban Board"}
                    </Link>
                    <Link
                      className="alloy-secondary"
                      to={alloyPath(`/alloy/communities/${community.id}?view=work`)}
                    >
                      Open Workbench
                    </Link>
                  </div>
                </section>
              ) : (
                <footer className="alloy-briefing-quiet">
                  {quietSections.length > 0 && (
                    <p>
                      <strong>No activity:</strong>{" "}
                      {quietSections.map(([, , empty]) => empty).join(" · ")}
                    </p>
                  )}
                  <span>
                    <Link to={alloyPath(`/alloy/communities/${community.id}?view=board`)}>
                      Open Kanban Board
                    </Link>
                    <Link to={alloyPath(`/alloy/communities/${community.id}?view=work`)}>
                      Open Workbench
                    </Link>
                  </span>
                </footer>
              )}
              {(page > 0 || nextCursor) && (
                <nav className="alloy-actions" aria-label="Briefing Pages">
                  <button
                    className="alloy-secondary"
                    disabled={!page}
                    onClick={() => changePage({ cursors, page: page - 1 })}
                  >
                    Previous Rooms
                  </button>
                  {nextCursor && (
                    <button
                      className="alloy-secondary"
                      onClick={() => {
                        changePage({
                          cursors: [...cursors.slice(0, page + 1), nextCursor],
                          page: page + 1
                        });
                      }}
                    >
                      More Rooms
                    </button>
                  )}
                </nav>
              )}
            </>
          )
        )}
      </div>
    </section>
  );
}
