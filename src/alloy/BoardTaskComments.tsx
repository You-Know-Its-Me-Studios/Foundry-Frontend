import { useEffect, useId, useState } from "react";
import { ArrowClockwise, ChatCircle, Trash } from "@/components/icons";
import { boardApi, type BoardPerson, type TaskComment } from "./boardApi";
import { errorText, useAlloy, useResource } from "./state";
import { Avatar, Loading, messageClock } from "./ui";

const COMMENT_LIMIT = 4000;
const commentDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const when = (value: string) => {
  const date = new Date(value);
  return `${commentDate.format(date)}, ${messageClock.format(date)}`;
};

/**
 * A card's comment thread, oldest first. Everyone who can read the Board reads it; members whose
 * Hub role can write on the Board can comment, and a comment's author, the Hub owner and members who
 * manage messages can remove one. It lives inside the card form, so every button is type="button".
 */
export function TaskComments({ hub, taskId }: { hub: string; taskId: string }) {
  const { messaging } = useAlloy(),
    headingId = useId(),
    inputId = useId();
  const first = useResource(signal => boardApi.comments(hub, taskId, undefined, signal), `board-task-comments:${hub}:${taskId}`);
  // Later pages, loaded on request and kept until the thread reloads.
  const [more, setMore] = useState<{ items: TaskComment[]; people: BoardPerson[]; next?: string }>();
  const [body, setBody] = useState(""),
    [clientId, setClientId] = useState(() => crypto.randomUUID()),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const refresh = first.refresh;
  useEffect(
    () =>
      messaging.onEvent(event => {
        if (event.type === "task.commented" && event.communityId === hub) {
          setMore(undefined);
          void refresh();
        }
      }),
    [messaging, hub, refresh]
  );
  const items = [...(first.data?.items ?? []), ...(more?.items ?? [])];
  const people = new Map([...(first.data?.people ?? []), ...(more?.people ?? [])].map(person => [person.id, person]));
  const next = more ? more.next : first.data?.next;

  const loadMore = async () => {
    if (!next) return;
    setPending(true);
    setError("");
    try {
      const page = await boardApi.comments(hub, taskId, next);
      setMore(previous => ({
        items: [...(previous?.items ?? []), ...page.items],
        people: [...(previous?.people ?? []), ...page.people],
        next: page.next
      }));
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setPending(false);
    }
  };
  const post = async () => {
    const text = body.trim();
    if (!text) return setError("Write a comment.");
    setPending(true);
    setError("");
    try {
      await boardApi.comment(hub, taskId, clientId, text);
      setBody("");
      setClientId(crypto.randomUUID());
      setStatus("Comment posted.");
      setMore(undefined);
      await refresh();
    } catch (failure) {
      // The same request id is kept, so posting again stores the comment once.
      setError(errorText(failure));
    } finally {
      setPending(false);
    }
  };
  const remove = async (comment: TaskComment) => {
    setPending(true);
    setError("");
    try {
      await boardApi.removeComment(hub, taskId, comment.id);
      setStatus("Comment removed.");
      setMore(undefined);
      await refresh();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="alloy-task-section alloy-task-comments" aria-labelledby={headingId}>
      <span className="alloy-task-field-label" id={headingId}>
        <ChatCircle size={16} />
        Comments
        {!!items.length && <span className="alloy-count">{items.length}{next ? "+" : ""}</span>}
      </span>
      {first.error && (
        <div className="alloy-error" role="alert">
          <span>{first.error}</span>
          <button type="button" className="alloy-text-action" onClick={() => void refresh()}>
            <ArrowClockwise size={16} /> Retry
          </button>
        </div>
      )}
      {!first.data && !first.error && <Loading label="Loading comments…" />}
      {first.data && !items.length && <p className="alloy-task-empty">No Comments Yet</p>}
      {!!items.length && (
        <ol className="alloy-task-comment-list">
          {items.map(comment => {
            const author = people.get(comment.authorId);
            return (
              <li key={comment.id} className="alloy-task-comment">
                <Avatar person={author} small />
                <div className="alloy-task-comment-body">
                  <p className="alloy-task-comment-meta">
                    <strong>{author?.name || "Former member"}</strong>{" "}
                    <time dateTime={comment.createdAt}>{when(comment.createdAt)}</time>
                  </p>
                  <p className="alloy-task-comment-text">{comment.body}</p>
                </div>
                {comment.canDelete && (
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label={`Remove comment from ${author?.name || "Former member"}`}
                    disabled={pending}
                    onClick={() => void remove(comment)}
                  >
                    <Trash size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {next && (
        <button type="button" className="alloy-secondary" disabled={pending} onClick={() => void loadMore()}>
          Show More Comments
        </button>
      )}
      {first.data?.canComment && (
        <div className="alloy-task-comment-compose">
          <label htmlFor={inputId} className="alloy-task-field-label">
            Add a Comment
          </label>
          <textarea
            id={inputId}
            value={body}
            maxLength={COMMENT_LIMIT}
            rows={3}
            disabled={pending}
            onChange={event => {
              setBody(event.target.value);
              setStatus("");
            }}
          />
          <div className="alloy-task-comment-actions">
            <small className="alloy-task-empty">
              {body.length.toLocaleString()} / {COMMENT_LIMIT.toLocaleString()}
            </small>
            <button type="button" className="alloy-primary" disabled={pending || !body.trim()} onClick={() => void post()}>
              {pending ? "Posting…" : "Post Comment"}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="alloy-task-error" role="alert">
          {error}
        </p>
      )}
      <p className="sr-only" role="status">
        {status}
      </p>
    </section>
  );
}
