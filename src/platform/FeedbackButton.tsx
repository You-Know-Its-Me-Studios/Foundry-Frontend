import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { request } from "../services/api";
import { routePattern } from "../app/activityRoute";
import { InlineLoader } from "../components/loading/Loaders";
import "./feedback.css";

type FeedbackKind = "bug" | "usability" | "feature";

/** Member feedback goes to Foundry's own support queue. No page query or form data is attached. */
export function FeedbackButton() {
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/feedback", "POST", {
        kind,
        title: title.trim(),
        body: body.trim(),
        route: routePattern(location.pathname)
      });
      setOpen(false);
      setTitle("");
      setBody("");
      setSuccess("Thanks. Your feedback was sent to the Foundry team.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Feedback could not be sent. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="feedback-link"
        type="button"
        onClick={() => {
          setError("");
          setSuccess("");
          setOpen(true);
        }}
      >
        Send Feedback
      </button>
      {success && (
        <span className="feedback-success" role="status">
          {success}
        </span>
      )}
      <dialog
        ref={dialog}
        className="feedback-dialog"
        onClose={() => setOpen(false)}
        aria-labelledby="feedback-title"
      >
        <form onSubmit={event => void submit(event)}>
          <h2 id="feedback-title">Send Feedback</h2>
          <p>
            Tell us what happened or what would make Foundry better. Please leave out passwords,
            payment details, and private messages.
          </p>
          <label>
            Type
            <select
              value={kind}
              onChange={event => setKind(event.target.value as FeedbackKind)}
              disabled={busy}
            >
              <option value="bug">Bug report</option>
              <option value="usability">Usability feedback</option>
              <option value="feature">Feature suggestion</option>
            </select>
          </label>
          <label>
            Short title
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              minLength={3}
              maxLength={140}
              required
              disabled={busy}
            />
          </label>
          <label>
            Details
            <textarea
              value={body}
              onChange={event => setBody(event.target.value)}
              minLength={10}
              maxLength={4000}
              rows={6}
              required
              disabled={busy}
            />
          </label>
          {error && (
            <p role="alert" className="feedback-error">
              {error}
            </p>
          )}
          <div className="feedback-dialog-actions">
            <button
              className="button subtle"
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </button>
            <button className="button" type="submit" disabled={busy}>
              {busy ? <InlineLoader label="Sending…" /> : "Send Feedback"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
