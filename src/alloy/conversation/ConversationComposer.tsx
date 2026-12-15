import type { FormEvent, RefObject } from "react";
import {
  FolderOpen,
  Microphone,
  MonitorPlay,
  Paperclip,
  Plus,
  Smiley,
  X
} from "@/components/icons";
import type { MediaAttachment } from "../../domain/models";
import type { useUploadPicker } from "../../uploads/hooks";
import {
  AmityCostNote,
  AmityMembershipNotice,
  AmityModeSelect,
  type AmityMode
} from "../Amity";
import type { Conversation, Message } from "../api";
import { submitMessageOnEnter } from "../messageKeyboard";
import { canRecord, Recorder, type RecordingKind } from "../Recorder";
import type { useSlashCommands } from "../SlashCommands";
import { ErrorNotice } from "../ui";
import type { useComposer } from "../useComposer";
import type { ConversationDetail } from "./TimelineEntry";
import type { ComposePopoverState } from "./useConversationController";

interface ConversationComposerProps {
  conversation: Conversation;
  detail: ConversationDetail;
  canSend: boolean;
  support: boolean;
  amity: boolean;
  isHubRoom: boolean;
  threadOnly: boolean;
  thread?: string;
  amityInvocation: boolean;
  amityMode: AmityMode;
  setAmityMode: (mode: AmityMode) => void;
  reply?: Message;
  setReply: (value: Message | undefined) => void;
  draft: ReturnType<typeof useComposer>;
  foundryMedia: MediaAttachment[];
  uploadError: string;
  uploadPending: boolean;
  recording?: RecordingKind;
  setRecording: (kind: RecordingKind | undefined) => void;
  attachRecording: (file: File) => Promise<void>;
  commands: ReturnType<typeof useSlashCommands>;
  composeError: string;
  commandPending: boolean;
  composerAdd: RefObject<HTMLButtonElement | null>;
  messageInput: RefObject<HTMLTextAreaElement | null>;
  composerMenu: HTMLButtonElement | null;
  setComposerMenu: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  emojiAnchor: HTMLButtonElement | null;
  setEmojiAnchor: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  setComposePopover: React.Dispatch<React.SetStateAction<ComposePopoverState>>;
  toggleCompose: (kind: "share" | "request", anchor: HTMLButtonElement) => void;
  openPicker: ReturnType<typeof useUploadPicker>;
  attachFiles: (files: File[]) => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}

export function ConversationComposer({
  conversation,
  detail,
  canSend,
  support,
  amity,
  isHubRoom,
  threadOnly,
  thread,
  amityInvocation,
  amityMode,
  setAmityMode,
  reply,
  setReply,
  draft,
  foundryMedia,
  uploadError,
  uploadPending,
  recording,
  setRecording,
  attachRecording,
  commands,
  composeError,
  commandPending,
  composerAdd,
  messageInput,
  composerMenu,
  setComposerMenu,
  emojiAnchor,
  setEmojiAnchor,
  setComposePopover,
  toggleCompose,
  openPicker,
  attachFiles,
  onSubmit
}: ConversationComposerProps) {
  return (
    <>
      {(conversation.service === "amity" || amityInvocation) && <AmityMembershipNotice />}
      {canSend ? (
        <form
          className="alloy-composer"
          onSubmit={onSubmit}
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
          <ErrorNotice error={uploadError} />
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
                  {foundryMedia.find(m => m.id === mediaId)?.name || "Attachment"}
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
                  uploadPending ||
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
                disabled={uploadPending}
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
          {uploadPending && (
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
    </>
  );
}
