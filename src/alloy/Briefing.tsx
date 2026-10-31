import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { alloyApi, type BriefingEntry, type Community } from "./api";
import { humanDate, useAlloy, useResource } from "./state";
import { ErrorNotice, Loading, membershipLabels, spaceListingLabel } from "./ui";

const sections = [
  ["problems", "Problems and Blockers", "No Open Problems or Blockers"],
  ["work", "Current Work", "No Current Work"],
  ["catchUp", "Catch Up", "No Changes Since Your Previous Visit"],
  ["discussions", "Active Discussions", "No Recent Discussions"],
  ["decisions", "Decisions", "No Decisions or Anchors Yet"],
] as const;
export function HubBriefing({ community, controls, purpose }: { community: Community; controls: ReactNode; purpose: string }) {
  const { messaging } = useAlloy();
  const [visitId] = useState(() => crypto.randomUUID());
  const [cursors, setCursors] = useState<string[]>([""]);
  const [page, setPage] = useState(0);
  const visit = useRef<Promise<unknown> | undefined>(undefined);
  const state = useResource(async signal => {
    if (!visit.current) visit.current = alloyApi.startBriefingVisit(community.id, visitId).catch(error => { visit.current = undefined; throw error; });
    await visit.current;
    return alloyApi.briefing(community.id, visitId, cursors[page], signal);
  }, `${community.id}:${visitId}:${cursors[page]}`);
  const current = useRef(state.data);
  current.current = state.data;
  useEffect(() => {
    let active = true, busy = false, dirty = false;
    async function refresh() {
      if (busy) { dirty = true; return; }
      busy = true;
      try { do { dirty = false; await state.refresh(); } while (active && dirty); }
      finally { busy = false; }
    }
    const off = messaging.onEvent(event => {
      const invalid = event.type === "reset" || /^(access|membership|community)\./.test(event.type) || event.type === "sources.changed" || event.type === "conversation.revoked";
      if (invalid) { state.invalidate(); void refresh(); }
      else if ((event.communityId === community.id || current.current && Object.values(current.current.sections).flat().some(item => item.room.id === event.conversationId)) && /^(message|artifact|request|pin)\./.test(event.type)) void refresh();
      else if (event.conversation?.communityId === community.id && /^(message|artifact|request|pin)\./.test(event.type)) void refresh();
    });
    return () => { active = false; off(); };
  }, [messaging, community.id, state.refresh, state.invalidate]);
  const person = (id?: string) => state.data?.people.find(person => person.id === id);
  const render = (item: BriefingEntry) => <li key={item.id}>
    <Link className="alloy-briefing-item" to={item.href}>
      <div className="alloy-briefing-item-heading"><strong>{item.title}</strong>{item.status && <span className="alloy-briefing-status">{item.status === "in-progress" ? "In Progress" : item.status === "open" ? "Open" : "Resolved"}</span>}</div>
      {item.excerpt && item.excerpt !== item.title && <p>{item.excerpt}</p>}
      <div className="alloy-briefing-meta"><span>#{item.room.name}</span><span>{item.kind}</span>{item.iteration !== undefined && <span>Iteration {item.iteration}</span>}{person(item.ownerId) ? <span>{person(item.ownerId)!.name}</span> : person(item.authorId) && <span>{person(item.authorId)!.name}</span>}<time dateTime={item.at} tabIndex={0} data-tooltip={new Date(item.at).toLocaleString()}>{humanDate(item.at)}</time></div>
    </Link>
  </li>;
  return <section className="alloy-briefing" aria-labelledby="hub-briefing-heading">
    <header className="alloy-briefing-heading"><div><h1 id="hub-briefing-heading">Briefing</h1>{purpose && <p>{purpose}</p>}<div className="alloy-briefing-meta"><span>{community.memberCount} {community.memberCount === 1 ? "Member" : "Members"}</span><span>{membershipLabels[community.visibility]}</span><span>{spaceListingLabel(community)}</span></div></div>{controls}</header>
    <ErrorNotice error={state.error} retry={() => void state.refresh()} />
    {state.loading ? <Loading label="Opening Briefing…" /> : state.data && <>
      <div className="alloy-briefing-grid">{sections.map(([key, title, empty]) => <section key={key} className={`alloy-briefing-section ${key}`} aria-labelledby={`briefing-${key}`}><h2 id={`briefing-${key}`}>{title}</h2>{state.data!.sections[key].length ? <ul>{state.data!.sections[key].map(render)}</ul> : <p className="alloy-muted">{key === "catchUp" && !state.data!.visit.since ? "No Previous Visit" : empty}</p>}</section>)}</div>
      {(page > 0 || state.data.next) && <nav className="alloy-actions" aria-label="Briefing Pages"><button disabled={!page} onClick={() => setPage(page - 1)}>Previous Rooms</button>{state.data.next && <button onClick={() => { setCursors(current => [...current.slice(0, page + 1), state.data!.next!]); setPage(page + 1); }}>More Rooms</button>}</nav>}
    </>}
  </section>;
}
