import { alloyPath } from "../domain/origins";
import { useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ChatCircle,
  MagnifyingGlass,
  Plus,
  Tray,
  UsersThree,
  X
} from "@/components/icons";
import { usePerson } from "../app/state";
import { alloyApi, type Person } from "./api";
import { useAction, useAlloy, useResource, useTaskScope } from "./state";
import {
  Avatar,
  ConversationAvatar,
  ConversationRow,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle
} from "./ui";
import { directConversations, isDirectConversation } from "./conversations";
import { useAlloyBreadcrumbs } from "./PageContext";
import "./conversations.css";

export function Conversations() {
  const { home, loading, error, refresh, loadPage } = useAlloy(),
    actor = usePerson()!;
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    [query, setQuery] = useState(""),
    searchId = useId();
  const paging = useAction(),
    action = useAction(refresh);
  const conversations = directConversations(home?.conversations || []);
  const requests = conversations.filter(
    conversation => conversation.requestState === "pending" && conversation.requestBy !== actor.id
  );
  const invitations = (home?.conversationRequests || []).filter(isDirectConversation);
  const requestTab = params.get("tab") === "requests",
    requestCount = requests.length + invitations.length;
  // The page's own title names the place, so the context bar does not repeat it.
  useAlloyBreadcrumbs([]);
  if (loading && !home) return <Loading page label="Opening Messages…" />;
  if (!home)
    return (
      <div className="alloy-page">
        <ErrorNotice
          error={error || "Direct messages could not load."}
          retry={() => void refresh()}
        />
      </div>
    );
  return (
    <div className="alloy-page alloy-pane-page alloy-dm-inbox">
      <PageTitle title="Direct Messages" description="Conversations with people and assistants.">
        <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
          <Plus size={16} />
          New Conversation
        </Link>
      </PageTitle>
      <div className="alloy-pane-body alloy-dm-inbox-body">
        <nav className="alloy-tabs" aria-label="Direct Messages Views">
          <Link to={alloyPath("/alloy/messages")} aria-current={!requestTab ? "page" : undefined}>
            Conversations
          </Link>
          <Link
            to={alloyPath("/alloy/messages?tab=requests")}
            aria-current={requestTab ? "page" : undefined}
          >
            Requests
            {requestCount > 0 && <span className="alloy-sidebar-unread">{requestCount}</span>}
          </Link>
        </nav>
        <ErrorNotice error={error || paging.error || action.error} retry={() => void refresh()} />
        {requestTab ? (
          <section className="alloy-dm-requests">
            <p className="alloy-page-description">
              Accept a request to continue the conversation.
            </p>
            {requests.map(conversation => (
              <article className="alloy-dm-request" key={conversation.id}>
                <ConversationAvatar conversation={conversation} />
                <div className="alloy-dm-request-copy">
                  <h2>
                    {conversation.peer?.name || conversation.subject}
                    {conversation.peer?.handle && <small>@{conversation.peer.handle}</small>}
                  </h2>
                  <p>{conversation.lastMessage || "A new conversation request."}</p>
                </div>
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() => alloyApi.conversationAction(conversation.id, "accept"))
                    }
                  >
                    Accept
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() => alloyApi.conversationAction(conversation.id, "decline"))
                    }
                  >
                    Decline
                  </button>
                  <Link to={alloyPath(`/alloy/messages/${conversation.id}`)}>Review Request</Link>
                </div>
              </article>
            ))}
            {invitations.map(invitation => (
              <article className="alloy-dm-request" key={invitation.id}>
                <span className="alloy-conversation-avatar" aria-hidden="true">
                  <UsersThree size={18} />
                </span>
                <div className="alloy-dm-request-copy">
                  <h2>{invitation.subject}</h2>
                  <p>Invitation to a direct conversation.</p>
                </div>
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() => alloyApi.conversationAction(invitation.id, "accept"))
                    }
                  >
                    Accept
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() => alloyApi.conversationAction(invitation.id, "decline"))
                    }
                  >
                    Decline
                  </button>
                </div>
              </article>
            ))}
            {!requestCount && (
              <Empty icon={Tray} title="No Message Requests">
                <p>New conversation requests will appear here.</p>
              </Empty>
            )}
            {home.pages?.invitations && (
              <button
                className="alloy-secondary"
                disabled={paging.pending}
                onClick={() =>
                  void paging.run(() => loadPage("invitations", undefined, home.pages?.invitations))
                }
              >
                More Requests
              </button>
            )}
          </section>
        ) : (
          <>
            <form
              className="alloy-inbox-search"
              role="search"
              aria-label="Search Direct Messages"
              onSubmit={event => {
                event.preventDefault();
                if (query.trim())
                  navigate(
                    alloyPath(`/alloy/search?scope=messages&q=${encodeURIComponent(query.trim())}`)
                  );
              }}
            >
              <label htmlFor={searchId}>Find a Direct Message</label>
              <div className="alloy-search-field">
                <button type="submit" className="alloy-icon" aria-label="Search Direct Messages">
                  <MagnifyingGlass size={16} />
                </button>
                <input
                  id={searchId}
                  type="search"
                  placeholder="Search Direct Messages"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
              </div>
            </form>
            {conversations.length ? (
              <div className="alloy-conversation-list">
                {conversations.map(conversation => (
                  <ConversationRow conversation={conversation} key={conversation.id} />
                ))}
                {home.pages?.direct && (
                  <button
                    className="alloy-secondary"
                    disabled={paging.pending}
                    onClick={() =>
                      void paging.run(() => loadPage("direct", undefined, home.pages?.direct))
                    }
                  >
                    Load More Direct Messages
                  </button>
                )}
              </div>
            ) : (
              <Empty icon={ChatCircle} title="No Direct Messages Yet">
                <p>Start a conversation with people or an assistant.</p>
                <Link className="alloy-secondary" to={alloyPath("/alloy/messages/new")}>
                  Start a Conversation
                </Link>
              </Empty>
            )}
          </>
        )}
      </div>
    </div>
  );
}
export function NewConversationScreen() {
  const [params] = useSearchParams();
  const { home, loading, error, refresh } = useAlloy();
  // Amity AI has its own entry page; an older link never shows this composer on the way there.
  if (params.get("to") === "amity-ai")
    return <Navigate replace to={alloyPath("/alloy/amity")} />;
  if (loading && !home) return <Loading page label="Opening New Message…" />;
  if (!home)
    return (
      <div className="alloy-page">
        <ErrorNotice
          error={error || "Your conversations could not load."}
          retry={() => void refresh()}
        />
      </div>
    );
  return (
    <NewConversation
      key={params.get("to") || "new"}
      initialPerson={params.get("to") || undefined}
    />
  );
}
function NewConversation({ initialPerson }: { initialPerson?: string }) {
  const navigate = useNavigate(),
    actor = usePerson()!,
    { refresh } = useAlloy();
  const [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [selectedPeople, setSelectedPeople] = useState<Person[]>([]);
  const results = useResource(
    signal => alloyApi.directory(search, undefined, signal),
    `alloy-recipient-directory:${search}`,
    { searchOnly: true }
  );
  const recipient = useResource(
    signal => alloyApi.person(initialPerson!, signal),
    `alloy-person:${initialPerson || ""}`,
    { enabled: !!initialPerson }
  );
  const action = useAction(),
    clientId = useRef(crypto.randomUUID()),
    mounted = useTaskScope(`new-conversation:${initialPerson || ""}`);
  const people = [
    ...new Map(
      [
        ...selectedPeople,
        ...(recipient.data ? [recipient.data] : []),
        ...(results.data?.people || [])
      ].map(person => [person.id, person])
    ).values()
  ].filter(person => person.id !== actor.id && !person.service && person.kind !== "bot");
  const initializedRecipient = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!recipient.data || initializedRecipient.current === recipient.data.id) return;
    initializedRecipient.current = recipient.data.id;
    setSelectedPeople([recipient.data]);
  }, [recipient.data]);
  const openAmity = () =>
    action.run(async () => {
      const conversation = await alloyApi.amityConversation();
      if (mounted()) navigate(alloyPath(`/alloy/messages/${conversation.id}`));
      await refresh();
    });
  const nextCursor = results.data?.next;
  return (
    <div className="alloy-page alloy-pane-page alloy-compose-page">
      <PageTitle
        title="New Conversation"
        description="Start a conversation with people or an assistant."
      >
        <Link className="alloy-secondary alloy-back-link" to={alloyPath("/alloy/messages")}>
          <ArrowLeft size={16} />
          Back to Direct Messages
        </Link>
      </PageTitle>
      <div className="alloy-pane-body alloy-recipient-form">
        <ErrorNotice
          error={action.error || results.error || recipient.error}
          retry={() => void results.refresh()}
        />
        <form
          className="alloy-recipient-search"
          role="search"
          onSubmit={event => {
            event.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label htmlFor="alloy-recipient-search">To</label>
          <div className="alloy-search-field">
            <button type="submit" className="alloy-icon" aria-label="Find People">
              <MagnifyingGlass size={16} />
            </button>
            <input
              id="alloy-recipient-search"
              autoFocus
              type="search"
              placeholder="Search people or handles"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </div>
        </form>
        {!!selectedPeople.length && (
          <div className="alloy-selected-recipients">
            {selectedPeople.map(person => (
              <button
                type="button"
                key={person.id}
                onClick={() =>
                  setSelectedPeople(previous =>
                    previous.filter(selected => selected.id !== person.id)
                  )
                }
                aria-label={`Remove ${person.name}`}
              >
                {person.name}
                <X size={16} />
              </button>
            ))}
          </div>
        )}
        <section className="alloy-recipient-list">
          <h2>People</h2>
          {results.loading && <Loading label="Loading People…" />}
          {people.map(person => (
            <label className="alloy-recipient-row" key={person.id}>
              <input
                type="checkbox"
                checked={selectedPeople.some(selected => selected.id === person.id)}
                onChange={event =>
                  setSelectedPeople(previous =>
                    event.target.checked
                      ? [...previous.filter(selected => selected.id !== person.id), person]
                      : previous.filter(selected => selected.id !== person.id)
                  )
                }
              />
              <Avatar person={person} />
              <span>
                <strong>{person.name}</strong>
                <small>{person.handle && `@${person.handle}`}</small>
              </span>
            </label>
          ))}
          {results.loaded && !people.length && !results.error && (
            <p className="alloy-muted">
              {search
                ? "No people match this search."
                : "No one else is available to message right now."}
            </p>
          )}
          {nextCursor && (
            <button
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() =>
                void action.run(() =>
                  results.loadMore(
                    signal => alloyApi.directory(search, nextCursor, signal),
                    (previous, page) => ({
                      ...page,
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
              More People
            </button>
          )}
        </section>
        {!!results.data?.bots.length && (
          <section className="alloy-recipient-bots">
            <h2>System Assistants</h2>
            {results.data.bots.map(bot => (
              <div className="alloy-recipient-row" key={bot.id}>
                <Avatar person={bot} />
                <span>
                  <strong>
                    {bot.name}
                    <span className="alloy-status">AI assistant</span>
                  </strong>
                  <small>Private text conversation</small>
                </span>
                <button
                  type="button"
                  className="alloy-secondary"
                  disabled={action.pending || bot.service !== "amity"}
                  onClick={() => void openAmity()}
                >
                  Open Chat
                </button>
              </div>
            ))}
          </section>
        )}
        <p className="alloy-recipient-count">
          {selectedPeople.length + 1}{" "}
          {selectedPeople.length
            ? "people in this conversation, including you"
            : "person selected: you"}
        </p>
        <div className="alloy-actions">
          <button
            type="button"
            className="alloy-primary"
            disabled={!selectedPeople.length || action.pending}
            onClick={() =>
              void action.run(async () => {
                const conversation = await alloyApi.createConversation({
                  kind: selectedPeople.length === 1 ? "dm" : "group",
                  participantIds: selectedPeople.map(person => person.id),
                  subject: "",
                  clientId: clientId.current
                });
                if (mounted()) navigate(alloyPath(`/alloy/messages/${conversation.id}`));
                await refresh();
              })
            }
          >
            {action.pending ? "Opening…" : "Open Conversation"}
          </button>
          <Link className="alloy-secondary" to={alloyPath("/alloy/messages")}>
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
