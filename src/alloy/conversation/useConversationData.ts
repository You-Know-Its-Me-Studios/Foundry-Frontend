import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import { useSearchParams } from "react-router-dom";
import { useSessionSelection } from "../../app/useSessionSelection";
import { useAmityRequests } from "../Amity";
import { alloyApi, type Artifact, type ConversationSection, type Message } from "../api";
import { mergeMessages, type TimelineMessage } from "../delivery";
import { useRoomSidebar, type RoomSidebarView } from "../RoomSidebar";
import {
  errorText,
  useAction,
  useAlloy,
  useConversationDetail,
  useConversationHistory,
  useResource,
  useTaskScope
} from "../state";
import { useTimelineScroll } from "../useTimelineScroll";

export type ConversationPanel = "members" | "pins" | "menu" | "request" | null;

export function useConversationData({
  id,
  threadOnly,
  composePopoverKind
}: {
  id: string;
  threadOnly: boolean;
  composePopoverKind: "share" | "request" | undefined;
}) {
  const isCurrentTask = useTaskScope(id);
  const global = useAlloy();
  const [params, setParams] = useSearchParams();
  const state = useConversationDetail(id);
  const before = state.data?.nextBefore;
  const [submittedSearch, setSubmittedSearch] = useSessionSelection<string | null>(
    `room-search-query:${id}`,
    null
  );
  const [reply, setReply] = useState<Message>();
  const [search, setSearch] = useState(submittedSearch || "");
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

  const thread = threadOnly ? params.get("thread") || undefined : undefined;
  const sidebar = useRoomSidebar();
  const railHas = (view: RoomSidebarView) => !!sidebar?.views.includes(view);
  const requestedPanel = (threadOnly ? null : params.get("panel")) as ConversationPanel;
  // Rooms show Members and Anchors in the context rail; other conversations use full pages.
  const panel =
    (requestedPanel === "pins" && railHas("anchors")) ||
    (requestedPanel === "members" && railHas("members"))
      ? null
      : requestedPanel;
  function setPanel(value: ConversationPanel) {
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

  // `?uploadWork=` names the kind of contribution to start, or "new" to let the member choose.
  const requestedUploadWork = params.get("uploadWork");
  const uploadKind =
    requestedUploadWork && ["image", "code", "text", "file"].includes(requestedUploadWork)
      ? (requestedUploadWork as Artifact["kind"])
      : undefined;
  const uploadWork = uploadKind || (requestedUploadWork === "new" ? "new" : undefined);

  const readMarker = useRef("");
  const accessGeneration = useRef(0);

  const needsWork = params.has("artifact") || !!composePopoverKind || panel === "pins";
  const work = useResource<ConversationSection>(
    signal => alloyApi.conversationSection(id, "work", undefined, signal),
    `room-section:${id}:work`,
    { enabled: !!state.data && needsWork, roomId: id, hubId: state.data?.conversation.communityId }
  );
  const extras = useResource<ConversationSection>(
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
  );
  const conversation = detail?.conversation;
  const messages = detail?.messages || [];
  const selectedArtifact = params.get("artifact");
  const selectedThread = params.get("thread");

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
      composePopoverKind === "share" ||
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
    composePopoverKind,
    thread
  ]);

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

  async function loadEarlierRepliesPage() {
    if (!thread || !threadBefore) return;
    const generation = accessGeneration.current;
    const page = await alloyApi.messages(id, threadBefore, undefined, thread);
    if (generation !== accessGeneration.current || !isCurrentTask()) return;
    threadHistory.setData(current => ({
      messages: mergeMessages(page.messages, current?.messages || []),
      nextBefore: page.nextBefore || ""
    }));
  }

  async function loadEarlierMessagesPage() {
    if (!before) return;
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
  }

  return {
    isCurrentTask,
    global,
    params,
    setParams,
    state,
    before,
    submittedSearch,
    reply,
    setReply,
    search,
    setSearch,
    searchResource,
    matches,
    setMatches,
    thread,
    setThread,
    sidebar,
    railHas,
    panel,
    setPanel,
    threadHistory,
    threadBefore,
    targetMessage,
    contextHistory,
    storageError,
    uploadKind,
    uploadWork,
    work,
    extras,
    more,
    moreSection,
    refreshDetail,
    detail,
    conversation,
    selectedArtifact,
    selectedThread,
    history,
    visible,
    amityReplies,
    amityRequests,
    amityAnswered,
    scroll,
    attachHistory,
    runSearch,
    loadEarlierRepliesPage,
    loadEarlierMessagesPage
  };
}
