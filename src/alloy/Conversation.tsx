import { useSessionSelection } from "../app/useSessionSelection";
import { EmojiPicker } from "./EmojiPicker";
import { useUploadDestination, useUploadPicker, selectUploadFiles } from "../uploads/hooks";
import { ExistingFilePicker } from "../files/MyFiles";
import type { MediaAttachment } from "../domain/models";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import {
  Link,
  useLocation,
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
  Smiley,
  DownloadSimple,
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
import { request } from "../services/api";
import { ServiceError } from "../domain/models";
import {
  alloyApi,
  assignableRole,
  type Conversation,
  type Detail,
  type Message,
  type Person,
  type WorkRequest,
  type Artifact,
} from "./api";
import {
  errorText,
  useAction,
  useAlloy,
  useResource,
  useConversationDetail,
  useConversationHistory,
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
} from "./ui";
import { mergeMessages, messageIdentity, type OutgoingMessage, type TimelineMessage } from "./delivery";
import { revealMessage, useTimelineScroll } from "./useTimelineScroll";
import { RoomAccessFields, validateRoomAccess } from "./RoomAccess";
import { useComposer } from "./useComposer";
import { submitMessageOnEnter } from "./messageKeyboard";
import { ArtifactCreator, Worktable } from "./Worktable";
import { directConversations } from "./conversations";
import { FluxAnswer, FluxRequestActivity } from "./Flux";
import { isIncompleteSlashCommand, parseSlashCommand, useSlashCommands, validateSlashCommand } from "./SlashCommands";
import { ActionPopover } from "./ActionPopover";
import { workbenchReturn } from "./workbenchNavigation";

export function Conversations() {
  const { home, loading, error, refresh, loadPage } = useAlloy();
  const paging = useAction();
  const conversations = directConversations(home?.conversations || []);
  if (loading && !home) return <Loading />;
  if (!home) return <div className="alloy-page"><ErrorNotice error={error || "Conversations could not load."} retry={() => void refresh()} /></div>;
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
          {conversations.map((conversation) => (
            <ConversationRow
              conversation={conversation}
              key={conversation.id}
            />
          ))}
          {home?.pages?.direct && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(() => loadPage("direct", undefined, home.pages?.direct))}>Load More Conversations</button>}<ErrorNotice error={paging.error} />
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
    { refresh } = useAlloy();
  const [query, setQuery] = useSessionSelection("alloy-people-query", ""),
    [selectedPeople, setSelectedPeople] = useState<Person[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [subject, setSubject] = useState(""),
    [body, setBody] = useState("");
  const [searchQuery, setSearchQuery] = useState(query), [searchError, setSearchError] = useState("");
  useEffect(() => { const timer = setTimeout(() => setSearchQuery(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  const results = useResource(() => alloyApi.people(searchQuery), `alloy-people:${searchQuery}`, { enabled: searchQuery.length >= 2 });
  const recipient = useResource(signal => alloyApi.person(initialPerson!, signal), `alloy-person:${initialPerson || ""}`, { enabled: !!initialPerson && initialPerson !== "flux-ai" });
  const searching = results.loading, peopleNext = results.data?.next;
  const people = [...new Map<Person["id"], Person>([
    { id: "flux-ai", name: "Flux AI", handle: "flux-ai", service: "flux" as const },
    ...selectedPeople.filter(p => selected.includes(p.id)), ...(recipient.data ? [recipient.data] : []), ...(results.data?.people || []),
  ].map(p => [p.id, p])).values()];
  useEffect(() => { if (recipient.data) setSelected([recipient.data.id]); }, [recipient.data?.id]);
  const action = useAction(),
    clientId = useRef(crypto.randomUUID()),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (initialPerson !== "flux-ai") return;
    let active = true;
    void alloyApi.fluxConversation().then(async conversation => {
      if (active) navigate(`/alloy/messages/${conversation.id}`, { replace: true });
      await refresh();
    }).catch(error => { if (active) setSearchError(errorText(error)); });
    return () => { active = false; };
  }, [initialPerson]);
  return (
    <div className="alloy-page alloy-compose-page">
      <PageTitle title="New Conversation">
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
            if (mounted.current) navigate(`/alloy/messages/${result.id}`);
            await refresh();
          });
        }}
      >
        <ErrorNotice error={action.error || searchError || results.error} retry={() => void results.refresh()} />
        <fieldset className="alloy-stack" disabled={action.pending}>
          <ErrorNotice error={recipient.error} retry={() => void recipient.refresh()} />
          <Field label="Find People">
            <input
              autoFocus
              placeholder="Search a name or handle…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Field>
          {searching && <p role="status">Searching people…</p>}
          {peopleNext && <button type="button" disabled={searching} onClick={() => void action.run(() => results.loadMore(() => alloyApi.people(searchQuery, peopleNext), (previous, page) => ({ ...page, people: [...new Map([...(previous?.people || []), ...page.people].map(p => [p.id, p])).values()] })))}>More People</button>}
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
                      } else {
                        setSelectedPeople(previous => [...previous.filter(person => person.id !== p.id), p]);
                        setSelected(e.target.checked ? [...selected.filter(id => id !== "flux-ai"), p.id] : selected.filter(id => id !== p.id));
                      }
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
              <textarea rows={3} required maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={submitMessageOnEnter} placeholder="Write a message…" />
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
    [params, setParams] = useSearchParams(),
    navigate = useNavigate();
  const state = useConversationDetail(id);
  const before = state.data?.nextBefore;
  const [submittedSearch, setSubmittedSearch] = useSessionSelection<string | null>(`room-search-query:${id}`, null);
  const [reply, setReply] = useState<Message>(),
    [search, setSearch] = useState(submittedSearch || ""),
    [workView, setWorkView] = useState<"work" | "discussion">("work");
  const searchResource = useResource(() => alloyApi.messages(id, undefined, submittedSearch || ""), `room-search:${id}:${submittedSearch || ""}`, { enabled: submittedSearch !== null && !!state.data, roomId: id, hubId: state.data?.conversation.communityId });
  const matches = submittedSearch === null ? null : searchResource.data?.messages || [];
  function setMatches(next: Message[] | null | ((previous: Message[] | null) => Message[] | null)) {
    if (next === null) { setSubmittedSearch(null); return; }
    searchResource.setData(previous => {
      if (!previous) return previous;
      const messages = typeof next === "function" ? next(previous.messages) : next;
      return messages ? { ...previous, messages } : previous;
    });
  }
  const [workShelfOpen, setWorkShelfOpen] = useState(false), [discussionCollapsed, setDiscussionCollapsed] = useState(false), [discussionWidth, setDiscussionWidth] = useState(340);
  const resizeStart = useRef<{ x: number; width: number } | undefined>(undefined);
  const [composePopover, setComposePopover] = useState<{
    kind: "share" | "request";
    anchor: HTMLButtonElement;
  } | null>(null);
  const headerActions = useRef<HTMLButtonElement>(null),
    composerAdd = useRef<HTMLButtonElement>(null),
    searchInput = useRef<HTMLInputElement>(null);
  const [headerMenu, setHeaderMenu] = useState<HTMLButtonElement | null>(null);
  const [composerMenu, setComposerMenu] = useState<HTMLButtonElement | null>(null),
    [emojiAnchor, setEmojiAnchor] = useState<HTMLButtonElement | null>(null),
    [searchOpen, setSearchOpen] = useState(submittedSearch !== null);
  useEffect(() => { if (searchOpen) searchInput.current?.focus(); }, [searchOpen]);
  function toggleCompose(kind: "share" | "request", anchor: HTMLButtonElement) {
    setComposePopover((current) => current?.anchor === anchor ? null : { kind, anchor });
  }
  const thread = params.get("thread") || undefined;
  function setThread(value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("thread", value); else next.delete("thread");
    next.delete("message"); setParams(next);
  }
  type Panel = "members" | "pins" | "menu" | "request" | null;
  const panel = params.get("panel") as Panel;
  function setPanel(value: Panel) {
    if (!isCurrentTask()) return;
    const next = new URLSearchParams(params);
    if (value) next.set("panel", value);
    else next.delete("panel");
    setParams(next);
  }
  const threadHistory = useConversationHistory(id, `thread:${thread || ""}`,
    signal =>
      thread
        ? alloyApi.messages(id, undefined, undefined, thread, undefined, signal)
        : Promise.resolve({ messages: [] as Message[], nextBefore: undefined }),
  );
  const threadBefore = threadHistory.data?.nextBefore;
  const targetMessage = params.get("message");
  const contextHistory = useConversationHistory(id, `context:${targetMessage || ""}:${thread || ""}`,
    signal =>
      targetMessage
        ? alloyApi.messages(id, undefined, undefined, thread, targetMessage, signal)
        : Promise.resolve({ messages: [] as Message[], nextBefore: undefined }),
  );
  const [storageError, setStorageError] = useState("");
  const liveRows = useSyncExternalStore(global.messaging.subscribe, global.messaging.snapshot, global.messaging.snapshot);
  const draft = useComposer(),
    action = useAction(async () => {
      await refreshDetail();
      await global.refresh();
    }),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `composer:${id}:${thread || "main"}`, [existingFiles, setExistingFiles] = useState(false);
  useUploadDestination<MediaAttachment>(uploadDestination, media => { if (state.data?.conversation.kind === "support") return; upload.clearError(); draft.change({ mediaIds: [...new Set([...draft.snapshot().mediaIds, media.id])] }); });
  const attachFiles = (files: File[]) => selectUploadFiles(upload.run, async () => { if (state.data?.conversation.kind === "support") throw new Error("Support conversations accept text only."); if (files.some(file => !["image/png", "image/jpeg", "image/webp", "image/gif", "text/plain", "text/markdown"].includes(file.type))) throw new Error("Choose images, plain text, or Markdown files."); await Promise.all(files.map(file => services.media.upload(file, { destination: { key: uploadDestination, label: thread ? "Thread Attachments" : "Message Attachments", href: `/alloy/messages/${id}${thread ? `?thread=${encodeURIComponent(thread)}` : ""}` } }))); });
  const requestedUploadWork = params.get("uploadWork"), uploadWork = requestedUploadWork && ["image", "code", "text", "file"].includes(requestedUploadWork) ? requestedUploadWork as Artifact["kind"] : undefined;
  useEffect(() => { const anchor = headerActions.current || composerAdd.current; if (uploadWork && ["image", "code", "text", "file"].includes(uploadWork) && anchor && state.data?.conversation.kind !== "support" && state.data?.conversation.permissions?.send !== false) setComposePopover({ kind: "share", anchor }); }, [uploadWork, state.data?.conversation.id]);
  const readMarker = useRef("");
  const accessGeneration = useRef(0);
  const needsWork = workShelfOpen || params.has("artifact") || !!composePopover || panel === "pins";
  const work = useResource<import("./api").ConversationSection>(signal => alloyApi.conversationSection(id, "work", undefined, signal), `room-section:${id}:work`, { enabled: !!state.data && needsWork, roomId: id, hubId: state.data?.conversation.communityId });
  const anchorHash = useLocation().hash;
  const anchorTarget = anchorHash.startsWith("#alloy-anchor-") ? anchorHash.slice("#alloy-anchor-".length) : undefined;
  const extras = useResource<import("./api").ConversationSection>(signal => state.data && (panel === "members" || panel === "pins") ? alloyApi.conversationSection(id, panel, undefined, signal, panel === "pins" ? anchorTarget : undefined) : Promise.resolve({}), `room-section:${id}:${panel || "chat"}:${anchorTarget || ""}`, { enabled: !!state.data && (panel === "members" || panel === "pins"), roomId: id, hubId: state.data?.conversation.communityId });
  const more = useAction();
  async function moreSection(section: "members" | "pins" | "work") {
    const resource = section === "work" ? work : extras, next = resource.data?.next;
    if (!next) return;
    await resource.loadMore(signal => alloyApi.conversationSection(id, section, next, signal), (previous, result) => ({ ...previous, ...result,
      members: [...new Map([...(previous?.members || []), ...(result.members || [])].map(item => [item.id, item])).values()],
      pins: [...new Map([...(previous?.pins || []), ...(result.pins || [])].map(item => [item.id, item])).values()],
      artifacts: [...new Map([...(previous?.artifacts || []), ...(result.artifacts || [])].map(item => [item.id, item])).values()],
      requests: [...new Map([...(previous?.requests || []), ...(result.requests || [])].map(item => [item.id, item])).values()],
    }));
  }
  const refreshDetail = async () => { await state.refresh(); await Promise.all([work.refresh(), extras.refresh()]); };
  const detail = state.data ? { ...state.data, ...work.data, ...extras.data, artifacts: work.data?.artifacts || state.data.artifacts, requests: work.data?.requests || state.data.requests, pins: extras.data?.pins || state.data.pins, members: [...new Map([...state.data.members, ...(extras.data?.members || [])].map(p => [p.id, p])).values()] } : undefined,
    conversation = detail?.conversation,
    messages = detail?.messages || [],
    selectedArtifact = params.get("artifact");
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const commands = useSlashCommands(messageInput, draft.draft.body, conversation, body => draft.change({ body }), !panel);
  useLayoutEffect(() => {
    const input = messageInput.current;
    if (!input) return;
    const fit = () => {
      input.style.height = "auto";
      input.style.height = `${input.scrollHeight}px`;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    let width = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth === width) return;
      width = input.clientWidth;
      fit();
    });
    observer.observe(input);
    return () => observer.disconnect();
  }, [draft.draft.body, panel, conversation?.id, workView, selectedArtifact]);
  function insertEmoji(emoji: string) {
    const input = messageInput.current, contents = draft.snapshot().body;
    const start = input?.selectionStart ?? contents.length, end = input?.selectionEnd ?? start;
    draft.change({ body: contents.slice(0, start) + emoji + contents.slice(end) });
    requestAnimationFrame(() => {
      if (!input?.isConnected) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }
  const commandLock = useRef(false);
  const [commandPending, setCommandPending] = useState(false);
  const fluxInvocation = conversation?.service === "flux" || (conversation?.kind === "room" && /^\/flux(?:\s|$)/.test(draft.draft.body));
  const [composeError, setComposeError] = useState("");
  useEffect(() => setComposeError(""), [draft.draft.body, draft.draft.mediaIds]);
  const baseVisible = (targetMessage ? contextHistory.data?.messages || [] : null) || matches || (thread ? threadHistory.data?.messages || [] : messages);
  const history = targetMessage ? contextHistory : matches ? searchResource : thread ? threadHistory : state;
  const liveVisible = liveRows.filter(message => message.conversationId === id &&
    (targetMessage || matches ? baseVisible.some(existing => existing.id === message.id) : thread ? message.threadId === thread || message.id === thread : true));
  const visible = mergeMessages<TimelineMessage>(baseVisible, liveVisible);
  const scroll = useTimelineScroll(`${id}:${thread || ""}:${targetMessage || ""}:${matches ? search : ""}`, visible.map(m => `${m.id}:${m.editedAt || ""}:${m.deletedAt || ""}:${m.delivery || ""}`).join("|"), targetMessage, !!(targetMessage || matches), visible.at(-1)?.id || "", global.messaging.positions);
  useEffect(() => global.messaging.onEvent(event => {
    const affected = !event.conversationId && !event.communityId || event.conversationId === id || !!event.communityId && event.communityId === conversation?.communityId;
    if (affected && ["sources.changed", "access.changed", "access.recheck"].includes(event.type)) {
      accessGeneration.current++;
      setMatches(previous => previous?.filter(message => message.senderId !== "flux-ai") || previous);
      setReply(previous => previous?.senderId === "flux-ai" ? undefined : previous);
    }
    if (affected && (event.type === "reset" || event.type === "connection.reconcile" || /^(community|membership|access)\./.test(event.type))) {
      accessGeneration.current++;
      if (event.type !== "reset") { void state.refresh(); if (thread) void threadHistory.refresh(); }
      if (targetMessage) void contextHistory.refresh();
      return;
    }
    if (event.type === "sources.changed") {
      accessGeneration.current++;
      const hasFlux = conversation?.service === "flux" || [...(state.data?.messages || []), ...(contextHistory.data?.messages || []), ...(threadHistory.data?.messages || []), ...(matches || []), ...liveRows].some(message => message.conversationId === id && message.senderId === "flux-ai");
      if (hasFlux) {
        void state.refresh(); if (thread) void threadHistory.refresh(); if (targetMessage) void contextHistory.refresh();
      }
      return;
    }
    if (event.conversationId !== id) return;
    if (event.type === "conversation.revoked") { work.invalidate("This conversation is no longer available."); extras.invalidate("This conversation is no longer available."); accessGeneration.current++; setMatches(null); setReply(undefined); return; }
    if (event.message) { setMatches(previous => previous?.map(message => message.id === event.message!.id ? event.message! : message) || previous); if (reply?.id === event.message.id) setReply(event.message.deletedAt ? undefined : event.message); }
    if (event.type === "message.removed") { setMatches(previous => previous?.filter(message => message.id !== event.targetId) || previous); if (reply?.id === event.targetId) setReply(undefined); }
    if (event.conversation && !state.data && state.error) void state.refresh();
    if (event.conversation && state.data?.conversation.kind === "room" && JSON.stringify([state.data.conversation.roomPermissions, state.data.conversation.deniedRoleIds]) !== JSON.stringify([event.conversation.roomPermissions, event.conversation.deniedRoleIds])) void state.refresh();
    if (event.conversation) state.setData(previous => previous ? { ...previous, conversation: event.conversation!, members: event.author ? [...previous.members.filter(p => p.id !== event.author!.id), event.author] : previous.members } : previous);
  }), [global.messaging, id, state.refresh, state.data, contextHistory.data, threadHistory.data, matches, conversation?.service, conversation?.communityId, liveRows, thread, targetMessage, needsWork, panel, reply]);
  useEffect(() => {
    setWorkView("work");
  }, [selectedArtifact]);
  useEffect(() => {
    const last = visible.filter(message => !message.delivery).at(-1);
    if (
      !last ||
      !scroll.following.current ||
      readMarker.current === last.id ||
      document.visibilityState !== "visible"
    )
      return;
    readMarker.current = last.id;
    void alloyApi
      .conversationAction(id, "read", { messageId: last.id })
      .catch((e) => {
        readMarker.current = "";
        setStorageError(errorText(e));
      });
  }, [visible.at(-1)?.id, id, scroll.newMessages]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const contents = draft.snapshot();
    if (!contents.body.trim() && !contents.mediaIds.length) return;
    if (commandLock.current || upload.pending || !conversation || conversation.permissions.send === false) return;
    setComposeError("");
    if (isIncompleteSlashCommand(contents.body)) {
      setComposeError("Complete the command or choose one from the list.");
      return;
    }
    const command = parseSlashCommand(contents.body);
    if (command && conversation) {
      try {
        validateSlashCommand(command, conversation);
        if (contents.mediaIds.length) throw new Error(`Remove attachments before using ${command.definition.name}.`);
      } catch (error) { setComposeError(errorText(error)); return; }
      if (command.definition.execute) {
        const body = contents.body;
        commandLock.current = true;
        setCommandPending(true);
        try {
          await command.definition.execute(command.argument, {
            search: runSearch,
            mute: async muted => {
              await alloyApi.conversationAction(id, "mute", { muted });
              await Promise.all([state.refresh(), global.refresh()]);
            },
          });
          draft.clearIfMatches(body, []);
        } catch (error) {
          if (isCurrentTask()) setComposeError(errorText(error));
        } finally {
          commandLock.current = false;
          setCommandPending(false);
        }
        return;
      }
    }
    const item: OutgoingMessage = {
      clientId: crypto.randomUUID(),
      conversationId: id,
      senderId: person.id,
      flux: fluxInvocation,
      body: contents.body,
      mediaIds: [...contents.mediaIds],
      replyToId: reply?.id,
      threadId: thread,
      mentionIds:
        detail?.members
          .filter((p) => p.handle && contents.body.includes(`@${p.handle}`))
          .map((p) => p.id) || [],
      createdAt: new Date().toISOString(),
    };
    if (fluxInvocation && item.mediaIds.length) {
      setComposeError("Flux accepts text messages. Remove the attachment to send."); return;
    }
    scroll.requestBottom();
    setMatches(null);
    if (targetMessage) { const next = new URLSearchParams(params); next.delete("message"); setParams(next); }
    draft.change({ body: "", mediaIds: [], replyToId: undefined, threadId: undefined });
    setReply(undefined);
    global.messaging.enqueue(item);
    messageInput.current?.focus({ preventScroll: true });
  }
  function searchConversation(event: FormEvent) {
    event.preventDefault();
    void action.run(() => runSearch(search.trim()));
  }
  async function runSearch(text: string) {
    setSearch(text);
    setSubmittedSearch(text);
    setWorkView("discussion");
    if (params.has("message") || params.has("thread")) {
      const next = new URLSearchParams(params);
      next.delete("message"); next.delete("thread");
      setParams(next);
    }
  }
  if (state.loading && !state.data) return <Loading label="Opening Conversation…" />;
  if (!detail || !conversation)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/messages">Back to Messages</Link>
      </div>
    );
  const returnTo = workbenchReturn(conversation, params.get("returnTo"));
  const closeContribution = () => navigate(returnTo);
  const contributionQuery = new URLSearchParams(params); contributionQuery.delete("version");
  const backTo = selectedArtifact && params.has("version") ? `?${contributionQuery}` : selectedArtifact ? returnTo : conversation.kind === "room" && conversation.communityId ? `/alloy/communities/${encodeURIComponent(conversation.communityId)}` : "/alloy/messages";
  const backLabel = selectedArtifact && params.has("version") ? "Back to Contribution" : selectedArtifact ? (returnTo.includes("?view=work") ? "Back to Workbench" : returnTo.startsWith("/alloy/communities/") ? "Back to Briefing" : conversation.kind === "room" ? "Back to Room" : "Back to Conversation") : conversation.kind === "room" ? "Back to Briefing" : "All Conversations";
  const canSend = conversation.permissions?.send !== false;
  const support = conversation.kind === "support";
  if (panel === "request") return <WorkRequestPage conversation={conversation} id={params.get("request") || ""} close={() => setPanel(null)} />;
  if ((panel === "pins" || panel === "members") && extras.loading) return <Loading />;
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
            done={refreshDetail}
          />
        )}
        {panel === "members" && (
          <ConversationMembers
            detail={detail}
            close={() => setPanel(null)}
            done={refreshDetail}
          />
        )}
        {(panel === "pins" || panel === "members") && <><ErrorNotice error={extras.error || more.error} retry={() => void extras.refresh()} />{extras.data?.next && <button className="alloy-secondary" disabled={more.pending} onClick={() => void more.run(() => moreSection(panel))}>Load More</button>}</>}
        {panel === "menu" && (
          <ConversationMenu
            conversation={conversation}
            close={() => setPanel(null)}
            done={refreshDetail}
          />
        )}
      </div>
    );
  const memberCount = conversation.kind === "room" ? detail.memberCount : conversation.participantIds.length;
  return (
    <div
      className={`alloy-conversation${selectedArtifact ? " with-worktable" : ""}`}
    >
      <header className="alloy-conversation-heading">
        <Link
          className="alloy-icon alloy-conversation-back"
          aria-label={backLabel}
          to={backTo}
        >
          <ArrowLeft size={21} />
        </Link>
        {(conversation.kind === "dm" || conversation.kind === "group") && <ConversationAvatar conversation={conversation} initials />}
        <div className="alloy-channel-title">
          <h1>{conversation.kind === "room" ? <Hash size={18} aria-hidden="true" /> : conversation.kind === "support" ? <ChatCircle size={18} aria-hidden="true" /> : null}<span>{conversation.subject}</span></h1>
          {support && <p className="alloy-channel-description">Marketplace Support</p>}
          {global.connection === "recovering" && <p className="alloy-channel-description" role="status">Reconnecting… Your loaded conversation is still available.</p>}
        </div>
        <div className="alloy-actions alloy-conversation-tools">
          {selectedArtifact && <button type="button" className="alloy-icon alloy-discussion-toggle" aria-label={discussionCollapsed ? "Show Discussion" : "Hide Discussion"} data-tooltip={discussionCollapsed ? "Show Discussion" : "Hide Discussion"} aria-expanded={!discussionCollapsed} onClick={() => setDiscussionCollapsed(value => !value)}><ChatCircle size={17} /></button>}
          <button type="button" className="alloy-icon" aria-label="Anchors" data-tooltip="Anchors" onClick={() => setPanel("pins")}><Anchor size={17} /></button>
          <button type="button" className="alloy-icon alloy-chat-members-button" aria-label={memberCount === undefined ? "Conversation Members" : `Conversation Members: ${memberCount}`} data-tooltip="Members" onClick={() => setPanel("members")}><UsersThree size={17} />{memberCount !== undefined && <span className="alloy-chat-member-count">{memberCount}</span>}</button>
          <button ref={headerActions} type="button" className="alloy-icon alloy-chat-more" aria-label="Conversation Tools" data-tooltip="Conversation Tools" aria-haspopup="menu" aria-expanded={!!headerMenu} onClick={event => { const anchor = event.currentTarget; setComposePopover(null); setComposerMenu(null); setEmojiAnchor(null); setHeaderMenu(current => current ? null : anchor); }}><DotsThree size={19} /></button>
        </div>
      </header>
      {searchOpen && <form id="alloy-conversation-search" className="alloy-channel-search" role="search" aria-label="Search This Conversation" onSubmit={searchConversation} onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); setSearchOpen(false); headerActions.current?.focus(); } }}>
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input ref={searchInput} type="search" autoFocus aria-label="Search This Conversation" placeholder="Search this conversation" value={search} minLength={2} maxLength={200} required disabled={action.pending} onChange={event => setSearch(event.target.value)} />
        <button type="submit" disabled={action.pending}>Search</button>
        <button type="button" aria-label="Close Search" onClick={() => { setSearchOpen(false); headerActions.current?.focus(); }}><X size={18} /></button>
      </form>}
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
        data-discussion-collapsed={selectedArtifact && discussionCollapsed ? "true" : undefined}
        style={{ "--alloy-discussion-width": `${discussionWidth}px` } as CSSProperties}
      >
        {selectedArtifact && (
          <div id="alloy-work-pane" className="alloy-work-pane">
            <Worktable
              id={selectedArtifact}
              conversation={conversation}
              members={detail.members}
              related={detail.artifacts}
              close={closeContribution}
            />
          </div>
        )}
        {selectedArtifact && <div className="alloy-work-resizer" role="separator" aria-label="Resize Discussion" aria-orientation="vertical" aria-valuemin={280} aria-valuemax={560} aria-valuenow={discussionWidth} tabIndex={0} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); setDiscussionWidth(width => Math.min(560, Math.max(280, width + (event.key === "ArrowLeft" ? 24 : -24)))); } }} onPointerDown={event => { resizeStart.current = { x: event.clientX, width: discussionWidth }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => { const start = resizeStart.current; if (start && event.currentTarget.hasPointerCapture(event.pointerId)) setDiscussionWidth(Math.min(560, Math.max(280, start.width + start.x - event.clientX))); }} onPointerUp={event => { resizeStart.current = undefined; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={() => { resizeStart.current = undefined; }} />}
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
                  : searchResource.data ? `${matches?.length} Search Results` : searchResource.error ? "Search Unavailable" : "Searching…"}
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
            ref={scroll.ref}
            role="log"
            aria-label="Message History"
            aria-live="polite"
          >
            <div className="alloy-history-content">
            <ErrorNotice
              error={
                thread || targetMessage || submittedSearch !== null ? history.error : ""
              }
              retry={() =>
                void history.refresh()
              }
            />
            {(thread || targetMessage || submittedSearch !== null) && history.loading && !history.data && (
              <Loading label="Opening Message History…" />
            )}
            {thread && threadBefore && !targetMessage && (
              <button
                className="alloy-load-older"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    const generation = accessGeneration.current;
                    const page = await alloyApi.messages(
                      id,
                      threadBefore,
                      undefined,
                      thread,
                    );
                    if (generation !== accessGeneration.current || !isCurrentTask()) return;
                    threadHistory.setData(current => ({ messages: mergeMessages(page.messages, current?.messages || []), nextBefore: page.nextBefore || "" }));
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
                    const generation = accessGeneration.current;
                    const page = await alloyApi.messages(id, before);
                    if (generation !== accessGeneration.current || !isCurrentTask()) return;
                    state.setData(current => current ? { ...current, messages: mergeMessages(page.messages, current.messages), nextBefore: page.nextBefore || "" } : current);
                  })
                }
              >
                Load Earlier Messages
              </button>
            )}
            {visible.length ? (
              visible.map((message, index) => (
                <Fragment key={messageIdentity(message)}>
                {messageDay(message.createdAt) !== messageDay(visible[index - 1]?.createdAt) && <MessageDay date={message.createdAt} />}
                <MessageRow
                  previous={matches ? undefined : visible[index - 1]}
                  message={message}
                  retry={() => void global.messaging.retry(messageIdentity(message))}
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
                  }}
                  refresh={async () => {
                    await state.refresh();
                    if (thread) await threadHistory.refresh();
                    if (targetMessage) await contextHistory.refresh();
                  }}
                />
                </Fragment>
              ))
            ) : history.data && !history.loading ? (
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
            ) : null}
            </div>
          </div>
          {scroll.newMessages && <button className="alloy-new-messages" onClick={scroll.bottom}>New Messages ↓</button>}
          {workShelfOpen && !selectedArtifact && (
            <div className="alloy-room-work" id="alloy-room-work">
            <div className="alloy-work-strip">
              <span>Room Workbench</span>
              {detail.artifacts.map((artifact) => (
                <button
                  key={artifact.id}
                  onClick={() => { const next = new URLSearchParams(params); next.set("artifact", artifact.id); setParams(next); }}
                >
                  <File size={18} />
                  {artifact.title}
                  <ArrowUpRight size={14} />
                </button>
              ))}
            </div>
            {work.loading && !work.data ? <Loading label="Opening Workbench…" /> : !detail.artifacts.length && !work.error && <p className="alloy-muted">No Contributions Yet</p>}
            <ErrorNotice error={work.error || more.error} retry={() => void work.refresh()} />
            {work.data?.next && <button className="alloy-secondary" disabled={more.pending} onClick={() => void more.run(() => moreSection("work"))}>Load More Contributions and Requests</button>}
            {detail.requests.length > 0 && <details className="alloy-room-requests"><summary>Work Requests · {detail.requests.length} Loaded</summary><div className="alloy-request-list">{detail.requests.map(item => <RequestCard key={item.id} item={item} refresh={refreshDetail} canManage={conversation.permissions?.owner || item.authorId === person.id} />)}</div></details>}
            </div>
          )}
          {(conversation.service === "flux" || conversation.kind === "room") && <FluxRequestActivity conversationId={id} />}
          {canSend ? (
            <form className="alloy-composer" onSubmit={submit} onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={event => { if (event.dataTransfer.files.length) { event.preventDefault(); openPicker({ destination: "Message Attachments", accept: "image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md", multiple: true, choose: attachFiles, initialFiles: Array.from(event.dataTransfer.files) }); } }}>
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
              {commandPending && <small role="status">Working…</small>}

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
                  rows={1}
                  maxLength={10000}
                  onChange={(e) => draft.change({ body: e.target.value })}
                  onKeyDown={(e) => {
                    if (commands.onKeyDown(e)) return;
                    submitMessageOnEnter(e);
                  }}
                />
                <div className="alloy-composer-controls">
                  {!support && <button ref={composerAdd} type="button" className="alloy-icon" aria-label="Add Files and Tools" data-tooltip="Add Files and Tools" aria-haspopup="menu" aria-expanded={!!composerMenu} onClick={event => { const anchor = event.currentTarget; setComposePopover(null); setEmojiAnchor(null); setComposerMenu(current => current ? null : anchor); }}><Paperclip size={18} /></button>}
                  <button type="button" className="alloy-icon" aria-label="Add Emoji" data-tooltip="Emoji" aria-haspopup="dialog" aria-expanded={!!emojiAnchor} onClick={event => { const anchor = event.currentTarget; setComposerMenu(null); setComposePopover(null); setEmojiAnchor(current => current ? null : anchor); }}><Smiley size={20} /></button>
                  <button type="submit" className="alloy-send" aria-label="Send" data-tooltip="Send" disabled={upload.pending || commandPending || (!draft.draft.body.trim() && !draft.draft.mediaIds.length)}><PaperPlaneTilt size={20} /></button>
                </div>
              </div>
              {upload.pending && <small className="alloy-composer-status" role="status">Uploading…</small>}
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
      <ActionPopover title="Conversation Tools" anchor={headerMenu} close={() => setHeaderMenu(null)} menu>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setHeaderMenu(null); setSearchOpen(value => !value); }}><MagnifyingGlass size={18} />Search Messages</button>
        {!support && !selectedArtifact && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setHeaderMenu(null); setWorkShelfOpen(value => !value); }}><FolderOpen size={18} />{workShelfOpen ? "Close Workbench" : "Open Workbench"}</button>}
        {!support && <button type="button" role="menuitem" tabIndex={-1} disabled={!canSend} onClick={() => { setHeaderMenu(null); if (headerActions.current) toggleCompose("share", headerActions.current); }}><Plus size={18} />Add to Workbench</button>}
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setHeaderMenu(null); setPanel("menu"); }}><DotsThree size={18} />{conversation.kind === "room" ? "Room Settings" : "Conversation Settings"}</button>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setHeaderMenu(null); navigate(backTo); }}><ArrowLeft size={18} />{backLabel}</button>
      </ActionPopover>
      <ActionPopover anchor={canSend && !support ? composerMenu : null} title="Add" close={() => setComposerMenu(null)} menu>
        <button type="button" role="menuitem" tabIndex={-1} disabled={upload.pending} onClick={() => { setComposerMenu(null); openPicker({ destination: "Message Attachments", accept: "image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md", multiple: true, hint: "Images, plain text, or Markdown. Up to 10 MB per file.", choose: attachFiles }); }}><Paperclip size={20} /> Upload File(s)</button>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setExistingFiles(true); setComposerMenu(null); }}><FolderOpen size={20} /> My Files</button>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setComposerMenu(null); if (composerAdd.current) toggleCompose("share", composerAdd.current); }}><FolderOpen size={20} /> Add to Workbench</button>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setComposerMenu(null); if (composerAdd.current) toggleCompose("request", composerAdd.current); }}><ChatCircle size={20} /> Ask for Help</button>
      </ActionPopover>
      <EmojiPicker anchor={canSend ? emojiAnchor : null} close={() => setEmojiAnchor(null)} select={insertEmoji} />
      {existingFiles && !support && <ExistingFilePicker accept={["image/png", "image/jpeg", "image/webp", "image/gif", "text/plain", "text/markdown"]} close={() => setExistingFiles(false)} choose={row => { draft.change({ mediaIds: [...new Set([...draft.snapshot().mediaIds, row.id])] }); setExistingFiles(false); }} />}
      {canSend && !support && (
        <ArtifactCreator
          key={`${id}:${uploadWork || "new"}`}
          conversationId={id}
          initialKind={uploadWork as Artifact["kind"] | undefined}
          anchor={composePopover?.kind === "share" ? composePopover.anchor : null}
          close={() => { setComposePopover(null); if (uploadWork) { const next = new URLSearchParams(params); next.delete("uploadWork"); setParams(next, { replace: true }); } }}
          done={(artifact) => {
            setWorkShelfOpen(true);
            state.setData((current) => current ? {
              ...current,
              artifacts: [...current.artifacts.filter((item) => item.id !== artifact.id), artifact],
            } : current);
            setComposePopover((current) => current?.kind === "share" ? null : current);
            if (uploadWork) { const next = new URLSearchParams(params); next.delete("uploadWork"); setParams(next, { replace: true }); }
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
            setWorkShelfOpen(true);
            state.setData((current) => current ? {
              ...current,
              requests: [...current.requests.filter((item) => item.id !== request.id), request],
            } : current);
            setComposePopover((current) => current?.kind === "request" ? null : current);
            void global.refresh();
          }}
        />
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
  const value = new Date(date), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const full = value.toLocaleDateString(undefined, { dateStyle: "full" });
  const label = messageDay(date) === messageDay(today.toISOString()) ? "Today" : messageDay(date) === messageDay(yesterday.toISOString()) ? "Yesterday" : value.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", ...(value.getFullYear() !== today.getFullYear() ? { year: "numeric" as const } : {}) });
  return <div className="alloy-message-day" role="separator" aria-label={full}><time dateTime={date} title={full}>{label}</time></div>;
}
function MessageTime({ date }: { date: string }) {
  const descriptionId = useId();
  const value = new Date(date), full = value.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" });
  return <><time dateTime={date} tabIndex={0} data-tooltip={full} aria-describedby={descriptionId}>{value.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</time><span id={descriptionId} className="sr-only">{full}</span></>;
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
  const label = status === "copied" ? "Copied" : status === "failed" ? "Retry Copy" : "Copy";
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
  retry,
}: {
  message: TimelineMessage;
  retry: () => void;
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
    [more, setMore] = useState<HTMLButtonElement | null>(null),
    [reactionPicker, setReactionPicker] = useState<HTMLButtonElement | null>(null);
  const action = useAction(refresh),
    sender = (message.senderId === "flux-ai" ? { id: "flux-ai", name: "Flux AI", handle: "flux-ai", role: "AI assistant", service: "flux" as const } : detail.members.find((p) => p.id === message.senderId)),
    canManage =
      message.senderId === person.id ||
      detail.conversation.permissions?.manageMessages;
  const support = detail.conversation.kind === "support";
  const canEdit = !support && message.senderId === person.id;
  const canDelete = !support && canManage;
  const canMark = detail.conversation.kind === "room" && detail.conversation.permissions.send !== false;
  const canUpdateMark = canMark && (!message.work || message.work.createdBy === person.id || message.senderId === person.id || !!detail.conversation.permissions.manageMessages);
  const hasMoreActions = canEdit || canDelete || canMark;
  function mark(kind: "task" | "blocker", state: "open" | "in-progress" | "resolved" = "open", assignToMe = false) {
    setMore(null);
    void action.run(() => alloyApi.markMessageWork(message.id, { kind, state, expectedRevision: message.work?.revision || 0, assignToMe }));
  }
  useEffect(() => { if (!hasMoreActions) setMore(null); }, [hasMoreActions]);
  const pinned = message.pinned ?? detail.pins.some((pin) => pin.messageId === message.id);
  const liked = message.reactions?.["👍"]?.includes(person.id) || false;
  const implicitPrompt = detail.conversation.kind === "dm" && detail.conversation.service === "flux" &&
    message.senderId === "flux-ai" && message.automated === true && message.replyToId === previous?.id;
  return (
    <article
      id={`alloy-message-${message.id}`}
      data-message-key={messageIdentity(message)}
      data-delivery={message.delivery}
      className={`alloy-message ${continuation ? "alloy-message-continuation" : "alloy-message-group-start"}${message.deletedAt ? " deleted" : ""}`}
    >
      <Avatar person={sender} initials />
      <div className="alloy-message-content">
        <div className="alloy-message-meta">
          <strong>{sender?.name || "Member"}</strong>
          <MessageTime date={message.createdAt} />
          {message.editedAt && <small>Edited</small>}
          {message.work && <small className="alloy-work-marker">{message.work.kind === "blocker" ? "Blocker" : "Task"} · {message.work.state === "in-progress" ? "In Progress" : message.work.state === "resolved" ? "Resolved" : "Open"}</small>}
          {message.delivery && <small role="status">{message.delivery === "pending" ? "Sending…" : message.delivery === "rejected" ? "Not Sent" : "Connection Interrupted"}</small>}
          {pinned && <Anchor size={14} weight="fill" color="var(--alloy-accent)" aria-label="Anchored" />}
        </div>
        {message.replyToId && !implicitPrompt && (
          <button
            className="alloy-message-quote"
            onClick={() => { const node = document.getElementById(`alloy-message-${message.replyToId}`); if (node) revealMessage(node); }}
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
              onKeyDown={submitMessageOnEnter}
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
                    roomId={message.conversationId}
                    hubId={detail.conversation.communityId}
                    key={mediaId}
                    mediaId={mediaId}
                    index={index}
                  />
                ))}
              </div>
            )}
            {message.deliveryError && <p className="alloy-error-text">{message.deliveryError}</p>}
            {message.delivery && message.delivery !== "pending" && <button onClick={retry}>Retry</button>}
            {!message.delivery && <div className="alloy-message-actions" data-open={!!more || !!reactionPicker}>
              <button aria-label="Reply" data-tooltip="Reply" onClick={reply}>
                <ArrowBendUpLeft size={20} weight="bold" />
              </button>
              <button aria-label="Thread" data-tooltip="Thread" onClick={thread}>
                <ChatCircle size={20} weight="bold" />
              </button>
              <button type="button" aria-label="React" data-tooltip="React" aria-haspopup="dialog" aria-expanded={!!reactionPicker} onClick={event => setReactionPicker(reactionPicker ? null : event.currentTarget)}><Smiley size={20} weight="bold" /></button>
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
              {hasMoreActions ? <>
              <button aria-label="More" data-tooltip="More" aria-haspopup="menu" aria-expanded={!!more} onClick={event => setMore(more ? null : event.currentTarget)}>
                <DotsThree size={20} weight="bold" />
              </button>
              <ActionPopover title="Message Actions" anchor={more} close={() => setMore(null)} menu>
                {canUpdateMark && !message.work && <button type="button" role="menuitem" tabIndex={-1} onClick={() => mark("task")}>Mark as Task</button>}
                {canUpdateMark && !message.work && <button type="button" role="menuitem" tabIndex={-1} onClick={() => mark("blocker")}>Mark as Blocker</button>}
                {canUpdateMark && message.work && message.work.state !== "resolved" && <button type="button" role="menuitem" tabIndex={-1} onClick={() => mark(message.work!.kind, "in-progress", true)}>Take Ownership</button>}
                {canUpdateMark && message.work && <button type="button" role="menuitem" tabIndex={-1} onClick={() => mark(message.work!.kind, message.work!.state === "resolved" ? "open" : "resolved")}>{message.work.state === "resolved" ? "Reopen Work" : "Resolve Work"}</button>}
                {canEdit && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setBody(message.body); setEditing(true); }}><PencilSimple size={20} weight="bold" /> Edit</button>}
                {canDelete && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setDeleting(true); }}><Trash size={20} weight="bold" /> Delete</button>}
                <button type="button" role="menuitem" tabIndex={-1} onClick={() => { setMore(null); setReport(true); }}><Flag size={20} weight="bold" /> Report</button>
              </ActionPopover>
              </> : <button aria-label="Report" data-tooltip="Report" onClick={() => setReport(true)}><Flag size={20} weight="bold" /></button>}
              {message.senderId === "flux-ai" && <CopyMessageAction body={message.body} />}
            </div>}
            <EmojiPicker title="React to Message" anchor={reactionPicker} close={() => setReactionPicker(null)} select={emoji => { void action.run(() => alloyApi.messageAction(message.id, "react", { emoji })); }} />
            {Object.entries(message.reactions || {}).some(([, ids]) => ids.length > 0) && (
              <div className="alloy-reactions">
                {Object.entries(message.reactions || {}).filter(([, ids]) => ids.length > 0).map(([emoji, ids]) => (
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
                {!message.delivery && <button type="button" className="alloy-add-reaction" aria-label="React" data-tooltip="React" aria-haspopup="dialog" aria-expanded={!!reactionPicker} onClick={event => setReactionPicker(reactionPicker ? null : event.currentTarget)}><Plus size={16} /></button>}
              </div>
            )}
            {!message.delivery && (message.threadId || detail.messages.some(item => item.threadId === message.id && !item.deletedAt)) && <button type="button" className="alloy-thread-link" onClick={thread}>View Thread</button>}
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
function attachmentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const unit = bytes < 1024 * 1024 ? "KB" : "MB", scale = unit === "KB" ? 1024 : 1024 * 1024;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / scale)} ${unit}`;
}
function MessageAttachment({ mediaId, index, roomId, hubId }: { mediaId: string; index: number; roomId: string; hubId?: string }) {
  const { services, data } = useApp(),
    attachment = data.media.find(item => item.id === mediaId),
    resource = useResource(() => services.media.url(mediaId), `media-url:${mediaId}`, { maxAge: 60_000, roomId, hubId }),
    download = useAction(),
    [previewFailed, setPreviewFailed] = useState(false),
    [dimensions, setDimensions] = useState<{ width: number; height: number }>(),
    objectUrl = useRef(""), controller = useRef<AbortController | null>(null);
  useEffect(() => () => { controller.current?.abort(); if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);
  const name = attachment?.name || `Attachment ${index + 1}`;
  const canPreview = !previewFailed && (!attachment || ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(attachment.mime));
  const format = attachment?.mime === "image/jpeg" ? "JPG" : attachment?.mime.split("/").at(-1)?.toUpperCase() || (canPreview ? "Image" : "File");
  async function saveFile() {
    const abort = new AbortController(); controller.current = abort;
    const url = await services.media.url(mediaId);
    const response = await fetch(url, { credentials: "omit", signal: abort.signal });
    if (!response.ok) throw new Error("Download failed. Retry or open the attachment.");
    const blob = await response.blob();
    if (abort.signal.aborted) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl.current; link.download = name;
    document.body.append(link); link.click(); link.remove();
  }
  return <figure className={`alloy-attachment${canPreview ? " alloy-attachment-image" : " alloy-attachment-file"}`}>
    {resource.loading && <Loading label="Opening Attachment…" />}
    <ErrorNotice error={resource.error || download.error} retry={() => { setPreviewFailed(false); void resource.refresh(); }} />
    {resource.data && <>
      {canPreview && <a className="alloy-attachment-preview" href={resource.data} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} in a new tab`}>
        <img src={resource.data} alt={name} loading="lazy" onLoad={event => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setPreviewFailed(true)} />
      </a>}
      <figcaption>
        {!canPreview && <File size={20} aria-hidden="true" />}
        <div className="alloy-attachment-details">
          <a href={resource.data} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} in a new tab`}>{name}</a>
          <span>{format}{attachment && ` · ${attachmentSize(attachment.size)}`}{dimensions && canPreview && ` · ${dimensions.width} × ${dimensions.height}`}</span>
        </div>
        <button type="button" className="alloy-icon alloy-attachment-download" aria-label={`Download ${name}`} data-tooltip="Download" disabled={download.pending} onClick={() => void download.run(saveFile)}><DownloadSimple size={18} /></button>
      </figcaption>
    </>}
  </figure>;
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
    (signal) => alloyApi.community(conversation.communityId!, signal, true),
    `community:${conversation.communityId}:permissions`,
    { hubId: conversation.communityId },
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
                validateRoomAccess(acl);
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
              <RoomAccessFields roles={state.data.community.roles} value={acl} onChange={setAcl} />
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
    [submittedQuery, setSubmittedQuery] = useState<string>(),
    [transfer, setTransfer] = useState("");
  const search = useResource(() => alloyApi.people(submittedQuery!), `alloy-people:${submittedQuery || ""}`, { enabled: !!submittedQuery });
  const results = search.data?.people || [];
  return (
    <TaskPage title="People in This Conversation" close={close} fullWidth>
      <ErrorNotice error={action.error || search.error} retry={() => void search.refresh()} />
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
                setSubmittedQuery(query.trim());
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
function WorkRequestPage({ id, conversation, close }: { id: string; conversation: Conversation; close: () => void }) {
  const person = usePerson()!;
  const state = useResource(() => alloyApi.workRequest(id), `work-request:${id}`);
  return <TaskPage title="Work Request" close={close} backLabel={conversation.kind === "room" ? "Back to Room" : "Back to Conversation"}>
    <ErrorNotice error={state.error} retry={() => void state.refresh()} />
    {state.loading ? <Loading /> : state.data?.conversationId === conversation.id ? <RequestCard item={state.data} refresh={state.refresh} canManage={conversation.permissions.owner || state.data.authorId === person.id} /> : <p>This request is unavailable here.</p>}
  </TaskPage>;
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
        {item.kind === "review" ? "Closer Look Request" : "Help Wanted"} ·{" "}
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
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash.startsWith("#alloy-anchor-")) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    target?.scrollIntoView({ block: "nearest" });
    target?.focus({ preventScroll: true });
  }, [hash, detail.pins]);
  return (
    <TaskPage title="Anchors" close={close} fullWidth>
      <div className="alloy-stack">
        <ErrorNotice error={action.error} />

        {detail.pins.map((pin) => (
          <div className="alloy-conversation-note" id={`alloy-anchor-${pin.id}`} tabIndex={-1} key={pin.id}>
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
