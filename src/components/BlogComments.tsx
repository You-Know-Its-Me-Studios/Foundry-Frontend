import { useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { Avatar } from "./ui/cards";
import { ErrorBox } from "./ui/errors";
import { InlineLoader } from "./loading/Loaders";
import { useExpansion } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { authenticationPath } from "../domain/application";
import { blogDate } from "../domain/blog";
import { blogService, type BlogComment } from "../services/blog";

const LIMIT = 2000;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
type Pending = { id: string; kind: "reply" | "edit" | "report" | "remove" } | null;

/** A post's comments: signed-in members comment and reply one level deep, edit and delete their
 * own, and report others. The post's author and administrators can remove any comment. */
export function BlogComments({ slug }: { slug: string }) {
  const person = usePerson(),
    location = useLocation(),
    task = useTask();
  const comments = useExpansion(`blog-comments:${slug}`, () => blogService.comments(slug));
  const [text, setText] = useState(""),
    [pending, setPending] = useState<Pending>(null),
    [draft, setDraft] = useState("");
  const view = comments.data;
  const open = (id: string, kind: NonNullable<Pending>["kind"], initial = "") => {
    setPending({ id, kind });
    setDraft(initial);
  };
  const done = async () => {
    setPending(null);
    setDraft("");
    await comments.refresh();
  };
  const post = (event: FormEvent) => {
    event.preventDefault();
    void task.run(async () => {
      await blogService.create(slug, text.trim());
      setText("");
      await comments.refresh();
    }, "Comment posted.");
  };
  const submitPending = (event: FormEvent) => {
    event.preventDefault();
    if (!pending) return;
    const value = draft.trim();
    void task.run(
      async () => {
        if (pending.kind === "reply") await blogService.create(slug, value, pending.id);
        else if (pending.kind === "edit") await blogService.edit(pending.id, value);
        else if (pending.kind === "report") await blogService.report(pending.id, value);
        else await blogService.remove(pending.id, value);
        await done();
      },
      pending.kind === "reply" ? "Reply posted." : pending.kind === "edit" ? "Comment updated." : pending.kind === "report" ? "Report sent to Foundry moderators." : "Comment removed."
    );
  };
  const deleteOwn = (id: string) =>
    void task.run(async () => {
      await blogService.delete(id);
      await comments.refresh();
    }, "Comment deleted.");
  const signIn = authenticationPath("/sign-in", "foundry", `${location.pathname}#comments`);

  const pendingForm = (comment: BlogComment) => {
    if (pending?.id !== comment.id) return null;
    const labels = {
      reply: ["Your reply", "Post Reply", LIMIT],
      edit: ["Edit your comment", "Save", LIMIT],
      report: ["What's wrong with this comment?", "Send Report", 1000],
      remove: ["Why is it being removed?", "Remove Comment", 500]
    } as const;
    const [label, action, max] = labels[pending.kind];
    const min = pending.kind === "report" || pending.kind === "remove" ? 10 : 1;
    return (
      <form className="blog-comment-form" onSubmit={submitPending}>
        <label>
          <span>{label}</span>
          <textarea value={draft} onChange={event => setDraft(event.target.value)} maxLength={max} rows={pending.kind === "reply" || pending.kind === "edit" ? 4 : 2} required autoFocus />
        </label>
        {min > 1 && <small className="muted">At least {min} characters.</small>}
        <div className="blog-comment-actions">
          <button type="submit" className={`button${pending.kind === "remove" ? " danger" : ""}`} disabled={task.pending || draft.trim().length < min}>
            {action}
          </button>
          <button type="button" className="button subtle" onClick={() => setPending(null)} disabled={task.pending}>
            Cancel
          </button>
        </div>
      </form>
    );
  };

  const item = (comment: BlogComment, reply: boolean) => {
    const visible = comment.state === "published";
    const actions = view && visible && person && pending?.id !== comment.id && (
      <div className="blog-comment-actions">
        {!reply && (
          <button type="button" className="text-link" onClick={() => open(comment.id, "reply")}>
            Reply
          </button>
        )}
        {comment.mine && (
          <>
            <button type="button" className="text-link" onClick={() => open(comment.id, "edit", comment.text)}>
              Edit
            </button>
            <button type="button" className="text-link" onClick={() => deleteOwn(comment.id)} disabled={task.pending}>
              Delete
            </button>
          </>
        )}
        {!comment.mine && view.viewer.canModerate && (
          <button type="button" className="text-link" onClick={() => open(comment.id, "remove")}>
            Remove
          </button>
        )}
        {!comment.mine && (
          <button type="button" className="text-link" onClick={() => open(comment.id, "report")}>
            Report
          </button>
        )}
      </div>
    );
    return (
      <li key={comment.id} id={`comment-${comment.id}`} className={`blog-comment${reply ? " is-reply" : ""}`}>
        {visible && comment.author ? (
          <div className="blog-comment-head">
            <Link className="blog-author" to={comment.author.path}>
              <Avatar person={comment.author} size="small" />
              <strong>{comment.author.name}</strong>
            </Link>
            <time dateTime={comment.createdAt}>{blogDate(comment.createdAt)}</time>
            {comment.editedAt && <span className="muted">Edited</span>}
          </div>
        ) : null}
        {visible ? (
          <p className="blog-comment-text">{comment.text}</p>
        ) : (
          <p className="blog-comment-text muted">{comment.state === "removed" ? "This comment was removed." : comment.state === "unavailable" ? "This comment isn't available." : "This comment was deleted."}</p>
        )}
        {actions}
        {pendingForm(comment)}
        {!reply && comment.replies.length > 0 && <ol className="blog-replies">{comment.replies.map(child => item(child, true))}</ol>}
      </li>
    );
  };

  return (
    <section className="blog-comments" id="comments" aria-labelledby="blog-comments-title">
      <h2 id="blog-comments-title">{view ? `Comments (${view.count})` : "Comments"}</h2>
      {!view ? (
        comments.error ? <ErrorBox error={comments.error} /> : <InlineLoader label="Loading comments" />
      ) : (
        <>
          {person ? (
            <form className="blog-comment-form" onSubmit={post}>
              <label>
                <span className="sr-only">Your comment</span>
                <textarea value={text} onChange={event => setText(event.target.value)} maxLength={LIMIT} rows={4} placeholder="Add to the discussion" required />
              </label>
              <div className="blog-comment-actions">
                <button type="submit" className="button" disabled={task.pending || !text.trim()}>
                  Post Comment
                </button>
                <small className="muted">{LIMIT - text.length} characters left</small>
              </div>
            </form>
          ) : (
            <p>
              <Link className="text-link" to={signIn}>
                Sign in
              </Link>{" "}
              to comment.
            </p>
          )}
          <ErrorBox error={task.error} />
          {view.comments.length ? (
            <ol className="blog-comment-list">{view.comments.map(comment => item(comment, false))}</ol>
          ) : (
            <p className="muted">No comments yet. {person ? "Start the discussion." : ""}</p>
          )}
          {view.count > 0 && <p className="sr-only">{plural(view.count, "comment")}</p>}
        </>
      )}
    </section>
  );
}
