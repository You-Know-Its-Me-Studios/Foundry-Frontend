import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChatCircle, MagnifyingGlass, UsersThree } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { alloyApi, type Person } from "./api";
import { personMessageDestination } from "./conversations";
import { useAction, useAlloy, useResource, useTaskScope } from "./state";
import { Avatar, Empty, ErrorNotice, Loading, PageTitle } from "./ui";
import "./people.css";

export function PeopleDirectory() {
  const actor = usePerson()!, { home, refresh } = useAlloy(), navigate = useNavigate();
  const [params, setParams] = useSearchParams(), query = (params.get("q") || "").trim().slice(0, 200);
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const results = useResource(signal => alloyApi.directory(query, undefined, signal), `alloy-directory:${actor.id}:${query}`, { searchOnly: true });
  const opening = useAction(), paging = useAction(), currentTask = useTaskScope(`directory:${query}`);
  const people = results.data?.people || [], bots = results.data?.bots || [];
  const available = people.length + bots.length;
  function openBot(bot: Person) {
    if (bot.service !== "flux") return;
    void opening.run(async () => {
      const conversation = await alloyApi.fluxConversation();
      if (!currentTask()) return;
      navigate(`/alloy/messages/${encodeURIComponent(conversation.id)}`);
      await refresh();
    });
  }
  const userRow = (person: Person) => <li className="alloy-directory-row" key={person.id}>
    <div className="alloy-directory-identity"><Avatar person={person} /><div><div className="alloy-directory-name-line"><Link className="alloy-directory-name" to={`/people/${encodeURIComponent(person.id)}`} target="_blank" rel="noopener noreferrer">{person.name}</Link>{person.demo && <span className="alloy-status">Demo</span>}</div>{person.handle && <span className="alloy-directory-meta">@{person.handle}</span>}{person.role && <span className="alloy-directory-meta">{person.role}</span>}</div></div>
    <Link className="alloy-secondary" to={personMessageDestination(person.id, actor.id, home?.conversations || [])}><ChatCircle size={16} aria-hidden="true" />Message<span className="sr-only"> {person.name}</span></Link>
  </li>;
  return <div className="alloy-page alloy-people-page">
    <PageTitle title="People" />
    <p className="alloy-directory-intro">Find people and system assistants available to you.</p>
    <form role="search" aria-label="People directory" className="alloy-directory-search" onSubmit={event => { event.preventDefault(); const q = input.trim(); setParams(q ? { q } : {}); }}>
      <label className="alloy-directory-search-field"><MagnifyingGlass size={18} aria-hidden="true" /><span className="sr-only">Search people by name or handle</span><input type="search" value={input} maxLength={200} placeholder="Search a name or handle" onChange={event => setInput(event.target.value)} /></label>
      <button className="alloy-primary" type="submit">Search</button>
      {query && <button className="alloy-secondary" type="button" onClick={() => { setInput(""); setParams({}); }}>Clear</button>}
    </form>
    <ErrorNotice error={results.error} retry={() => void results.refresh()} />
    <ErrorNotice error={opening.error} />
    {results.loading ? <Loading label={query ? "Searching people…" : "Loading people…"} /> : results.loaded && !available && !results.error ? <Empty title={query ? "No Matching People" : "No People Available"}><p>{query ? "Try another name or handle, or clear the search to browse." : "There are no people or system assistants available to this account right now."}</p></Empty> : null}
    {results.loaded && available > 0 && <>
      <p className="alloy-directory-summary" role="status">{query ? `Results for “${query}”` : "Browse your directory"}{results.refreshing ? " · Updating…" : ""}</p>
      {bots.length > 0 && <section className="alloy-directory-section" aria-labelledby="alloy-directory-bots"><h2 id="alloy-directory-bots">System Assistants</h2><ul className="alloy-directory-list">{bots.map(bot => <li className="alloy-directory-row" key={bot.id}>
        <div className="alloy-directory-identity"><Avatar person={bot} /><div><strong className="alloy-directory-name">{bot.name}</strong><span className="alloy-directory-meta">AI assistant · Private chat</span></div></div>
        <button className="alloy-primary" type="button" disabled={opening.pending || bot.service !== "flux"} onClick={() => openBot(bot)}>{opening.pending ? "Opening…" : "Open Chat"}<span className="sr-only"> with {bot.name}</span></button>
      </li>)}</ul></section>}
      <section className="alloy-directory-section" aria-labelledby="alloy-directory-users"><h2 id="alloy-directory-users"><UsersThree size={17} aria-hidden="true" />People</h2>{people.length ? <ul className="alloy-directory-list">{people.map(userRow)}</ul> : <p className="alloy-muted">{query ? "No people match this search." : "No other people are currently discoverable by this account."}</p>}</section>
      <ErrorNotice error={paging.error} />
      {results.data?.next && <div className="alloy-directory-more"><button className="alloy-secondary" type="button" disabled={paging.pending} onClick={() => void paging.run(() => results.loadMore(signal => alloyApi.directory(query, results.data!.next, signal), (previous, page) => ({ ...page, bots: previous?.bots || page.bots, people: [...new Map([...(previous?.people || []), ...page.people].map(person => [person.id, person])).values()] })))}>{paging.pending ? "Loading More…" : "Load More People"}</button></div>}
    </>}
  </div>;
}
