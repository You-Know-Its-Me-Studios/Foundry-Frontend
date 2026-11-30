import { memo, useEffect, useId, useRef, useState } from "react";
import {
  ArrowBendUpLeft,
  ArrowRight,
  Anchor,
  ChatCircle,
  Check,
  Copy,
  DotsThree,
  DownloadSimple,
  File,
  Flag,
  PencilSimple,
  Plus,
  Smiley,
  ThumbsUp,
  Trash
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { API_BASE, request } from "../services/api";
import { useMediaSource } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { ServiceError } from "../domain/models";
import { alloyApi, type AttachmentSummary, type Detail, type Message } from "./api";
import { useAction, useResource } from "./state";
import {
  AMITY_PROFILE,
  GITHUB_PROFILE,
  Avatar,
  ConfirmDialog,
  ErrorNotice,
  Field,
  messageClock,
  Modal,
  Select
} from "./ui";
import { messageIdentity, type TimelineMessage } from "./delivery";
import { revealMessage } from "./useTimelineScroll";
import { submitMessageOnEnter } from "./messageKeyboard";
import { AmityAnswer, AmityChangeCard } from "./Amity";
import { CapsuleMessage } from "./Hive";
import { EmojiPicker } from "./EmojiPicker";
import { ActionPopover } from "./ActionPopover";
import { InlineLoader } from "../components/loading/Loaders";
import { ImageLightbox } from "../components/ImageLightbox";
import styles from "./WorkbenchMedia.module.css";
export function messageDay(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
// Formatters are built once; constructing one on every render is the costly part.
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" }),
  dayThisYear = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }),
  dayOtherYear = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
  fullTime = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "long" });
