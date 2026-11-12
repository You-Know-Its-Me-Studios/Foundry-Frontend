import { ContributionTarget } from "./ContributionTarget";
import { alloyPath } from "../domain/origins";
import { useSessionSelection } from "../app/useSessionSelection";
import { EmojiPicker } from "./EmojiPicker";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles
} from "../uploads/hooks";
import { uploadManager } from "../uploads/manager";
import { ExistingFilePicker } from "../files/MyFiles";
import type { MediaAttachment } from "../domain/models";
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent
} from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  BellSlash,
  ChatCircle,
  Copy,
  Check,
  DotsThree,
  File,
  Flag,
  FolderOpen,
  Hash,
  MagnifyingGlass,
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
  ThumbsUp
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { request, API_BASE, isLocalMockMode } from "../services/api";
import { useMediaSource } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { ServiceError } from "../domain/models";
import {
  alloyApi,
  assignableRole,
  type Conversation,
  type Detail,
  type Message,
  type Person,
  type WorkRequest,
  type Artifact
} from "./api";
import {
  errorText,
  useAction,
  useAlloy,
  useResource,
  useConversationDetail,
  useConversationHistory,
  useTaskScope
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
  TaskPage
} from "./ui";
import {
  mergeMessages,
  messageIdentity,
  type OutgoingMessage,
  type TimelineMessage
} from "./delivery";
import { revealMessage, useTimelineScroll } from "./useTimelineScroll";
import { RoomAccessFields, validateRoomAccess } from "./RoomAccess";
import { useComposer } from "./useComposer";
import { submitMessageOnEnter } from "./messageKeyboard";
import { ArtifactCreator, Worktable } from "./Worktable";
import { directConversations, isDirectConversation } from "./conversations";
import { FluxAnswer, FluxRequestActivity, FluxMembershipNotice } from "./Flux";
import {
  isIncompleteSlashCommand,
  parseSlashCommand,
  useSlashCommands,
  validateSlashCommand
} from "./SlashCommands";
import { ActionPopover } from "./ActionPopover";
import { AnchorList, RoomSidebar, RoomSidebarProvider, useRoomSidebar } from "./RoomSidebar";
import { workbenchReturn } from "./workbenchNavigation";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";
import "./conversations.css";

