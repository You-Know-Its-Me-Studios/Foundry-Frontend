import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useApp, usePerson } from "../../app/state";
import { useNavigate } from "../../components/ApplicationNavigation";
import type { MediaAttachment } from "../../domain/models";
import { alloyPath } from "../../domain/origins";
import {
  selectUploadFiles,
  uploadFiles,
  useUploadDestination,
  useUploadPicker
} from "../../uploads/hooks";
import { uploadManager } from "../../uploads/manager";
import type { AmityMode } from "../Amity";
import { alloyApi } from "../api";
import { messageIdentity, type OutgoingMessage } from "../delivery";
import { rememberHubRoom } from "../PageContext";
import type { RecordingKind } from "../Recorder";
import { useMedia } from "../RoomSidebar";
import {
  isIncompleteSlashCommand,
  parseSlashCommand,
  useSlashCommands,
  validateSlashCommand
} from "../SlashCommands";
import { errorText, useAction } from "../state";
import { useComposer } from "../useComposer";
import { useHubRooms } from "./HubRoomRail";
import type { RowActions } from "./TimelineEntry";
import { useConversationData } from "./useConversationData";

export type ComposePopoverState = {
  kind: "share" | "request";
  anchor: HTMLButtonElement;
} | null;

export function useConversationController({
  id,
  threadOnly
}: {
  id: string;
  threadOnly: boolean;
}) {
  const person = usePerson()!;
  const { services, data: foundry } = useApp();
  const navigate = useNavigate();

  const [composePopover, setComposePopover] = useState<ComposePopoverState>(null);
  const data = useConversationData({
    id,
    threadOnly,
    composePopoverKind: composePopover?.kind
  });
  const {
    isCurrentTask,
    global,
    params,
    setParams,
    state,
    submittedSearch,
    reply,
    setReply,
    search,
    setMatches,
    thread,
    setThread,
    sidebar,
    panel,
    threadHistory,
    targetMessage,
    contextHistory,
    uploadWork,
    refreshDetail,
    detail,
    conversation,
    selectedArtifact,
    scroll,
    runSearch
  } = data;

  const [actionMessage, setActionMessage] = useState<string>();
  const headerActions = useRef<HTMLButtonElement>(null);
  const composerAdd = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const messageInput = useRef<HTMLTextAreaElement>(null);

  const [headerMenu, setHeaderMenu] = useState<HTMLButtonElement | null>(null);
  const [recording, setRecording] = useState<RecordingKind>();
  const [composerMenu, setComposerMenu] = useState<HTMLButtonElement | null>(null);
  const [emojiAnchor, setEmojiAnchor] = useState<HTMLButtonElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(submittedSearch !== null);
  const [threadDraft, setThreadDraft] = useState<"decision" | "tasks">();
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [roomPickerAnchor, setRoomPickerAnchor] = useState<HTMLButtonElement | null>(null);
  const [existingFiles, setExistingFiles] = useState(false);

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  function toggleCompose(kind: "share" | "request", anchor: HTMLButtonElement) {
    setComposePopover(current => (current?.anchor === anchor ? null : { kind, anchor }));
  }

  const draft = useComposer();
  const action = useAction(async () => {
    await refreshDetail();
    await global.refresh();
  });
  const upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `composer:${id}:${thread || "main"}`;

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

  // The rail's Workbench tab opens Add to Workbench through the main conversation.
  useEffect(() => {
    if (!sidebar || threadOnly) return;
    const share = sidebar.share;
    share.current = anchor => setComposePopover({ kind: "share", anchor });
    return () => {
      share.current = null;
    };
  }, [sidebar, threadOnly]);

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

  const hubRoomsState = useHubRooms(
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

  async function copyConversationLink() {
    if (!conversation) return;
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
  }

  return {
    ...data,
    person,
    foundry,
    navigate,
    composePopover,
    setComposePopover,
    toggleCompose,
    actionMessage,
    headerActions,
    composerAdd,
    searchInput,
    messageInput,
    headerMenu,
    setHeaderMenu,
    recording,
    setRecording,
    composerMenu,
    setComposerMenu,
    emojiAnchor,
    setEmojiAnchor,
    searchOpen,
    setSearchOpen,
    threadDraft,
    setThreadDraft,
    capsuleOpen,
    setCapsuleOpen,
    reportOpen,
    setReportOpen,
    roomPickerAnchor,
    setRoomPickerAnchor,
    existingFiles,
    setExistingFiles,
    draft,
    action,
    upload,
    openPicker,
    attachMedia,
    attachFiles,
    attachRecording,
    mobileViewport,
    compactViewport,
    isHubRoom,
    hubRooms: hubRoomsState.rooms,
    canManageRooms: hubRoomsState.canManageRooms,
    nextRoomPage: hubRoomsState.nextPage,
    roomPaging: hubRoomsState.paging,
    loadMoreRooms: hubRoomsState.loadMoreRooms,
    mobileToolbarSlot,
    commands,
    insertEmoji,
    commandPending,
    linkCopied,
    amityInvocation,
    amityMode,
    setAmityMode,
    composeError,
    rowActions,
    submit,
    searchConversation,
    copyConversationLink
  };
}
