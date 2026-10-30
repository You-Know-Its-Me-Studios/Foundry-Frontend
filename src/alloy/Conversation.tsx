import { Fragment, useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BellSlash,
  ChatCircle,
  Check,
  DotsThree,
  File,
  Flag,
  FolderOpen,
  Hash,
  MagnifyingGlass,
  PaperPlaneTilt,
  Paperclip,
  PencilSimple,
  Plus,
  Anchor,
  ArrowBendUpLeft,
  Trash,
  UsersThree,
  X,
  ThumbsUp,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { request } from "../services/api";
import {
  alloyApi,
  assignableRole,
  type Conversation,
  type Detail,
  type Message,
  type Person,
  type WorkRequest,
} from "./api";
import {
  errorText,
  useAction,
  useAlloy,
  useResource,
  useTaskScope,
} from "./state";
import {
  Avatar,
  ConversationAvatar,
  ConversationRow,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  TaskPage,
  spaceTypeLabel,
} from "./ui";
import {
  mergeMessages,
  outboxKey,
  readOutbox,
  reconcileOutbox,
  type OutgoingMessage,
} from "./drafts";
import { useDraft } from "./useDraft";
import { ArtifactCreator, Worktable } from "./Worktable";
import { directConversations } from "./conversations";
import { FluxAnswer, FluxRequestActivity, fluxApi } from "./Flux";
import { useSlashCommands } from "./SlashCommands";
import { ActionPopover } from "./ActionPopover";

export function Conversations() {
  const { home, loading } = useAlloy();
  const [limit, setLimit] = useState(50);
  const conversations = directConversations(home?.conversations || []);
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle title="Messages">
        <div className="alloy-messages-actions">
          <Link className="alloy-primary" to="/alloy/messages/new">
            <Plus size={18} /> New Conversation
          </Link>
          <Link className="alloy-secondary" to="/alloy/search?scope=messages">Search Messages</Link>
        </div>
      </PageTitle>
      {conversations.length ? (
        <div className="alloy-conversation-list">
          {conversations.slice(0, limit).map((conversation) => (
            <ConversationRow
              conversation={conversation}
              key={conversation.id}
            />
          ))}
          {conversations.length > limit && <button className="alloy-secondary" onClick={() => setLimit(limit + 50)}>Load More Conversations</button>}
        </div>
      ) : (
        <Empty title="No Direct Conversations Yet">
          <p>Talk one to one or bring a group together.</p>
          <Link className="alloy-secondary" to="/alloy/messages/new">
            Start a Conversation
          </Link>
        </Empty>
      )}
    </div>
  );
}
export function NewConversationScreen() {
  const [params] = useSearchParams();
  const { home, loading, error, refresh } = useAlloy();
  if (loading && !home) return <Loading />;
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
    person = usePerson()!,
    { home, refresh } = useAlloy();
  const draftKey = `foundry:alloy:new-conversation:${person.id}:${initialPerson || "new"}`;
  const [saved] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (
        value &&
        typeof value.clientId === "string" &&
        typeof value.subject === "string" &&
        typeof value.query === "string" &&
        Array.isArray(value.selected) &&
        value.selected.every((id: unknown) => typeof id === "string")
      )
        return value as {
          clientId: string;
          subject: string;
          body?: string;
          query: string;
          selected: string[];
        };
    } catch {
      /* Invalid local form data cannot change an account or conversation. */
    }
    return undefined;
  });
  const [query, setQuery] = useState(saved?.query || ""),
    [people, setPeople] = useState<Person[]>(
      home?.profiles?.filter(
        (p) => p.service === "flux" || p.id === initialPerson || saved?.selected.includes(p.id),
      ) || [],
    ),
    [selected, setSelected] = useState<string[]>(
      saved?.selected ||
        (initialPerson &&
        home?.profiles?.some(
          (p) => p.id === initialPerson && p.id !== person.id,
        )
          ? [initialPerson]
          : []),
    ),
    [subject, setSubject] = useState(saved?.subject || ""),
    [body, setBody] = useState(saved?.body || "");
  const [searching, setSearching] = useState(false),
    [searchError, setSearchError] = useState("");
  const action = useAction(),
    clientId = useRef(saved?.clientId || crypto.randomUUID()),
    completed = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [draftError, setDraftError] = useState("");
  useEffect(() => {
    if (initialPerson !== "flux-ai") return;
    let active = true;
    void alloyApi.fluxConversation().then(async conversation => {
      if (active) navigate(`/alloy/messages/${conversation.id}`, { replace: true });
      await refresh();
    }).catch(error => { if (active) setSearchError(errorText(error)); });
    return () => { active = false; };
  }, [initialPerson]);
  useEffect(() => {
    if (completed.current) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          clientId: clientId.current,
          query,
          subject,
          body,
          selected,
        }),
      );
    } catch {
      setDraftError(
        "This browser could not save your draft. Keep this page open until the conversation is created.",
      );
    }
  }, [draftKey, query, subject, body, selected]);
  useEffect(() => {
    if (query.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      void alloyApi
        .search(query)
        .then((result) => {
          if (active) {
            setPeople((previous) => [
              ...new Map(
                [
                  ...previous.filter((p) => selected.includes(p.id)),
                  ...result.people,
                ].map((p) => [p.id, p]),
              ).values(),
            ]);
            setSearchError("");
          }
        })
        .catch((e) => {
          if (active) setSearchError(errorText(e));
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);
  return (
    <div className="alloy-page alloy-compose-page">
      <PageTitle eyebrow="MESSAGES" title="Start a Conversation">
        <Link className="alloy-secondary" to="/alloy/messages">
          Back to Messages
        </Link>
      </PageTitle>
      <form
        className="alloy-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            const result = selected.length === 1
              ? await alloyApi.startDirectMessage({ recipientId: selected[0], body, clientId: clientId.current })
              : await alloyApi.createConversation({ kind: "group", subject: subject.trim(), participantIds: selected, clientId: clientId.current });
            completed.current = true;
            try {
              const stored = JSON.parse(
                localStorage.getItem(draftKey) || "null",
              );
              if (
                stored?.clientId === clientId.current &&
                stored.subject === subject &&
                (stored.body || "") === body &&
                stored.query === query &&
                JSON.stringify(stored.selected) === JSON.stringify(selected)
              )
                localStorage.removeItem(draftKey);
            } catch {
              if (mounted.current)
                setDraftError(
                  "The conversation was created, but this browser could not clear its local draft.",
                );
            }
            if (mounted.current) navigate(`/alloy/messages/${result.id}`);
            await refresh();
          });
        }}
      >
        <ErrorNotice error={action.error || searchError || draftError} />
        <fieldset className="alloy-stack" disabled={action.pending}>
          {initialPerson &&
            !home?.profiles?.some(
              (p) => p.id === initialPerson && p.id !== person.id,
            ) && (
              <p role="status">
                This person is unavailable for a new conversation. Search for
                someone else to continue.
              </p>
            )}
          <Field label="Find People">
            <input
              autoFocus
              placeholder="Search a name or handle…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Field>
          {searching && <p role="status">Searching people…</p>}
          <div className="alloy-person-options">
            {people
              .filter((p) => p.id !== person.id)
              .map((p) => (
                <label className="alloy-list-row" key={p.id}>
                  <div className="alloy-person">
                    <Avatar person={p} />
                    <div>
                      <strong>{p.name}</strong>
                      <small>{p.service === "flux" ? "AI assistant · private conversation" : `@${p.handle}`}</small>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    onChange={(e) => {
                      if (p.service === "flux" && e.target.checked) {
                        void action.run(async () => {
                          const conversation = await alloyApi.fluxConversation();
                          if (mounted.current) navigate(`/alloy/messages/${conversation.id}`);
                          await refresh();
                        });
                      } else setSelected(e.target.checked ? [...selected.filter(id => id !== "flux-ai"), p.id] : selected.filter(id => id !== p.id));
                    }}
                  />
                </label>
              ))}
          </div>
          {selected
            .filter((id) => !people.some((p) => p.id === id))
            .map((id) => (
              <div className="alloy-list-row" key={id}>
                <span>
                  A selected person is unavailable. Search again or remove them.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelected((previous) =>
                      previous.filter((item) => item !== id),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          {selected.length > 0 && (
            <p className="alloy-muted">
              {selected.length} {selected.length === 1 ? "person" : "people"}{" "}
              selected
            </p>
          )}
          {selected.length > 1 ? (
            <Field label="Group Name">
              <input maxLength={100} required value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>
          ) : selected.length === 1 ? (
            <Field label={`Message ${people.find(p => p.id === selected[0])?.name || "recipient"}`}>
              <textarea rows={3} required maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message…" />
            </Field>
          ) : null}
          <button
            className="alloy-primary"
            disabled={
              selected.length === 0 || (selected.length === 1 && !body.trim()) ||
              selected.some((id) => !people.some((p) => p.id === id)) ||
              action.pending
            }
          >
            {action.pending ? "Sending…" : selected.length === 1 ? "Send Message" : "Open Group Conversation"}
          </button>
        </fieldset>
      </form>
    </div>
  );
}
export function ConversationScreen() {
  const { conversationId = "" } = useParams();
  return <ConversationContent key={conversationId} id={conversationId} />;
}
function ConversationContent({ id }: { id: string }) {
  const isCurrentTask = useTaskScope(id);
  const person = usePerson()!,
    global = useAlloy(),
    { services, data: foundry } = useApp(),
    [params, setParams] = useSearchParams();
  const state = useResource(
    (signal) => alloyApi.conversation(id, signal),
    id,
    5000,
  );
  const [older, setOlder] = useState<Message[]>([]),
    [before, setBefore] = useState<string | undefined>(),
    [reply, setReply] = useState<Message>(),
    [thread, setThread] = useState<string>(),
    [search, setSearch] = useState(""),
    [matches, setMatches] = useState<Message[] | null>(null),
    [workView, setWorkView] = useState<"work" | "discussion">("work");
  const [composePopover, setComposePopover] = useState<{
    kind: "share" | "request";
    anchor: HTMLButtonElement;
  } | null>(null);
  const headerShare = useRef<HTMLButtonElement>(null),
    composerShare = useRef<HTMLButtonElement>(null),
    composerHelp = useRef<HTMLButtonElement>(null);
  function toggleCompose(kind: "share" | "request", anchor: HTMLButtonElement) {
    setComposePopover((current) => current?.anchor === anchor ? null : { kind, anchor });
  }
  type Panel = "members" | "pins" | "menu" | null;
  const panel = params.get("panel") as Panel;
  function setPanel(value: Panel) {
    if (!isCurrentTask()) return;
    const next = new URLSearchParams(params);
    if (value) next.set("panel", value);
    else next.delete("panel");
    setParams(next);
  }
  const [threadOlder, setThreadOlder] = useState<Message[]>([]),
    [threadBefore, setThreadBefore] = useState<string | undefined>();
  const threadHistory = useResource(
    () =>
      thread
        ? alloyApi.messages(id, undefined, undefined, thread)
        : Promise.resolve({ messages: [] as Message[], nextBefore: undefined }),
    `${id}:${thread || ""}`,
    5000,
  );
  const targetMessage = params.get("message");
  const contextHistory = useResource(
    () =>
      targetMessage
        ? alloyApi.messages(id, undefined, undefined, undefined, targetMessage)
        : Promise.resolve({ messages: [] as Message[], nextBefore: undefined }),
    `${id}:context:${targetMessage || ""}`,
  );
  const [outbox, setOutbox] = useState<OutgoingMessage[]>(() => {
      try {
        return readOutbox(localStorage, outboxKey(person.id, id));
      } catch {
        return [];
      }
    }),
    [storageError, setStorageError] = useState("");
  const draft = useDraft(person.id, id),
    action = useAction(async () => {
      await state.refresh();
      await global.refresh();
    }),
    upload = useAction();
  const outboxRef = useRef(outbox);
  const confirmedIds = useRef(new Set<string>());
  const bottom = useRef<HTMLDivElement>(null),
    initialScroll = useRef(false),
    scrolledMessage = useRef<string | null>(null),
    readMarker = useRef("");
  const detail = state.data,
    conversation = detail?.conversation,
    messages = mergeMessages(older, detail?.messages || []),
    selectedArtifact = params.get("artifact");
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const commands = useSlashCommands(messageInput, draft.draft.body, conversation?.kind === "room" && conversation.fluxEnabled === true && conversation.permissions.send && !panel, body => draft.change({ body }));
  const fluxInvocation = conversation?.service === "flux" || (conversation?.kind === "room" && /^\/flux(?:\s|$)/.test(draft.draft.body));
  const [preparingFlux, setPreparingFlux] = useState(false),
    [composeError, setComposeError] = useState("");
  const quoteController = useRef<AbortController | null>(null);
  useEffect(() => () => quoteController.current?.abort(), []);
  useEffect(() => setComposeError(""), [draft.draft.body, draft.draft.mediaIds]);

  function updateOutbox(next: OutgoingMessage[]) {
    outboxRef.current = next;
    setOutbox(next);
    try {
      localStorage.setItem(outboxKey(person.id, id), JSON.stringify(next));
    } catch {
      setStorageError(
        "This browser could not preserve pending messages. Keep this tab open until delivery is confirmed.",
      );
    }
  }
  useEffect(() => {
    setWorkView("work");
  }, [selectedArtifact]);
  useEffect(() => {
    setThreadOlder([]);
    setThreadBefore(undefined);
  }, [thread]);
  useEffect(() => {
    if (threadHistory.data)
      setThreadBefore((current) =>
        current === undefined ? threadHistory.data?.nextBefore || "" : current,
      );
  }, [threadHistory.data]);
  useEffect(() => {
    if (!detail) return;
    for (const message of detail.messages)
      if (message.clientId) confirmedIds.current.add(message.clientId);
    setBefore((current) =>
      current === undefined
        ? detail.nextBefore ||
          (detail.messages.length >= 50 ? detail.messages[0]?.id : undefined)
        : current,
    );
    const next = reconcileOutbox(outboxRef.current, detail.messages);
    if (next.length !== outboxRef.current.length) {
      const pendingIds = new Set(next.map((item) => item.clientId));
      for (const sent of outboxRef.current) {
        if (!pendingIds.has(sent.clientId))
          draft.clearIfMatches(sent.body, sent.mediaIds);
      }
      updateOutbox(next);
    }
    if (!initialScroll.current) {
      bottom.current?.scrollIntoView({ block: "nearest" });
      initialScroll.current = true;
    }
  }, [detail]);
  useEffect(() => {
    const last = detail?.messages.at(-1);
    if (
      !last ||
      readMarker.current === last.id ||
      document.visibilityState !== "visible"
    )
      return;
    readMarker.current = last.id;
    void alloyApi
      .conversationAction(id, "read", { messageId: last.id })
      .then(() => global.refresh())
      .catch((e) => {
        readMarker.current = "";
        setStorageError(errorText(e));
      });
  }, [detail?.messages.at(-1)?.id, id]);
  useEffect(() => {
    const message = params.get("message");
    if (!message) { scrolledMessage.current = null; return; }
    const target = document.getElementById(`alloy-message-${message}`);
    if (target && scrolledMessage.current !== message) {
      target.scrollIntoView({ block: "center" });
      scrolledMessage.current = message;
    }
  }, [params, detail, contextHistory.data]);
  async function deliver(item: OutgoingMessage) {
    if (outboxRef.current.some((m) => m.status === "pending")) return;
    const sending = { ...item, status: "pending" as const, error: undefined };
    updateOutbox([
      ...outboxRef.current.filter((m) => m.clientId !== item.clientId),
      sending,
    ]);
    try {
      if (item.fluxMaxChargeUnits !== undefined) {
        await fluxApi.submit({ conversationId: id, clientId: item.clientId, body: item.body, threadId: item.threadId, maxChargeUnits: item.fluxMaxChargeUnits });
      } else await alloyApi.send(id, {
        clientId: item.clientId,
        body: item.body,
        mediaIds: item.mediaIds,
        replyToId: item.replyToId,
        threadId: item.threadId,
        mentionIds: item.mentionIds,
      });
      updateOutbox(
        outboxRef.current.filter((m) => m.clientId !== item.clientId),
      );
      draft.clearIfMatches(item.body, item.mediaIds);
      setReply(undefined);
      await state.refresh();
      if (thread) await threadHistory.refresh();
      await global.refresh();
      bottom.current?.scrollIntoView({ block: "nearest" });
    } catch (e) {
      if (item.fluxMaxChargeUnits !== undefined && e instanceof ServiceError && e.code === "VALIDATION" && e.fields.maxChargeUnits) {
        updateOutbox(outboxRef.current.filter(message => message.clientId !== item.clientId));
        setComposeError(e.message);
        return;
      }
      if (confirmedIds.current.has(item.clientId)) {
        updateOutbox(
          outboxRef.current.filter(
            (message) => message.clientId !== item.clientId,
          ),
        );
        draft.clearIfMatches(item.body, item.mediaIds);
        return;
      }
      updateOutbox([
        ...outboxRef.current.filter((m) => m.clientId !== item.clientId),
        { ...item, status: "failed", error: errorText(e) },
      ]);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.draft.body.trim() && !draft.draft.mediaIds.length) return;
    if (quoteController.current || outboxRef.current.some((m) => m.status === "pending")) return;
    setComposeError("");
    const retry = outboxRef.current.find(
      (m) =>
        m.body === draft.draft.body &&
        JSON.stringify(m.mediaIds) === JSON.stringify(draft.draft.mediaIds),
    );
    // An uncertain submission keeps its original identity and ceiling.
    if (retry) {
      await deliver(retry);
      return;
    }
    const item: OutgoingMessage = {
      clientId: crypto.randomUUID(),
      body: draft.draft.body,
      mediaIds: [...draft.draft.mediaIds],
      replyToId: reply?.id,
      threadId: thread,
      mentionIds:
        detail?.members
          .filter((p) => p.handle && draft.draft.body.includes(`@${p.handle}`))
          .map((p) => p.id) || [],
      createdAt: new Date().toISOString(),
      status: "pending",
    };
    if (!fluxInvocation) { await deliver(item); return; }
    if (item.mediaIds.length) {
      setComposeError("Flux accepts text messages. Remove the attachment to send.");
      return;
    }
    const controller = new AbortController();
    quoteController.current = controller;
    setPreparingFlux(true);
    try {
      // Re-read server entitlement at send time, rather than gate Send on a stale quote.
      const quote = await fluxApi.quote(id, item.body, controller.signal);
      if (controller.signal.aborted || !isCurrentTask()) return;
      if (!quote.enabled) throw new Error(quote.reason || "Flux is temporarily unavailable.");
      await deliver({ ...item, fluxMaxChargeUnits: quote.maximumUnits });
    } catch (error) {
      if (!controller.signal.aborted && isCurrentTask()) setComposeError(errorText(error));
    } finally {
      quoteController.current = null;
      setPreparingFlux(false);
    }
  }
  function searchConversation(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      const result = await alloyApi.messages(id, undefined, search.trim());
      if (!isCurrentTask()) return;
      setMatches(result.messages);
      setThread(undefined);
      setWorkView("discussion");
      const next = new URLSearchParams(params);
      next.delete("message");
      setParams(next);
    });
  }
  if (state.loading) return <Loading label="Opening Conversation…" />;
  if (!detail || !conversation)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/messages">Back to Messages</Link>
      </div>
    );
  const visible =
    (targetMessage ? contextHistory.data?.messages || [] : null) ||
    matches ||
    (thread
      ? mergeMessages(threadOlder, threadHistory.data?.messages || [])
      : messages);
  const canSend = conversation.permissions?.send !== false;
  const support = conversation.kind === "support";
  if (panel && ["pins", "members", "menu"].includes(panel))
    return (
      <div
        className={
          ["pins", "members"].includes(panel) ? undefined : "alloy-page"
        }
      >
        {panel === "pins" && (
          <PinsPanel
            detail={detail}
            close={() => setPanel(null)}
            done={state.refresh}
          />
        )}
        {panel === "members" && (
          <ConversationMembers
            detail={detail}
            close={() => setPanel(null)}
            done={state.refresh}
          />
        )}
        {panel === "menu" && (
          <ConversationMenu
            conversation={conversation}
            close={() => setPanel(null)}
            done={state.refresh}
          />
        )}
      </div>
    );
  return (
    <div
      className={`alloy-conversation${selectedArtifact ? " with-worktable" : ""}`}
    >
      <header className="alloy-conversation-heading">
        <Link
          className="alloy-icon alloy-conversation-back"
          aria-label="All Conversations"
          to="/alloy/messages"
        >
          <ArrowLeft size={21} />
        </Link>
        {conversation.kind === "dm" || conversation.kind === "group" ? <ConversationAvatar conversation={conversation} /> : <span className="alloy-channel-icon" aria-hidden="true">
          {conversation.kind === "room" ? (
            <Hash size={25} />
          ) : (
            <ChatCircle size={25} />
          )}
        </span>}
        <div className="alloy-channel-title">
          <h1>{conversation.subject}</h1>
          <p className="alloy-channel-description">
            {conversation.kind === "support"
              ? "Marketplace Support"
              : conversation.kind === "room"
                ? `${spaceTypeLabel(global.home?.communities.find((space) => space.id === conversation.communityId)?.template)} Room`
                : conversation.kind === "project"
                  ? "Project Conversation"
                  : conversation.kind === "group"
                    ? "Group Conversation"
                    : "Direct Conversation"}
            {" · "}
            {detail.members.length}{" "}
            {detail.members.length === 1 ? "person" : "people"}
          </p>
        </div>
        <div className="alloy-actions alloy-conversation-tools">
          <form
            className="alloy-channel-search"
            role="search"
            aria-label="Search This Conversation"
            onSubmit={searchConversation}
          >
            <input
              type="search"
              aria-label="Search This Conversation"
              placeholder="Search this conversation"
              disabled={action.pending}
              value={search}
              minLength={2}
              maxLength={200}
              required
              onChange={(event) => setSearch(event.target.value)}
            />
            <button
              type="submit"
              aria-label="Search Messages" data-tooltip="Search Messages"
              disabled={action.pending}
            >
              <MagnifyingGlass size={18} aria-hidden="true" />
            </button>
          </form>
          {!support && (
            <button
              className="alloy-icon"
              aria-label="Add to Workbench" data-tooltip="Add to Workbench"
              ref={headerShare}
              disabled={!canSend}
              aria-haspopup="dialog"
              aria-expanded={composePopover?.anchor === headerShare.current}
              onClick={(event) => toggleCompose("share", event.currentTarget)}
            >
              <FolderOpen size={21} />
            </button>
          )}
          <button
            className="alloy-icon"
            aria-label="Anchors" data-tooltip="Anchors"
            onClick={() => setPanel("pins")}
          >
            <Anchor size={21} weight="bold" />
          </button>
          <button
            className="alloy-icon"
            aria-label="Conversation Members" data-tooltip="Members"
            onClick={() => setPanel("members")}
          >
            <UsersThree size={21} />
          </button>
          <button
            className="alloy-icon"
            aria-label={conversation.kind === "room" ? "Room Settings" : "Conversation Settings"} data-tooltip="Settings"
            onClick={() => setPanel("menu")}
          >
            <DotsThree size={25} />
          </button>
        </div>
      </header>
      <ErrorNotice
        error={state.error || action.error || storageError}
        retry={() => void state.refresh()}
      />
      {conversation.requestState === "pending" &&
        conversation.requestBy === person.id && (
          <div className="alloy-request-banner" role="status">
            Your message request is awaiting a response.
          </div>
        )}
      {conversation.requestState === "pending" &&
        conversation.requestBy !== person.id && (
          <div className="alloy-request-banner">
            <div>
              <strong>Conversation request</strong>
              <p>
                Accept to continue the conversation. You decide who can continue
                the conversation with you.
              </p>
            </div>
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.conversationAction(id, "accept"),
                  )
                }
              >
                Accept
              </button>
              <button
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.conversationAction(id, "decline"),
                  )
                }
              >
                Decline
              </button>
            </div>
          </div>
        )}
      {selectedArtifact && (
        <div
          className="alloy-work-tabs"
          role="group"
          aria-label="Workbench View"
        >
          <button
            type="button"
            className={workView === "work" ? "active" : undefined}
            aria-pressed={workView === "work"}
            aria-controls="alloy-work-pane"
            onClick={() => setWorkView("work")}
          >
            <File size={18} /> Contribution
          </button>
          <button
            type="button"
            className={workView === "discussion" ? "active" : undefined}
            aria-pressed={workView === "discussion"}
            aria-controls="alloy-discussion-pane"
            onClick={() => setWorkView("discussion")}
          >
            <ChatCircle size={18} /> Discussion
          </button>
        </div>
      )}
      <div
        className="alloy-conversation-body"
        data-work-view={selectedArtifact ? workView : undefined}
      >
        {selectedArtifact && (
          <div id="alloy-work-pane" className="alloy-work-pane">
            <Worktable
              id={selectedArtifact}
              conversation={conversation}
              members={detail.members}
              related={detail.artifacts}
              close={() => {
                const next = new URLSearchParams(params);
                next.delete("artifact");
                setParams(next);
              }}
            />
          </div>
        )}
        <section
          id="alloy-discussion-pane"
          className="alloy-chat-panel"
          aria-label={selectedArtifact ? "Discussion" : "Conversation"}
        >
          {selectedArtifact && (
            <div className="alloy-panel-title">
              <h2>Discussion</h2>
            </div>
          )}
          {thread && (
            <div className="alloy-thread-banner">
              <span>Thread</span>
              <button onClick={() => setThread(undefined)}>
                <X size={16} /> All Messages
              </button>
            </div>
          )}
          {(matches || targetMessage) && (
            <div className="alloy-thread-banner">
              <span>
                {targetMessage
                  ? "Message Context"
                  : `${matches?.length} Search Results`}
              </span>
              <button
                onClick={() => {
                  setMatches(null);
                  const next = new URLSearchParams(params);
                  next.delete("message");
                  setParams(next);
                }}
              >
                <X size={16} /> Back to Conversation
              </button>
            </div>
          )}
          <div
            className="alloy-history"
            role="log"
            aria-label="Message History"
            aria-live="polite"
          >
            <ErrorNotice
              error={
                thread
                  ? threadHistory.error
                  : targetMessage
                    ? contextHistory.error
                    : ""
              }
              retry={() =>
                void (thread
                  ? threadHistory.refresh()
                  : contextHistory.refresh())
              }
            />
            {((thread && threadHistory.loading) ||
              (targetMessage && contextHistory.loading)) && (
              <Loading label="Opening Message History…" />
            )}
            {thread && threadBefore && !targetMessage && (
              <button
                className="alloy-load-older"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    const page = await alloyApi.messages(
                      id,
                      threadBefore,
                      undefined,
                      thread,
                    );
                    setThreadOlder((current) =>
                      mergeMessages(page.messages, current),
                    );
                    setThreadBefore(page.nextBefore || "");
                  })
                }
              >
                Load Earlier Replies
              </button>
            )}
            {before && !thread && !matches && !targetMessage && (
              <button
                className="alloy-load-older"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    const page = await alloyApi.messages(id, before);
                    setOlder((current) =>
                      mergeMessages(page.messages, current),
                    );
                    setBefore(page.nextBefore || "");
                  })
                }
              >
                Load Earlier Messages
              </button>
            )}
            {visible.length ? (
              visible.map((message, index) => (
                <Fragment key={message.id}>
                {messageDay(message.createdAt) !== messageDay(visible[index - 1]?.createdAt) && <MessageDay date={message.createdAt} />}
                <MessageRow
                  previous={matches ? undefined : visible[index - 1]}
                  message={message}
                  continuation={
                    index > 0 &&
                    visible[index - 1].senderId === message.senderId &&
                    messageDay(visible[index - 1].createdAt) === messageDay(message.createdAt) &&
                    !message.replyToId &&
                    !message.deletedAt &&
                    !visible[index - 1].deletedAt &&
                    Date.parse(message.createdAt) -
                      Date.parse(visible[index - 1].createdAt) >=
                      0 &&
                    Date.parse(message.createdAt) -
                      Date.parse(visible[index - 1].createdAt) <
                      5 * 60 * 1000
                  }
                  detail={detail}
                  reply={() => setReply(message)}
                  thread={() => {
                    setThread(message.threadId || message.id);
                    setMatches(null);
                    const next = new URLSearchParams(params);
                    next.delete("message");
                    setParams(next);
                  }}
                  refresh={async () => {
                    await state.refresh();
                    if (thread) await threadHistory.refresh();
                    if (targetMessage) await contextHistory.refresh();
                  }}
                />
                </Fragment>
              ))
            ) : (
              <Empty
                title={
                  matches
                    ? "No Matching Messages"
                    : thread
                      ? "Continue This Thread"
                      : "The Conversation Is Open"
                }
              >
                <p>
                  {matches
                    ? "Try different words to search this conversation."
                    : thread
                      ? "Replies stay together here."
                      : "Share a thought, ask a question, or put something on the table."}
                </p>
              </Empty>
            )}
            {outbox.map((item, index) => (
              <Fragment key={item.clientId}>
              {messageDay(item.createdAt) !== messageDay(index ? outbox[index - 1].createdAt : visible.at(-1)?.createdAt) && <MessageDay date={item.createdAt} />}
              <div
                className="alloy-message alloy-message-group-start alloy-outgoing"
              >
                <Avatar person={person} />
                <div className="alloy-message-content">
                  <div className="alloy-message-meta">
                    <strong>{person.name}</strong>
                    <MessageTime date={item.createdAt} />
                    <span role="status">
                      {item.status === "pending" ? "Sending…" : "Not sent"}
                    </span>
                  </div>
                  <p className="alloy-message-text">{item.body}</p>
                  {item.error && (
                    <p className="alloy-error-text">{item.error}</p>
                  )}
                  {item.status === "failed" && (
                    <button disabled={preparingFlux} onClick={() => void deliver(item)}>
                      Retry Message
                    </button>
                  )}
                </div>
              </div>
              </Fragment>
            ))}
            <div ref={bottom} />
          </div>
          {detail.artifacts.length > 0 && !selectedArtifact && (
            <div className="alloy-work-strip">
              <span>On the workbench</span>
              {detail.artifacts.map((artifact) => (
                <button
                  key={artifact.id}
                  onClick={() => setParams({ artifact: artifact.id })}
                >
                  <File size={18} />
                  {artifact.title}
                  <ArrowUpRight size={14} />
                </button>
              ))}
            </div>
          )}
          {(conversation.service === "flux" || conversation.kind === "room") && <FluxRequestActivity conversationId={id} />}
          {canSend ? (
            <form className="alloy-composer" onSubmit={submit}>
              {reply && (
                <div className="alloy-reply-to">
                  <span>
                    Replying to{" "}
                    {detail.members.find((p) => p.id === reply.senderId)
                      ?.name || "a message"}
                    : {reply.body.slice(0, 90)}
                  </span>
                  <button
                    type="button"
                    aria-label="Cancel Reply"
                    onClick={() => setReply(undefined)}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              <ErrorNotice error={upload.error} />
              {commands.popup}
              {composeError && <p className="alloy-error-text" role="alert">{composeError}</p>}
              {preparingFlux && <small role="status">Sending…</small>}

              {draft.error && (
                <div className="alloy-draft-warning">
                  <ErrorNotice error={draft.error} />
                  <div className="alloy-actions">
                    <button
                      type="button"
                      onClick={() => void draft.resolve(true)}
                    >
                      Sync This Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => void draft.resolve(false)}
                    >
                      Restore Synced Draft
                    </button>
                  </div>
                </div>
              )}
              {draft.draft.mediaIds.length > 0 && (
                <div className="alloy-attachments">
                  {draft.draft.mediaIds.map((mediaId) => (
                    <span key={mediaId}>
                      <Paperclip size={15} />
                      {foundry.media.find((m) => m.id === mediaId)?.name ||
                        "Attachment"}
                      <button
                        type="button"
                        aria-label="Remove Attachment"
                        onClick={() =>
                          draft.change({
                            mediaIds: draft.draft.mediaIds.filter(
                              (m) => m !== mediaId,
                            ),
                          })
                        }
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="alloy-composer-input">
                <textarea
                  {...commands.inputProps}
                  aria-label="Message"
                  minLength={support ? 5 : undefined}
                  placeholder={
                    thread
                      ? "Reply in thread…"
                      : `Message ${conversation.kind === "room" ? "#" : ""}${conversation.subject}`
                  }
                  value={draft.draft.body}
                  rows={2}
                  maxLength={10000}
                  onChange={(e) => draft.change({ body: e.target.value })}
                  onKeyDown={(e) => {
                    if (commands.onKeyDown(e)) return;
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <button
                  className="alloy-send"
                  aria-label="Send" data-tooltip="Send"
                  disabled={
                    upload.pending ||
                    preparingFlux ||
                    outbox.some((m) => m.status === "pending") ||
                    (!draft.draft.body.trim() && !draft.draft.mediaIds.length)
                  }
                >
                  <PaperPlaneTilt size={23} />
                </button>
              </div>
              <div className="alloy-composer-tools">
                <div className="alloy-actions">
                  {!support && (
                    <label
                      className="alloy-icon alloy-upload"
                      data-tooltip="Attach"
                    >
                      <Paperclip size={20} />
                      <input
                        type="file"
                        aria-label="Attach"
                        accept="image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md"
                        disabled={upload.pending}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            void upload.run(async () => {
                              const media = await services.media.upload(file);
                              draft.change({
                                mediaIds: [...draft.draft.mediaIds, media.id],
                              });
                            });
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  {!support && (
                    <button
                      ref={composerShare}
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={composePopover?.anchor === composerShare.current}
                      onClick={(event) => toggleCompose("share", event.currentTarget)}
                    >
                      <Plus size={17} /> Add to Workbench
                    </button>
                  )}
                  {!support && (
                    <button
                      ref={composerHelp}
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={composePopover?.anchor === composerHelp.current}
                      onClick={(event) => toggleCompose("request", event.currentTarget)}
                    >
                      Ask for Help
                    </button>
                  )}
                </div>
                <small role="status">
                  {upload.pending
                    ? "Uploading…"
                    : support
                      ? "Support messages need at least 5 characters"
                      : draft.status}
                </small>
              </div>
            </form>
          ) : (
            <div className="alloy-quiet">
              <p>
                You can read this conversation. Sending is unavailable with your
                current permissions.
              </p>
            </div>
          )}
        </section>
      </div>
      {canSend && !support && (
        <ArtifactCreator
          conversationId={id}
          anchor={composePopover?.kind === "share" ? composePopover.anchor : null}
          close={() => setComposePopover(null)}
          done={(artifact) => {
            state.setData((current) => current ? {
              ...current,
              artifacts: [...current.artifacts.filter((item) => item.id !== artifact.id), artifact],
            } : current);
            setComposePopover((current) => current?.kind === "share" ? null : current);
            void global.refresh();
          }}
        />
      )}
      {canSend && !support && (
        <RequestCreator
          conversationId={id}
          artifacts={detail.artifacts}
          anchor={composePopover?.kind === "request" ? composePopover.anchor : null}
          close={() => setComposePopover(null)}
          done={(request) => {
            state.setData((current) => current ? {
              ...current,
              requests: [...current.requests.filter((item) => item.id !== request.id), request],
            } : current);
            setComposePopover((current) => current?.kind === "request" ? null : current);
            void global.refresh();
          }}
        />
      )}
      {detail.requests.length > 0 && !selectedArtifact && (
        <div className="alloy-request-list">
          {detail.requests.map((item) => (
            <RequestCard
              key={item.id}
              item={item}
              refresh={state.refresh}
              canManage={
                conversation.permissions?.owner || item.authorId === person.id
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
function messageDay(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
function MessageDay({ date }: { date: string }) {
  const label = new Date(date).toLocaleDateString(undefined, { dateStyle: "full" });
  return <div className="alloy-message-day" role="separator" aria-label={label}><span>{label}</span></div>;
}
function MessageTime({ date }: { date: string }) {
  const descriptionId = useId();
  const value = new Date(date), full = value.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" });
  return <><time dateTime={date} tabIndex={0} data-tooltip={full} aria-describedby={descriptionId}>{value.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</time><span id={descriptionId} className="sr-only">{full}</span></>;
}
function CopyMessageAction({ body }: { body: string }) {
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; clearTimeout(timer.current); }; }, []);
  async function copy() {
    clearTimeout(timer.current); setStatus("copying");
    try {
      await navigator.clipboard.writeText(body);
      if (active.current) setStatus("copied");
    } catch {
      if (active.current) setStatus("failed");
    }
    if (active.current) timer.current = setTimeout(() => setStatus("idle"), 2000);
  }
  const label = status === "copied" ? "Copied" : status === "failed" ? "Retry copy" : "Copy";
  return <>
    <button type="button" className="alloy-message-copy" aria-label={label} disabled={status === "copying"} onClick={() => void copy()}>
      {status === "copied" ? <><Check size={20} weight="bold" aria-hidden="true" /> Copied</> : status === "failed" ? "Copy Failed" : "Copy"}
    </button>
    <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{status === "copied" ? "Copied to clipboard." : status === "failed" ? "Copy failed. Try again or select the text to copy it." : ""}</span>
  </>;
}
function MessageRow({
  message,
  previous,
  continuation,
  detail,
  reply,
  thread,
  refresh,
}: {
  message: Message;
  previous?: Message;
  continuation: boolean;
  detail: Detail;
  reply: () => void;
  thread: () => void;
  refresh: () => Promise<void>;
}) {
  const person = usePerson()!,
    [editing, setEditing] = useState(false),
    [body, setBody] = useState(message.body),
    [report, setReport] = useState(false),
    [deleting, setDeleting] = useState(false),
    [more, setMore] = useState<HTMLButtonElement | null>(null);
  const action = useAction(refresh),
    sender = (message.senderId === "flux-ai" ? { id: "flux-ai", name: "Flux AI", handle: "flux-ai", role: "AI assistant", service: "flux" as const } : detail.members.find((p) => p.id === message.senderId)),
    canManage =
      message.senderId === person.id ||
      detail.conversation.permissions?.manageMessages;
  const support = detail.conversation.kind === "support";
  const canEdit = !support && message.senderId === person.id;
  const canDelete = !support && canManage;
  const hasMoreActions = canEdit || canDelete;
  useEffect(() => { if (!hasMoreActions) setMore(null); }, [hasMoreActions]);
  const pinned = detail.pins.some((pin) => pin.messageId === message.id);
  const liked = message.reactions?.["👍"]?.includes(person.id) || false;
  const implicitPrompt = detail.conversation.kind === "dm" && detail.conversation.service === "flux" &&
    message.senderId === "flux-ai" && message.automated === true && message.replyToId === previous?.id;
  return (
    <article
      id={`alloy-message-${message.id}`}
      className={`alloy-message ${continuation ? "alloy-message-continuation" : "alloy-message-group-start"}${message.deletedAt ? " deleted" : ""}`}
    >
      <Avatar person={sender} />
      <div className="alloy-message-content">
        <div className="alloy-message-meta">
          <strong>{sender?.name || "Member"}</strong>
          <MessageTime date={message.createdAt} />
          {message.editedAt && <small>Edited</small>}
          {pinned && <Anchor size={14} weight="fill" color="var(--alloy-accent)" aria-label="Anchored" />}
        </div>
        {message.replyToId && !implicitPrompt && (
          <button
            className="alloy-message-quote"
            onClick={() =>
              document
                .getElementById(`alloy-message-${message.replyToId}`)
                ?.scrollIntoView({ block: "center" })
            }
          >
            <ArrowBendUpLeft size={14} />
            {detail.messages
              .find((m) => m.id === message.replyToId)
              ?.body.slice(0, 120) || "View Earlier Reply"}
          </button>
        )}
        {message.deletedAt ? (
          <p className="alloy-muted">Message removed</p>
        ) : editing ? (
          <form
            className="alloy-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(async () => {
                await alloyApi.editMessage(message.id, body);
                setEditing(false);
              });
            }}
          >
            <textarea
              aria-label="Edit Message"
              autoFocus
              rows={3}
              maxLength={10000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="alloy-actions">
              <button className="alloy-secondary" disabled={action.pending}>
                Save
              </button>
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          message.senderId === "flux-ai" ? <FluxAnswer body={message.body} /> : <p className="alloy-message-text">{message.body}</p>
        )}
        {!message.deletedAt && (
          <>
            {message.mediaIds.length > 0 && (
              <div className="alloy-message-attachments">
                {message.mediaIds.map((mediaId, index) => (
                  <MessageAttachment
                    key={mediaId}
                    mediaId={mediaId}
                    index={index}
                  />
                ))}
              </div>
            )}
            <div className="alloy-message-actions">
              <button aria-label="Reply" data-tooltip="Reply" onClick={reply}>
                <ArrowBendUpLeft size={20} weight="bold" />
              </button>
              <button aria-label="Thread" data-tooltip="Thread" onClick={thread}>
                <ChatCircle size={20} weight="bold" />
              </button>
              <button
                aria-label={liked ? "Unlike" : "Like"}
                data-tooltip={liked ? "Unlike" : "Like"}
                aria-pressed={liked}
                disabled={action.pending}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.messageAction(message.id, "react", {
                      emoji: "👍",
                    }),
                  )
                }
              >
                <ThumbsUp size={20} weight="bold" />
              </button>
              <button
                aria-label={pinned ? "Unanchor" : "Anchor"}
                data-tooltip={pinned ? "Unanchor" : "Anchor"}
                aria-pressed={pinned}
                disabled={action.pending}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.messageAction(message.id, "pin", {
                      pinned: !pinned,
                    }),
                  )
                }
              >
                <Anchor size={20} weight={pinned ? "fill" : "bold"} />
              </button>
              {message.senderId === "flux-ai" && <CopyMessageAction body={message.body} />}
              {hasMoreActions ? <>
              <button aria-label="More" data-tooltip="More" aria-haspopup="menu" aria-expanded={!!more} onClick={event => setMore(more ? null : event.currentTarget)}>
                <DotsThree size={20} weight="bold" />
              </button>
              <ActionPopover title="Message Actions" anchor={more} close={() => setMore(null)} menu>
                {canEdit && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setBody(message.body); setEditing(true); }}><PencilSimple size={20} weight="bold" /> Edit</button>}
                {canDelete && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setDeleting(true); }}><Trash size={20} weight="bold" /> Delete</button>}
                <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setReport(true); }}><Flag size={20} weight="bold" /> Report</button>
              </ActionPopover>
              </> : <button aria-label="Report" data-tooltip="Report" onClick={() => setReport(true)}><Flag size={20} weight="bold" /></button>}
            </div>
            {Object.entries(message.reactions || {}).length > 0 && (
              <div className="alloy-reactions">
                {Object.entries(message.reactions || {}).map(([emoji, ids]) => (
                  <button
                    key={emoji}
                    aria-pressed={ids.includes(person.id)}
                    aria-label={emoji === "👍" ? ids.includes(person.id) ? "Unlike" : "Like" : `${ids.includes(person.id) ? "Remove" : "Add"} ${emoji} reaction`}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.messageAction(message.id, "react", { emoji }),
                      )
                    }
                  >
                    {emoji} <span>{ids.length}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <ErrorNotice error={action.error} />
      </div>
      {deleting && (
        <Modal title="Delete Message" close={() => setDeleting(false)}>
          <div className="alloy-stack">
            <p>Remove this message from the conversation?</p>
            <ErrorNotice error={action.error} />
            <button
              className="alloy-danger"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await alloyApi.deleteMessage(message.id);
                  setDeleting(false);
                })
              }
            >
              Delete Message
            </button>
          </div>
        </Modal>
      )}
      {report && (
        <ReportPanel
          conversationId={message.conversationId}
          messageId={message.id}
          close={() => setReport(false)}
        />
      )}
    </article>
  );
}
function MessageAttachment({
  mediaId,
  index,
}: {
  mediaId: string;
  index: number;
}) {
  const { services, data } = useApp(),
    attachment = data.media.find((item) => item.id === mediaId),
    resource = useResource(() => services.media.url(mediaId), mediaId),
    [previewFailed, setPreviewFailed] = useState(false);
  const name = attachment?.name || `Attachment ${index + 1}`;
  const canPreview =
    !previewFailed &&
    (!attachment ||
      ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
        attachment.mime,
      ));
  return (
    <figure className="alloy-attachment">
      {resource.loading && <Loading label="Opening Attachment…" />}
      <ErrorNotice
        error={resource.error}
        retry={() => {
          setPreviewFailed(false);
          void resource.refresh();
        }}
      />
      {resource.data && (
        <>
          {canPreview && (
            <a
              className="alloy-attachment-preview"
              href={resource.data}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${name} in a new tab`}
            >
              <img
                src={resource.data}
                alt={name}
                loading="lazy"
                onError={() => setPreviewFailed(true)}
              />
            </a>
          )}
          <figcaption>
            <a
              href={resource.data}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${name} in a new tab`}
            >
              <Paperclip size={15} aria-hidden="true" />
              {name}
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            {!canPreview && <span>Open the original attachment</span>}
          </figcaption>
        </>
      )}
    </figure>
  );
}
function ReportPanel({
  conversationId,
  messageId,
  title = "Report a Concern",
  close,
}: {
  conversationId: string;
  messageId?: string;
  title?: string;
  close: () => void;
}) {
  const [reasonCode, setReasonCode] = useState(""),
    [details, setDetails] = useState(""),
    [sent, setSent] = useState(false),
    action = useAction();
  const reasons = useResource(
    (signal) => request<{ reasons: { code: string; label: string }[] }>("/alloy/report-reasons", "GET", undefined, { signal }),
    "report-reasons",
  );
  return (
    <Modal title={title} close={close}>
      {sent ? (
        <div className="alloy-stack">
          <Check size={28} />
          <p>Your report was submitted for moderation.</p>
          <button className="alloy-secondary" onClick={close}>
            Close
          </button>
        </div>
      ) : (
        <form
          className="alloy-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              if (!reasons.data?.reasons.some(reason => reason.code === reasonCode))
                throw new ServiceError("VALIDATION", "Select a reason.");
              if (reasonCode === "other" && !details.trim())
                throw new ServiceError("VALIDATION", "Explain the concern when choosing Other.");
              if (details.length > 4000)
                throw new ServiceError("VALIDATION", "Keep details to 4,000 characters.");
              try {
                await request("/alloy/reports", "POST", {
                  conversationId,
                  messageId,
                  reasonCode,
                  details: details.trim(),
                });
              } catch (error) {
                if (error instanceof ServiceError && error.code === "VALIDATION") {
                  const message = error.fields.reasonCode || error.fields.details;
                  if (message) throw new ServiceError("VALIDATION", message);
                }
                throw error;
              }
              setSent(true);
            });
          }}
        >
          <ErrorNotice error={action.error} />
          <ErrorNotice error={reasons.error} />
          {reasons.error && <button type="button" onClick={() => void reasons.refresh()}>Retry</button>}
          <Field label="Reason">
            <Select
              value={reasonCode}
              aria-label="Reason"
              required
              disabled={action.pending || reasons.loading || !reasons.data}
              onChange={(e) => { setReasonCode(e.target.value); action.clearError(); }}
            >
              <option value="" disabled>Select a Reason</option>
              {reasons.data?.reasons.map(reason => <option key={reason.code} value={reason.code}>{reason.label}</option>)}
            </Select>
          </Field>
          <Field label="Details" hint={reasonCode === "other" ? "Required for Other." : "Optional."}>
            <textarea
              value={details}
              rows={4}
              maxLength={4000}
              required={reasonCode === "other"}
              disabled={action.pending}
              onChange={(e) => { setDetails(e.target.value); action.clearError(); }}
            />
          </Field>
          <button className="alloy-primary" disabled={action.pending || reasons.loading || !reasons.data}>
            {action.pending ? "Submitting…" : "Submit Report"}
          </button>
        </form>
      )}
    </Modal>
  );
}
function ConversationMenu({
  conversation,
  close,
  done,
}: {
  conversation: Conversation;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [subject, setSubject] = useState(conversation.subject),
    [report, setReport] = useState(false),
    [acl, setAcl] = useState(false),
    [remove, setRemove] = useState(false),
    action = useAction(done),
    navigate = useNavigate(),
    global = useAlloy();
  const isCurrentTask = useTaskScope(
    `${conversation.id}:${report}:${acl}:${remove}`,
  );
  const canManage =
    conversation.kind === "room"
      ? conversation.permissions.manageRooms
      : conversation.permissions.owner;
  const room = conversation.kind === "room";
  if (report)
    return <ReportPanel conversationId={conversation.id} title={room ? "Report Room" : "Report Conversation"} close={close} />;
  if (acl)
    return (
      <RoomPermissions conversation={conversation} close={close} done={done} />
    );
  return (
    <TaskPage title={room ? "Room Settings" : "Conversation Settings"} close={close} backLabel={room ? "Back to Room" : "Back to Conversation"}>
      <div className="alloy-stack">
        <ErrorNotice error={action.error} />
        {conversation.projectId && (
          <Link
            className="alloy-secondary"
            to={`/projects/${conversation.projectId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View Foundry Project <ArrowUpRight size={16} />
          </Link>
        )}
        <button
          className="alloy-secondary"
          disabled={action.pending}
          onClick={() =>
            void action.run(() =>
              alloyApi.conversationAction(conversation.id, "mute", {
                muted: !conversation.muted,
              }),
            )
          }
        >
          <BellSlash size={18} />
          {conversation.muted ? (room ? "Unmute Room" : "Unmute Conversation") : (room ? "Mute Room" : "Mute Conversation")}
        </button>
        {canManage && (
          <form
            className="alloy-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(() =>
                alloyApi.conversationAction(conversation.id, "rename", {
                  subject,
                }),
              );
            }}
          >
            <Field label={room ? "Room Name" : "Conversation Name"}>
              <input
                value={subject}
                required
                maxLength={100}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>
            <button className="alloy-secondary" disabled={action.pending}>
              Save Name
            </button>
          </form>
        )}
        {room && conversation.permissions.owner && <RoomFluxSetting conversation={conversation} done={done} />}
        {conversation.kind === "room" && canManage && (
          <button className="alloy-secondary" onClick={() => setAcl(true)}>
            Room Permissions
          </button>
        )}
        <button onClick={() => setReport(true)}>
          <Flag size={18} /> {room ? "Report Room" : "Report Conversation"}
        </button>
        {conversation.kind === "group" && !conversation.permissions.owner && (
          <button
            disabled={action.pending}
            onClick={() =>
              void action.run(async () => {
                await alloyApi.conversationAction(conversation.id, "leave");
                await global.refresh();
                if (!isCurrentTask()) return;
                close();
                navigate("/alloy/messages");
              })
            }
          >
            Leave Group
          </button>
        )}
        {canManage && (
          <button className="alloy-danger-text" onClick={() => setRemove(true)}>
            {room ? "Delete Room" : "Delete Conversation"}
          </button>
        )}
        {remove && (
          <div className="alloy-confirm">
            <p>
              {room ? "Delete this Room and remove access for its members?" : "Delete this conversation and remove access for its participants?"}
            </p>
            <button
              className="alloy-danger"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await alloyApi.conversationAction(conversation.id, "delete");
                  await global.refresh();
                  if (!isCurrentTask()) return;
                  close();
                  navigate("/alloy/messages");
                })
              }
            >
              {room ? "Delete Room" : "Delete Conversation"}
            </button>
          </div>
        )}
      </div>
    </TaskPage>
  );
}
function RoomFluxSetting({
  conversation,
  done,
}: {
  conversation: Conversation;
  done: () => Promise<void>;
}) {
  const [saved, setSaved] = useState(conversation.fluxEnabled === true);
  const action = useAction();
  const global = useAlloy();
  useEffect(() => {
    setSaved(conversation.fluxEnabled === true);
  }, [conversation.id, conversation.fluxEnabled]);
  return (
    <div className="alloy-stack">
      <label className="alloy-check">
        <input
          type="checkbox"
          role="switch"
          checked={saved}
          disabled={action.pending}
          onChange={(event) => {
            const next = event.target.checked;
            void action.run(async () => {
              await alloyApi.conversationAction(conversation.id, "flux", {
                fluxEnabled: next,
              });
              setSaved(next);
              await Promise.all([done(), global.refresh()]);
            });
          }}
        />
        Enable Flux AI{action.pending && <small role="status">Saving…</small>}
      </label>
      <ErrorNotice error={action.error} />
    </div>
  );
}
function RoomPermissions({
  conversation,
  close,
  done,
}: {
  conversation: Conversation;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(conversation.id);
  const state = useResource(
    (signal) => alloyApi.community(conversation.communityId!, signal),
    conversation.communityId || "",
  );
  const [acl, setAcl] = useState(conversation.roomPermissions || {}),
    [denied, setDenied] = useState(conversation.deniedRoleIds || []);
  const action = useAction();
  return (
    <TaskPage title="Room Permissions" close={close} backLabel="Back to Room">
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <form
            className="alloy-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void action.run(async () => {
                await alloyApi.conversationAction(
                  conversation.id,
                  "permissions",
                  { permissions: acl, deniedRoleIds: denied },
                );
                if (!isCurrentTask()) return;
                await done();
                if (isCurrentTask()) close();
              });
            }}
          >
            <fieldset className="alloy-stack" disabled={action.pending}>
              <p className="alloy-muted">
                Room permissions apply to hub roles. The hub owner
                retains access.
              </p>
              {(["read", "send"] as const).map((permission) => (
                <fieldset key={permission}>
                  <legend>
                    {permission === "read" ? "Read This Room" : "Send Messages"}
                  </legend>
                  <label className="alloy-check">
                    <input
                      type="checkbox"
                      checked={acl[permission] === undefined}
                      onChange={(event) =>
                        setAcl((current) => {
                          const next = { ...current };
                          if (event.target.checked) delete next[permission];
                          else next[permission] = [];
                          return next;
                        })
                      }
                    />
                    Use Hub Role Permissions
                  </label>
                  {acl[permission] !== undefined && (
                    <>
                      <p className="alloy-muted">
                        Only selected roles. No selection denies this permission
                        to every role.
                      </p>
                      {state.data!.community.roles.filter(assignableRole).map((role) => (
                        <label className="alloy-check" key={role.id}>
                          <input
                            type="checkbox"
                            checked={
                              acl[permission]?.includes(role.id) || false
                            }
                            onChange={(event) =>
                              setAcl((current) => ({
                                ...current,
                                [permission]: event.target.checked
                                  ? [...(current[permission] || []), role.id]
                                  : (current[permission] || []).filter(
                                      (id) => id !== role.id,
                                    ),
                              }))
                            }
                          />
                          {role.name}
                        </label>
                      ))}
                    </>
                  )}
                </fieldset>
              ))}
              <fieldset>
                <legend>Deny Access Entirely</legend>
                {state.data.community.roles.filter(assignableRole).map((role) => (
                  <label className="alloy-check" key={role.id}>
                    <input
                      type="checkbox"
                      checked={denied.includes(role.id)}
                      onChange={(event) =>
                        setDenied(
                          event.target.checked
                            ? [...denied, role.id]
                            : denied.filter((id) => id !== role.id),
                        )
                      }
                    />
                    {role.name}
                  </label>
                ))}
              </fieldset>
              <button className="alloy-primary" disabled={action.pending}>
                Save Room Permissions
              </button>
            </fieldset>
          </form>
        )
      )}
    </TaskPage>
  );
}
function ConversationMembers({
  detail,
  close,
  done,
}: {
  detail: Detail;
  close: () => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done),
    [query, setQuery] = useState(""),
    [results, setResults] = useState<Person[]>([]),
    [transfer, setTransfer] = useState("");
  return (
    <TaskPage title="People in This Conversation" close={close} fullWidth>
      <ErrorNotice error={action.error} />
      <div className="alloy-stack">
        <div className="alloy-conversation-member-list">
          {detail.members.map((member) => (
            <div className="alloy-member" key={member.id}>
              <div className="alloy-list-row">
                <div className="alloy-person">
                  <Avatar person={member} />
                  <div>
                    <strong>{member.name}</strong>
                    <p>@{member.handle}</p>
                  </div>
                </div>
                {member.id !== person.id && (
                  <button
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        request(
                          `/alloy/people/${encodeURIComponent(member.id)}/block`,
                          "POST",
                          { blocked: true },
                        ),
                      )
                    }
                  >
                    Block
                  </button>
                )}
              </div>
              {detail.conversation.kind === "group" &&
                detail.conversation.permissions.owner &&
                member.id !== person.id && (
                  <div className="alloy-actions">
                    <button
                      disabled={action.pending}
                      onClick={() =>
                        void action.run(() =>
                          alloyApi.conversationAction(
                            detail.conversation.id,
                            "remove-member",
                            { profileId: member.id },
                          ),
                        )
                      }
                    >
                      Remove
                    </button>
                    <button onClick={() => setTransfer(member.id)}>
                      Transfer Ownership
                    </button>
                  </div>
                )}
            </div>
          ))}
        </div>
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Give {detail.members.find((p) => p.id === transfer)?.name}{" "}
              ownership of this conversation?
            </p>
            <button
              className="alloy-primary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await alloyApi.conversationAction(
                    detail.conversation.id,
                    "transfer",
                    { profileId: transfer },
                  );
                  setTransfer("");
                })
              }
            >
              Transfer Ownership
            </button>
          </div>
        )}
        {detail.conversation.permissions.owner &&
          detail.conversation.kind === "group" && (
            <form
              className="alloy-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(async () =>
                  setResults((await alloyApi.search(query)).people),
                );
              }}
            >
              <Field label="Add a Person">
                <input
                  value={query}
                  minLength={2}
                  required
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Field>
              <button className="alloy-secondary" disabled={action.pending}>
                Find Person
              </button>
              {results
                .filter((p) => !detail.members.some((m) => m.id === p.id))
                .map((p) => (
                  <div className="alloy-list-row" key={p.id}>
                    <span>{p.name}</span>
                    <button
                      type="button"
                      disabled={action.pending}
                      onClick={() =>
                        void action.run(() =>
                          alloyApi.conversationAction(
                            detail.conversation.id,
                            "add-member",
                            { profileId: p.id },
                          ),
                        )
                      }
                    >
                      Add
                    </button>
                  </div>
                ))}
            </form>
          )}
      </div>
    </TaskPage>
  );
}
function RequestCard({
  item,
  refresh,
  canManage,
}: {
  item: WorkRequest;
  refresh: () => Promise<void>;
  canManage: boolean;
}) {
  const person = usePerson()!,
    action = useAction(refresh),
    volunteered = item.volunteerIds.includes(person.id);
  return (
    <div className="alloy-panel">
      <span className="alloy-eyebrow">
        {item.kind === "review" ? "CLOSER LOOK REQUEST" : "HELP WANTED"} ·{" "}
        {item.state}
      </span>
      <h3>{item.title}</h3>
      <p>{item.body}</p>
      <ErrorNotice error={action.error} />
      <div className="alloy-actions">
        {item.state === "open" && (
          <button
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(
                  item.id,
                  volunteered ? "withdraw" : "volunteer",
                ),
              )
            }
          >
            {volunteered ? "Step Back" : "Count Me In"}
          </button>
        )}
        {canManage && (
          <button
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(
                  item.id,
                  item.state === "resolved" ? "reopen" : "resolve",
                ),
              )
            }
          >
            {item.state === "resolved" ? "Reopen Request" : "Close Request"}
          </button>
        )}
        <small>{item.volunteerIds.length} volunteered</small>
      </div>
    </div>
  );
}
function RequestCreator({
  conversationId,
  artifacts,
  anchor,
  close,
  done,
}: {
  conversationId: string;
  artifacts: Detail["artifacts"];
  anchor: HTMLButtonElement | null;
  close: () => void;
  done: (request: Detail["requests"][number]) => void;
}) {
  const isCurrentTask = useTaskScope(conversationId);
  const [kind, setKind] = useState("help"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [artifactId, setArtifactId] = useState(""),
    action = useAction();
  return (
    <ActionPopover title="Ask for Help" anchor={anchor} close={close}>
      <form
        className="alloy-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            const request = await alloyApi.requestWork(conversationId, {
              kind,
              title,
              body,
              artifactId: artifactId || undefined,
            });
            if (!isCurrentTask()) return;
            setKind("help");
            setTitle("");
            setBody("");
            setArtifactId("");
            done(request);
          });
        }}
      >
        <fieldset className="alloy-stack alloy-page-fields" disabled={action.pending}>
          <ErrorNotice error={action.error} />
          <Field label="What Do You Need?">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="help">Ask for Help</option>
              <option value="review">Request a Closer Look</option>
            </Select>
          </Field>
          <Field label="Title">
            <input
              value={title}
              required
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Give People the Context">
            <textarea
              rows={4}
              value={body}
              required
              maxLength={4000}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          {artifacts.length > 0 && (
            <Field label="Related Contribution">
              <Select
                value={artifactId}
                onChange={(e) => setArtifactId(e.target.value)}
              >
                <option value="">No Attachment</option>
                {artifacts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </fieldset>
        <div className="alloy-popover-actions">
          <button type="button" className="alloy-secondary" onClick={close}>Cancel</button>
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? "Posting…" : "Post Request"}
          </button>
        </div>
      </form>
    </ActionPopover>
  );
}
function PinsPanel({
  detail,
  close,
  done,
}: {
  detail: Detail;
  close: () => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!;
  const [kind, setKind] = useState("decision"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    action = useAction(done);
  return (
    <TaskPage title="Anchors" close={close} fullWidth>
      <div className="alloy-stack">
        <ErrorNotice error={action.error} />
        <p className="alloy-muted">
          Keep useful context close to the work. These notes do not accept or
          change Foundry agreements.
        </p>
        {detail.pins.map((pin) => (
          <div className="alloy-conversation-note" key={pin.id}>
            <span className="alloy-eyebrow">{{ message: "Message", decision: "Decision", reference: "Reference", handoff: "Handoff" }[pin.kind]}</span>
            <h3>
              {pin.kind === "message" &&
              pin.messageId &&
              pin.title === "Pinned message"
                ? "Anchored Message"
                : pin.title}
            </h3>
            <p className={pin.kind === "message" ? "alloy-message-anchor-excerpt" : undefined}>{pin.body}</p>
            {pin.messageId && (
              <Link
                to={`/alloy/messages/${detail.conversation.id}?message=${pin.messageId}`}
                onClick={close}
              >
                Go to Message
              </Link>
            )}
            {(pin.authorId === person.id ||
              detail.conversation.permissions.manageMessages) && (
              <button
                className="alloy-danger-text"
                disabled={action.pending}
                onClick={() =>
                  void action.run(() => alloyApi.deletePin(pin.id))
                }
              >
                Unanchor
              </button>
            )}
          </div>
        ))}
        {detail.conversation.permissions.send && (
          <form
            className="alloy-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(async () => {
                await alloyApi.pin(detail.conversation.id, {
                  kind,
                  title,
                  body,
                });
                setTitle("");
                setBody("");
              });
            }}
          >
            <ErrorNotice error={action.error} />
            <Field label="Anchor Type">
              <Select
                disabled={action.pending}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="decision">Decision</option>
                <option value="reference">Reference</option>
                <option value="handoff">Handoff</option>
              </Select>
            </Field>
            <Field label="Title">
              <input
                disabled={action.pending}
                required
                value={title}
                maxLength={100}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="Context">
              <textarea
                disabled={action.pending}
                required
                rows={3}
                value={body}
                maxLength={5000}
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>
            <button className="alloy-primary" disabled={action.pending}>
              Create an Anchor
            </button>
          </form>
        )}
      </div>
    </TaskPage>
  );
}