export const MessageDay = memo(function MessageDay({ date }: { date: string }) {
  const value = new Date(date),
    today = new Date(),
    yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const full = fullDate.format(value);
  const label =
    messageDay(date) === messageDay(today.toISOString())
      ? "Today"
      : messageDay(date) === messageDay(yesterday.toISOString())
        ? "Yesterday"
        : (value.getFullYear() !== today.getFullYear() ? dayOtherYear : dayThisYear).format(value);
  return (
    <div className="alloy-message-day" role="separator" aria-label={full}>
      <time dateTime={date} title={full}>
        {label}
      </time>
    </div>
  );
});
function MessageTime({ date }: { date: string }) {
  const descriptionId = useId();
  const value = new Date(date),
    full = fullTime.format(value);
  return (
    <>
      <time dateTime={date} data-tooltip={full} aria-describedby={descriptionId}>
        {messageClock.format(value)}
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
export const MessageRow = memo(function MessageRow({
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
  retry,
  actionsOpen = false,
  toggleActions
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
  /** Touch screens show one message's actions at a time, after a tap on that message. */
  actionsOpen?: boolean;
  toggleActions?: () => void;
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
      message.senderId === AMITY_PROFILE.id
        ? AMITY_PROFILE
        : message.senderId === GITHUB_PROFILE.id
          ? GITHUB_PROFILE
          : detail.members.find(p => p.id === message.senderId),
    canManage = message.senderId === person.id || detail.conversation.permissions?.manageMessages;
  const support = detail.conversation.kind === "support";
  // A private Amity AI conversation has no threads, reactions or people to report.
  const assistantDm = detail.conversation.service === "amity";
  // A Session Capsule is never edited; its message points to it.
  const canEdit = !support && message.senderId === person.id && !message.capsule;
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
    detail.conversation.service === "amity" &&
    message.senderId === "amity-ai" &&
    message.automated === true &&
    message.replyToId === previous?.id;
  return (
    <article
      id={`${idPrefix}${message.id}`}
      data-thread-selected={selected || undefined}
      tabIndex={-1}
      data-message-key={messageIdentity(message)}
      data-delivery={message.delivery}
      // A continuation hides its repeated name and time unless something in that line matters.
      data-meta={
        continuation &&
        !(message.work || pinned || message.editedAt || (message.delivery && message.delivery !== "pending"))
          ? "quiet"
          : undefined
      }
      className={`alloy-message ${continuation ? "alloy-message-continuation" : "alloy-message-group-start"}${message.deletedAt ? " deleted" : ""}`}
      onClick={event => {
        if (
          toggleActions &&
          !(event.target as Element).closest("a, button, input, textarea, select, [role='menu']") &&
          window.matchMedia?.("(max-width: 899px), (pointer: coarse)").matches
        )
          toggleActions();
      }}
    >
      <Avatar person={sender} initials />
      {continuation && (
        <span className="alloy-message-gutter-time" aria-hidden="true">
          {messageClock.format(new Date(message.createdAt))}
        </span>
      )}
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
          {/* A message to Amity AI shows as sent at once: the reply row under it shows the progress. */}
          {message.delivery && !(message.delivery === "pending" && message.amity) && (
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
              <button type="button" className="alloy-text-action" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : message.senderId === "amity-ai" ? (
          <AmityAnswer body={message.body} />
        ) : message.capsule ? (
          <CapsuleMessage hubId={detail.conversation.communityId} message={message} />
        ) : (
          <p className="alloy-message-text">{message.body}</p>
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
                    summary={message.attachments?.find(item => item.id === mediaId)}
                  />
                ))}
              </div>
            )}
            {message.deliveryError && <p className="alloy-error-text">{message.deliveryError}</p>}
            {message.delivery && message.delivery !== "pending" && (
              <button className="alloy-text-action" onClick={retry}>
                Retry
              </button>
            )}
            {!message.delivery && (
              <div
                className="alloy-message-actions"
                data-open={!!more || !!reactionPicker || actionsOpen}
              >
                <button aria-label="Reply" data-tooltip="Reply" onClick={reply}>
                  <ArrowBendUpLeft size={20} weight="bold" />
                </button>
                {!assistantDm && (
                  <>
                    <button aria-label="Thread" data-tooltip="Thread" onClick={thread}>
                      <ChatCircle size={20} weight="bold" />
                    </button>
                    <button
                      type="button"
                      aria-label="React"
                      data-tooltip="React"
                      aria-haspopup="dialog"
                      aria-expanded={!!reactionPicker}
                      onClick={event =>
                        setReactionPicker(reactionPicker ? null : event.currentTarget)
                      }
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
                  </>
                )}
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
                          Mark as Action Item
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
                      {!assistantDm && (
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
                      )}
                    </ActionPopover>
                  </>
                ) : (
                  !assistantDm && (
                    <button
                      aria-label="Report"
                      data-tooltip="Report"
                      onClick={() => setReport(true)}
                    >
                      <Flag size={20} weight="bold" />
                    </button>
                  )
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
                {!message.delivery && !assistantDm && (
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
        {message.senderId === "amity-ai" && !message.deletedAt && message.amityChange && (
          <AmityChangeCard message={message} />
        )}
        {message.senderId === "amity-ai" && !message.deletedAt && (
          <div className="alloy-amity-copy">
            <CopyMessageAction body={message.body} />
          </div>
        )}
        <ErrorNotice error={action.error} />
      </div>
      {deleting && (
        <ConfirmDialog
          title="Delete Message"
          confirmLabel="Delete Message"
          pending={action.pending}
          error={action.error}
          close={() => setDeleting(false)}
          confirm={() =>
            void action.run(async () => {
              await alloyApi.deleteMessage(message.id);
              setDeleting(false);
            })
          }
        >
          <p>Remove this message from the conversation?</p>
        </ConfirmDialog>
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
});
function attachmentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const unit = bytes < 1024 * 1024 ? "KB" : "MB",
    scale = unit === "KB" ? 1024 : 1024 * 1024;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / scale)} ${unit}`;
}
function MessageAttachment({
  mediaId,
  index,
  summary
}: {
  mediaId: string;
  index: number;
  /** What the file is, as the server described it; the member's own uploads are also known locally. */
  summary?: AttachmentSummary;
}) {
  const { services, data } = useApp(),
    own = data.media.find(item => item.id === mediaId),
    attachment = own || summary,
    download = useAction(),
    [previewFailed, setPreviewFailed] = useState(false),
    [playFailed, setPlayFailed] = useState(false),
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
  const imageSource = useMediaSource(mediaId, undefined, 768, own);
  // Voice notes and screen clips play in place.
  const recording = attachment?.mime.startsWith("audio/")
    ? "audio"
    : ["video/mp4", "video/webm"].includes(attachment?.mime || "")
      ? "video"
      : undefined;
  const original = `${API_BASE}/alloy/media/${encodeURIComponent(mediaId)}/content?app=alloy`;
  const name = attachment?.name || `Attachment ${index + 1}`;
  const [viewing, setViewing] = useState(false);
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
      <ErrorNotice
        error={
          download.error ||
          (previewFailed && attachment?.mime.startsWith("image/")
            ? "The image could not load. Retry or download the attachment."
            : playFailed
              ? "This recording could not be played here. Retry or download it."
              : undefined)
        }
        retry={() => {
          setPreviewFailed(false);
          setPlayFailed(false);
        }}
      />
      {original && (
        <>
          {viewing && (
            <ImageLightbox
              items={[{ src: original, alt: name, href: original, hrefLabel: "Open Original" }]}
              onClose={() => setViewing(false)}
            />
          )}
          {canPreview && imageSource.src && (
            <button
              type="button"
              className="alloy-attachment-preview"
              aria-label={`View ${name} larger`}
              aria-haspopup="dialog"
              onClick={() => setViewing(true)}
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
            </button>
          )}
          {recording === "audio" && !playFailed && (
            <audio
              className={styles.attachmentPlayer}
              controls
              preload="metadata"
              src={original}
              aria-label={`Play ${name}`}
              onError={() => setPlayFailed(true)}
            />
          )}
          {recording === "video" && !playFailed && (
            <video
              className={styles.attachmentPlayer}
              controls
              playsInline
              preload="metadata"
              src={original}
              aria-label={`Play ${name}`}
              onError={() => setPlayFailed(true)}
            />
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
export function ReportPanel({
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
          <p>Thanks for your report, we're looking into it.</p>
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
            <button type="button" className="alloy-secondary" onClick={() => void reasons.refresh()}>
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
            {action.pending ? "Submitting…" : "Submit Report"}
          </button>
        </form>
      )}
    </Modal>
  );
}
