import { alloyPath } from "../domain/origins";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Cube, MagnifyingGlass, Stack, X } from "@/components/icons";
import { alloyApi, type SearchResult } from "./api";
import { humanDate, useResource, useAction } from "./state";
import { Avatar, ConversationRow, Empty, ErrorNotice, Loading, PageTitle } from "./ui";
import { useAlloyBreadcrumbs } from "./PageContext";
import "./search.css";

const categories = [
  { id: "all", label: "All" },
  { id: "messages", label: "Messages" },
  { id: "artifacts", label: "Contributions" },
  { id: "conversations", label: "Conversations" },
  { id: "communities", label: "Hubs" },
  { id: "people", label: "Creators" }
];
function Match({ text, query }: { text: string; query: string }) {
  const index = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  return index < 0 || !query ? (
    <>{text}</>
  ) : (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
}
export function SearchScreen() {
  // The page's own title names it, so the context bar adds no crumb.
  useAlloyBreadcrumbs([]);
  const [params, setParams] = useSearchParams(),
    q = params.get("q") || "",
    scope = params.get("scope") === "messages" ? "messages" : "all";
  const choices = categories.filter(
    category => scope !== "messages" || !["communities", "people"].includes(category.id)
  );
  const type = choices.some(category => category.id === params.get("type"))
    ? params.get("type")!
    : "all";
  const [query, setQuery] = useState(q);
  useEffect(() => setQuery(q), [q]);
  const state = useResource<SearchResult>(
    signal => alloyApi.search(q, scope, undefined, signal),
    `alloy-search:${scope}:${q}`,
    { enabled: q.trim().length >= 2, searchOnly: true }
  );
  const paging = useAction(),
    result = state.data;
  async function more() {
    const after = result?.next;
    if (!after) return;
    await state.loadMore(
      signal => alloyApi.search(q, scope, after, signal),
      (previous, page) =>
        previous
          ? {
              ...page,
              conversations: [
                ...new Map(
                  [...previous.conversations, ...page.conversations].map(row => [row.id, row])
                ).values()
              ],
              messages: [
                ...new Map(
                  [...previous.messages, ...page.messages].map(row => [row.id, row])
                ).values()
              ],
              artifacts: [
                ...new Map(
                  [...previous.artifacts, ...page.artifacts].map(row => [row.id, row])
                ).values()
              ],
              people: [
                ...new Map([...previous.people, ...page.people].map(row => [row.id, row])).values()
              ],
              communities: [
                ...new Map(
                  [...(previous.communities || []), ...(page.communities || [])].map(row => [
                    row.id,
                    row
                  ])
                ).values()
              ]
            }
          : page
    );
  }
  const visible = (key: string) =>
    choices.some(choice => choice.id === key) && (type === "all" || type === key);
  const total = result
    ? choices
        .filter(choice => choice.id !== "all" && visible(choice.id))
        .reduce(
          (count, choice) => count + (result[choice.id as keyof SearchResult]?.length || 0),
          0
        )
    : 0;
  return (
    <div className="alloy-page alloy-pane-page alloy-global-search">
      <PageTitle title={scope === "messages" ? "Search Direct Messages" : "Search Alloy"} />
      <div className="alloy-pane-body">
        {/* The field under its label, with Clear beside it; the submit key stays in the field. */}
        <form
          className="alloy-global-search-form"
          role="search"
          onSubmit={event => {
            event.preventDefault();
            setParams({ ...Object.fromEntries(params), q: query.trim() });
          }}
        >
          <div className="alloy-global-search-control">
            <label htmlFor="alloy-global-query">
              {scope === "messages"
                ? "Search Direct Messages"
                : "Search Hubs, Conversations, Contributions, and People"}
            </label>
            <div className="alloy-global-search-field alloy-search-field">
              <button
                type="submit"
                className="alloy-icon"
                aria-label={scope === "messages" ? "Search Direct Messages" : "Search Alloy"}
              >
                <MagnifyingGlass size={16} />
              </button>
              <input
                id="alloy-global-query"
                autoFocus
                type="search"
                minLength={2}
                maxLength={200}
                value={query}
                placeholder="Search Alloy"
                onChange={event => setQuery(event.target.value)}
              />
            </div>
          </div>
          {query && (
            <button
              type="button"
              className="alloy-icon alloy-global-search-clear"
              aria-label="Clear Search"
              onClick={() => {
                setQuery("");
                const next = new URLSearchParams(params);
                next.delete("q");
                setParams(next);
              }}
            >
              <X size={16} />
            </button>
          )}
        </form>
        <nav className="alloy-tabs" aria-label="Search Categories">
          {choices.map(choice => (
            <Link
              key={choice.id}
              to={`?${new URLSearchParams({ ...Object.fromEntries(params), type: choice.id })}`}
              aria-current={type === choice.id ? "page" : undefined}
            >
              {choice.label}
            </Link>
          ))}
        </nav>
        <ErrorNotice error={state.error || paging.error} retry={() => void state.refresh()} />
        {q.trim().length < 2 ? (
          <Empty icon={MagnifyingGlass} title="Enter a Search">
            <p>Search with at least two characters.</p>
          </Empty>
        ) : state.loading && !result ? (
          <Loading label="Searching…" />
        ) : (
          result && (
            <div className="alloy-search-results">
              {visible("messages") && !!result.messages.length && (
                <section>
                  <h2 className="alloy-search-section-label">Messages matching ‘{q}’</h2>
                  <div>
                    {result.messages.map(message => (
                      <article className="alloy-search-message-row" key={message.id}>
                        <Avatar person={message.author} initials />
                        <div>
                          <p className="alloy-search-message-context">
                            <strong>{message.author?.name || "Message"}</strong>
                            <span>·</span>
                            <time dateTime={message.createdAt}>
                              {humanDate(message.createdAt)}
                            </time>
                            {message.source && (
                              <>
                                <span>·</span>
                                <span>
                                  {message.source.communityId
                                    ? `${message.source.communityName || "Hub"} / #${message.source.subject}`
                                    : message.source.kind === "dm" || message.source.kind === "group"
                                      ? "Direct Message"
                                      : "Conversation"}
                                </span>
                              </>
                            )}
                          </p>
                          <p className="alloy-search-excerpt">
                            <Match text={message.body} query={q} />
                          </p>
                        </div>
                        <Link
                          className="alloy-secondary"
                          to={alloyPath(
                            `/alloy/messages/${encodeURIComponent(message.conversationId)}?message=${encodeURIComponent(message.id)}${message.threadId ? `&thread=${encodeURIComponent(message.threadId)}` : ""}`
                          )}
                        >
                          Go to Message <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {visible("conversations") && !!result.conversations.length && (
                <section>
                  <h2>Conversations</h2>
                  {result.conversations.map(conversation => (
                    <ConversationRow key={conversation.id} conversation={conversation} />
                  ))}
                </section>
              )}
              {visible("artifacts") && !!result.artifacts.length && (
                <section>
                  <h2>Contributions</h2>
                  {result.artifacts.map(artifact => (
                    <Link
                      className="alloy-search-simple-row"
                      key={artifact.id}
                      to={alloyPath(
                        `/alloy/messages/${artifact.conversationId}?artifact=${artifact.id}`
                      )}
                    >
                      <Cube size={16} aria-hidden="true" />
                      <span>
                        <strong>{artifact.title}</strong>
                        <small>
                          {artifact.roomName ? `#${artifact.roomName} · ` : ""}Iteration{" "}
                          {artifact.latestVersion}
                        </small>
                      </span>
                    </Link>
                  ))}
                </section>
              )}
              {visible("communities") && !!result.communities?.length && (
                <section>
                  <h2>Hubs</h2>
                  {result.communities.map(hub => (
                    <Link
                      className="alloy-search-simple-row"
                      key={hub.id}
                      to={alloyPath(`/alloy/communities/${hub.id}`)}
                    >
                      <Stack size={16} aria-hidden="true" />
                      <span>
                        <strong>{hub.name}</strong>
                        <small>{hub.description}</small>
                      </span>
                    </Link>
                  ))}
                </section>
              )}
              {visible("people") && !!result.people.length && (
                <section>
                  <h2>Creators</h2>
                  {result.people.map(person => (
                    <Link
                      className="alloy-search-simple-row"
                      key={person.id}
                      to={alloyPath(`/alloy/messages/new?to=${encodeURIComponent(person.id)}`)}
                    >
                      <Avatar person={person} initials />
                      <span>
                        <strong>{person.name}</strong>
                        <small>
                          {person.service === "amity"
                            ? "AI assistant"
                            : person.handle
                              ? `@${person.handle}`
                              : ""}
                        </small>
                      </span>
                    </Link>
                  ))}
                </section>
              )}
              {!total && !state.error && (
                <Empty icon={MagnifyingGlass} title="No Matches">
                  <p>Try a different name or phrase.</p>
                </Empty>
              )}
              {result.next && (
                <div className="alloy-search-more">
                  <button
                    className="alloy-secondary"
                    disabled={paging.pending}
                    onClick={() => void paging.run(more)}
                  >
                    {paging.pending ? "Loading…" : "Load More"}
                  </button>
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}
