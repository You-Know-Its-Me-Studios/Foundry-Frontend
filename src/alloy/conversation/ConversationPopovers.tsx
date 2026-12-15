import type { RefObject } from "react";
import {
  Anchor,
  BellSlash,
  ChartBar,
  ChatCircle,
  Check,
  Copy,
  DotsThree,
  Flag,
  FolderOpen,
  Microphone,
  MonitorPlay,
  Package,
  Paperclip,
  Plus
} from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { alloyPath } from "../../domain/origins";
import { ExistingFilePicker } from "../../files/ExistingFilePicker";
import type { useUploadPicker } from "../../uploads/hooks";
import { ActionPopover } from "../ActionPopover";
import { alloyApi, type Conversation, type WorkRequest } from "../api";
import { ReportPanel } from "../ConversationMessages";
import { RequestCreator } from "../ConversationPanels";
import { EmojiPicker } from "../EmojiPicker";
import { canRecord, type RecordingKind } from "../Recorder";
import type { RoomSidebarView, useRoomSidebar } from "../RoomSidebar";
import type { ConversationDetail } from "./TimelineEntry";
import type { ComposePopoverState } from "./useConversationController";
import type { ConversationPanel } from "./useConversationData";

interface ConversationPopoversProps {
  id: string;
  conversation: Conversation;
  detail: ConversationDetail;
  canSend: boolean;
  canManageRoom: boolean;
  support: boolean;
  amity: boolean;
  isHubRoom: boolean;
  threadOnly: boolean;
  mobileViewport: boolean;
  sidebar: ReturnType<typeof useRoomSidebar>;
  railHas: (view: RoomSidebarView) => boolean;
  setPanel: (value: ConversationPanel) => void;
  headerActions: RefObject<HTMLButtonElement | null>;
  composerAdd: RefObject<HTMLButtonElement | null>;
  headerMenu: HTMLButtonElement | null;
  setHeaderMenu: (anchor: HTMLButtonElement | null) => void;
  composerMenu: HTMLButtonElement | null;
  setComposerMenu: (anchor: HTMLButtonElement | null) => void;
  composePopover: ComposePopoverState;
  setComposePopover: React.Dispatch<React.SetStateAction<ComposePopoverState>>;
  toggleCompose: (kind: "share" | "request", anchor: HTMLButtonElement) => void;
  emojiAnchor: HTMLButtonElement | null;
  setEmojiAnchor: (anchor: HTMLButtonElement | null) => void;
  insertEmoji: (emoji: string) => void;
  reportOpen: boolean;
  setReportOpen: (open: boolean) => void;
  existingFiles: boolean;
  setExistingFiles: (open: boolean) => void;
  setRecording: (kind: RecordingKind | undefined) => void;
  setCapsuleOpen: (open: boolean) => void;
  linkCopied: boolean;
  onCopyConversationLink: () => Promise<void>;
  actionPending: boolean;
  runAction: (task: () => Promise<unknown>) => Promise<unknown>;
  uploadPending: boolean;
  runUpload: (task: () => Promise<unknown>) => Promise<unknown>;
  openPicker: ReturnType<typeof useUploadPicker>;
  attachFiles: (files: File[]) => void;
  attachMedia: (mediaId: string) => void;
  onRequestCreated: (request: WorkRequest) => void;
}

export function ConversationPopovers({
  id,
  conversation,
  detail,
  canSend,
  canManageRoom,
  support,
  amity,
  isHubRoom,
  threadOnly,
  mobileViewport,
  sidebar,
  railHas,
  setPanel,
  headerActions,
  composerAdd,
  headerMenu,
  setHeaderMenu,
  composerMenu,
  setComposerMenu,
  composePopover,
  setComposePopover,
  toggleCompose,
  emojiAnchor,
  setEmojiAnchor,
  insertEmoji,
  reportOpen,
  setReportOpen,
  existingFiles,
  setExistingFiles,
  setRecording,
  setCapsuleOpen,
  linkCopied,
  onCopyConversationLink,
  actionPending,
  runAction,
  uploadPending,
  runUpload,
  openPicker,
  attachFiles,
  attachMedia,
  onRequestCreated
}: ConversationPopoversProps) {
  return (
    <>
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
            disabled={actionPending}
            onClick={() => {
              setHeaderMenu(null);
              void runAction(() =>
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
            void onCopyConversationLink();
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
          disabled={uploadPending}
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
            <Package size={20} /> Post AI Handoff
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
            void runUpload(async () => {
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
          done={onRequestCreated}
        />
      )}
    </>
  );
}
