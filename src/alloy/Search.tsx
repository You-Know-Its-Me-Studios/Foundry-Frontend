import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { alloyApi } from "./api";
import { humanDate, useResource } from "./state";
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
  const state = useResource(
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
  useEffect(() => setQuery(q), [q]);
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="SEARCH" title="Find your place in the work." />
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
          aria-label={scope === "messages" ? "Search direct messages" : "Search hubs, conversations, contributions, and people"}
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
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Searching…" />
      ) : q.length < 2 ? (
        <Empty title="A conversation, a person, a contribution">
          <p>Search with at least two characters.</p>
        </Empty>
      ) : (
        state.data && (
          <div className="alloy-search-results">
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
              <Empty title="No matches yet">
                <p>Try a different name or phrase.</p>
              </Empty>
            )}
          </div>
        )
      )}
    </div>
  );
}
