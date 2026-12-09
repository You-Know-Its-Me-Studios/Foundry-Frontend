import { messageDay, MessageDay, MessageRow, ReportPanel } from "./ConversationMessages";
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
import { ExistingFilePicker } from "../files/ExistingFilePicker";
import type { MediaAttachment } from "../domain/models";
import {
  Fragment,
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type RefObject
} from "react";
import { createPortal } from "react-dom";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { openAmityWidget } from "../amity/amityWidgetStore";
import {
  ArrowLeft,
  BellSlash,
  CaretDown,
  ChartBar,
  ChatCircle,
  Check,
  CheckSquare,
  Copy,
  DotsThree,
  File,
  Flag,
  FolderOpen,
  Hash,
  MagnifyingGlass,
  Microphone,
  MonitorPlay,
  Smiley,
  Package,
  Paperclip,
  Plus,
  Anchor,
  UsersThree,
  X
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { alloyApi, type Conversation, type Message, type Artifact } from "./api";
import {
  errorText,
  useAction,
  useAlloy,
  useResource,
  useConversationDetail,
  useConversationHistory,
  useTaskScope
} from "./state";
import { rememberHubRoom } from "./PageContext";
import { AMITY_AVATAR, ConversationAvatar, Empty, ErrorNotice, Loading, PagePending } from "./ui";
import { InlineLoader } from "../components/loading/Loaders";
import {
  mergeMessages,
  messageIdentity,
  type OutgoingMessage,
  type TimelineMessage
} from "./delivery";
import { useTimelineScroll } from "./useTimelineScroll";
import { useComposer } from "./useComposer";
import { submitMessageOnEnter } from "./messageKeyboard";
// The Worktable opens from a contribution or the share action; its code loads then.
const Worktable = lazy(() => import("./Worktable").then(module => ({ default: module.Worktable })));
const ArtifactCreator = lazy(() => import("./Worktable").then(module => ({ default: module.ArtifactCreator })));
import { AmityCostNote, AmityModeSelect, AmityReply, AmityMembershipNotice, useAmityRequests, type AmityMode } from "./Amity";
import {
  isIncompleteSlashCommand,
  parseSlashCommand,
  useSlashCommands,
  validateSlashCommand
} from "./SlashCommands";
import { ActionPopover } from "./ActionPopover";
import { SessionCapsuleDialog, ThreadDraftDialog } from "./Hive";
import { Recorder, canRecord, type RecordingKind } from "./Recorder";
import {
  RoomSidebar,
  RoomSidebarProvider,
  RoomSidebarWorkspace,
  useMedia,
  useRoomSidebar,
  type RoomSidebarView
} from "./RoomSidebar";
import { workbenchReturn } from "./workbenchNavigation";
import {
  ConversationMenu,
  ConversationMembers,
  WorkRequestPage,
  RequestCard,
  RequestCreator,
  PinsPanel
} from "./ConversationPanels";
import "./conversations.css";

export { Conversations, NewConversationScreen } from "./ConversationDirectory";

type RowActions = {
  retry(message: TimelineMessage): void;
  toggle(messageId: string): void;
  reply(message: Message): void;
  thread(message: Message): void;
  refresh(): Promise<void>;
};
type ConversationDetail = Parameters<typeof MessageRow>[0]["detail"];
/** One message and, on a new day, its day marker. Row callbacks reach the conversation's
 * latest state through `actions`, so a row re-renders only when its own props change, and
 * typing in the composer re-renders none of them. */
const TimelineEntry = memo(function TimelineEntry({
  message,
  previous,
  searching,
  threadOnly,
  detail,
  actionsOpen,
  selected,
  actions
}: {
  message: TimelineMessage;
  previous?: TimelineMessage;
  searching: boolean;
  threadOnly: boolean;
  detail: ConversationDetail;
  actionsOpen: boolean;
  selected: boolean;
  actions: RefObject<RowActions>;
}) {
  const day = messageDay(message.createdAt);
  const gap = previous ? Date.parse(message.createdAt) - Date.parse(previous.createdAt) : -1;
  const continuation =
    !!previous &&
    previous.senderId === message.senderId &&
    messageDay(previous.createdAt) === day &&
    !message.replyToId &&
    !message.deletedAt &&
    !previous.deletedAt &&
    gap >= 0 &&
    gap < 5 * 60 * 1000;
  return (
    <>
      {!threadOnly && day !== messageDay(previous?.createdAt) && (
        <MessageDay date={message.createdAt} />
      )}
      <MessageRow
        previous={searching ? undefined : previous}
        message={message}
        retry={() => actions.current.retry(message)}
        continuation={continuation}
        detail={detail}
        actionsOpen={actionsOpen}
        toggleActions={() => actions.current.toggle(message.id)}
        reply={() => actions.current.reply(message)}
        inThread={threadOnly}
        selected={selected}
        idPrefix={threadOnly ? "alloy-thread-message-" : "alloy-message-"}
        thread={() => actions.current.thread(message)}
        refresh={() => actions.current.refresh()}
      />
    </>
  );
});

function RedirectAmityConversation() {
  useEffect(() => {
    openAmityWidget();
  }, []);
  return <Navigate replace to={alloyPath("/alloy")} />;
}

/** Shared Hub room directory for the desktop 220px Room Picker rail and mobile Room Picker sheet. */
function useHubRooms(communityId: string | undefined, activeRoom?: Conversation) {
  const { home, routeContext, loadPage } = useAlloy();
  const person = usePerson()!;
  const paging = useAction();
  const requested = useRef(new Set<string>());
  useEffect(() => {
    if (!communityId || typeof loadPage !== "function") return;
    if (Object.hasOwn(home?.pages || {}, `rooms:${communityId}`)) return;
    if (requested.current.has(communityId)) return;
    requested.current.add(communityId);
    void Promise.resolve(loadPage("rooms", communityId)).catch(() => {
      requested.current.delete(communityId);
    });
  }, [communityId, home?.pages, loadPage]);
  const rooms = useMemo(() => {
    if (!communityId) return [];
    const list = (home?.conversations || []).filter(
      item => item.kind === "room" && item.communityId === communityId
    );
    if (
      activeRoom &&
      activeRoom.communityId === communityId &&
      !list.some(item => item.id === activeRoom.id)
    ) {
      return [activeRoom, ...list];
    }
    return list;
  }, [home?.conversations, communityId, activeRoom]);
  const community = communityId
    ? home?.communities.find(hub => hub.id === communityId) ||
      (routeContext?.community?.id === communityId ? routeContext.community : undefined)
    : undefined;
  const canManageRooms =
    !!community?.permissions?.manageRooms ||
    !!activeRoom?.permissions?.manageRooms ||
    (!!community && community.ownerId === person.id);
  const nextPage = communityId ? home?.pages?.[`rooms:${communityId}`] : undefined;
  const loadMoreRooms = () => {
    if (!communityId || !nextPage || typeof loadPage !== "function") return;
    void paging.run(() => Promise.resolve(loadPage("rooms", communityId, nextPage)));
  };
  return { rooms, community, canManageRooms, nextPage, paging, loadMoreRooms };
}

/** Dedicated 220px Room List rail shown on desktop beside Hub Rooms (zero Hub tab duplication). */
function HubRoomRailHost({ id }: { id: string }) {
  const compactViewport = useMedia("(max-width: 767px)");
  const { home, routeContext } = useAlloy();
  const detail = useConversationDetail(id);
  const activeRoom =
    detail.data?.conversation ||
    home?.conversations.find(conversation => conversation.id === id) ||
    (routeContext?.conversation?.id === id ? routeContext.conversation : undefined);
  if (compactViewport || !activeRoom || activeRoom.kind !== "room" || !activeRoom.communityId)
    return null;
  return <HubRoomRail communityId={activeRoom.communityId} activeRoom={activeRoom} />;
}

function HubRoomRail({
  communityId,
  activeRoom
}: {
  communityId: string;
  activeRoom: Conversation;
}) {
  const { rooms, canManageRooms, nextPage, paging, loadMoreRooms } = useHubRooms(
    communityId,
    activeRoom
  );
  return (
    <aside className="alloy-hub-rooms-rail" aria-label="Hub Rooms">
      <header className="alloy-hub-rooms-head">
        <h2>Rooms</h2>
        <span className="alloy-hub-rooms-count">{rooms.length}</span>
      </header>
      <nav className="alloy-hub-rooms-list" aria-label="Hub Rooms">
        {rooms.map(room => {
          const active = room.id === activeRoom.id;
          return (
            <Link
              key={room.id}
              to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}
              className={`alloy-hub-room-item${active ? " active" : ""}${room.unread > 0 ? " has-unread" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Hash size={15} aria-hidden="true" />
              <span className="alloy-hub-room-name">{room.subject}</span>
              {room.amityEnabled && (
                <img
                  src={AMITY_AVATAR}
                  className="alloy-room-amity"
                  width={14}
                  height={14}
                  alt="Amity AI Enabled"
                />
              )}
              {room.unread > 0 && (
                <span className="alloy-hub-room-unread" aria-label={`${room.unread} Unread`}>
                  {room.unread > 99 ? "99+" : room.unread}
                </span>
              )}
            </Link>
          );
        })}
        {paging.pending && (
          <p className="alloy-hub-rooms-status">
            <InlineLoader status label="Loading Rooms…" />
          </p>
        )}
        {nextPage && (
          <button
            type="button"
            className="alloy-hub-rooms-more"
            disabled={paging.pending}
            onClick={loadMoreRooms}
          >
            More Rooms
          </button>
        )}
        <ErrorNotice error={paging.error} />
      </nav>
      {canManageRooms && (
        <div className="alloy-hub-rooms-foot">
          <Link
            className="alloy-hub-rooms-new"
            to={alloyPath(`/alloy/communities/${encodeURIComponent(communityId)}/settings/rooms`)}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Room</span>
          </Link>
        </div>
      )}
    </aside>
  );
}

export function ConversationScreen({
  conversationId: propConversationId,
  embedded = false
}: {
  conversationId?: string;
  embedded?: boolean;
} = {}) {
  const { conversationId: routeConversationId = "" } = useParams(),
    conversationId = propConversationId ?? routeConversationId,
    { home, routeContext } = useAlloy();
  const current =
    home?.conversations.find(conversation => conversation.id === conversationId) ||
    (routeContext?.conversation?.id === conversationId ? routeContext.conversation : undefined);
  const [params] = useSearchParams();
  useEffect(() => {
    if (current?.kind === "room" && current.communityId) {
      rememberHubRoom(current.communityId, current.id);
    }
  }, [current?.kind, current?.communityId, current?.id]);
  if (current?.service === "amity") return <RedirectAmityConversation />;
  const panelParam = params.get("panel");
  const isRoom = current?.kind === "room";
  const canManageCurrentRoom =
    isRoom && (!!current?.permissions?.manageRooms || !!current?.permissions?.owner);
  // These views replace the conversation, so the context rail stays closed and loads nothing.
  const fullCanvasView =
    params.has("artifact") ||
    params.has("uploadWork") ||
    (panelParam === "menu" && (!isRoom || canManageCurrentRoom)) ||
    panelParam === "request" ||
    (!isRoom && (panelParam === "pins" || panelParam === "members"));
  // Rooms offer Anchors, Workbench and Members; other conversations keep those as pages.
  const railViews: ("anchors" | "workbench" | "members")[] = isRoom
    ? ["anchors", "workbench", "members"]
    : current && current.kind !== "support" && current.service !== "amity"
      ? ["workbench"]
      : [];
  return (
    <div className="alloy-conversation-layout" data-embedded={embedded || undefined}>
      {!fullCanvasView && <HubRoomRailHost id={conversationId} />}
      <RoomSidebarProvider
        conversationId={conversationId}
        views={railViews}
        suppressed={fullCanvasView}
      >
        <RoomSidebarWorkspace>
          <ConversationContent key={conversationId} id={conversationId} embedded={embedded} />
        </RoomSidebarWorkspace>
        {!fullCanvasView && <RoomSidebarHost id={conversationId} />}
      </RoomSidebarProvider>
    </div>
  );
}
/** Reads the same retained conversation detail as the timeline; no second request. */
function RoomSidebarHost({ id }: { id: string }) {
  const state = useConversationDetail(id);
  const [params] = useSearchParams();
  const thread = params.get("thread");
  if (!state.data) return null;
  return (
    <RoomSidebar
      conversation={state.data.conversation}
      members={state.data.members}
      thread={
        thread ? (
          <ConversationContent key={`${id}:thread:${thread}`} id={id} threadOnly />
        ) : undefined
      }
      workbench={<RailWorkbench conversation={state.data.conversation} />}
    />
  );
}
/** The Workbench tab: this conversation's Contributions and Work Requests beside the chat. */
function RailWorkbench({ conversation }: { conversation: Conversation }) {
  const person = usePerson()!,
    sidebar = useRoomSidebar(),
    [params, setParams] = useSearchParams();
  const add = useRef<HTMLButtonElement>(null);
  const work = useResource<import("./api").ConversationSection>(
    signal => alloyApi.conversationSection(conversation.id, "work", undefined, signal),
    `room-section:${conversation.id}:work`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const more = useAction();
  const artifacts = work.data?.artifacts || [],
    requests = work.data?.requests || [];
  const next = work.data?.next;
  const canSend = conversation.permissions?.send !== false;
  return (
    <div className="alloy-rail-work" aria-busy={work.loading || undefined}>
      {canSend && (
        <button
          ref={add}
          type="button"
          className="alloy-secondary alloy-rail-work-add"
          onClick={() => add.current && sidebar?.share.current?.(add.current)}
        >
          <Plus size={16} />
          Add to Workbench
        </button>
      )}
      <ErrorNotice error={work.error || more.error} retry={() => void work.refresh()} />
      {work.loading && !work.data ? (
        <Loading label="Opening Workbench…" />
      ) : (
        <>
          {artifacts.length > 0 ? (
            <ul className="alloy-rail-work-list" aria-label="Contributions">
              {artifacts.map(artifact => (
                <li key={artifact.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const query = new URLSearchParams(params);
                      query.set("artifact", artifact.id);
                      setParams(query);
                    }}
                  >
                    <File size={18} aria-hidden="true" />
                    <span>
                      <strong>{artifact.title}</strong>
                      <small>
                        {artifactKindLabel[artifact.kind]} · Iteration {artifact.latestVersion}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !work.error && <p className="alloy-sidebar-empty">No Contributions Yet</p>
          )}
          {requests.length > 0 && (
            <details className="alloy-room-requests">
              <summary>Work Requests · {requests.length}</summary>
              <div className="alloy-request-list">
                {requests.map(item => (
                  <RequestCard
                    key={item.id}
                    item={item}
                    refresh={() => work.refresh()}
                    canManage={conversation.permissions?.owner || item.authorId === person.id}
                  />
                ))}
              </div>
            </details>
          )}
          {next && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={more.pending}
              onClick={() =>
                void more.run(() =>
                  work.loadMore(
                    signal => alloyApi.conversationSection(conversation.id, "work", next, signal),
                    (previous, page) => ({
                      ...page,
                      artifacts: [
                        ...new Map(
                          [...(previous?.artifacts || []), ...(page.artifacts || [])].map(item => [
                            item.id,
                            item
                          ])
                        ).values()
                      ],
                      requests: [
                        ...new Map(
                          [...(previous?.requests || []), ...(page.requests || [])].map(item => [
                            item.id,
                            item
                          ])
                        ).values()
                      ]
                    })
                  )
                )
              }
            >
              {more.pending ? "Loading…" : "More Contributions and Requests"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
const artifactKindLabel: Record<Artifact["kind"], string> = {
  image: "Image",
  audio: "Audio",
  video: "Video",
  code: "Code",
  text: "Text",
  model: "3D Model",
  file: "File",
  build: "Playable Build"
};
function ConversationContent({
  id,
  threadOnly = false,
  embedded = false
}: {
  id: string;
  threadOnly?: boolean;
  embedded?: boolean;
}) {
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
    [search, setSearch] = useState(submittedSearch || ""),
    [actionMessage, setActionMessage] = useState<string>();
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
  const [composePopover, setComposePopover] = useState<{
    kind: "share" | "request";
    anchor: HTMLButtonElement;
  } | null>(null);
  const headerActions = useRef<HTMLButtonElement>(null),
    composerAdd = useRef<HTMLButtonElement>(null),
    searchInput = useRef<HTMLInputElement>(null);
  const [headerMenu, setHeaderMenu] = useState<HTMLButtonElement | null>(null);
  const [recording, setRecording] = useState<RecordingKind>();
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
  const [threadDraft, setThreadDraft] = useState<"decision" | "tasks">();
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [roomPickerAnchor, setRoomPickerAnchor] = useState<HTMLButtonElement | null>(null);
  function setThread(value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("thread", value);
    else next.delete("thread");
    next.delete("message");
    setParams(next);
    if (!value)
      requestAnimationFrame(() =>
        historyNode.current
          ?.querySelector<HTMLElement>(`#alloy-message-${params.get("thread")}`)
          ?.focus({ preventScroll: true })
      );
  }
  type Panel = "members" | "pins" | "menu" | "request" | null;
  const sidebar = useRoomSidebar();
  const railHas = (view: RoomSidebarView) => !!sidebar?.views.includes(view);
  const requestedPanel = (threadOnly ? null : params.get("panel")) as Panel;
  // Rooms show Members and Anchors in the context rail; other conversations use full pages.
  const panel =
    (requestedPanel === "pins" && railHas("anchors")) ||
    (requestedPanel === "members" && railHas("members"))
      ? null
      : requestedPanel;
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
  /** A recorded voice note or screen clip joins the message like any other attachment. */
  const attachRecording = async (file: File) => {
    if (state.data?.conversation.kind === "support")
      throw new Error("Support conversations accept text only.");
    if (draft.snapshot().mediaIds.length >= 10)
      throw new Error(
        "A message can have up to 10 attachments. Remove an attachment before adding another."
      );
    await services.media.upload(file, {
      destination: {
        key: uploadDestination,
        label: thread ? "Thread Attachments" : "Message Attachments",
        href: alloyPath(
          `/alloy/messages/${id}${thread ? `?thread=${encodeURIComponent(thread)}` : ""}`
        )
      }
    });
  };
  // `?uploadWork=` names the kind of contribution to start, or "new" to let the member choose.
  const requestedUploadWork = params.get("uploadWork"),
    uploadKind =
      requestedUploadWork && ["image", "code", "text", "file"].includes(requestedUploadWork)
        ? (requestedUploadWork as Artifact["kind"])
        : undefined,
    uploadWork = uploadKind || (requestedUploadWork === "new" ? "new" : undefined);
  useEffect(() => {
    const anchor = headerActions.current || composerAdd.current;
    if (
      uploadWork &&
      anchor &&
      state.data?.conversation.kind !== "support" &&
      state.data?.conversation.permissions?.send !== false
    )
      setComposePopover({ kind: "share", anchor });
  }, [
    uploadWork,
    state.data?.conversation.id,
    state.data?.conversation.kind,
    state.data?.conversation.permissions?.send
  ]);
  const readMarker = useRef("");
  const accessGeneration = useRef(0);
  // The rail's Workbench tab opens Add to Workbench through the main conversation.
  useEffect(() => {
    if (!sidebar || threadOnly) return;
    const share = sidebar.share;
    share.current = anchor => setComposePopover({ kind: "share", anchor });
    return () => {
      share.current = null;
    };
  }, [sidebar, threadOnly]);
  const needsWork = params.has("artifact") || !!composePopover || panel === "pins";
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
  // Built once per data change, so message rows keep the same `detail` while someone types.
  const detail = useMemo(
      () =>
        state.data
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
      [state.data, work.data, extras.data]
    ),
    conversation = detail?.conversation,
    messages = detail?.messages || [],
    selectedArtifact = params.get("artifact");
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const mobileViewport = useMedia("(max-width: 719px)");
  const compactViewport = useMedia("(max-width: 767px)");
  const isHubRoom = conversation?.kind === "room" && !!conversation.communityId;
  useEffect(() => {
    if (!threadOnly && isHubRoom && conversation?.communityId) {
      rememberHubRoom(conversation.communityId, conversation.id);
    }
  }, [threadOnly, isHubRoom, conversation?.communityId, conversation?.id]);
  useEffect(() => {
    setRoomPickerAnchor(null);
  }, [conversation?.id]);
  const {
    rooms: hubRooms,
    canManageRooms,
    nextPage: nextRoomPage,
    paging: roomPaging,
    loadMoreRooms
  } = useHubRooms(
    isHubRoom && compactViewport && !threadOnly ? conversation?.communityId : undefined,
    isHubRoom ? conversation : undefined
  );
  const [mobileToolbarSlot, setMobileToolbarSlot] = useState<HTMLElement | null>(null);
  const mergeMobileAmityHeader =
    conversation?.service === "amity" && !threadOnly && !panel && mobileViewport;
  useLayoutEffect(() => {
    setMobileToolbarSlot(
      mergeMobileAmityHeader ? document.getElementById("alloy-mobile-toolbar-actions") : null
    );
  }, [mergeMobileAmityHeader]);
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
  }, [draft.draft.body, panel, conversation?.id, selectedArtifact]);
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
  const [linkCopied, setLinkCopied] = useState(false);
  const amityInvocation =
    conversation?.service === "amity" ||
    (conversation?.kind === "room" &&
      parseSlashCommand(draft.draft.body)?.definition.argument === "prompt");
  const [amityMode, setAmityMode] = useState<AmityMode>("fast");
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
  // Amity AI's side of the member's own requests, shown under the message that asked.
  const amityReplies =
    (conversation?.service === "amity" || conversation?.kind === "room") &&
    !matches &&
    !targetMessage;
  const amityRequests = useAmityRequests(id, !!amityReplies);
  const amityAnswered = new Set(
    visible.flatMap(message =>
      message.senderId === "amity-ai" && message.amityRequestId ? [message.amityRequestId] : []
    )
  );
  const selectedThread = params.get("thread");
  // Message rows call through this, so their callbacks stay the same between renders.
  const rowActions = useRef<RowActions>(null!);
  useLayoutEffect(() => {
    rowActions.current = {
      retry: message => void global.messaging.retry(messageIdentity(message)),
      toggle: messageId => setActionMessage(current => (current === messageId ? undefined : messageId)),
      reply: message => setReply(message),
      thread: message => {
        setThread(message.threadId || message.id);
        // The thread may already be in the URL while the rail shows another tab.
        sidebar?.show("thread");
        setMatches(null);
      },
      refresh: async () => {
        await state.refresh();
        if (thread) await threadHistory.refresh();
        if (targetMessage) await contextHistory.refresh();
      }
    };
  });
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
  const scrollRef = scroll.ref;
  const attachHistory = useCallback(
    (node: HTMLDivElement | null) => {
      historyNode.current = node;
      scrollRef(node);
    },
    [scrollRef]
  );
  const onMessageEvent = useEffectEvent<Parameters<typeof global.messaging.onEvent>[0]>(event => {
    const affected =
      (!event.conversationId && !event.communityId) ||
      event.conversationId === id ||
      (!!event.communityId && event.communityId === conversation?.communityId);
    if (affected && ["sources.changed", "access.changed", "access.recheck"].includes(event.type)) {
      accessGeneration.current++;
      setMatches(
        previous => previous?.filter(message => message.senderId !== "amity-ai") || previous
      );
      setReply(previous => (previous?.senderId === "amity-ai" ? undefined : previous));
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
      const hasAmity =
        conversation?.service === "amity" ||
        [
          ...(state.data?.messages || []),
          ...(contextHistory.data?.messages || []),
          ...(threadHistory.data?.messages || []),
          ...(matches || []),
          ...liveRows
        ].some(message => message.conversationId === id && message.senderId === "amity-ai");
      if (hasAmity) {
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
    const incomingMessage = event.message;
    if (incomingMessage) {
      setMatches(
        previous =>
          previous?.map(message =>
            message.id === incomingMessage.id ? incomingMessage : message
          ) || previous
      );
      if (reply?.id === incomingMessage.id)
        setReply(incomingMessage.deletedAt ? undefined : incomingMessage);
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
      ]) !== JSON.stringify([event.conversation.roomPermissions, event.conversation.deniedRoleIds])
    )
      void state.refresh();
    const incomingConversation = event.conversation;
    const incomingAuthor = event.author;
    if (incomingConversation)
      state.setData(previous =>
        previous
          ? {
              ...previous,
              conversation: incomingConversation,
              members: incomingAuthor
                ? [...previous.members.filter(p => p.id !== incomingAuthor.id), incomingAuthor]
                : previous.members
            }
          : previous
      );
  });
  useEffect(() => global.messaging.onEvent(onMessageEvent), [global.messaging, id]);
  const lastDeliveredMessageId = visible.filter(message => !message.delivery).at(-1)?.id;
  const following = scroll.following;
  useEffect(() => {
    const lastId = lastDeliveredMessageId;
    if (
      !lastId ||
      !historyNode.current?.isConnected ||
      !historyNode.current.getClientRects().length ||
      !!selectedArtifact ||
      !!uploadWork ||
      !!panel ||
      composePopover?.kind === "share" ||
      !following.current ||
      readMarker.current === lastId ||
      document.visibilityState !== "visible"
    )
      return;
    readMarker.current = lastId;
    void alloyApi.conversationAction(id, "read", { messageId: lastId }).catch(e => {
      readMarker.current = "";
      setStorageError(errorText(e));
    });
  }, [
    lastDeliveredMessageId,
    following,
    id,
    scroll.newMessages,
    selectedArtifact,
    uploadWork,
    panel,
    composePopover?.kind,
    thread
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
      amity: amityInvocation,
      ...(amityInvocation ? { amityMode } : {}),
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
    if (amityInvocation && item.mediaIds.length) {
      setComposeError("Amity AI accepts text messages. Remove the attachment to send.");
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
  if (conversation.service === "amity") return <RedirectAmityConversation />;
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
  const closeContributionLabel = returnTo.includes("panel=request")
    ? "Back to Work Request"
    : returnTo.includes("?view=work")
      ? "Back to Workbench"
      : returnTo.startsWith(alloyPath("/alloy/communities/"))
        ? "Back to Briefing"
        : conversation.kind === "room"
          ? "Back to Room"
          : "Back to Conversation";
  const backLabel =
    selectedArtifact && params.has("version")
      ? "Back to Contribution"
      : selectedArtifact
        ? closeContributionLabel
        : conversation.kind === "room"
          ? "Back to Briefing"
          : "All Direct Messages";
  const canSend = conversation.permissions?.send !== false;
  const support = conversation.kind === "support";
  if (selectedArtifact)
    return (
      <Suspense fallback={<PagePending label="Opening…" />}>
        <Worktable
          id={selectedArtifact}
          conversation={conversation}
          members={detail.members}
          related={detail.artifacts}
          close={closeContribution}
          closeLabel={closeContributionLabel}
        />
      </Suspense>
    );
  if ((composePopover?.kind === "share" || uploadWork) && canSend && !support)
    return (
      <Suspense fallback={<PagePending label="Opening…" />}>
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
          initialKind={uploadKind}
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
      </Suspense>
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
  const canManageRoom =
    conversation.kind === "room" &&
    (conversation.permissions.manageRooms || conversation.permissions.owner);
  const activePanel =
    panel === "menu" && conversation.kind === "room" && !canManageRoom ? null : panel;
  if (activePanel === "members" && extras.loading) return <Loading label="Loading Members…" />;
  if (activePanel && ["pins", "members", "menu"].includes(activePanel))
    return (
      <div className="alloy-conversation-panel">
        {activePanel === "pins" && <PinsPanel detail={detail} close={() => setPanel(null)} />}
        {activePanel === "members" && (
          <ConversationMembers detail={detail} close={() => setPanel(null)} done={refreshDetail} />
        )}
        {activePanel === "members" && (
          <>
            <ErrorNotice error={extras.error || more.error} retry={() => void extras.refresh()} />
            {extras.data?.next && (
              <button
                className="alloy-secondary"
                disabled={more.pending}
                onClick={() => void more.run(() => moreSection(activePanel))}
              >
                Load More
              </button>
            )}
          </>
        )}
        {activePanel === "menu" && (
          <ConversationMenu
            key={conversation.id}
            conversation={conversation}
            close={() => setPanel(null)}
            done={refreshDetail}
          />
        )}
      </div>
    );
  const memberCount =
    conversation.kind === "room" ? detail.memberCount : conversation.participantIds.length;
  const anchorCount = detail.pins.length;
  const workbenchCount = detail.artifacts.length + detail.requests.length;
  const amity = conversation.service === "amity";
  const displayTitle =
    (conversation.kind === "dm" && conversation.peer?.name) || conversation.subject;
  const copyConversationLink = async () => {
    const query = new URLSearchParams();
    if (thread) query.set("thread", thread);
    const qs = query.toString();
    const href = `${window.location.origin}${alloyPath(`/alloy/messages/${conversation.id}`)}${qs ? `?${qs}` : ""}`;
    try {
      await navigator.clipboard?.writeText(href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  };
  const toggleSearch = () => setSearchOpen(value => !value);
  const searchButton = (
    <button
      type="button"
      className="alloy-icon"
      aria-label="Search This Conversation"
      aria-expanded={searchOpen}
      aria-controls={searchOpen ? "alloy-conversation-search" : undefined}
      data-tooltip="Search"
      onClick={toggleSearch}
    >
      <MagnifyingGlass size={16} />
    </button>
  );
  const moreToolsButton = (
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
        setRoomPickerAnchor(null);
        setHeaderMenu(current => (current ? null : anchor));
      }}
    >
      <DotsThree size={18} />
    </button>
  );
  return (
    <div
      data-kind={conversation.kind}
      data-surface={conversation.service === "amity" ? "amity" : undefined}
      data-embedded={embedded || undefined}
      data-mobile-header={mobileToolbarSlot ? "merged" : undefined}
      className={`alloy-conversation${threadOnly ? " alloy-thread-panel" : ""}${conversation.service === "amity" ? " alloy-amity-conversation" : ""}`}
    >
      {mobileToolbarSlot &&
        createPortal(
          <>
            {searchButton}
            {moreToolsButton}
          </>,
          mobileToolbarSlot
        )}
      {threadDraft && thread && (
        <ThreadDraftDialog
          kind={threadDraft}
          conversationId={conversation.id}
          threadId={thread}
          close={() => setThreadDraft(undefined)}
        />
      )}
      {capsuleOpen && conversation.communityId && (
        <SessionCapsuleDialog
          hubId={conversation.communityId}
          conversationId={conversation.id}
          close={() => setCapsuleOpen(false)}
          posted={() => {
            setCapsuleOpen(false);
            void refreshDetail();
          }}
        />
      )}
      <header className="alloy-conversation-heading">
        {threadOnly ? (
          <div className="alloy-thread-heading">
            {/* The context rail around the thread names it and closes it. */}
            <div className="alloy-thread-heading-top">
              <p className="alloy-channel-description">
                {conversation.kind === "room" ? "#" : ""}
                {conversation.subject}
              </p>
              {conversation.kind === "room" && thread && (
                <button
                  type="button"
                  className="alloy-icon alloy-thread-copy"
                  aria-label={linkCopied ? "Link copied" : "Copy link"}
                  data-tooltip={linkCopied ? "Link copied" : "Copy link"}
                  onClick={() => void copyConversationLink()}
                >
                  {linkCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                </button>
              )}
            </div>
            {conversation.kind === "room" && thread && (
              <div className="alloy-thread-actions" role="group" aria-label="Thread Actions">
                <button
                  type="button"
                  className="alloy-secondary alloy-thread-action"
                  onClick={() => setThreadDraft("decision")}
                >
                  <Anchor size={14} aria-hidden="true" />
                  <span>Save Decision Anchor</span>
                </button>
                <button
                  type="button"
                  className="alloy-secondary alloy-thread-action"
                  onClick={() => setThreadDraft("tasks")}
                >
                  <CheckSquare size={14} aria-hidden="true" />
                  <span>Extract Tasks</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {conversation.kind !== "room" && conversation.service !== "amity" && (
              <Link
                className="alloy-icon alloy-conversation-back"
                aria-label={backLabel}
                to={backTo}
              >
                <ArrowLeft size={16} />
              </Link>
            )}
            {(conversation.kind === "dm" || conversation.kind === "group") && (
              <ConversationAvatar conversation={conversation} initials />
            )}
            <div className="alloy-channel-title">
              {isHubRoom && compactViewport ? (
                <h1 className="alloy-mobile-room-heading">
                  <button
                    type="button"
                    className="alloy-mobile-room-trigger"
                    aria-label={`Switch Room: #${conversation.subject}`}
                    aria-haspopup="menu"
                    aria-expanded={!!roomPickerAnchor}
                    onClick={event => {
                      const anchor = event.currentTarget;
                      setHeaderMenu(null);
                      setComposerMenu(null);
                      setEmojiAnchor(null);
                      setRoomPickerAnchor(current => (current ? null : anchor));
                    }}
                  >
                    <Hash size={15} aria-hidden="true" />
                    <span className="alloy-mobile-room-label">{conversation.subject}</span>
                    {conversation.amityEnabled && (
                      <img
                        src={AMITY_AVATAR}
                        className="alloy-room-amity"
                        width={14}
                        height={14}
                        alt="Amity AI Enabled"
                      />
                    )}
                    <CaretDown size={14} aria-hidden="true" />
                  </button>
                </h1>
              ) : (
                <h1>
                  {conversation.kind === "room" ? (
                    <Hash size={16} aria-hidden="true" />
                  ) : conversation.kind === "support" ? (
                    <ChatCircle size={16} aria-hidden="true" />
                  ) : null}
                  <span>{displayTitle}</span>
                  {conversation.kind === "room" && conversation.amityEnabled && (
                    <img
                      src={AMITY_AVATAR}
                      className="alloy-room-amity"
                      width={15}
                      height={15}
                      alt="Amity AI Enabled"
                      data-tooltip="Amity AI enabled in this room"
                    />
                  )}
                  {conversation.service === "amity" && (
                    <span className="alloy-status">AI assistant</span>
                  )}
                </h1>
              )}
              {conversation.kind === "room" && conversation.purpose ? (
                <p className="alloy-room-purpose" title={conversation.purpose}>
                  {conversation.purpose}
                </p>
              ) : support ? (
                <p className="alloy-channel-description">Marketplace Support</p>
              ) : conversation.kind === "dm" && conversation.service !== "amity" ? (
                <p className="alloy-channel-description">Direct Conversation</p>
              ) : conversation.kind === "group" ? (
                <p className="alloy-channel-description">{memberCount} People</p>
              ) : null}
            </div>
            <div className="alloy-actions alloy-conversation-tools">
              {amity && (
                <Link className="alloy-secondary" to={alloyPath("/alloy/amity/usage")}>
                  Credits &amp; Usage
                </Link>
              )}
              {sidebar && railHas("anchors") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-anchors-toggle"
                  aria-label={anchorCount > 0 ? `Anchors (${anchorCount})` : "Anchors"}
                  aria-pressed={sidebar.open && sidebar.view === "anchors"}
                  data-tooltip="Anchors"
                  onClick={() => sidebar.toggle("anchors")}
                >
                  <Anchor size={16} />
                  <span className="alloy-room-tool-label">Anchors</span>
                  {anchorCount > 0 && (
                    <span className="alloy-tool-count" aria-hidden="true">
                      {anchorCount}
                    </span>
                  )}
                </button>
              )}
              {sidebar && railHas("workbench") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-workbench-toggle"
                  aria-label={workbenchCount > 0 ? `Workbench (${workbenchCount})` : "Workbench"}
                  aria-pressed={sidebar.open && sidebar.view === "workbench"}
                  data-tooltip="Workbench"
                  onClick={() => sidebar.toggle("workbench")}
                >
                  <FolderOpen size={16} />
                  <span className="alloy-room-tool-label">Workbench</span>
                  {workbenchCount > 0 && (
                    <span className="alloy-tool-count" aria-hidden="true">
                      {workbenchCount}
                    </span>
                  )}
                </button>
              )}
              {sidebar && railHas("members") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-members-toggle"
                  aria-label="Members"
                  aria-pressed={sidebar.open && sidebar.view === "members"}
                  data-tooltip="Members"
                  onClick={() => sidebar.toggle("members")}
                >
                  <UsersThree size={16} />
                  <span className="alloy-room-tool-label">Members</span>
                </button>
              )}
              {!mobileToolbarSlot && searchButton}
              {!railHas("members") && !amity && (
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
                  <UsersThree size={16} />
                  <span className="alloy-room-tool-label">Members</span>
                  {memberCount !== undefined && <span className="sr-only">{memberCount}</span>}
                </button>
              )}
              {!mobileToolbarSlot && moreToolsButton}
            </div>
          </>
        )}
      </header>
      {isHubRoom && compactViewport && !threadOnly && (
        <ActionPopover
          anchor={roomPickerAnchor}
          title="Switch Room"
          close={() => setRoomPickerAnchor(null)}
          menu
          placement="bottom"
          width={280}
          className="alloy-room-picker-popover"
        >
          <div className="alloy-room-picker-list">
            {hubRooms.map(room => {
              const active = room.id === conversation.id;
              return (
                <Link
                  key={room.id}
                  role="menuitem"
                  tabIndex={-1}
                  to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}
                  className={`alloy-room-picker-option${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setRoomPickerAnchor(null)}
                >
                  <Hash size={15} aria-hidden="true" />
                  <span className="alloy-hub-room-name">{room.subject}</span>
                  {room.amityEnabled && (
                    <img
                      src={AMITY_AVATAR}
                      className="alloy-room-amity"
                      width={14}
                      height={14}
                      alt="Amity AI Enabled"
                    />
                  )}
                  {room.unread > 0 && (
                    <span className="alloy-hub-room-unread" aria-label={`${room.unread} Unread`}>
                      {room.unread > 99 ? "99+" : room.unread}
                    </span>
                  )}
                </Link>
              );
            })}
            {nextRoomPage && (
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={roomPaging.pending}
                onClick={loadMoreRooms}
              >
                {roomPaging.pending ? "Loading…" : "More Rooms"}
              </button>
            )}
            {canManageRooms && conversation.communityId && (
              <>
                <div role="separator" />
                <Link
                  role="menuitem"
                  tabIndex={-1}
                  to={alloyPath(
                    `/alloy/communities/${encodeURIComponent(conversation.communityId)}/settings/rooms`
                  )}
                  onClick={() => setRoomPickerAnchor(null)}
                >
                  <Plus size={15} aria-hidden="true" />
                  New Room
                </Link>
              </>
            )}
          </div>
        </ActionPopover>
      )}
      {searchOpen && (
        <form
          id="alloy-conversation-search"
          className="alloy-channel-search"
          role="search"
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
            <p>Accept this request to reply, or decline to ignore it.</p>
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
                    <TimelineEntry
                      message={message}
                      previous={visible[index - 1]}
                      searching={!!matches}
                      threadOnly={threadOnly}
                      detail={detail}
                      actionsOpen={actionMessage === message.id}
                      selected={!threadOnly && message.id === selectedThread}
                      actions={rowActions}
                    />
                    {amityReplies &&
                      message.senderId === person.id &&
                      (message.amity || message.amityRequestId) && (
                        <AmityReply
                          message={message}
                          status={amityRequests.byMessage.get(message.id)}
                          answered={
                            !!message.amityRequestId && amityAnswered.has(message.amityRequestId)
                          }
                          refresh={amityRequests.refresh}
                        />
                      )}
                  </Fragment>
                ))
              ) : history.data && !history.loading ? (
                <Empty
                  icon={matches ? MagnifyingGlass : ChatCircle}
                  title={
                    matches
                      ? "No Matching Messages"
                      : thread
                        ? "Continue This Thread"
                        : "No Messages Yet"
                  }
                >
                  <p>
                    {matches
                      ? "Try different words to search this conversation."
                      : thread
                        ? "No replies yet."
                        : "Send the first message to start the conversation."}
                  </p>
                </Empty>
              ) : null}
            </div>
          </div>
          {scroll.newMessages && (
            <button type="button" className="alloy-new-messages" onClick={scroll.bottom}>
              {threadOnly ? "New replies ↓" : "New messages ↓"}
            </button>
          )}
          <span className="sr-only" aria-live="polite">
            {linkCopied ? "Conversation link copied." : ""}
          </span>
          {(conversation.service === "amity" || amityInvocation) && <AmityMembershipNotice />}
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
              {recording && (
                <Recorder
                  kind={recording}
                  attach={attachRecording}
                  close={() => setRecording(undefined)}
                />
              )}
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
                {!support && !amity && (
                  <button
                    ref={composerAdd}
                    type="button"
                    className="alloy-icon alloy-composer-add"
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
                    <Plus size={18} />
                  </button>
                )}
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
                  {!amity && (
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
                      <Smiley size={18} />
                    </button>
                  )}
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
              {isHubRoom && !threadOnly && !support && !amity && (
                <div className="alloy-composer-bar" role="toolbar" aria-label="Room Composer Tools">
                  <button
                    type="button"
                    className="alloy-composer-action"
                    disabled={upload.pending}
                    onClick={() =>
                      openPicker({
                        destination: "Message Attachments",
                        accept:
                          "image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,.txt,.md",
                        hint: "Images, plain text, or Markdown. Up to 10 MB per file.",
                        choose: attachFiles
                      })
                    }
                  >
                    <Paperclip size={14} aria-hidden="true" />
                    <span>Attach</span>
                  </button>
                  <button
                    type="button"
                    className="alloy-composer-action"
                    onClick={event => toggleCompose("share", event.currentTarget)}
                  >
                    <FolderOpen size={14} aria-hidden="true" />
                    <span>Add to Workbench</span>
                  </button>
                  {canRecord("voice") && (
                    <button
                      type="button"
                      className="alloy-composer-action"
                      onClick={() => setRecording("voice")}
                    >
                      <Microphone size={14} aria-hidden="true" />
                      <span>Voice Note</span>
                    </button>
                  )}
                  {canRecord("screen") && (
                    <button
                      type="button"
                      className="alloy-composer-action"
                      onClick={() => setRecording("screen")}
                    >
                      <MonitorPlay size={14} aria-hidden="true" />
                      <span>Screen Clip</span>
                    </button>
                  )}
                  {conversation.amityEnabled === true && (
                    <button
                      type="button"
                      className="alloy-composer-amity-hint"
                      onClick={() => {
                        const currentBody = draft.snapshot().body;
                        if (!currentBody.startsWith("/amity")) {
                          draft.change({ body: `/amity ${currentBody}` });
                        }
                        requestAnimationFrame(() =>
                          messageInput.current?.focus({ preventScroll: true })
                        );
                      }}
                    >
                      <code>/amity</code>
                      <span>Ask Amity AI</span>
                    </button>
                  )}
                </div>
              )}
              {amityInvocation && <AmityModeSelect value={amityMode} onChange={setAmityMode} />}
              {amityInvocation && <AmityCostNote mode={amityMode} />}
              {upload.pending && (
                <small className="alloy-composer-status" role="status">
                  Uploading…
                </small>
              )}
            </form>
          ) : (
            <div className="alloy-quiet">
              <p>
                You can read this conversation, but you don't have permission to send messages.
              </p>
            </div>
          )}
        </section>
      </div>
      <ActionPopover
        title="Conversation Tools"
        anchor={headerMenu}
        close={() => setHeaderMenu(null)}
        menu
      >
        {amity && mobileViewport && (
          <Link
            role="menuitem"
            tabIndex={-1}
            to={alloyPath("/alloy/amity/usage")}
            onClick={() => setHeaderMenu(null)}
          >
            <ChartBar size={18} />
            Credits &amp; Usage
          </Link>
        )}
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            if (sidebar && railHas("anchors")) sidebar.show("anchors");
            else setPanel("pins");
          }}
        >
          <Anchor size={18} />
          Anchors
        </button>
        {!support && !amity && (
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
        {conversation.kind === "room" && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={action.pending}
            onClick={() => {
              setHeaderMenu(null);
              void action.run(() =>
                alloyApi.conversationAction(conversation.id, "mute", {
                  muted: !conversation.muted
                })
              );
            }}
          >
            <BellSlash size={18} />
            {conversation.muted ? "Unmute Room" : "Mute Room"}
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            setHeaderMenu(null);
            void copyConversationLink();
          }}
        >
          {linkCopied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {linkCopied ? "Link copied" : "Copy link"}
        </button>
        {(conversation.kind !== "room" || canManageRoom) && (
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
        )}
        {conversation.kind === "room" && !canManageRoom && (
          <>
            <div role="separator" />
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setHeaderMenu(null);
                setReportOpen(true);
              }}
            >
              <Flag size={18} />
              Report Room
            </button>
          </>
        )}
      </ActionPopover>
      {reportOpen && conversation.kind === "room" && !canManageRoom && (
        <ReportPanel
          conversationId={conversation.id}
          title="Report Room"
          close={() => setReportOpen(false)}
        />
      )}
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
        {canRecord("voice") && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              setComposerMenu(null);
              setRecording("voice");
            }}
          >
            <Microphone size={20} /> Record Voice Note
          </button>
        )}
        {canRecord("screen") && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              setComposerMenu(null);
              setRecording("screen");
            }}
          >
            <MonitorPlay size={20} /> Record Screen Clip
          </button>
        )}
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
        {isHubRoom && !threadOnly && !amity && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              setComposerMenu(null);
              setCapsuleOpen(true);
            }}
          >
            <Package size={20} /> Post Session Capsule
          </button>
        )}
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
            sidebar?.show("workbench");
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
