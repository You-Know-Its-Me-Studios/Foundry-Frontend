import { LearningEmpty } from "./LearningEmpty";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { BookmarkSimple, BookOpen, CalendarBlank, File, GameController, GraduationCap, ShoppingBag } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { Badge, ErrorBox, PageHead } from "../components/ui";
import { DataState, label, recordPath } from "../components/ExpansionUI";
import { PageNavigation } from "../components/PageNavigation";
import { workspaceServices } from "../services/workspace";
import { CourseLibrary } from "./CourseCatalog";
import type { MemberSession } from "../domain/expansion";
import "./foundry-learning.css";

const tabs = [
  ["courses", "My Courses"],
  ["sessions", "Sessions & Challenges"],
  ["submissions", "Practice Work"]
] as const;
export function LearningActivity() {
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    raw = params.get("tab"),
    kind = raw === "courses" || raw === "submissions" ? raw : "sessions",
    page = Math.max(1, Number(params.get("page")) || 1),
    activity = params.get("activity") === "hosting" ? "hosting" : "all";
  const state = useExpansion(
    `learning-activity:${person.id}:${kind}:${page}:${activity}`,
    () =>
      kind !== "courses"
        ? expansionServices.community.list(kind, {
            mine: true,
            page,
            pageSize: 20,
            ownerId: activity === "hosting" ? person.id : undefined
          })
        : Promise.resolve(undefined),
    { enabled: kind !== "courses" }
  );
  const rows = state.data?.items || [],
    past = rows.filter(row => "endsAt" in row && Date.parse(String(row.endsAt)) < Date.now()),
    current = rows.filter(row => !past.some(item => item.id === row.id));
  function navigate(tab: string, page?: number) {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    page && page > 1 ? next.set("page", String(page)) : next.delete("page");
    setParams(next, { preventScrollReset: page === undefined });
  }
  return (
    <div className="learning-activity">
      <p className="learning-welcome">Welcome, {person.name.split(" ")[0]}</p>
      <PageHead
        variant="operational"
        title="Learning Activity"
        body="Track your courses, sessions, and practice work."
        actions={
          kind === "sessions" ? (
            <Link className="button subtle" to="/learning/sessions">
              Explore Sessions
            </Link>
          ) : kind === "submissions" ? (
            <Link className="button subtle" to="/learning/resources?kind=example">
              Find a Practice Brief
            </Link>
          ) : (
            <Link className="button subtle" to="/learning">
              Explore Courses
            </Link>
          )
        }
      />
      <SurfaceHubBar
        label="Library"
        ariaLabel="Library surfaces"
        items={[
          { label: "Products", to: "/workspace/library", Icon: ShoppingBag },
          { label: "Courses", to: "/workspace/learning?tab=courses", active: true, Icon: GraduationCap },
          { label: "Glint Games", to: "/workspace/library?collection=glint", Icon: GameController },
          { label: "Bookmarks", to: "/workspace/saved", Icon: BookmarkSimple },
          { label: "My Files", to: "/workspace/files", Icon: File }
        ]}
      />
      <nav className="sub-filter-pills" aria-label="Learning Activity">
        {tabs.map(([id, title]) => (
          <button
            type="button"
            key={id}
            className={kind === id ? "active" : ""}
            aria-pressed={kind === id}
            onClick={() => navigate(id)}
          >
            {title}
          </button>
        ))}
      </nav>
      {kind === "courses" ? (
        <CourseLibrary embedded />
      ) : (
        <DataState
          loading={state.loading}
          hasData={state.data !== undefined}
          error={state.error}
          retry={() => void state.refresh()}
          retainContent
        >
          {state.data && (
            <>
              {kind === "sessions" ? (
                <>
                  <div className="learning-activity-toolbar">
                    <h2>Sessions &amp; Challenges</h2>
                    <label>
                      <span className="sr-only">Activity</span>
                      <select
                        value={activity}
                        onChange={event => {
                          const next = new URLSearchParams(params);
                          event.target.value === "hosting"
                            ? next.set("activity", "hosting")
                            : next.delete("activity");
                          next.delete("page");
                          setParams(next);
                        }}
                      >
                        <option value="all">Your Activity</option>
                        <option value="hosting">Your Listings</option>
                      </select>
                    </label>
                    <Link className="button subtle" to="/workspace/editor/sessions/new">
                      Host a Session
                    </Link>
                  </div>
                  <LearningEvents
                    filtered={activity === "hosting"}
                    title="Upcoming Sessions"
                    rows={current.filter((row): row is MemberSession => "startsAt" in row)}
                  />
                  <ChallengeActivity
                    filtered={activity === "hosting"}
                    rows={current.filter(
                      (row): row is import("../domain/expansion").LearningChallenge =>
                        "kind" in row && row.kind === "challenge"
                    )}
                  />
                  {past.length > 0 && (
                    <details className="learning-past-activity">
                      <summary>Past Activity</summary>
                      <LearningEvents
                        rows={past.filter((row): row is MemberSession => "startsAt" in row)}
                      />
                    </details>
                  )}
                  <SavedSessions />
                </>
              ) : (
                <>
                  {rows.length > 0 && (
                    <p className="small muted">
                      Submissions and feedback stay linked to their practice brief.
                    </p>
                  )}
                  {rows.length ? (
                    <div className="learning-activity-records">
                      {rows.map(row => (
                        <article key={row.id}>
                          <div>
                            <h2>
                              <Link to={recordPath("submissions", row.id)}>{row.title}</Link>
                            </h2>
                            <p>{row.summary}</p>
                            <span className="small muted">
                              {new Date(row.updatedAt).toLocaleDateString()}
                            </span>
                          </div>
                          <Badge>{label((row as { status?: string }).status || row.state)}</Badge>
                          <Link className="button subtle" to={recordPath("submissions", row.id)}>
                            View Work
                          </Link>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <LearningEmpty
                      title="No practice work yet."
                      filtered={activity === "hosting"}
                      pageEmpty={state.data.total > 0}
                    />
                  )}
                </>
              )}
              <PageNavigation
                {...state.data}
                pending={state.loading}
                onPage={value => navigate(kind, value)}
              />
            </>
          )}
        </DataState>
      )}
    </div>
  );
}
function LearningEvents({
  title,
  rows,
  filtered = false
}: {
  title?: string;
  rows: (MemberSession & { viewerRegistration?: MemberSession["registrations"][number] })[];
  filtered?: boolean;
}) {
  const person = usePerson()!;
  return (
    <section className="learning-event-group">
      {title && <h2>{title}</h2>}
      {rows.length ? (
        <div>
          {rows.map(row => {
            const registration =
                row.viewerRegistration ||
                row.registrations?.find(item => item.personId === person.id),
              cancelled = !!row.cancelledAt,
              status = cancelled
                ? "Canceled"
                : registration?.status === "cancelled"
                  ? "Registration Canceled"
                  : row.ownerId === person.id
                    ? "Hosting"
                    : registration?.status === "registered"
                      ? "Registered"
                      : label(row.state);
            return (
              <article className="learning-event-row" key={row.id}>
                <div className="learning-event-art">
                  <CalendarBlank size={31} weight="thin" aria-hidden="true" />
                </div>
                <div className="learning-event-identity">
                  <h3>
                    <Link to={recordPath("sessions", row.id)}>{row.title}</Link>
                  </h3>
                  <span>
                    <CalendarBlank size={15} aria-hidden="true" />
                    <time dateTime={row.startsAt}>
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short"
                      }).format(new Date(row.startsAt))}
                    </time>
                  </span>
                </div>
                <span className="badge learning-event-status" data-status={status}>
                  {status}
                </span>
                <Link className="button" to={recordPath("sessions", row.id)}>
                  View Session
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <LearningEmpty
          filtered={filtered}
          matching="No matching sessions"
          title={
            title === "Upcoming Sessions" ? "No upcoming sessions" : "No events available yet."
          }
        />
      )}
    </section>
  );
}
function ChallengeActivity({
  rows,
  filtered
}: {
  rows: import("../domain/expansion").LearningChallenge[];
  filtered: boolean;
}) {
  const person = usePerson()!;
  return (
    <section className="learning-event-group">
      <h2>Challenges</h2>
      {rows.length ? (
        rows.map(row => (
          <article className="learning-event-row" key={row.id}>
            <div className="learning-event-art">
              <BookOpen size={31} weight="thin" aria-hidden="true" />
            </div>
            <div className="learning-event-identity">
              <h3>
                <Link to={recordPath("sessions", row.id, "challenge")}>{row.title}</Link>
              </h3>
              <p>{row.summary}</p>
            </div>
            <span className="badge">
              {row.ownerId === person.id
                ? "Your Challenge"
                : row.access === "free"
                  ? "Free"
                  : "Purchased"}
            </span>
            <Link className="button" to={recordPath("sessions", row.id, "challenge")}>
              View Challenge
            </Link>
          </article>
        ))
      ) : (
        <LearningEmpty
          filtered={filtered}
          matching="No matching challenges"
          title="No challenges available yet."
        />
      )}
    </section>
  );
}
function SavedSessions() {
  const person = usePerson()!,
    [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    task = useTask();
  const state = useExpansion(
    `learning-saved-sessions:${person.id}:${page}`,
    () => workspaceServices.sessions(page),
    { enabled: open }
  );
  return (
    <details
      className="learning-saved-sessions"
      onToggle={event => setOpen(event.currentTarget.open)}
    >
      <summary>
        <BookmarkSimple size={16} />
        Saved Sessions &amp; Challenges
      </summary>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
        retainContent
      >
        {state.data && (
          <>
            {state.data.items.length ? (
              <ul>
                {state.data.items.map(item => (
                  <li key={item.id}>
                    <div>
                      {item.available ? (
                        <Link to={recordPath("sessions", item.id, item.kind)}>{item.title}</Link>
                      ) : (
                        <strong>{item.title}</strong>
                      )}
                      <p>{item.summary}</p>
                    </div>
                    <button
                      type="button"
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await workspaceServices.saveSession(item.id, false);
                          await state.refresh();
                        })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <LearningEmpty
                title="No saved sessions or challenges yet."
                pageEmpty={!!state.data.total}
              />
            )}
            <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />
          </>
        )}
      </DataState>
      <ErrorBox error={task.error} />
    </details>
  );
}