export function Conversations() {
  const { home, loading, error, refresh, loadPage } = useAlloy(),
    actor = usePerson()!;
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    [query, setQuery] = useState("");
  const paging = useAction(),
    action = useAction(refresh);
  const conversations = directConversations(home?.conversations || []);
  const requests = conversations.filter(
    conversation => conversation.requestState === "pending" && conversation.requestBy !== actor.id
  );
  const invitations = (home?.conversationRequests || []).filter(isDirectConversation);
  const requestTab = params.get("tab") === "requests",
    requestCount = requests.length + invitations.length;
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
    <div className="alloy-page alloy-dm-inbox">
      <PageTitle title="Direct Messages" description="Conversations with people and assistants.">
        <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
          <Plus size={20} />
          New Conversation
        </Link>
      </PageTitle>
      <nav className="alloy-tabs" aria-label="Direct Messages Views">
        <Link to={alloyPath("/alloy/messages")} aria-current={!requestTab ? "page" : undefined}>
          Conversations
        </Link>
        <Link
          to={alloyPath("/alloy/messages?tab=requests")}
          aria-current={requestTab ? "page" : undefined}
        >
          Requests{requestCount > 0 && <span className="alloy-sidebar-unread">{requestCount}</span>}
        </Link>
      </nav>
      <ErrorNotice error={error || paging.error || action.error} retry={() => void refresh()} />
      {requestTab ? (
        <section className="alloy-dm-requests">
          <p className="alloy-page-description">Accept a request to continue the conversation.</p>
          {requests.map(conversation => (
            <article className="alloy-dm-request" key={conversation.id}>
              <ConversationAvatar conversation={conversation} />
              <div>
                <h2>
                  {conversation.peer?.name || conversation.subject}
                  {conversation.peer?.handle && <small>@{conversation.peer.handle}</small>}
                </h2>
                <p>{conversation.lastMessage || "A new conversation request."}</p>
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
              </div>
            </article>
          ))}
          {invitations.map(invitation => (
            <article className="alloy-dm-request" key={invitation.id}>
              <UsersThree size={48} />
              <div>
                <h2>{invitation.subject}</h2>
                <p>Invitation to a direct conversation.</p>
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
              </div>
            </article>
          ))}
          {!requestCount && (
            <Empty title="No Message Requests">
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
            className="alloy-inbox-search alloy-search-field"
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
            <button type="submit" className="alloy-icon" aria-label="Search Direct Messages">
              <MagnifyingGlass size={20} />
            </button>
            <input
              aria-label="Find a Direct Message"
              type="search"
              placeholder="Search Direct Messages"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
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
            <Empty title="No Direct Messages Yet">
              <p>Start a conversation with people or an assistant.</p>
              <Link className="alloy-secondary" to={alloyPath("/alloy/messages/new")}>
                Start a Conversation
              </Link>
            </Empty>
          )}
        </>
      )}
    </div>
  );
}
export function NewConversationScreen() {
  const [params] = useSearchParams();
  const { home, loading, error, refresh } = useAlloy();
  // Flux has its own entry page; an older link never shows this composer on the way there.
  if (params.get("to") === "flux-ai") return <Navigate replace to={alloyPath("/alloy/flux")} />;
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
  useEffect(() => {
    if (recipient.data) setSelectedPeople([recipient.data]);
  }, [recipient.data?.id]);
  const openFlux = () =>
    action.run(async () => {
      const conversation = await alloyApi.fluxConversation();
      if (mounted()) navigate(alloyPath(`/alloy/messages/${conversation.id}`));
      await refresh();
    });
  return (
    <div className="alloy-page alloy-compose-page">
      <Link className="alloy-back-link" to={alloyPath("/alloy/messages")}>
        <ArrowLeft size={18} />
        Back to Direct Messages
      </Link>
      <PageTitle title="New Conversation" />
      <div className="alloy-recipient-form">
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
              <MagnifyingGlass size={20} />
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
                : "No other people are discoverable right now."}
            </p>
          )}
          {results.data?.next && (
            <button
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() =>
                void action.run(() =>
                  results.loadMore(
                    signal => alloyApi.directory(search, results.data!.next, signal),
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
                  disabled={action.pending || bot.service !== "flux"}
                  onClick={() => void openFlux()}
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
            {action.pending ? <InlineLoader label="Opening…" /> : "Open Conversation"}
          </button>
          <Link to={alloyPath("/alloy/messages")}>Cancel</Link>
        </div>
      </div>
    </div>
  );
}
export function ConversationScreen() {
  const { conversationId = "" } = useParams(),
    { home, routeContext } = useAlloy();
  const current =
    home?.conversations.find(conversation => conversation.id === conversationId) ||
    routeContext?.conversation;
  const [query, setQuery] = useState("");
  const [params] = useSearchParams();
  const panelParam = params.get("panel");
  // Room Members and Anchors open beside the conversation, so they never hide its thread.
  const showThread =
    !!params.get("thread") &&
    !params.has("artifact") &&
    !(panelParam && !(current?.kind === "room" && ["pins", "members"].includes(panelParam)));
  const thread = params.get("thread");
  const conversations = directConversations(home?.conversations || []).filter(
    conversation =>
      !query.trim() ||
      `${conversation.subject} ${conversation.lastMessage || ""}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase())
  );
  return (
    <div
      className={`alloy-conversation-layout${current && isDirectConversation(current) && current.service !== "flux" ? " with-direct-switcher" : ""}`}
    >
      {current && isDirectConversation(current) && current.service !== "flux" && (
        <aside className="alloy-direct-switcher" aria-label="Direct Conversations">
          <header>
            <h2>Direct Messages</h2>
            <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
              <Plus size={16} />
              New Message
            </Link>
          </header>
          <label className="alloy-search-field">
            <MagnifyingGlass size={18} />
            <span className="sr-only">Find a Conversation</span>
            <input
              type="search"
              placeholder="Find a conversation"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <nav>
            {conversations.map(conversation => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                selected={conversation.id === conversationId}
              />
            ))}
          </nav>
        </aside>
      )}
      {current?.kind === "room" ? (
        <RoomSidebarProvider conversationId={conversationId} threadOpen={showThread}>
          <div className={`alloy-conversation-workspace${showThread ? " with-thread" : ""}`}>
            <ConversationContent key={conversationId} id={conversationId} />
            {showThread && (
              <ConversationContent
                key={`${conversationId}:thread:${thread}`}
                id={conversationId}
                threadOnly
              />
            )}
          </div>
          <RoomSidebarHost id={conversationId} />
        </RoomSidebarProvider>
      ) : (
        <div className={`alloy-conversation-workspace${showThread ? " with-thread" : ""}`}>
          <ConversationContent key={conversationId} id={conversationId} />
          {showThread && (
            <ConversationContent
              key={`${conversationId}:thread:${thread}`}
              id={conversationId}
              threadOnly
            />
          )}
        </div>
      )}
    </div>
  );
}
/** Reads the same retained conversation detail as the timeline; no second request. */
function RoomSidebarHost({ id }: { id: string }) {
  const state = useConversationDetail(id);
  if (!state.data || state.data.conversation.kind !== "room") return null;
  return <RoomSidebar conversation={state.data.conversation} members={state.data.members} />;
}
function ConversationContent({ id, threadOnly = false }: { id: string; threadOnly?: boolean }) {
  const isCurrentTask = useTaskScope(id);
  const person = usePerson()!,
    global = useAlloy(),
    { services, data: foundry } = useApp(),
    [params, setParams] = useSearchParams(),
    navigate = useNavigate();
  const state = useConversationDetail(id);
  const before = state.data?.nextBefore;
  const [submittedSearch, setSubmittedSearch] = useSessionSelection<string | null>(
    `room-search-query:${id}`,
    null
  );
  const [reply, setReply] = useState<Message>(),
    [search, setSearch] = useState(submittedSearch || "");
  const searchResource = useResource(
    () => alloyApi.messages(id, undefined, submittedSearch || ""),
    `room-search:${id}:${submittedSearch || ""}`,
    {
      enabled: submittedSearch !== null && !!state.data,
      roomId: id,
      hubId: state.data?.conversation.communityId
    }
  );
  const matches = submittedSearch === null ? null : searchResource.data?.messages || [];
  function setMatches(next: Message[] | null | ((previous: Message[] | null) => Message[] | null)) {
    if (next === null) {
      setSubmittedSearch(null);
      return;
    }
    searchResource.setData(previous => {
      if (!previous) return previous;
      const messages = typeof next === "function" ? next(previous.messages) : next;
      return messages ? { ...previous, messages } : previous;
    });
  }
  // The Room Workbench replaces the chat area in place; the thread panel never shows it.
  const [workShelfOpen, setWorkShelfOpen] = useState(
    () => !threadOnly && params.get("workbench") === "1"
  );
  useEffect(() => {
    if (!threadOnly && params.get("workbench") === "1") setWorkShelfOpen(true);
  }, [params, threadOnly]);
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
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);
  function toggleCompose(kind: "share" | "request", anchor: HTMLButtonElement) {
    setComposePopover(current => (current?.anchor === anchor ? null : { kind, anchor }));
  }
  const thread = threadOnly ? params.get("thread") || undefined : undefined;
  function setThread(value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("thread", value);
    else next.delete("thread");
    next.delete("message");
    setParams(next);
    if (!value)
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(`#alloy-message-${params.get("thread")}`)
          ?.focus({ preventScroll: true })
      );
  }
  type Panel = "members" | "pins" | "menu" | "request" | null;
  const sidebar = useRoomSidebar();
  const requestedPanel = (threadOnly ? null : params.get("panel")) as Panel;
  // Rooms show Members and Anchors in the sidebar; only other conversations use full pages.
  const panel =
    sidebar && (requestedPanel === "pins" || requestedPanel === "members") ? null : requestedPanel;
  function setPanel(value: Panel) {
    if (!isCurrentTask()) return;
    const next = new URLSearchParams(params);
    if (value) next.set("panel", value);
    else next.delete("panel");
    setParams(next);
  }
  const threadHistory = useConversationHistory(id, `thread:${thread || ""}`, signal =>
    thread
      ? alloyApi.messages(id, undefined, undefined, thread, undefined, signal)
      : Promise.resolve({ messages: [] as Message[], nextBefore: undefined })
  );
  const threadBefore = threadHistory.data?.nextBefore;
  const targetMessage = params.get("message");
  const contextHistory = useConversationHistory(
    id,
    `context:${targetMessage || ""}:${thread || ""}`,
    signal =>
      targetMessage
        ? alloyApi.messages(id, undefined, undefined, thread, targetMessage, signal)
        : Promise.resolve({ messages: [] as Message[], nextBefore: undefined })
  );
  const [storageError, setStorageError] = useState("");
  const liveRows = useSyncExternalStore(
    global.messaging.subscribe,
    global.messaging.snapshot,
    global.messaging.snapshot
  );
  const draft = useComposer(),
    action = useAction(async () => {
      await refreshDetail();
      await global.refresh();
    }),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `composer:${id}:${thread || "main"}`,
    [existingFiles, setExistingFiles] = useState(false);
  const attachMedia = (mediaId: string) => {
    if (state.data?.conversation.kind === "support")
      throw new Error("Support conversations accept text only.");
    const ids = draft.snapshot().mediaIds;
    if (ids.includes(mediaId)) return;
    if (ids.length >= 10)
      throw new Error(
        "A message can have up to 10 attachments. Remove an attachment before adding another. Your upload remains in My Files."
      );
    draft.change({ mediaIds: [...ids, mediaId] });
  };
  useUploadDestination<MediaAttachment>(uploadDestination, media => {
    attachMedia(media.id);
    upload.clearError();
  });
  const attachFiles = (files: File[]) =>
    selectUploadFiles(upload.run, async () => {
      if (state.data?.conversation.kind === "support")
        throw new Error("Support conversations accept text only.");
      const outstanding = uploadManager
        .forDestination("alloy", foundry.session.profileId, uploadDestination)
        .filter(
          job =>
            !job.consumed &&
            !["Cancelled", "Threat Detected", "Review Required"].includes(job.status)
        ).length;
      const remaining = Math.max(0, 10 - draft.snapshot().mediaIds.length - outstanding);
      if (files.length > remaining)
        throw new Error(
          `You can add ${remaining} more attachments to this message. Select fewer files or remove an attachment.`
        );
      if (
        files.some(
          file =>
            ![
              "image/png",
              "image/jpeg",
              "image/webp",
              "image/gif",
              "text/plain",
              "text/markdown"
            ].includes(file.type)
        )
      )
        throw new Error("Choose images, plain text, or Markdown files.");
      await uploadFiles(files, file =>
        services.media.upload(file, {
          destination: {
            key: uploadDestination,
            label: thread ? "Thread Attachments" : "Message Attachments",
            href: alloyPath(
              `/alloy/messages/${id}${thread ? `?thread=${encodeURIComponent(thread)}` : ""}`
            )
          }
        })
      );
    });
  const requestedUploadWork = params.get("uploadWork"),
    uploadWork =
      requestedUploadWork && ["image", "code", "text", "file"].includes(requestedUploadWork)
        ? (requestedUploadWork as Artifact["kind"])
        : undefined;
  useEffect(() => {
    const anchor = headerActions.current || composerAdd.current;
    if (
      uploadWork &&
      ["image", "code", "text", "file"].includes(uploadWork) &&
      anchor &&
      state.data?.conversation.kind !== "support" &&
      state.data?.conversation.permissions?.send !== false
    )
      setComposePopover({ kind: "share", anchor });
  }, [uploadWork, state.data?.conversation.id]);
  const readMarker = useRef("");
  const accessGeneration = useRef(0);
  const needsWork = workShelfOpen || params.has("artifact") || !!composePopover || panel === "pins";
  const work = useResource<import("./api").ConversationSection>(
    signal => alloyApi.conversationSection(id, "work", undefined, signal),
    `room-section:${id}:work`,
    { enabled: !!state.data && needsWork, roomId: id, hubId: state.data?.conversation.communityId }
  );
  const extras = useResource<import("./api").ConversationSection>(
    signal =>
      state.data && panel === "members"
        ? alloyApi.conversationSection(id, panel, undefined, signal)
        : Promise.resolve({}),
    `room-section:${id}:${panel || "chat"}`,
    {
      enabled: !!state.data && panel === "members",
      roomId: id,
      hubId: state.data?.conversation.communityId
    }
  );
  const more = useAction();
  async function moreSection(section: "members" | "pins" | "work") {
    const resource = section === "work" ? work : extras,
      next = resource.data?.next;
    if (!next) return;
    await resource.loadMore(
      signal => alloyApi.conversationSection(id, section, next, signal),
      (previous, result) => ({
        ...previous,
        ...result,
        members: [
          ...new Map(
            [...(previous?.members || []), ...(result.members || [])].map(item => [item.id, item])
          ).values()
        ],
        pins: [
          ...new Map(
            [...(previous?.pins || []), ...(result.pins || [])].map(item => [item.id, item])
          ).values()
        ],
        artifacts: [
          ...new Map(
            [...(previous?.artifacts || []), ...(result.artifacts || [])].map(item => [
              item.id,
              item
            ])
          ).values()
        ],
        requests: [
          ...new Map(
            [...(previous?.requests || []), ...(result.requests || [])].map(item => [item.id, item])
          ).values()
        ]
      })
    );
  }
  const refreshDetail = async () => {
    await state.refresh();
    await Promise.all([work.refresh(), extras.refresh()]);
  };
  const detail = state.data
      ? {
          ...state.data,
          ...work.data,
          ...extras.data,
          artifacts: work.data?.artifacts || state.data.artifacts,
          requests: work.data?.requests || state.data.requests,
          pins: extras.data?.pins || state.data.pins,
          members: [
            ...new Map(
              [...state.data.members, ...(extras.data?.members || [])].map(p => [p.id, p])
            ).values()
          ]
        }
      : undefined,
    conversation = detail?.conversation,
    messages = detail?.messages || [],
    selectedArtifact = params.get("artifact");
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const commands = useSlashCommands(
    messageInput,
    draft.draft.body,
    conversation,
    body => draft.change({ body }),
    !panel
  );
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
  }, [draft.draft.body, panel, conversation?.id, selectedArtifact, workShelfOpen]);
  function insertEmoji(emoji: string) {
    const input = messageInput.current,
      contents = draft.snapshot().body;
    const start = input?.selectionStart ?? contents.length,
      end = input?.selectionEnd ?? start;
    draft.change({ body: contents.slice(0, start) + emoji + contents.slice(end) });
    requestAnimationFrame(() => {
      if (!input?.isConnected) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }
  const commandLock = useRef(false);
  const [commandPending, setCommandPending] = useState(false);
  const fluxInvocation =
    conversation?.service === "flux" ||
    (conversation?.kind === "room" && /^\/flux(?:\s|$)/.test(draft.draft.body));
  const [composeError, setComposeError] = useState("");
  useEffect(() => setComposeError(""), [draft.draft.body, draft.draft.mediaIds]);
  const baseVisible =
    (targetMessage ? contextHistory.data?.messages || [] : null) ||
    matches ||
    (thread ? threadHistory.data?.messages || [] : messages.filter(message => !message.threadId));
  const history = targetMessage
    ? contextHistory
    : matches
      ? searchResource
      : thread
        ? threadHistory
        : state;
  const liveVisible = liveRows.filter(
    message =>
      message.conversationId === id &&
      (targetMessage || matches
        ? baseVisible.some(existing => existing.id === message.id)
        : thread
          ? message.threadId === thread || message.id === thread
          : !message.threadId)
  );
  const visible = mergeMessages<TimelineMessage>(baseVisible, liveVisible);
  const scroll = useTimelineScroll(
    `${id}:${thread || ""}:${targetMessage || ""}:${matches ? search : ""}`,
    visible
      .map(m => `${m.id}:${m.editedAt || ""}:${m.deletedAt || ""}:${m.delivery || ""}`)
      .join("|"),
    targetMessage,
    !!(targetMessage || matches),
    visible.at(-1)?.id || "",
    global.messaging.positions
  );
  const historyNode = useRef<HTMLDivElement | null>(null);
  const attachHistory = useCallback(
    (node: HTMLDivElement | null) => {
      historyNode.current = node;
      scroll.ref(node);
    },
    [scroll.ref]
  );
  // The message history and composer stay mounted (hidden) while the Workbench is open,
  // so the draft and loaded messages survive; only the scroll offset needs restoring.
  const savedHistoryScroll = useRef<number | null>(null),
    workFocus = useRef<"work" | "conversation" | null>(null),
    workHeading = useRef<HTMLHeadingElement>(null);
  function openWorkbench() {
    if (threadOnly) return;
    if (!workShelfOpen) savedHistoryScroll.current = historyNode.current?.scrollTop ?? null;
    workFocus.current = "work";
    setWorkShelfOpen(true);
  }
  function closeWorkbench() {
    workFocus.current = "conversation";
    setWorkShelfOpen(false);
    if (params.has("workbench")) {
      const next = new URLSearchParams(params);
      next.delete("workbench");
      setParams(next, { replace: true });
    }
  }
  useLayoutEffect(() => {
    const focus = workFocus.current;
    workFocus.current = null;
    if (workShelfOpen) {
      if (focus === "work") workHeading.current?.focus({ preventScroll: true });
      return;
    }
    const node = historyNode.current,
      saved = savedHistoryScroll.current;
    savedHistoryScroll.current = null;
    if (node && saved !== null) node.scrollTop = saved;
    if (focus === "conversation")
      (messageInput.current || headerActions.current)?.focus({ preventScroll: true });
  }, [workShelfOpen]);
  useEffect(
    () =>
      global.messaging.onEvent(event => {
        const affected =
          (!event.conversationId && !event.communityId) ||
          event.conversationId === id ||
          (!!event.communityId && event.communityId === conversation?.communityId);
        if (
          affected &&
          ["sources.changed", "access.changed", "access.recheck"].includes(event.type)
        ) {
          accessGeneration.current++;
          setMatches(
            previous => previous?.filter(message => message.senderId !== "flux-ai") || previous
          );
          setReply(previous => (previous?.senderId === "flux-ai" ? undefined : previous));
        }
        if (
          affected &&
          (event.type === "reset" ||
            event.type === "connection.reconcile" ||
            /^(community|membership|access)\./.test(event.type))
        ) {
          accessGeneration.current++;
          if (event.type !== "reset") {
            void state.refresh();
            if (thread) void threadHistory.refresh();
          }
          if (targetMessage) void contextHistory.refresh();
          return;
        }
        if (event.type === "sources.changed") {
          accessGeneration.current++;
          const hasFlux =
            conversation?.service === "flux" ||
            [
              ...(state.data?.messages || []),
              ...(contextHistory.data?.messages || []),
              ...(threadHistory.data?.messages || []),
              ...(matches || []),
              ...liveRows
            ].some(message => message.conversationId === id && message.senderId === "flux-ai");
          if (hasFlux) {
            void state.refresh();
            if (thread) void threadHistory.refresh();
            if (targetMessage) void contextHistory.refresh();
          }
          return;
        }
        if (event.conversationId !== id) return;
        if (event.type === "conversation.revoked") {
          work.invalidate("This conversation is no longer available.");
          extras.invalidate("This conversation is no longer available.");
          accessGeneration.current++;
          setMatches(null);
          setReply(undefined);
          return;
        }
        if (event.message) {
          setMatches(
            previous =>
              previous?.map(message =>
                message.id === event.message!.id ? event.message! : message
              ) || previous
          );
          if (reply?.id === event.message.id)
            setReply(event.message.deletedAt ? undefined : event.message);
        }
        if (event.type === "message.removed") {
          setMatches(
            previous => previous?.filter(message => message.id !== event.targetId) || previous
          );
          if (reply?.id === event.targetId) setReply(undefined);
        }
        if (event.conversation && !state.data && state.error) void state.refresh();
        if (
          event.conversation &&
          state.data?.conversation.kind === "room" &&
          JSON.stringify([
            state.data.conversation.roomPermissions,
            state.data.conversation.deniedRoleIds
          ]) !==
            JSON.stringify([event.conversation.roomPermissions, event.conversation.deniedRoleIds])
        )
          void state.refresh();
        if (event.conversation)
          state.setData(previous =>
            previous
              ? {
                  ...previous,
                  conversation: event.conversation!,
                  members: event.author
                    ? [...previous.members.filter(p => p.id !== event.author!.id), event.author]
                    : previous.members
                }
              : previous
          );
      }),
    [
      global.messaging,
      id,
      state.refresh,
      state.data,
      contextHistory.data,
      threadHistory.data,
      matches,
      conversation?.service,
      conversation?.communityId,
      liveRows,
      thread,
      targetMessage,
      needsWork,
      panel,
      reply
    ]
  );
  useEffect(() => {
    const last = visible.filter(message => !message.delivery).at(-1);
    if (
      !last ||
      !historyNode.current?.isConnected ||
      !historyNode.current.getClientRects().length ||
      !!selectedArtifact ||
      !!uploadWork ||
      !!panel ||
      composePopover?.kind === "share" ||
      !scroll.following.current ||
      readMarker.current === last.id ||
      document.visibilityState !== "visible"
    )
      return;
    readMarker.current = last.id;
    void alloyApi.conversationAction(id, "read", { messageId: last.id }).catch(e => {
      readMarker.current = "";
      setStorageError(errorText(e));
    });
  }, [
    visible.at(-1)?.id,
    id,
    scroll.newMessages,
    selectedArtifact,
    uploadWork,
    panel,
    composePopover?.kind,
    params.get("thread"),
    workShelfOpen
  ]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const contents = draft.snapshot();
    if (!contents.body.trim() && !contents.mediaIds.length) return;
    if (
      commandLock.current ||
      upload.pending ||
      !conversation ||
      conversation.permissions.send === false
    )
      return;
    setComposeError("");
    if (isIncompleteSlashCommand(contents.body)) {
      setComposeError("Complete the command or choose one from the list.");
      return;
    }
    const command = parseSlashCommand(contents.body);
    if (command && conversation) {
      try {
        validateSlashCommand(command, conversation);
        if (contents.mediaIds.length)
          throw new Error(`Remove attachments before using ${command.definition.name}.`);
      } catch (error) {
        setComposeError(errorText(error));
        return;
      }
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
            }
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
          .filter(p => p.handle && contents.body.includes(`@${p.handle}`))
          .map(p => p.id) || [],
      createdAt: new Date().toISOString()
    };
    if (fluxInvocation && item.mediaIds.length) {
      setComposeError("Flux accepts text messages. Remove the attachment to send.");
      return;
    }
    scroll.requestBottom();
    setMatches(null);
    if (targetMessage) {
      const next = new URLSearchParams(params);
      next.delete("message");
      setParams(next);
    }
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
    if (params.has("message") || params.has("thread")) {
      const next = new URLSearchParams(params);
      next.delete("message");
      next.delete("thread");
      setParams(next);
    }
  }
  if (state.loading && !state.data) return <Loading page label="Opening Conversation…" />;
  if (!detail || !conversation)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to={alloyPath("/alloy/messages")}>Back to Direct Messages</Link>
      </div>
    );
  const returnTo = workbenchReturn(conversation, params.get("returnTo"));
  const closeContribution = () => navigate(returnTo);
  const contributionQuery = new URLSearchParams(params);
  contributionQuery.delete("version");
  const backTo =
    selectedArtifact && params.has("version")
      ? `?${contributionQuery}`
      : selectedArtifact
        ? returnTo
        : conversation.kind === "room" && conversation.communityId
          ? alloyPath(`/alloy/communities/${encodeURIComponent(conversation.communityId)}`)
          : alloyPath("/alloy/messages");
  const backLabel =
    selectedArtifact && params.has("version")
      ? "Back to Contribution"
      : selectedArtifact
        ? returnTo.includes("panel=request")
          ? "Back to Work Request"
          : returnTo.includes("?view=work")
            ? "Back to Workbench"
            : returnTo.startsWith(alloyPath("/alloy/communities/"))
              ? "Back to Briefing"
              : workShelfOpen && !threadOnly
                ? "Back to Workbench"
                : conversation.kind === "room"
                  ? "Back to Room"
                  : "Back to Conversation"
        : conversation.kind === "room"
          ? "Back to Briefing"
          : "All Direct Messages";
  const canSend = conversation.permissions?.send !== false;
  const support = conversation.kind === "support";
  if (selectedArtifact)
    return (
      <Worktable
        id={selectedArtifact}
        conversation={conversation}
        members={detail.members}
        related={detail.artifacts}
        close={closeContribution}
        backLabel={backLabel}
      />
    );
  if ((composePopover?.kind === "share" || uploadWork) && canSend && !support)
    return (
      <ArtifactCreator
        conversationId={id}
        backLabel={
          returnTo.includes("?view=work")
            ? "Back to Workbench"
            : conversation.kind === "room"
              ? "Back to Room"
              : "Back to Conversation"
        }
        open
        roomName={conversation.kind === "room" ? conversation.subject : undefined}
        initialKind={uploadWork as Artifact["kind"] | undefined}
        anchor={composePopover?.anchor || null}
        close={() => {
          setComposePopover(null);
          if (returnTo.includes("?view=work")) {
            navigate(returnTo);
            return;
          }
          const next = new URLSearchParams(params);
          next.delete("uploadWork");
          setParams(next, { replace: true });
        }}
        done={artifact => {
          setComposePopover(null);
          const next = new URLSearchParams(params);
          next.delete("uploadWork");
          next.set("artifact", artifact.id);
          setParams(next);
          void global.refresh();
        }}
      />
    );
  if (panel === "request")
    return (
      <WorkRequestPage
        conversation={conversation}
        members={detail.members}
        id={params.get("request") || ""}
        close={() => setPanel(null)}
      />
    );
  if (panel === "members" && extras.loading) return <Loading label="Loading Members…" />;
  if (panel && ["pins", "members", "menu"].includes(panel))
    return (
      <div className={["pins", "members"].includes(panel) ? undefined : "alloy-page"}>
        {panel === "pins" && <PinsPanel detail={detail} close={() => setPanel(null)} />}
        {panel === "members" && (
          <ConversationMembers detail={detail} close={() => setPanel(null)} done={refreshDetail} />
        )}
        {panel === "members" && (
          <>
            <ErrorNotice error={extras.error || more.error} retry={() => void extras.refresh()} />
            {extras.data?.next && (
              <button
                className="alloy-secondary"
                disabled={more.pending}
                onClick={() => void more.run(() => moreSection(panel))}
              >
                Load More
              </button>
            )}
          </>
        )}
        {panel === "menu" && (
          <ConversationMenu
            conversation={conversation}
            close={() => setPanel(null)}
            done={refreshDetail}
          />
        )}
      </div>
    );
  const memberCount =
    conversation.kind === "room" ? detail.memberCount : conversation.participantIds.length;
  const showWorkbench = workShelfOpen && !threadOnly && !support;
  // Searching works on the conversation, so it returns from the Workbench first.
  const toggleSearch = () => {
    if (showWorkbench) {
      closeWorkbench();
      workFocus.current = null;
      setSearchOpen(true);
      requestAnimationFrame(() => searchInput.current?.focus());
      return;
    }
    setSearchOpen(value => !value);
  };
  return (
    <div
      data-kind={conversation.kind}
      className={`alloy-conversation${threadOnly ? " alloy-thread-panel" : ""}${conversation.service === "flux" ? " alloy-flux-conversation" : ""}`}
    >
      <header className="alloy-conversation-heading">
        {threadOnly ? (
          <>
            <div>
              <h2>Thread</h2>
              <p className="alloy-channel-description">
                {conversation.kind === "room" ? "#" : ""}
                {conversation.subject}
              </p>
            </div>
            <button
              type="button"
              className="alloy-icon"
              aria-label="Close Thread"
              onClick={() => setThread(undefined)}
            >
              <X size={20} />
            </button>
          </>
        ) : (
          <>
            {conversation.kind !== "room" && conversation.service !== "flux" && (
              <Link
                className="alloy-icon alloy-conversation-back"
                aria-label={backLabel}
                to={backTo}
              >
                <ArrowLeft size={21} />
              </Link>
            )}
            {(conversation.kind === "dm" || conversation.kind === "group") && (
              <ConversationAvatar conversation={conversation} initials />
            )}
            <div className="alloy-channel-title">
              <h1>
                {conversation.kind === "room" ? (
                  <Hash size={18} aria-hidden="true" />
                ) : conversation.kind === "support" ? (
                  <ChatCircle size={18} aria-hidden="true" />
                ) : null}
                <span>{conversation.subject}</span>
                {conversation.service === "flux" && (
                  <span className="alloy-status">AI assistant</span>
                )}
              </h1>
              {support ? (
                <p className="alloy-channel-description">Marketplace Support</p>
              ) : conversation.kind === "dm" && conversation.service !== "flux" ? (
                <p className="alloy-channel-description">Direct Conversation</p>
              ) : conversation.kind === "group" ? (
                <p className="alloy-channel-description">{memberCount} People</p>
              ) : null}
            </div>
            <div className="alloy-actions alloy-conversation-tools">
              {conversation.service === "flux" && (
                <Link className="alloy-text-action" to={alloyPath("/alloy/flux/billing")}>
                  Usage &amp; Billing
                </Link>
              )}

              {sidebar && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-anchors-toggle"
                  aria-pressed={sidebar.open && sidebar.view === "anchors"}
                  data-tooltip="Anchors"
                  onClick={sidebar.toggleAnchors}
                >
                  <Anchor size={18} />
                  <span className="alloy-room-tool-label">Anchors</span>
                </button>
              )}
              {sidebar && !sidebar.persistent && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-members-toggle"
                  aria-pressed={sidebar.open && sidebar.view === "members"}
                  data-tooltip="Members"
                  onClick={sidebar.toggleMembers}
                >
                  <UsersThree size={18} />
                  <span className="alloy-room-tool-label">Members</span>
                </button>
              )}
              {conversation.service !== "flux" && (
                <button
                  type="button"
                  className="alloy-icon"
                  aria-label="Search This Conversation"
                  onClick={toggleSearch}
                >
                  <MagnifyingGlass size={20} />
                </button>
              )}
              {!sidebar && conversation.service !== "flux" && (
                <button
                  type="button"
                  className="alloy-icon alloy-chat-members-button"
                  aria-label={
                    memberCount === undefined
                      ? "Conversation Members"
                      : `Conversation Members: ${memberCount}`
                  }
                  data-tooltip="Members"
                  onClick={() => setPanel("members")}
                >
                  <UsersThree size={18} />
                  <span className="alloy-room-tool-label">Members</span>
                  {memberCount !== undefined && <span className="sr-only">{memberCount}</span>}
                </button>
              )}
              <button
                ref={headerActions}
                type="button"
                className="alloy-icon alloy-chat-more"
                aria-label="Conversation Tools"
                data-tooltip="Conversation Tools"
                aria-haspopup="menu"
                aria-expanded={!!headerMenu}
                onClick={event => {
                  const anchor = event.currentTarget;
                  setComposePopover(null);
                  setComposerMenu(null);
                  setEmojiAnchor(null);
                  setHeaderMenu(current => (current ? null : anchor));
                }}
              >
                <DotsThree size={19} />
              </button>
            </div>
          </>
        )}
      </header>
      {searchOpen && (
        <form
          id="alloy-conversation-search"
          className="alloy-channel-search"
          role="search"
          hidden={showWorkbench}
          aria-label="Search This Conversation"
          onSubmit={searchConversation}
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.preventDefault();
              setSearchOpen(false);
              headerActions.current?.focus();
            }
          }}
        >
          <MagnifyingGlass size={18} aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            autoFocus
            aria-label="Search This Conversation"
            placeholder="Search this conversation"
            value={search}
            minLength={2}
            maxLength={200}
            required
            disabled={action.pending}
            onChange={event => setSearch(event.target.value)}
          />
          <button type="submit" disabled={action.pending}>
            Search
          </button>
          <button
            type="button"
            aria-label="Close Search"
            onClick={() => {
              setSearchOpen(false);
              headerActions.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        </form>
      )}
      <ErrorNotice
        error={state.error || action.error || storageError}
        retry={() => void state.refresh()}
      />
      {conversation.requestState === "pending" && conversation.requestBy === person.id && (
        <div className="alloy-request-banner" role="status">
          Your message request is awaiting a response.
        </div>
      )}
      {conversation.requestState === "pending" && conversation.requestBy !== person.id && (
        <div className="alloy-request-banner">
          <div>
            <strong>Conversation request</strong>
            <p>
              Accept to continue the conversation. You decide who can continue the conversation with
              you.
            </p>
          </div>
          <div className="alloy-actions">
            <button
              className="alloy-primary"
              disabled={action.pending}
              onClick={() => void action.run(() => alloyApi.conversationAction(id, "accept"))}
            >
              Accept
            </button>
            <button
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => void action.run(() => alloyApi.conversationAction(id, "decline"))}
            >
              Decline
            </button>
          </div>
        </div>
      )}
      <div className="alloy-conversation-body">
        <section
          id="alloy-discussion-pane"
          className="alloy-chat-panel"
          aria-label={selectedArtifact ? "Discussion" : "Conversation"}
          hidden={showWorkbench}
        >
          {(matches || targetMessage) && (
            <div className="alloy-thread-banner">
              <span>
                {targetMessage
                  ? "Message Context"
                  : searchResource.data
                    ? `${matches?.length} Search Results`
                    : searchResource.error
                      ? "Search Unavailable"
                      : "Searching…"}
              </span>
              <button
                className="alloy-text-action"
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
            ref={attachHistory}
            role="log"
            aria-label="Message History"
            aria-live="polite"
          >
            <div className="alloy-history-content">
              <ErrorNotice
                error={thread || targetMessage || submittedSearch !== null ? history.error : ""}
                retry={() => void history.refresh()}
              />
              {(thread || targetMessage || submittedSearch !== null) &&
                history.loading &&
                !history.data && <Loading label="Opening Message History…" />}
              {thread && threadBefore && !targetMessage && (
                <button
                  className="alloy-load-older"
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(async () => {
                      const generation = accessGeneration.current;
                      const page = await alloyApi.messages(id, threadBefore, undefined, thread);
                      if (generation !== accessGeneration.current || !isCurrentTask()) return;
                      threadHistory.setData(current => ({
                        messages: mergeMessages(page.messages, current?.messages || []),
                        nextBefore: page.nextBefore || ""
                      }));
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
                      state.setData(current =>
                        current
                          ? {
                              ...current,
                              messages: mergeMessages(page.messages, current.messages),
                              nextBefore: page.nextBefore || ""
                            }
                          : current
                      );
                    })
                  }
                >
                  Load Earlier Messages
                </button>
              )}
              {visible.length ? (
                visible.map((message, index) => (
                  <Fragment key={messageIdentity(message)}>
                    {!threadOnly &&
                      messageDay(message.createdAt) !==
                        messageDay(visible[index - 1]?.createdAt) && (
                        <MessageDay date={message.createdAt} />
                      )}
                    <MessageRow
                      previous={matches ? undefined : visible[index - 1]}
                      message={message}
                      retry={() => void global.messaging.retry(messageIdentity(message))}
                      continuation={
                        index > 0 &&
                        visible[index - 1].senderId === message.senderId &&
                        messageDay(visible[index - 1].createdAt) ===
                          messageDay(message.createdAt) &&
                        !message.replyToId &&
                        !message.deletedAt &&
                        !visible[index - 1].deletedAt &&
                        Date.parse(message.createdAt) - Date.parse(visible[index - 1].createdAt) >=
                          0 &&
                        Date.parse(message.createdAt) - Date.parse(visible[index - 1].createdAt) <
                          5 * 60 * 1000
                      }
                      detail={detail}
                      reply={() => setReply(message)}
                      inThread={threadOnly}
                      selected={!threadOnly && message.id === params.get("thread")}
                      idPrefix={threadOnly ? "alloy-thread-message-" : "alloy-message-"}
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
          {scroll.newMessages && (
            <button className="alloy-new-messages" onClick={scroll.bottom}>
              New Messages ↓
            </button>
          )}
          {(conversation.service === "flux" || fluxInvocation) && <FluxMembershipNotice />}
          {(conversation.service === "flux" || conversation.kind === "room") && (
            <FluxRequestActivity conversationId={id} />
          )}
          {canSend ? (
            <form
              className="alloy-composer"
              onSubmit={submit}
              onDragOver={event => {
                if (event.dataTransfer.types.includes("Files")) event.preventDefault();
              }}
              onDrop={event => {
                if (event.dataTransfer.files.length) {
                  event.preventDefault();
                  openPicker({
                    destination: "Message Attachments",
                    accept:
                      "image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md",
                    choose: attachFiles,
                    initialFiles: Array.from(event.dataTransfer.files)
                  });
                }
              }}
            >
              {reply && (
                <div className="alloy-reply-to">
                  <span>
                    Replying to{" "}
                    {detail.members.find(p => p.id === reply.senderId)?.name || "a message"}:{" "}
                    {reply.body.slice(0, 90)}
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
              {composeError && (
                <p className="alloy-error-text" role="alert">
                  {composeError}
                </p>
              )}
              {commandPending && <small role="status">Working…</small>}

              {draft.draft.mediaIds.length > 0 && (
                <div className="alloy-attachments">
                  {draft.draft.mediaIds.map(mediaId => (
                    <span key={mediaId}>
                      <Paperclip size={15} />
                      {foundry.media.find(m => m.id === mediaId)?.name || "Attachment"}
                      <button
                        type="button"
                        aria-label="Remove Attachment"
                        onClick={() =>
                          draft.change({
                            mediaIds: draft.draft.mediaIds.filter(m => m !== mediaId)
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
                  aria-label={threadOnly ? "Reply in Thread" : "Message"}
                  minLength={support ? 5 : undefined}
                  placeholder={
                    thread
                      ? "Reply in thread…"
                      : `Message ${conversation.kind === "room" ? "#" : ""}${conversation.subject}`
                  }
                  value={draft.draft.body}
                  rows={1}
                  maxLength={10000}
                  onChange={e => draft.change({ body: e.target.value })}
                  onKeyDown={e => {
                    if (commands.onKeyDown(e)) return;
                    submitMessageOnEnter(e);
                  }}
                />
                <div className="alloy-composer-controls">
                  {!support && (
                    <button
                      ref={composerAdd}
                      type="button"
                      className="alloy-icon"
                      aria-label="Add Files and Tools"
                      data-tooltip="Add Files and Tools"
                      aria-haspopup="menu"
                      aria-expanded={!!composerMenu}
                      onClick={event => {
                        const anchor = event.currentTarget;
                        setComposePopover(null);
                        setEmojiAnchor(null);
                        setComposerMenu(current => (current ? null : anchor));
                      }}
                    >
                      <Paperclip size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label="Add Emoji"
                    data-tooltip="Emoji"
                    aria-haspopup="dialog"
                    aria-expanded={!!emojiAnchor}
                    onClick={event => {
                      const anchor = event.currentTarget;
                      setComposerMenu(null);
                      setComposePopover(null);
                      setEmojiAnchor(current => (current ? null : anchor));
                    }}
                  >
                    <Smiley size={20} />
                  </button>
                  <button
                    type="submit"
                    className="alloy-send"
                    aria-label={threadOnly ? "Send Reply" : "Send"}
                    data-tooltip="Send"
                    disabled={
                      upload.pending ||
                      commandPending ||
                      (!draft.draft.body.trim() && !draft.draft.mediaIds.length)
                    }
                  >
                    Send
                  </button>
                </div>
              </div>
              {upload.pending && (
                <small className="alloy-composer-status" role="status">
                  Uploading…
                </small>
              )}
            </form>
          ) : (
            <div className="alloy-quiet">
              <p>
                You can read this conversation. Sending is unavailable with your current
                permissions.
              </p>
            </div>
          )}
        </section>
        {showWorkbench && (
          <section
            className="alloy-room-work"
            id="alloy-room-work"
            aria-labelledby="alloy-room-work-title"
          >
            <div className="alloy-room-work-bar">
              <button
                type="button"
                className="alloy-secondary alloy-room-work-back"
                onClick={closeWorkbench}
              >
                <ArrowLeft size={18} aria-hidden="true" />
                Back to Conversation
              </button>
            </div>
            <div className="alloy-room-work-scroll">
              <h2 id="alloy-room-work-title" ref={workHeading} tabIndex={-1}>
                {conversation.kind === "room" ? "Room Workbench" : "Workbench"}
              </h2>
              {detail.artifacts.length > 0 && (
                <ul className="alloy-room-work-list" aria-label="Contributions">
                  {detail.artifacts.map(artifact => (
                    <li key={artifact.id}>
                      <button
                        type="button"
                        className="alloy-text-action"
                        onClick={() => {
                          const next = new URLSearchParams(params);
                          next.set("artifact", artifact.id);
                          setParams(next);
                        }}
                      >
                        <File size={18} aria-hidden="true" />
                        <span>{artifact.title}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {work.loading && !work.data ? (
                <Loading label="Opening Workbench…" />
              ) : (
                !detail.artifacts.length &&
                !work.error && <p className="alloy-muted">No Contributions Yet</p>
              )}
              <ErrorNotice error={work.error || more.error} retry={() => void work.refresh()} />
              {work.data?.next && (
                <button
                  className="alloy-secondary"
                  disabled={more.pending}
                  onClick={() => void more.run(() => moreSection("work"))}
                >
                  Load More Contributions and Requests
                </button>
              )}
              {detail.requests.length > 0 && (
                <details className="alloy-room-requests">
                  <summary>Work Requests · {detail.requests.length} Loaded</summary>
                  <div className="alloy-request-list">
                    {detail.requests.map(item => (
                      <RequestCard
                        key={item.id}
                        item={item}
                        refresh={refreshDetail}
                        canManage={conversation.permissions?.owner || item.authorId === person.id}
                      />
                    ))}
                  </div>
                </details>
              )}
            </div>
          </section>
        )}
      </div>
      <ActionPopover
        title="Conversation Tools"
        anchor={headerMenu}
        close={() => setHeaderMenu(null)}
        menu
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            if (sidebar) sidebar.toggleAnchors();
            else setPanel("pins");
          }}
        >
          <Anchor size={18} />
          Anchors
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            toggleSearch();
          }}
        >
          <MagnifyingGlass size={18} />
          Search Messages
        </button>
        {!support && !selectedArtifact && !threadOnly && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              setHeaderMenu(null);
              if (showWorkbench) closeWorkbench();
              else openWorkbench();
            }}
          >
            <FolderOpen size={18} />
            {showWorkbench ? "Close Workbench" : "Open Workbench"}
          </button>
        )}
        {!support && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={!canSend}
            onClick={() => {
              setHeaderMenu(null);
              if (headerActions.current) toggleCompose("share", headerActions.current);
            }}
          >
            <Plus size={18} />
            Add to Workbench
          </button>
        )}
        <div role="separator" />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            setPanel("menu");
          }}
        >
          <DotsThree size={18} />
          {conversation.kind === "room" ? "Room Settings" : "Conversation Settings"}
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            navigate(backTo);
          }}
        >
          <ArrowLeft size={18} />
          {backLabel}
        </button>
      </ActionPopover>
      <ActionPopover
        anchor={canSend && !support ? composerMenu : null}
        title="Add"
        close={() => setComposerMenu(null)}
        menu
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={upload.pending}
          onClick={() => {
            setComposerMenu(null);
            openPicker({
              destination: "Message Attachments",
              accept: "image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md",
              hint: "Images, plain text, or Markdown. Up to 10 MB per file.",
              choose: attachFiles
            });
          }}
        >
          <Paperclip size={20} /> Upload File(s)
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setExistingFiles(true);
            setComposerMenu(null);
          }}
        >
          <FolderOpen size={20} /> My Files
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setComposerMenu(null);
            if (composerAdd.current) toggleCompose("share", composerAdd.current);
          }}
        >
          <FolderOpen size={20} /> Add to Workbench
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setComposerMenu(null);
            if (composerAdd.current) toggleCompose("request", composerAdd.current);
          }}
        >
          <ChatCircle size={20} /> Ask for Help
        </button>
      </ActionPopover>
      <EmojiPicker
        anchor={canSend ? emojiAnchor : null}
        close={() => setEmojiAnchor(null)}
        select={insertEmoji}
      />
      {existingFiles && !support && (
        <ExistingFilePicker
          accept={[
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif",
            "text/plain",
            "text/markdown"
          ]}
          close={() => setExistingFiles(false)}
          choose={row => {
            void upload.run(async () => {
              attachMedia(row.id);
              setExistingFiles(false);
            });
          }}
        />
      )}
      {canSend && !support && (
        <RequestCreator
          conversationId={id}
          artifacts={detail.artifacts}
          anchor={composePopover?.kind === "request" ? composePopover.anchor : null}
          close={() => setComposePopover(null)}
          done={request => {
            openWorkbench();
            state.setData(current =>
              current
                ? {
                    ...current,
                    requests: [...current.requests.filter(item => item.id !== request.id), request]
                  }
                : current
            );
            setComposePopover(current => (current?.kind === "request" ? null : current));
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
  const value = new Date(date),
    today = new Date(),
    yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const full = value.toLocaleDateString(undefined, { dateStyle: "full" });
  const label =
    messageDay(date) === messageDay(today.toISOString())
      ? "Today"
      : messageDay(date) === messageDay(yesterday.toISOString())
        ? "Yesterday"
        : value.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
            ...(value.getFullYear() !== today.getFullYear() ? { year: "numeric" as const } : {})
          });
  return (
    <div className="alloy-message-day" role="separator" aria-label={full}>
      <time dateTime={date} title={full}>
        {label}
      </time>
    </div>
  );
}
function MessageTime({ date }: { date: string }) {
  const descriptionId = useId();
  const value = new Date(date),
    full = value.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" });
  return (
    <>
      <time dateTime={date} tabIndex={0} data-tooltip={full} aria-describedby={descriptionId}>
        {value.toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23"
        })}
      </time>
      <span id={descriptionId} className="sr-only">
        {full}
      </span>
    </>
  );
}
function CopyMessageAction({ body }: { body: string }) {
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      clearTimeout(timer.current);
    };
  }, []);
  async function copy() {
    clearTimeout(timer.current);
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(body);
      if (active.current) setStatus("copied");
    } catch {
      if (active.current) setStatus("failed");
    }
    if (active.current) timer.current = setTimeout(() => setStatus("idle"), 2000);
  }
  const label = status === "copied" ? "Copied" : status === "failed" ? "Retry Copy" : "Copy";
  return (
    <>
      <button
        type="button"
        className="alloy-message-copy"
        aria-label={label}
        disabled={status === "copying"}
        onClick={() => void copy()}
      >
        {status === "copied" ? (
          <>
            <Check size={18} aria-hidden="true" /> Copied
          </>
        ) : (
          <>
            <Copy size={18} aria-hidden="true" />
            {status === "failed" ? "Copy Failed" : "Copy"}
          </>
        )}
      </button>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {status === "copied"
          ? "Copied to clipboard."
          : status === "failed"
            ? "Copy failed. Try again or select the text to copy it."
            : ""}
      </span>
    </>
  );
}
function MessageRow({
  message,
  selected = false,
  inThread = false,
  idPrefix = "alloy-message-",
  previous,
  continuation,
  detail,
  reply,
  thread,
  refresh,
  retry
}: {
  selected?: boolean;
  inThread?: boolean;
  idPrefix?: string;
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
    sender =
      message.senderId === "flux-ai"
        ? {
            id: "flux-ai",
            name: "Flux AI",
            handle: "flux-ai",
            role: "AI assistant",
            service: "flux" as const
          }
        : detail.members.find(p => p.id === message.senderId),
    canManage = message.senderId === person.id || detail.conversation.permissions?.manageMessages;
  const support = detail.conversation.kind === "support";
  const canEdit = !support && message.senderId === person.id;
  const canDelete = !support && canManage;
  const canMark =
    detail.conversation.kind === "room" && detail.conversation.permissions.send !== false;
  const canUpdateMark =
    canMark &&
    (!message.work ||
      message.work.createdBy === person.id ||
      message.senderId === person.id ||
      !!detail.conversation.permissions.manageMessages);
  const canAnchor = !!detail.conversation.permissions.pinMessages && !message.deletedAt;
  const hasMoreActions = canEdit || canDelete || canMark || canAnchor;
  function anchorAs(kind: "decision" | "reference" | "handoff") {
    setMore(null);
    const title = message.body.replace(/\s+/g, " ").trim().slice(0, 100) || "Anchored Message";
    void action.run(() =>
      alloyApi.pin(detail.conversation.id, { kind, title, body: "", messageId: message.id })
    );
  }
  function mark(
    kind: "task" | "blocker",
    state: "open" | "in-progress" | "resolved" = "open",
    assignToMe = false
  ) {
    setMore(null);
    void action.run(() =>
      alloyApi.markMessageWork(message.id, {
        kind,
        state,
        expectedRevision: message.work?.revision || 0,
        assignToMe
      })
    );
  }
  useEffect(() => {
    if (!hasMoreActions) setMore(null);
  }, [hasMoreActions]);
  const pinned = message.pinned ?? detail.pins.some(pin => pin.messageId === message.id);
  const liked = message.reactions?.["👍"]?.includes(person.id) || false;
  const implicitPrompt =
    detail.conversation.kind === "dm" &&
    detail.conversation.service === "flux" &&
    message.senderId === "flux-ai" &&
    message.automated === true &&
    message.replyToId === previous?.id;
  return (
    <article
      id={`${idPrefix}${message.id}`}
      data-thread-selected={selected || undefined}
      tabIndex={-1}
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
          {message.work && (
            <small className="alloy-work-marker">
              {message.work.kind === "blocker" ? "Blocker" : "Task"} ·{" "}
              {message.work.state === "in-progress"
                ? "In Progress"
                : message.work.state === "resolved"
                  ? "Resolved"
                  : "Open"}
            </small>
          )}
          {message.delivery && (
            <small role="status">
              {message.delivery === "pending" ? (
                <InlineLoader size={18} label="Sending…" />
              ) : message.delivery === "rejected" ? (
                "Not Sent"
              ) : (
                "Connection Interrupted"
              )}
            </small>
          )}
          {pinned && (
            <Anchor size={14} weight="fill" color="var(--alloy-accent)" aria-label="Anchored" />
          )}
        </div>
        {message.replyToId && !implicitPrompt && (
          <button
            className="alloy-message-quote"
            onClick={() => {
              const node = document.getElementById(`alloy-message-${message.replyToId}`);
              if (node) revealMessage(node);
            }}
          >
            <ArrowBendUpLeft size={14} />
            {detail.messages.find(m => m.id === message.replyToId)?.body.slice(0, 120) ||
              "View Earlier Reply"}
          </button>
        )}
        {message.deletedAt ? (
          <p className="alloy-muted">Message removed</p>
        ) : editing ? (
          <form
            className="alloy-stack"
            onSubmit={e => {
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
              onChange={e => setBody(e.target.value)}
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
        ) : message.senderId === "flux-ai" ? (
          <FluxAnswer body={message.body} />
        ) : (
          <p className="alloy-message-text">{message.body}</p>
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
            {message.delivery && message.delivery !== "pending" && (
              <button onClick={retry}>Retry</button>
            )}
            {!message.delivery && (
              <div className="alloy-message-actions" data-open={!!more || !!reactionPicker}>
                <button aria-label="Reply" data-tooltip="Reply" onClick={reply}>
                  <ArrowBendUpLeft size={20} weight="bold" />
                </button>
                <button aria-label="Thread" data-tooltip="Thread" onClick={thread}>
                  <ChatCircle size={20} weight="bold" />
                </button>
                <button
                  type="button"
                  aria-label="React"
                  data-tooltip="React"
                  aria-haspopup="dialog"
                  aria-expanded={!!reactionPicker}
                  onClick={event => setReactionPicker(reactionPicker ? null : event.currentTarget)}
                >
                  <Smiley size={20} weight="bold" />
                </button>
                <button
                  aria-label={liked ? "Unlike" : "Like"}
                  data-tooltip={liked ? "Unlike" : "Like"}
                  aria-pressed={liked}
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(() =>
                      alloyApi.messageAction(message.id, "react", {
                        emoji: "👍"
                      })
                    )
                  }
                >
                  <ThumbsUp size={20} weight="bold" />
                </button>
                {detail.conversation.permissions.pinMessages && (
                  <button
                    aria-label={pinned ? "Unanchor Message" : "Anchor Message"}
                    data-tooltip={pinned ? "Unanchor Message" : "Anchor Message"}
                    aria-pressed={pinned}
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.messageAction(message.id, "pin", {
                          pinned: !pinned
                        })
                      )
                    }
                  >
                    <Anchor size={20} weight={pinned ? "fill" : "bold"} />
                  </button>
                )}
                {hasMoreActions ? (
                  <>
                    <button
                      aria-label="More"
                      data-tooltip="More"
                      aria-haspopup="menu"
                      aria-expanded={!!more}
                      onClick={event => setMore(more ? null : event.currentTarget)}
                    >
                      <DotsThree size={20} weight="bold" />
                    </button>
                    <ActionPopover
                      title="Message Actions"
                      anchor={more}
                      close={() => setMore(null)}
                      menu
                    >
                      {canUpdateMark && !message.work && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() => mark("task")}
                        >
                          Mark as Task
                        </button>
                      )}
                      {canUpdateMark && !message.work && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() => mark("blocker")}
                        >
                          Mark as Blocker
                        </button>
                      )}
                      {canUpdateMark && message.work && message.work.state !== "resolved" && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() => mark(message.work!.kind, "in-progress", true)}
                        >
                          Take Ownership
                        </button>
                      )}
                      {canUpdateMark && message.work && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() =>
                            mark(
                              message.work!.kind,
                              message.work!.state === "resolved" ? "open" : "resolved"
                            )
                          }
                        >
                          {message.work.state === "resolved" ? "Reopen Work" : "Resolve Work"}
                        </button>
                      )}
                      {canAnchor && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            disabled={action.pending}
                            onClick={() => anchorAs("decision")}
                          >
                            <Check size={20} weight="bold" /> Anchor as Decision
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            disabled={action.pending}
                            onClick={() => anchorAs("reference")}
                          >
                            <Anchor size={20} weight="bold" /> Anchor as Reference
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            disabled={action.pending}
                            onClick={() => anchorAs("handoff")}
                          >
                            <ArrowRight size={20} weight="bold" /> Anchor as Handoff
                          </button>
                          <div role="separator" />
                        </>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() => {
                            setMore(null);
                            setBody(message.body);
                            setEditing(true);
                          }}
                        >
                          <PencilSimple size={20} weight="bold" /> Edit
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={-1}
                          onClick={() => {
                            setMore(null);
                            setDeleting(true);
                          }}
                        >
                          <Trash size={20} weight="bold" /> Delete
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => {
                          setMore(null);
                          setReport(true);
                        }}
                      >
                        <Flag size={20} weight="bold" /> Report
                      </button>
                    </ActionPopover>
                  </>
                ) : (
                  <button aria-label="Report" data-tooltip="Report" onClick={() => setReport(true)}>
                    <Flag size={20} weight="bold" />
                  </button>
                )}
              </div>
            )}
            <EmojiPicker
              title="React to Message"
              anchor={reactionPicker}
              close={() => setReactionPicker(null)}
              select={emoji => {
                void action.run(() => alloyApi.messageAction(message.id, "react", { emoji }));
              }}
            />
            {Object.entries(message.reactions || {}).some(([, ids]) => ids.length > 0) && (
              <div className="alloy-reactions">
                {Object.entries(message.reactions || {})
                  .filter(([, ids]) => ids.length > 0)
                  .map(([emoji, ids]) => (
                    <button
                      key={emoji}
                      aria-pressed={ids.includes(person.id)}
                      aria-label={
                        emoji === "👍"
                          ? ids.includes(person.id)
                            ? "Unlike"
                            : "Like"
                          : `${ids.includes(person.id) ? "Remove" : "Add"} ${emoji} reaction`
                      }
                      onClick={() =>
                        void action.run(() =>
                          alloyApi.messageAction(message.id, "react", { emoji })
                        )
                      }
                    >
                      {emoji} <span>{ids.length}</span>
                    </button>
                  ))}
                {!message.delivery && (
                  <button
                    type="button"
                    className="alloy-add-reaction"
                    aria-label="React"
                    data-tooltip="React"
                    aria-haspopup="dialog"
                    aria-expanded={!!reactionPicker}
                    onClick={event =>
                      setReactionPicker(reactionPicker ? null : event.currentTarget)
                    }
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>
            )}
            {!inThread &&
              !message.delivery &&
              (message.threadId ||
                detail.messages.some(item => item.threadId === message.id && !item.deletedAt)) && (
                <button type="button" className="alloy-thread-link" onClick={thread}>
                  View Thread
                </button>
              )}
          </>
        )}
        {message.senderId === "flux-ai" && !message.deletedAt && (
          <div className="alloy-flux-copy">
            <CopyMessageAction body={message.body} />
          </div>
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
  const unit = bytes < 1024 * 1024 ? "KB" : "MB",
    scale = unit === "KB" ? 1024 : 1024 * 1024;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / scale)} ${unit}`;
}
function MessageAttachment({
  mediaId,
  index,
  roomId,
  hubId
}: {
  mediaId: string;
  index: number;
  roomId: string;
  hubId?: string;
}) {
  const { services, data } = useApp(),
    attachment = data.media.find(item => item.id === mediaId),
    resource = useResource(() => services.media.url(mediaId), `media-url:${mediaId}`, {
      enabled: isLocalMockMode,
      maxAge: 60_000,
      roomId,
      hubId
    }),
    download = useAction(),
    [previewFailed, setPreviewFailed] = useState(false),
    [dimensions, setDimensions] = useState<{ width: number; height: number }>(),
    objectUrl = useRef(""),
    controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );
  const imageSource = useMediaSource(mediaId, undefined, 768, attachment);
  const original = isLocalMockMode
    ? resource.data
    : `${API_BASE}/alloy/media/${encodeURIComponent(mediaId)}/content?app=alloy`;
  const name = attachment?.name || `Attachment ${index + 1}`;
  const canPreview =
    !previewFailed &&
    (!attachment ||
      ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(attachment.mime));
  const format =
    attachment?.mime === "image/jpeg"
      ? "JPG"
      : attachment?.mime.split("/").at(-1)?.toUpperCase() || (canPreview ? "Image" : "File");
  async function saveFile() {
    const abort = new AbortController();
    controller.current = abort;
    const url = await services.media.url(mediaId);
    const response = await fetch(url, {
      credentials: mediaCrossOrigin(url) ? "include" : "omit",
      signal: abort.signal
    });
    if (!response.ok) throw new Error("Download failed. Retry or open the attachment.");
    const blob = await response.blob();
    if (abort.signal.aborted) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl.current;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
  }
  return (
    <figure
      className={`alloy-attachment${canPreview ? " alloy-attachment-image" : " alloy-attachment-file"}`}
    >
      {resource.loading && <Loading label="Opening Attachment…" />}
      <ErrorNotice
        error={
          resource.error ||
          download.error ||
          (previewFailed && attachment?.mime.startsWith("image/")
            ? "The image could not load. Retry or download the attachment."
            : undefined)
        }
        retry={() => {
          setPreviewFailed(false);
          if (isLocalMockMode) void resource.refresh();
        }}
      />
      {original && (
        <>
          {canPreview && imageSource.src && (
            <a
              className="alloy-attachment-preview"
              href={original}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${name} in a new tab`}
            >
              <img
                src={imageSource.src}
                srcSet={imageSource.srcSet}
                sizes="(max-width: 768px) 80vw, 420px"
                width={imageSource.width}
                height={imageSource.height}
                crossOrigin={mediaCrossOrigin(imageSource.src)}
                alt={name}
                decoding="async"
                loading="lazy"
                onLoad={event =>
                  setDimensions({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight
                  })
                }
                onError={() => setPreviewFailed(true)}
              />
            </a>
          )}
          <figcaption>
            {!canPreview && <File size={20} aria-hidden="true" />}
            <div className="alloy-attachment-details">
              <a
                href={original}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${name} in a new tab`}
              >
                {name}
              </a>
              <span>
                {format}
                {attachment && ` · ${attachmentSize(attachment.size)}`}
                {dimensions && canPreview && ` · ${dimensions.width} × ${dimensions.height}`}
              </span>
            </div>
            <button
              type="button"
              className="alloy-icon alloy-attachment-download"
              aria-label={`Download ${name}`}
              data-tooltip="Download"
              disabled={download.pending}
              onClick={() => void download.run(saveFile)}
            >
              <DownloadSimple size={18} />
            </button>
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
  close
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
    signal =>
      request<{ reasons: { code: string; label: string }[] }>(
        "/alloy/report-reasons",
        "GET",
        undefined,
        { signal }
      ),
    "report-reasons"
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
          onSubmit={e => {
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
                  details: details.trim()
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
          {reasons.error && (
            <button type="button" onClick={() => void reasons.refresh()}>
              Retry
            </button>
          )}
          <Field label="Reason" required>
            <Select
              value={reasonCode}
              aria-label="Reason"
              required
              disabled={action.pending || reasons.loading || !reasons.data}
              onChange={e => {
                setReasonCode(e.target.value);
                action.clearError();
              }}
            >
              <option value="" disabled>
                Select a Reason
              </option>
              {reasons.data?.reasons.map(reason => (
                <option key={reason.code} value={reason.code}>
                  {reason.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Details"
            hint={reasonCode === "other" ? "Required for Other." : "Optional."}
          >
            <textarea
              value={details}
              rows={4}
              maxLength={4000}
              required={reasonCode === "other"}
              disabled={action.pending}
              onChange={e => {
                setDetails(e.target.value);
                action.clearError();
              }}
            />
          </Field>
          <button
            className="alloy-primary"
            disabled={action.pending || reasons.loading || !reasons.data}
          >
            {action.pending ? <InlineLoader label="Submitting…" /> : "Submit Report"}
          </button>
        </form>
      )}
    </Modal>
  );
}
function ConversationMenu({
  conversation,
  close,
  done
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
  const isCurrentTask = useTaskScope(`${conversation.id}:${report}:${acl}:${remove}`);
  const canManage =
    conversation.kind === "room"
      ? conversation.permissions.manageRooms
      : conversation.permissions.owner;
  const room = conversation.kind === "room";
  if (report)
    return (
      <ReportPanel
        conversationId={conversation.id}
        title={room ? "Report Room" : "Report Conversation"}
        close={close}
      />
    );
  if (acl) return <RoomPermissions conversation={conversation} close={close} done={done} />;
  return (
    <TaskPage
      title={room ? "Room Settings" : "Conversation Settings"}
      close={close}
      backLabel={room ? "Back to Room" : "Back to Conversation"}
      className={room ? "alloy-room-settings-page" : ""}
    >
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
                muted: !conversation.muted
              })
            )
          }
        >
          <BellSlash size={18} />
          {conversation.muted
            ? room
              ? "Unmute Room"
              : "Unmute Conversation"
            : room
              ? "Mute Room"
              : "Mute Conversation"}
        </button>
        {canManage && (
          <form
            className="alloy-stack"
            onSubmit={e => {
              e.preventDefault();
              void action.run(() =>
                alloyApi.conversationAction(conversation.id, "rename", {
                  subject
                })
              );
            }}
          >
            <Field label={room ? "Room Name" : "Conversation Name"}>
              <input
                value={subject}
                required
                maxLength={100}
                onChange={e => setSubject(e.target.value)}
              />
            </Field>
            <button className="alloy-secondary" disabled={action.pending}>
              Save Name
            </button>
          </form>
        )}
        {room && conversation.permissions.owner && (
          <RoomFluxSetting conversation={conversation} done={done} />
        )}
        {conversation.kind === "room" && canManage && (
          <button className="alloy-secondary" onClick={() => setAcl(true)}>
            Room Permissions
          </button>
        )}
        <button className="alloy-text-action" onClick={() => setReport(true)}>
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
                navigate(alloyPath("/alloy/messages"));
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
              {room
                ? "Delete this Room and remove access for its members?"
                : "Delete this conversation and remove access for its participants?"}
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
                  navigate(alloyPath("/alloy/messages"));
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
  done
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
          onChange={event => {
            const next = event.target.checked;
            void action.run(async () => {
              await alloyApi.conversationAction(conversation.id, "flux", {
                fluxEnabled: next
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
  done
}: {
  conversation: Conversation;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(conversation.id);
  const state = useResource(
    signal => alloyApi.community(conversation.communityId!, signal, true),
    `community:${conversation.communityId}:permissions`,
    { hubId: conversation.communityId }
  );
  const [acl, setAcl] = useState(conversation.roomPermissions || {}),
    [denied, setDenied] = useState(conversation.deniedRoleIds || []);
  const action = useAction();
  return (
    <TaskPage title="Room Permissions" close={close} backLabel="Back to Room">
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Loading Room Permissions…" />
      ) : (
        state.data && (
          <form
            className="alloy-stack"
            onSubmit={event => {
              event.preventDefault();
              void action.run(async () => {
                validateRoomAccess(acl);
                await alloyApi.conversationAction(conversation.id, "permissions", {
                  permissions: acl,
                  deniedRoleIds: denied
                });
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
                {state.data.community.roles.filter(assignableRole).map(role => (
                  <label className="alloy-check" key={role.id}>
                    <input
                      type="checkbox"
                      checked={denied.includes(role.id)}
                      onChange={event =>
                        setDenied(
                          event.target.checked
                            ? [...denied, role.id]
                            : denied.filter(id => id !== role.id)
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
  done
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
  const search = useResource(
    () => alloyApi.people(submittedQuery!),
    `alloy-people:${submittedQuery || ""}`,
    { enabled: !!submittedQuery }
  );
  const results = search.data?.people || [];
  return (
    <TaskPage title="People in This Conversation" close={close} fullWidth>
      <ErrorNotice error={action.error || search.error} retry={() => void search.refresh()} />
      <div className="alloy-stack">
        <div className="alloy-conversation-member-list">
          {detail.members.map(member => (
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
                        request(`/alloy/people/${encodeURIComponent(member.id)}/block`, "POST", {
                          blocked: true
                        })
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
                          alloyApi.conversationAction(detail.conversation.id, "remove-member", {
                            profileId: member.id
                          })
                        )
                      }
                    >
                      Remove
                    </button>
                    <button onClick={() => setTransfer(member.id)}>Transfer Ownership</button>
                  </div>
                )}
            </div>
          ))}
        </div>
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Give {detail.members.find(p => p.id === transfer)?.name} ownership of this
              conversation?
            </p>
            <button
              className="alloy-primary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await alloyApi.conversationAction(detail.conversation.id, "transfer", {
                    profileId: transfer
                  });
                  setTransfer("");
                })
              }
            >
              Transfer Ownership
            </button>
          </div>
        )}
        {detail.conversation.permissions.owner && detail.conversation.kind === "group" && (
          <form
            className="alloy-stack"
            onSubmit={e => {
              e.preventDefault();
              setSubmittedQuery(query.trim());
            }}
          >
            <Field label="Add a Person">
              <input
                value={query}
                minLength={2}
                required
                onChange={e => setQuery(e.target.value)}
              />
            </Field>
            <button className="alloy-secondary" disabled={action.pending}>
              Find Person
            </button>
            {results
              .filter(p => !detail.members.some(m => m.id === p.id))
              .map(p => (
                <div className="alloy-list-row" key={p.id}>
                  <span>{p.name}</span>
                  <button
                    type="button"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(detail.conversation.id, "add-member", {
                          profileId: p.id
                        })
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
function WorkRequestPage({
  id,
  conversation,
  members,
  close
}: {
  id: string;
  conversation: Conversation;
  members: Person[];
  close: () => void;
}) {
  const person = usePerson()!;
  useConversationPageBreadcrumbs(conversation, "Work Request");
  const state = useResource(() => alloyApi.workRequest(id), `work-request:${id}`);
  return (
    <TaskPage
      title={state.data?.title || "Work Request"}
      close={close}
      fullWidth
      backLabel={conversation.kind === "room" ? "Back to Room" : "Back to Conversation"}
      className="alloy-work-request-page"
    >
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Opening Work Request…" />
      ) : state.data?.conversationId === conversation.id ? (
        <RequestCard
          item={state.data}
          refresh={state.refresh}
          members={members}
          standalone
          canManage={conversation.permissions.owner || state.data.authorId === person.id}
        />
      ) : (
        <p>This request is unavailable here.</p>
      )}
    </TaskPage>
  );
}
function RequestCard({
  item,
  refresh,
  canManage,
  standalone = false,
  members = []
}: {
  item: WorkRequest;
  refresh: () => Promise<void>;
  canManage: boolean;
  standalone?: boolean;
  members?: Person[];
}) {
  const person = usePerson()!,
    action = useAction(refresh),
    volunteered = item.volunteerIds.includes(person.id);
  const [repairTarget, setRepairTarget] = useState("");
  const related = useResource(
    signal => alloyApi.artifact(item.artifactId!, signal, { versionId: item.versionId }),
    `work-request-artifact:${item.id}:${item.artifactId || ""}:${item.versionId || ""}`,
    { enabled: standalone && !!item.artifactId, roomId: item.conversationId }
  );
  const artifact = related.data?.artifact,
    author = members.find(member => member.id === item.authorId);
  return (
    <div className={standalone ? "alloy-work-request-detail" : "alloy-panel"}>
      <div className="alloy-work-request-status">
        <span className="alloy-status">
          {item.kind === "review" ? "Closer Look Request" : "Help Wanted"}
        </span>
        <span className="alloy-status" data-status={item.state}>
          {item.state === "open" ? "Open" : "Closed"}
        </span>
      </div>
      {!standalone && (
        <h3>
          <Link
            to={alloyPath(
              `/alloy/messages/${item.conversationId}?panel=request&request=${encodeURIComponent(item.id)}`
            )}
          >
            {item.title}
          </Link>
        </h3>
      )}
      {standalone && (
        <div className="alloy-work-request-author">
          <Avatar person={author} />
          <span>
            {author?.name || "Hub Member"}
            {item.createdAt && (
              <>
                {" "}
                ·{" "}
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short"
                  })}
                </time>
              </>
            )}
          </span>
        </div>
      )}
      <p className="alloy-work-request-body">{item.body}</p>
      {standalone && item.artifactId && (
        <section className="alloy-request-contribution">
          <h2>Related Contribution</h2>
          <ErrorNotice error={related.error} retry={() => void related.refresh()} />
          {related.loading && !artifact && <Loading label="Loading Related Contribution…" />}
          {artifact && (
            <>
              <div className="alloy-request-contribution-card">
                <File size={36} />
                <div>
                  <h3>{artifact.title}</h3>
                  <p>
                    Iteration{" "}
                    {related.data?.versions.find(version => version.id === item.versionId)
                      ?.version || artifact.latestVersion}
                  </p>
                </div>
                <Link
                  className="alloy-primary"
                  to={alloyPath(
                    `/alloy/messages/${encodeURIComponent(artifact.conversationId)}?artifact=${encodeURIComponent(artifact.id)}${item.versionId ? `&iteration=${encodeURIComponent(item.versionId)}` : ""}&returnTo=${encodeURIComponent(`/alloy/messages/${item.conversationId}?panel=request&request=${item.id}`)}`
                  )}
                >
                  Open Contribution <ArrowUpRight size={18} />
                </Link>
              </div>
              <p className="alloy-muted">
                Open the contribution to review its iterations and add observations.
              </p>
            </>
          )}
        </section>
      )}
      {standalone && item.kind === "review" && (!item.artifactId || related.error) && (
        <section className="alloy-panel">
          <h2>Review Target Unavailable</h2>
          <p>
            {item.artifactId
              ? "The linked contribution or iteration was removed, withdrawn, or is not available to your account. Private work remains protected."
              : "This older review request has no linked contribution."}
          </p>
          <Link
            className="alloy-secondary"
            to={alloyPath(`/alloy/messages/${encodeURIComponent(item.conversationId)}?workbench=1`)}
          >
            Open This Room's Workbench
          </Link>
          {canManage ? (
            <form
              className="alloy-stack"
              onSubmit={event => {
                event.preventDefault();
                void action.run(() => alloyApi.linkRequestTarget(item.id, repairTarget));
              }}
            >
              <ContributionTarget
                conversationId={item.conversationId}
                value={repairTarget}
                choose={setRepairTarget}
                required
              />
              <button className="alloy-primary" disabled={action.pending || !repairTarget}>
                Link Review Target
              </button>
            </form>
          ) : (
            <p>Ask the request author to link an available contribution.</p>
          )}
        </section>
      )}
      {standalone && <h2>People Helping</h2>}
      <ErrorNotice error={action.error} />
      <div className="alloy-actions alloy-request-volunteers">
        {standalone && (
          <div className="alloy-request-volunteer-avatars">
            {item.volunteerIds.slice(0, 5).map(id => (
              <Avatar key={id} person={members.find(member => member.id === id)} small />
            ))}
          </div>
        )}
        <span>
          {item.volunteerIds.length}{" "}
          {item.volunteerIds.length === 1 ? "person helping" : "people helping"}
        </span>
        {item.state === "open" && (
          <button
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(item.id, volunteered ? "withdraw" : "volunteer")
              )
            }
          >
            {volunteered ? "Step Back" : "Count Me In"}
          </button>
        )}
        {canManage && (
          <button
            className="alloy-text-action"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(item.id, item.state === "resolved" ? "reopen" : "resolve")
              )
            }
          >
            {item.state === "resolved" ? "Reopen Request" : "Close Request"}
          </button>
        )}
      </div>
    </div>
  );
}
function RequestCreator({
  conversationId,
  anchor,
  close,
  done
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
        onSubmit={e => {
          e.preventDefault();
          void action.run(async () => {
            const request = await alloyApi.requestWork(conversationId, {
              kind,
              title,
              body,
              artifactId: artifactId || undefined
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
            <Select value={kind} onChange={e => setKind(e.target.value)}>
              <option value="help">Ask for Help</option>
              <option value="review">Request a Closer Look</option>
            </Select>
          </Field>
          <Field label="Title">
            <input
              value={title}
              required
              maxLength={100}
              onChange={e => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Give People the Context">
            <textarea
              rows={4}
              value={body}
              required
              maxLength={4000}
              onChange={e => setBody(e.target.value)}
            />
          </Field>
          <ContributionTarget
            conversationId={conversationId}
            value={artifactId}
            choose={setArtifactId}
            required={kind === "review"}
          />
        </fieldset>
        <div className="alloy-popover-actions">
          <button type="button" className="alloy-secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="alloy-primary"
            disabled={action.pending || (kind === "review" && !artifactId)}
          >
            {action.pending ? <InlineLoader label="Posting…" /> : "Post Request"}
          </button>
        </div>
      </form>
    </ActionPopover>
  );
}
function PinsPanel({ detail, close }: { detail: Detail; close: () => void }) {
  useConversationPageBreadcrumbs(detail.conversation, "Anchors");
  return (
    <TaskPage
      title="Anchors"
      close={close}
      fullWidth
      className="alloy-anchors-page"
      backLabel="Back to Conversation"
    >
      <AnchorList conversation={detail.conversation} members={detail.members} />
    </TaskPage>
  );
}
function useConversationPageBreadcrumbs(conversation: Conversation, label: string) {
  const { home, routeContext } = useAlloy();
  const hub =
    home?.communities.find(hub => hub.id === conversation.communityId) ||
    (routeContext?.community && routeContext.community.id === conversation.communityId
      ? routeContext.community
      : undefined);
  useAlloyBreadcrumbs(
    hub
      ? [
          { label: "Hubs", to: alloyPath("/alloy/communities") },
          { label: hub.name, to: alloyPath(`/alloy/communities/${hub.id}`) },
          {
            label: `#${conversation.subject}`,
            to: alloyPath(`/alloy/messages/${conversation.id}`)
          },
          { label }
        ]
      : [
          { label: "Direct Messages", to: alloyPath("/alloy/messages") },
          { label: conversation.subject, to: alloyPath(`/alloy/messages/${conversation.id}`) },
          { label }
        ]
  );
}
