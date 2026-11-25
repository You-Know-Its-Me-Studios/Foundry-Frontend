import { MegaphoneSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { routePattern } from "../app/activityRoute";
import { useTask } from "../app/state";
import { ErrorBox, Modal } from "../components/ui";
import { browserHostname, isAlloyHostname } from "../domain/origins";
import { request } from "../services/api";
import "./feedback.css";

/** The header feedback button in Foundry and Alloy. Feedback is reviewed in the local Admin app.
 * Only the message and the page's route pattern are sent, never query strings or page content. */
export function FeedbackButton({
  className = "icon-button notification-link",
  size = 20,
  label
}: {
  className?: string;
  size?: number;
  /** Visible text beside the icon, as in the phone navigation menu. */
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label ? undefined : "Send Feedback"}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <MegaphoneSimple size={size} aria-hidden={label ? true : undefined} />
        {label}
      </button>
      {open && <FeedbackDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const location = useLocation();
  const task = useTask();
  const [message, setMessage] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  // Modal opens its dialog in its own effect, which runs before this one; autoFocus would run
  // while the dialog is still closed and leave focus on the close button.
  useEffect(() => field.current?.focus(), []);
  const body = message.trim();
  // Alloy's own host serves its pages without the /alloy prefix.
  const path = isAlloyHostname(browserHostname())
    ? `/alloy${location.pathname === "/" ? "" : location.pathname}`
    : location.pathname;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sent = await task.run(
      () => request("/feedback", "POST", { body, route: routePattern(path) }),
      "Thanks. Your feedback was sent."
    );
    if (sent) onClose();
  };
  return (
    <Modal
      title="Send Feedback"
      onClose={onClose}
      dismissible={!task.pending}
      className="feedback-dialog"
      portal
    >
      <form className="feedback-form" onSubmit={event => void submit(event)}>
        <p className="muted">Report a bug, suggest an idea, or share what's working well.</p>
        <textarea
          ref={field}
          aria-label="Feedback"
          value={message}
          onChange={event => setMessage(event.target.value)}
          placeholder="What happened, or what would you like to see?"
          rows={5}
          maxLength={4000}
          required
          disabled={task.pending}
        />
        <div className="feedback-example">
          <p>
            <strong>A helpful report</strong> says what you were doing, what you expected, and what
            happened instead. For example:
          </p>
          <blockquote>
            “I edited the Lead Artist role on my project, then opened the Updates tab. When I came
            back, my edits were gone. I expected them to stay as a draft. It happened twice in
            Chrome.”
          </blockquote>
        </div>
        <p className="feedback-privacy">
          This report includes your message and the page you were on. Please leave out passwords
          and payment details.
        </p>
        <ErrorBox error={task.error} />
        <div className="actions end">
          <button
            type="button"
            className="button subtle"
            onClick={onClose}
            disabled={task.pending}
          >
            Cancel
          </button>
          <button type="submit" className="button" disabled={task.pending || !body}>
            {task.pending ? "Sending…" : "Send"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
