import { alloyPath } from "../domain/origins";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { MagnifyingGlass, ArrowUpRight, ChatCircle, UsersThree, X } from "@/components/icons";
import { usePerson } from "../app/state";
import { alloyApi, type Person } from "./api";
import { personMessageDestination } from "./conversations";
import { useAction, useAlloy, useResource, useTaskScope } from "./state";
import { Avatar, Empty, ErrorNotice, Loading, PageTitle } from "./ui";
import { useAlloyBreadcrumbs } from "./PageContext";
import "./people.css";
import { profilePath } from "../domain/profile-path";

export function PeopleDirectory() {
  const actor = usePerson()!,
    { home, refresh } = useAlloy(),
    navigate = useNavigate();
  // The page's own title names it, so the context bar adds no crumb.
  useAlloyBreadcrumbs([]);
  const [params, setParams] = useSearchParams(),
    query = (params.get("q") || "").trim().slice(0, 200);
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const results = useResource(
    signal => alloyApi.directory(query, undefined, signal),
    `alloy-directory:${actor.id}:${query}`,
    { searchOnly: true }
  );
  const opening = useAction(),
    paging = useAction(),
    currentTask = useTaskScope(`directory:${query}`);
  const people = results.data?.people || [],
    bots = results.data?.bots || [];
  const nextCursor = results.data?.next;
  const available = people.length + bots.length;
  function openBot(bot: Person) {
    if (bot.service !== "amity") return;
    void opening.run(async () => {
      const conversation = await alloyApi.amityConversation();
      if (!currentTask()) return;
      navigate(alloyPath(`/alloy/messages/${encodeURIComponent(conversation.id)}`));
      await refresh();
    });
  }
  // A person's row: portrait, name over role and handle, the Sample mark, then Message and
  // View Profile.
  const userRow = (person: Person) => (
    <li className="alloy-directory-row" key={person.id}>
      <Avatar person={person} initials />
      <div className="alloy-directory-identity">
        <Link
          className="alloy-directory-name"
          to={profilePath(person)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {person.name}
        </Link>
        {(person.role || person.handle) && (
          <span className="alloy-directory-meta">
            {person.role}
            {person.role && person.handle && " · "}
            {person.handle && `@${person.handle}`}
          </span>
        )}
      </div>
      {person.demo && <span className="alloy-status">Sample</span>}
      <div className="alloy-directory-actions">
        <Link
          className="alloy-secondary"
          to={personMessageDestination(person.id, actor.id, home?.conversations || [])}
        >
          <ChatCircle size={16} aria-hidden="true" />
          Message<span className="sr-only"> {person.name}</span>
        </Link>
        <Link
          className="alloy-text-action"
          to={profilePath(person)}
          target="_blank"
          rel="noopener noreferrer"
        >
          View Profile <ArrowUpRight size={16} aria-hidden="true" />
          <span className="sr-only"> of {person.name}</span>
        </Link>
      </div>
    </li>
  );
  return (
    <div className="alloy-page alloy-pane-page alloy-people-page">
      <PageTitle title="People" description="Find people and assistants in your directory." />
      <div className="alloy-pane-body">
        <form
          role="search"
          aria-label="People directory"
          className="alloy-directory-search"
          onSubmit={event => {
            event.preventDefault();
            const q = input.trim();
            setParams(q ? { q } : {});
          }}
        >
          <label className="alloy-directory-search-label" htmlFor="alloy-people-search">
            Search people by name or handle
          </label>
          <div className="alloy-directory-search-field">
            <button type="submit" className="alloy-icon" aria-label="Search People">
              <MagnifyingGlass size={16} />
            </button>
            <input
              id="alloy-people-search"
              type="search"
              value={input}
              maxLength={200}
              placeholder="Search people or handles"
              onChange={event => setInput(event.target.value)}
            />
            {query && (
              <button
                className="alloy-icon"
                type="button"
                aria-label="Clear Search"
                onClick={() => {
                  setInput("");
                  setParams({});
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </form>
        <ErrorNotice error={results.error} retry={() => void results.refresh()} />
        <ErrorNotice error={opening.error} />
        {results.loading ? (
          <Loading label={query ? "Searching people…" : "Loading people…"} />
        ) : results.loaded && !available && !results.error ? (
          <Empty
            icon={query ? MagnifyingGlass : UsersThree}
            title={query ? "No Matching People" : "No People Available"}
          >
            <p>
              {query
                ? "Try another name or handle, or clear the search to browse."
                : "No people or assistants are available right now."}
            </p>
          </Empty>
        ) : null}
        {results.loaded && available > 0 && (
          <>
            <p className="alloy-directory-status" role="status">
              {query ? `Results for “${query}”` : "Browse your directory"}
              {results.refreshing ? " · Updating…" : ""}
            </p>
            <section className="alloy-directory-section" aria-labelledby="alloy-directory-users">
              <h2 id="alloy-directory-users">People</h2>
              {people.length ? (
                <ul className="alloy-directory-list">{people.map(userRow)}</ul>
              ) : (
                <p className="alloy-muted">
                  {query
                    ? "No people match this search."
                    : "No other people are available right now."}
                </p>
              )}
            </section>
            <ErrorNotice error={paging.error} />
            {nextCursor && (
              <div className="alloy-directory-more">
                <button
                  className="alloy-secondary"
                  type="button"
                  disabled={paging.pending}
                  onClick={() =>
                    void paging.run(() =>
                      results.loadMore(
                        signal => alloyApi.directory(query, nextCursor, signal),
                        (previous, page) => ({
                          ...page,
                          bots: previous?.bots || page.bots,
                          people: [
                            ...new Map(
                              [...(previous?.people || []), ...page.people].map(person => [
                                person.id,
                                person
                              ])
                            ).values()
                          ]
                        })
                      )
                    )
                  }
                >
                  {paging.pending ? "Loading More…" : "Load More"}
                </button>
              </div>
            )}
            {bots.length > 0 && (
              <section
                className="alloy-directory-section alloy-directory-assistants"
                aria-labelledby="alloy-directory-bots"
              >
                <h2 id="alloy-directory-bots">System Assistants</h2>
                <ul className="alloy-directory-list">
                  {bots.map(bot => (
                    <li className="alloy-directory-row alloy-directory-bot" key={bot.id}>
                      <Avatar person={bot} />
                      <div className="alloy-directory-identity">
                        <strong className="alloy-directory-name">{bot.name}</strong>
                        <span className="alloy-directory-meta">Private text conversation</span>
                      </div>
                      <span className="alloy-status">AI assistant</span>
                      <div className="alloy-directory-actions">
                        <button
                          className="alloy-secondary"
                          type="button"
                          disabled={opening.pending || bot.service !== "amity"}
                          onClick={() => openBot(bot)}
                        >
                          <ChatCircle size={16} aria-hidden="true" />
                          {opening.pending ? "Opening…" : "Open Chat"}
                          <span className="sr-only"> with {bot.name}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
