import { memo, type RefObject } from "react";
import type { Message } from "../api";
import { messageDay, MessageDay, MessageRow } from "../ConversationMessages";
import type { TimelineMessage } from "../delivery";

export type RowActions = {
  retry(message: TimelineMessage): void;
  toggle(messageId: string): void;
  reply(message: Message): void;
  thread(message: Message): void;
  refresh(): Promise<void>;
};

export type ConversationDetail = Parameters<typeof MessageRow>[0]["detail"];

/** One message and, on a new day, its day marker. Row callbacks reach the conversation's
 * latest state through `actions`, so a row re-renders only when its own props change, and
 * typing in the composer re-renders none of them. */
export const TimelineEntry = memo(function TimelineEntry({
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
