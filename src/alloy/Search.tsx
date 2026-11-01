import { useEffect, useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { alloyApi } from "./api";
import { humanDate, useResource, useAlloy, useAction, useTaskScope } from "./state";
import {
  Avatar,
  ConversationCard,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
} from "./ui";

export function SearchScreen() {
  const [params, setParams] = useSearchParams(),
    q = params.get("q") || "",
    scope = params.get("scope") === "messages" ? "messages" : "all",
    [query, setQuery] = useState(q);
  const isCurrentTask = useTaskScope(`${scope}:${q}`);
  const accessEpoch = useRef(0);
  const global = useAlloy(), paging = useAction();
  const state = useResource<import("./api").SearchResult>(
    () =>
      q.trim().length >= 2
        ? alloyApi.search(q, scope)
        : Promise.resolve({
            conversations: [],
            messages: [],
            artifacts: [],
            people: [],
            communities: [],
          }),
    `${scope}:${q}`,
  );
  useEffect(() => global.messaging.onEvent(event => { if (event.type === "reset" || event.type === "sources.changed" || event.type === "conversation.revoked" || /^(access|membership|community)\./.test(event.type)) { accessEpoch.current++; state.invalidate(); void state.refresh(); } }), [global.messaging, state.refresh]);
  async function more() {
    const after = state.data?.next; if (!after) return;
    const epoch = accessEpoch.current;
    const page = await alloyApi.search(q, scope, after);
    if (!isCurrentTask() || epoch !== accessEpoch.current) return;
    state.setData(previous => previous ? { ...page,
      conversations: [...new Map([...previous.conversations, ...page.conversations].map(c => [c.id, c])).values()],
      messages: [...new Map([...previous.messages, ...page.messages].map(m => [m.id, m])).values()],
      people: [...new Map([...previous.people, ...page.people].map(p => [p.id, p])).values()],
      artifacts: [...new Map([...previous.artifacts, ...page.artifacts].map(a => [a.id, a])).values()],
      communities: [...new Map([...(previous.communities || []), ...(page.communities || [])].map(c => [c.id, c])).values()],
    } : page);
  }
  useEffect(() => setQuery(q), [q]);
  return (
    <div className="alloy-page">
      <PageTitle title={scope === "messages" ? "Search Messages" : "Search"} />
      <form
        className="alloy-search-form"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q: query.trim(), ...(scope === "messages" ? { scope } : {}) });
        }}
      >
        <MagnifyingGlass size={22} />
        <input
          autoFocus
          aria-label={scope === "messages" ? "Search Direct Messages" : "Search Hubs, Conversations, Contributions, and People"}
          minLength={2}
          required
          placeholder={scope === "messages" ? "Search direct messages…" : "Search hubs, conversations, contributions, and people…"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="alloy-primary">Search</button>
      </form>
      <p className="alloy-muted">
        {scope === "messages" ? "Search your direct and group messages, including your private Flux AI conversation." : "Find listed hubs, and conversations and contributions you have access to."}
      </p>
      <ErrorNotice error={state.error || paging.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Searching…" />
      ) : q.length < 2 ? (
        <Empty title="Enter a Search">
          <p>Search with at least two characters.</p>
        </Empty>
      ) : (
        state.data && (
          <div className="alloy-search-results">
            {state.data.next && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(more)}>More Results</button>}
            {!!state.data.communities?.length && (
              <section>
                <h2>Hubs</h2>
                <div className="alloy-card-grid">
                  {state.data.communities.map((community) => (
                    <Link
                      key={community.id}
                      className="alloy-panel"
                      to={`/alloy/communities/${community.id}`}
                    >
                      <h3>{community.name}</h3>
                      {community.description && <p>{community.description}</p>}
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {state.data.people?.length > 0 && (
              <section>
                <h2>People</h2>
                <div className="alloy-card-grid">
                  {state.data.people.map((person) => (
                    <Link
                      key={person.id}
                      className="alloy-room-card"
                      to={`/alloy/messages/new?to=${encodeURIComponent(person.id)}`}
                    >
                      <Avatar person={person} />
                      <div>
                        <h3>{person.name}</h3>
                        <p>@{person.handle}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {state.data.conversations?.length > 0 && (
              <section>
                <h2>Conversations</h2>
                <div className="alloy-card-grid">
                  {state.data.conversations.map((c) => (
                    <ConversationCard key={c.id} conversation={c} />
                  ))}
                </div>
              </section>
            )}
            {state.data.messages?.length > 0 && (
              <section>
                <h2>Messages</h2>
                <div className="alloy-stack">
                  {state.data.messages.map((message) => (
                    <Link
                      className="alloy-panel"
                      to={`/alloy/messages/${message.conversationId}?message=${message.id}`}
                      key={message.id}
                    >
                      <p>{message.body}</p>
                      <small>{humanDate(message.createdAt)}</small>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {state.data.artifacts?.length > 0 && (
              <section>
                <h2>Contributions</h2>
                <div className="alloy-card-grid">
                  {state.data.artifacts.map((artifact) => (
                    <Link
                      key={artifact.id}
                      className="alloy-panel"
                      to={`/alloy/messages/${artifact.conversationId}?artifact=${artifact.id}`}
                    >
                      <h3>{artifact.title}</h3>
                      <p>
                        {artifact.kind} · Iteration {artifact.latestVersion}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {![
              state.data.people,
              state.data.conversations,
              state.data.messages,
              state.data.artifacts,
              state.data.communities,
            ].some((items) => items?.length) && (
              <Empty title="No Matches Yet">
                <p>Try a different name or phrase.</p>
              </Empty>
            )}
          </div>
        )
      )}
    </div>
  );
}
