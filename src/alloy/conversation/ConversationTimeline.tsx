import { Fragment, type RefObject } from "react";
import { ChatCircle, MagnifyingGlass, X } from "@/components/icons";
import { AmityReply, type useAmityRequests } from "../Amity";
import type { Message } from "../api";
import { messageIdentity, type TimelineMessage } from "../delivery";
import { Empty, ErrorNotice, Loading } from "../ui";
import { TimelineEntry, type ConversationDetail, type RowActions } from "./TimelineEntry";

interface ConversationTimelineProps {
  detail: ConversationDetail;
  personId: string;
  threadOnly: boolean;
  thread?: string;
  targetMessage: string | null;
  submittedSearch: string | null;
  matches: Message[] | null;
  searchHasData: boolean;
  searchError: string;
  onExitFilter: () => void;
  attachHistory: (node: HTMLDivElement | null) => void;
  historyError: string;
  historyLoading: boolean;
  historyHasData: boolean;
  onRefreshHistory: () => void;
  threadBefore?: string;
  before?: string;
  actionPending: boolean;
  onLoadEarlierReplies: () => void;
  onLoadEarlierMessages: () => void;
  visible: TimelineMessage[];
  actionMessage?: string;
  selectedThread: string | null;
  rowActions: RefObject<RowActions>;
  amityReplies: boolean;
  amityRequests: ReturnType<typeof useAmityRequests>;
  amityAnswered: Set<string>;
  newMessages: boolean;
  onScrollBottom: () => void;
  linkCopied: boolean;
}

export function ConversationTimeline({
  detail,
  personId,
  threadOnly,
  thread,
  targetMessage,
  submittedSearch,
  matches,
  searchHasData,
  searchError,
  onExitFilter,
  attachHistory,
  historyError,
  historyLoading,
  historyHasData,
  onRefreshHistory,
  threadBefore,
  before,
  actionPending,
  onLoadEarlierReplies,
  onLoadEarlierMessages,
  visible,
  actionMessage,
  selectedThread,
  rowActions,
  amityReplies,
  amityRequests,
  amityAnswered,
  newMessages,
  onScrollBottom,
  linkCopied
}: ConversationTimelineProps) {
  return (
    <>
      {(matches || targetMessage) && (
        <div className="alloy-thread-banner">
          <span>
            {targetMessage
              ? "Message Context"
              : searchHasData
                ? `${matches?.length} Search Results`
                : searchError
                  ? "Search Unavailable"
                  : "Searching…"}
          </span>
          <button className="alloy-text-action" onClick={onExitFilter}>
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
            error={thread || targetMessage || submittedSearch !== null ? historyError : ""}
            retry={onRefreshHistory}
          />
          {(thread || targetMessage || submittedSearch !== null) &&
            historyLoading &&
            !historyHasData && <Loading label="Opening Message History…" />}
          {thread && threadBefore && !targetMessage && (
            <button
              className="alloy-load-older"
              disabled={actionPending}
              onClick={onLoadEarlierReplies}
            >
              Load Earlier Replies
            </button>
          )}
          {before && !thread && !matches && !targetMessage && (
            <button
              className="alloy-load-older"
              disabled={actionPending}
              onClick={onLoadEarlierMessages}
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
                  message.senderId === personId &&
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
          ) : historyHasData && !historyLoading ? (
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
      {newMessages && (
        <button type="button" className="alloy-new-messages" onClick={onScrollBottom}>
          {threadOnly ? "New replies ↓" : "New messages ↓"}
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {linkCopied ? "Conversation link copied." : ""}
      </span>
    </>
  );
}
