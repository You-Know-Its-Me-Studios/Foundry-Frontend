import { useState, type FormEvent } from "react";
import { useApp } from "../app/state";
import { canEscalate, supportApi, type PlayPurchase, type PlayRequest } from "./api";
import { PlayLoader } from "./brand";
import { PlayError, usePlayResource } from "./PlayPages";

const STATES: Record<string, string> = {
  open: "Waiting for the creator",
  answered: "The creator replied",
  escalated: "With Foundry support",
  resolved: "Resolved",
};
export const requestState = (ticket: PlayRequest) => STATES[ticket.state] || ticket.state;
const when = (value?: string) => (value ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

/** A support or refund request's messages, with a reply box. */
export function SupportThread({ ticketId, me }: { ticketId: string; me: string }) {
  const { toast } = useApp();
  const thread = usePlayResource(() => supportApi.messages(ticketId), [ticketId]);
  const [body, setBody] = useState(""), [busy, setBusy] = useState(false);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await supportApi.reply(ticketId, body.trim());
      setBody("");
      thread.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your reply didn't send. Try again.");
    } finally {
      setBusy(false);
    }
  };
  if (thread.loading && !thread.value) return <PlayLoader label="Loading messages…" />;
  if (thread.error || !thread.value) return <PlayError message={thread.error || "Messages couldn't load."} retry={thread.retry} />;
  const messages = [...thread.value.messages].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  return (
    <div className="play-thread">
      <ul className="play-thread-messages">
        {messages.map(message => {
          const mine = (message.senderId || message.authorId) === me;
          return (
            <li key={message.id} className={mine ? "is-mine" : ""}>
              <span className="play-muted">{mine ? "You" : "Them"} · {when(message.createdAt)}</span>
              <p>{message.body}</p>
            </li>
          );
        })}
      </ul>
      <form onSubmit={send} className="play-thread-reply">
        <label className="play-field">
          <span>Reply</span>
          <textarea value={body} onChange={event => setBody(event.target.value)} rows={3} minLength={5} maxLength={10000} required />
        </label>
        <button type="submit" className="play-button" disabled={busy || body.trim().length < 5}>Send reply</button>
      </form>
    </div>
  );
}

/** A player's refund request for a game bought on Play. It goes to the creator, as for any sale on
 * Foundry, and to Foundry support if the creator hasn't answered after seven days. */
export function RefundRequest({ order, onChange }: { order: PlayPurchase; onChange: () => void }) {
  const { toast, data } = useApp();
  const [open, setOpen] = useState(false), [showThread, setShowThread] = useState(false);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const ticket = order.refundRequest;
  const isAppeal = Boolean(ticket && ticket.state === "resolved");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!order.productId) return;
    setBusy(true);
    try {
      await supportApi.requestRefund({
        productId: order.productId,
        orderId: order.id,
        subject: `${isAppeal ? "Refund appeal" : "Refund request"}: ${order.title}`.slice(0, 160),
        text: text.trim(),
        ...(isAppeal ? { appeal: true } : {}),
      });
      toast(isAppeal ? "Your refund appeal was sent to Foundry support." : "Your refund request was sent to the creator.");
      setOpen(false);
      setText("");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your request didn't send. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const escalate = async () => {
    if (!ticket) return;
    setBusy(true);
    try {
      await supportApi.escalate(ticket.id);
      toast("Foundry support will review your request.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };
  if (ticket && ticket.state !== "resolved")
    return (
      <div className="play-request">
        <p>
          <strong>Refund request</strong> · {requestState(ticket)}
        </p>
        <div className="play-actions">
          <button type="button" className="play-link-button" onClick={() => setShowThread(value => !value)} aria-expanded={showThread}>
            {showThread ? "Hide messages" : "Messages"}
          </button>
          {canEscalate(ticket) && (
            <button type="button" className="play-button play-button-lavender" disabled={busy} onClick={escalate}>
              Ask Foundry support
            </button>
          )}
        </div>
        {!canEscalate(ticket) && ticket.state !== "escalated" && (
          <p className="play-muted">If the creator hasn't answered seven days after your last message, you can ask Foundry support to step in.</p>
        )}
        {showThread && <SupportThread ticketId={ticket.id} me={data.session.profileId || ""} />}
      </div>
    );
  if (!open)
    return (
      <div className="play-request">
        {ticket && (
          <p className="play-muted">
            Previous refund request · {requestState(ticket)} ·{" "}
            <button type="button" className="play-link-button" onClick={() => setShowThread(value => !value)} aria-expanded={showThread}>
              {showThread ? "Hide messages" : "Messages"}
            </button>
          </p>
        )}
        {ticket && showThread && <SupportThread ticketId={ticket.id} me={data.session.profileId || ""} />}
        <button type="button" className="play-link-button" onClick={() => setOpen(true)}>
          {isAppeal ? "Appeal refund decision" : "Request a refund"}
        </button>
      </div>
    );
  return (
    <form className="play-request" onSubmit={submit}>
      <p className="play-muted">
        {isAppeal
          ? "Your appeal goes directly to Foundry support for review alongside the original order and prior messages."
          : "Your request goes to the game's creator, under the refund policy shown when you bought it."}
      </p>
      <label className="play-field">
        <span>{isAppeal ? "Why are you appealing this decision?" : "Why are you asking for a refund?"}</span>
        <textarea value={text} onChange={event => setText(event.target.value)} rows={3} minLength={10} maxLength={10000} required />
      </label>
      <div className="play-actions">
        <button type="submit" className="play-button play-button-accent" disabled={busy || text.trim().length < 10}>{isAppeal ? "Submit appeal" : "Send request"}</button>
        <button type="button" className="play-button play-button-lavender" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
