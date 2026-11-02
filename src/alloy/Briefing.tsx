import { useApp } from "../app/state";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { alloyApi, type BriefingEntry, type Community } from "./api";
import { humanDate, useResource } from "./state";
import { ErrorNotice, Loading } from "./ui";

const statusLabels: Record<string, string> = { "in-progress": "In Progress", "in-review": "In Review", backlog: "Backlog", blocked: "Blocked", open: "Open", resolved: "Resolved" };

const sections = [
  ["problems", "Problems and Blockers", "No Open Problems or Blockers"],
  ["work", "Current Work", "No Current Work"],
  ["catchUp", "Catch Up", "No Changes Since Your Previous Visit"],
  ["discussions", "Active Discussions", "No Recent Discussions"],
  ["decisions", "Decisions", "No Decisions or Anchors Yet"],
] as const;
export function HubBriefing({ community, controls, purpose, visitId }: { community: Community; controls: ReactNode; purpose: string; visitId: string }) {
  const { resources } = useApp();
  const [paging, setPaging] = useState(() => resources.selection(`briefing-pages:${community.id}`, { cursors: [""], page: 0 }));
  const { cursors, page } = paging;
  const changePage = (next: typeof paging) => { resources.select(`briefing-pages:${community.id}`, next); setPaging(next); };
  const visit = useRef<Promise<unknown> | undefined>(undefined);
  const state = useResource(signal => alloyApi.briefing(community.id, undefined, cursors[page], signal, "content"),
    `briefing:${community.id}:${cursors[page]}`, { hubId: community.id });
  const catchUp = useResource(async signal => {
    if (!visit.current) visit.current = alloyApi.startBriefingVisit(community.id, visitId).catch(error => { visit.current = undefined; throw error; });
    await visit.current;
    if (signal.aborted) throw new DOMException("The visit changed.", "AbortError");
    return alloyApi.briefing(community.id, visitId, cursors[page], signal, "catchup");
  }, `briefing-catchup:${community.id}:${visitId}:${cursors[page]}`, { hubId: community.id });
  const person = (id?: string) => state.data?.people.find(person => person.id === id) || catchUp.data?.people.find(person => person.id === id);
  const render = (item: BriefingEntry) => <li key={item.id}>
    <Link className="alloy-briefing-item" to={item.href}>
      <div className="alloy-briefing-item-heading"><strong>{item.title}</strong>{item.status && <span className="alloy-briefing-status">{(statusLabels[item.status] || item.status)}</span>}</div>
      {item.excerpt && item.excerpt !== item.title && <p>{item.excerpt}</p>}
      <div className="alloy-briefing-meta">{item.room ? <span>#{item.room.name}</span> : <span>Kanban Board</span>}<span>{item.kind}</span>{item.iteration !== undefined && <span>Iteration {item.iteration}</span>}{person(item.ownerId) ? <span>{person(item.ownerId)!.name}</span> : person(item.authorId) && <span>{person(item.authorId)!.name}</span>}<time dateTime={item.at} tabIndex={0} data-tooltip={new Date(item.at).toLocaleString()}>{humanDate(item.at)}</time></div>
    </Link>
  </li>;
  return <section className="alloy-briefing" aria-labelledby="hub-briefing-heading">
    <header className="alloy-briefing-heading"><div><h1 id="hub-briefing-heading">Briefing</h1>{purpose && <p>{purpose}</p>}</div>{controls}</header>
    <ErrorNotice error={state.error} retry={() => void state.refresh()} />
    {state.loading ? <Loading label="Opening Briefing…" /> : state.data && <>
      <div className="alloy-briefing-grid">{sections.map(([key, title, empty]) => <section key={key} className={`alloy-briefing-section ${key}`} aria-labelledby={`briefing-${key}`}><h2 id={`briefing-${key}`}>{title}</h2>{key === "catchUp" ? <>
        <ErrorNotice error={catchUp.error} retry={() => void catchUp.refresh()} />
        {!catchUp.data ? <p className="alloy-muted" role="status">{catchUp.error ? "Catch Up Is Unavailable" : "Preparing Catch Up…"}</p> : catchUp.data.sections.catchUp.length ? <ul>{catchUp.data.sections.catchUp.map(render)}</ul> : <p className="alloy-muted">{!catchUp.data.visit?.since ? "No Previous Visit" : empty}</p>}
      </> : state.data!.sections[key].length ? <ul>{state.data!.sections[key].map(render)}</ul> : <p className="alloy-muted">{empty}</p>}</section>)}</div>
      {(page > 0 || state.data.next) && <nav className="alloy-actions" aria-label="Briefing Pages"><button disabled={!page} onClick={() => changePage({ cursors, page: page - 1 })}>Previous Rooms</button>{state.data.next && <button onClick={() => { changePage({ cursors: [...cursors.slice(0, page + 1), state.data!.next!], page: page + 1 }); }}>More Rooms</button>}</nav>}
    </>}
  </section>;
}
