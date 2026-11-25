import { ChatsCircle } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { ErrorBox, calendarLabel } from "../components/ui";
import { ROADMAP_INTRO, ROADMAP_TITLE, roadmapItems, type RoadmapItem } from "../content/roadmap";
import { request } from "../services/api";
import "./roadmap.css";

/** Shipped updates shown before the full list is opened. */
const HIGHLIGHTS = 3;

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Shipped items grouped by the day they went live, newest day first, keeping content order within a day. */
function byDay(items: RoadmapItem[]) {
  const days = new Map<string, RoadmapItem[]>();
  for (const item of items) days.set(item.date || "", [...(days.get(item.date || "") || []), item]);
  return [...days.entries()].sort(([a], [b]) => b.localeCompare(a));
}

function Marker({ kind }: { kind: "planned" | "today" | "shipped" | "idea" }) {
  return <span className={`roadmap-node roadmap-node-${kind}`} aria-hidden="true" />;
}

function UpdateList({ items }: { items: RoadmapItem[] }) {
  return (
    <ul className="roadmap-updates">
      {items.map(item => (
        <li key={item.id}>
          <div className="roadmap-update-heading">
            <h3>{item.title}</h3>
            <span>{item.area}</span>
          </div>
          <p>{item.summary}</p>
        </li>
      ))}
    </ul>
  );
}

function Timeline() {
  const [expanded, setExpanded] = useState(false);
  const building = roadmapItems("building"),
    shipped = roadmapItems("shipped"),
    ideas = roadmapItems("ideas"),
    today = localDay(new Date());
  const visible = expanded ? shipped : shipped.slice(0, HIGHLIGHTS);
  return (
    <ol className="roadmap-timeline" aria-label="Roadmap timeline">
      {ideas.length > 0 && (
        <li className="roadmap-row roadmap-row-future">
          <div className="roadmap-when">
            <strong>Later</strong>
          </div>
          <Marker kind="idea" />
          <div className="roadmap-body">
            <h2 className="roadmap-group-title">Ideas</h2>
            <UpdateList items={ideas} />
          </div>
        </li>
      )}
      {building.map(item => (
        <li className="roadmap-row roadmap-row-future" key={item.id}>
          <div className="roadmap-when">
            {item.date && <strong>{calendarLabel(item.date)}</strong>}
            {item.date && <span>Target date</span>}
          </div>
          <Marker kind="planned" />
          <article className="roadmap-building">
            <p className="roadmap-stage">In Development</p>
            <h2>{item.title}</h2>
            <p>{item.summary}</p>
          </article>
        </li>
      ))}
      <li className="roadmap-row roadmap-row-today">
        <div className="roadmap-when">
          <strong>{calendarLabel(today)}</strong>
        </div>
        <Marker kind="today" />
        <div className="roadmap-body">
          <span className="roadmap-today">Today</span>
        </div>
      </li>
      {byDay(visible).map(([day, items], index) => (
        <li className="roadmap-row" key={day || "undated"}>
          <div className="roadmap-when">{day && <strong>{calendarLabel(day)}</strong>}</div>
          <Marker kind="shipped" />
          <div className="roadmap-body">
            {index === 0 && <h2 className="roadmap-group-title">Shipped</h2>}
            <UpdateList items={items} />
          </div>
        </li>
      ))}
      {shipped.length === 0 && (
        <li className="roadmap-row">
          <div className="roadmap-when" />
          <Marker kind="shipped" />
          <div className="roadmap-body">
            <h2 className="roadmap-group-title">Shipped</h2>
            <p className="muted">Nothing has shipped yet.</p>
          </div>
        </li>
      )}
      {shipped.length > HIGHLIGHTS && (
        <li className="roadmap-row roadmap-row-more">
          <div className="roadmap-when" />
          <span className="roadmap-node-spacer" aria-hidden="true" />
          <div className="roadmap-body">
            <button
              type="button"
              className="roadmap-more"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show Fewer Updates" : `View All ${shipped.length} Updates`}
              <span aria-hidden="true">{expanded ? " ↑" : " →"}</span>
            </button>
          </div>
        </li>
      )}
    </ol>
  );
}

/** Suggestions go to the same feedback inbox as the header's Send Feedback button. */
function SuggestIdea() {
  const person = usePerson(),
    task = useTask(),
    [idea, setIdea] = useState("");
  const body = idea.trim();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sent = await task.run(
      () => request("/feedback", "POST", { body, route: "/roadmap", workflow: "roadmap-suggestion" }),
      "Thanks. Your suggestion was sent."
    );
    if (sent) setIdea("");
  };
  return (
    <aside className="roadmap-suggest" aria-labelledby="roadmap-suggest-title">
      <div className="roadmap-suggest-heading">
        <h2 id="roadmap-suggest-title">Suggest an Idea</h2>
        <ChatsCircle size={56} weight="fill" aria-hidden="true" />
      </div>
      <p>What would make Foundry or Alloy better for you?</p>
      {person ? (
        <form onSubmit={event => void submit(event)}>
          <label htmlFor="roadmap-idea">Your Idea</label>
          <textarea
            id="roadmap-idea"
            value={idea}
            onChange={event => setIdea(event.target.value)}
            placeholder="Tell us what you'd like to do"
            rows={5}
            maxLength={4000}
            required
            disabled={task.pending}
          />
          <p className="roadmap-suggest-note">Please leave out passwords and payment details.</p>
          <ErrorBox error={task.error} />
          <button type="submit" className="button" disabled={task.pending || !body}>
            {task.pending ? "Sending…" : "Send Suggestion"}
          </button>
        </form>
      ) : (
        <p className="roadmap-suggest-signin">
          <Link to="/sign-in?next=%2Froadmap">Sign in</Link> to send a suggestion.
        </p>
      )}
    </aside>
  );
}

export function Roadmap() {
  return (
    <PageFrame className="roadmap-page">
      <BrowseHeader title={ROADMAP_TITLE} body={ROADMAP_INTRO} />
      <div className="roadmap-layout">
        <Timeline />
        <SuggestIdea />
      </div>
    </PageFrame>
  );
}
