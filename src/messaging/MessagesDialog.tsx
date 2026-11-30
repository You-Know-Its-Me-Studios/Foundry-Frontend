import { ArrowLeft, ArrowUpRight, X } from "@/components/icons";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { hasAlloyWorkspace, useAlloyAccess } from "../alloy/access";
import type { Message, Person } from "../alloy/api";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryTranscript } from "../components/FoundryTranscript";
import { InlineLoader } from "../components/loading/Loaders";
import { Avatar, ErrorBox } from "../components/ui";
import { request } from "../services/api";
import "./messages.css";
import { profilePath } from "../domain/profile-path";
import { closeMessages, loadInbox, type Inbox, type MessageTarget, type Thread } from "./Messages";

/** A panel docked to the side of the page. The page stays visible and usable behind it. */
export function MessagesDialog({ initial }: { initial: MessageTarget }) {
  const [view, setView] = useState<MessageTarget>(initial);
  useEffect(() => setView(initial), [initial]);
  const titleId = useId();
  const alloy = hasAlloyWorkspace(useAlloyAccess().data);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
    return () => opener.current?.focus?.();
  }, []);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia?.("(max-width: 719px)").matches) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  return createPortal(
    <section
      className="messages-dock ink"
      data-application="foundry"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closeMessages();
        }
      }}
    >
      <header className="messages-dock-head">
        <h2 id={titleId}>Messages</h2>
        {/* These are the member's Alloy direct messages, so they continue in Alloy. */}
        {alloy && (
          <Link
            className="text-link small messages-in-alloy"
            to="/alloy/messages"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in Alloy <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        )}
        <button type="button" className="icon-button" aria-label="Close messages" onClick={closeMessages}>
          <X size={20} />
        </button>
      </header>
      {view === "inbox" ? (
        <InboxView onOpen={conversationId => setView({ conversationId })} />
      ) : (
        <ThreadView target={view} onBack={() => setView("inbox")} onStarted={conversationId => setView({ conversationId })} />
      )}
    </section>,
    document.body
  );
}

function InboxView({ onOpen }: { onOpen: (id: string) => void }) {
  const [inbox, setInbox] = useState<Inbox>();
  const [error, setError] = useState<unknown>();
  const refresh = useCallback(
    () =>
      loadInbox().then(
        value => {
          setInbox(value);
          setError(undefined);
        },
        setError
      ),
    []
  );
  useEffect(() => {
    void refresh();
    // A hidden tab does not poll; the next tick after it is shown again refreshes.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  if (!inbox)
    return error ? (
      <Retry error={error} retry={refresh} />
    ) : (
      <InlineLoader label="Loading messages…" />
    );
  if (!inbox.conversations.length)
    return (
      <div className="messages-empty">
        <p className="muted">No messages yet. Open someone’s profile and choose Message.</p>
        {/* Open in Alloy is already in the popover header. */}
        <div className="actions messages-empty-actions">
          <Link
            className="button subtle"
            to="/people"
            onClick={() => {
              if (window.matchMedia?.("(max-width: 719px)").matches) closeMessages();
            }}
          >
            Browse People
          </Link>
        </div>
      </div>
    );
  return (
    <ul className="messages-inbox">
      {inbox.conversations.map(c => (
        <li key={c.id}>
          <button type="button" className={c.unread ? "is-unread" : undefined} onClick={() => onOpen(c.id)}>
            <Avatar person={c.peer || { name: c.subject }} size="small" />
            <span className="messages-inbox-text">
              <strong>{c.peer?.name || c.subject}</strong>
              <span>
                {c.requestState === "pending" && c.requestBy !== c.peer?.id ? "Request sent" : null}
                {c.requestState === "pending" && c.requestBy === c.peer?.id ? "Message request" : null}
                {c.requestState !== "pending" ? c.lastMessage || "" : null}
              </span>
            </span>
            {!!c.unread && <span className="notification-count messages-unread">{c.unread}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ThreadView({
  target,
  onBack,
  onStarted
}: {
  target: { conversationId: string } | { person: Person };
  onBack: () => void;
  onStarted: (id: string) => void;
}) {
  const { data } = useApp();
  const access = useAlloyAccess();
  const [conversationId, setConversationId] = useState("conversationId" in target ? target.conversationId : "");
  const [thread, setThread] = useState<Thread>();
  const [earlier, setEarlier] = useState<{ messages: Message[]; nextBefore: string | null }>();
  const [error, setError] = useState<unknown>();
  const [resolving, setResolving] = useState(!conversationId);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<unknown>();
  const client = useRef(crypto.randomUUID());
  const composer = useRef<HTMLTextAreaElement>(null);
  const markedRead = useRef("");
  const peer = thread?.conversation.peer || ("person" in target ? target.person : undefined);

  // Opening someone from a profile continues an existing conversation with them.
  useEffect(() => {
    if (!("person" in target)) return;
    let cancelled = false;
    setResolving(true);
    loadInbox().then(
      inbox => {
        if (cancelled) return;
        const existing = inbox.conversations.find(c => c.peer?.id === target.person.id);
        if (existing) setConversationId(existing.id);
        setResolving(false);
      },
      reason => {
        if (cancelled) return;
        setError(reason);
        setResolving(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [target]);

  const load = useCallback(async () => {
    if (!conversationId) return;
    try {
      const next = await request<Thread>(`/messages/${encodeURIComponent(conversationId)}`);
      setThread(next);
      setError(undefined);
      const latest = next.messages[next.messages.length - 1];
      if (next.conversation.unread && latest && markedRead.current !== latest.id) {
        markedRead.current = latest.id;
        await request(`/messages/${encodeURIComponent(conversationId)}/actions`, "POST", { action: "read" });
        void loadInbox().catch(() => undefined);
      }
    } catch (reason) {
      setError(reason);
    }
  }, [conversationId]);
  useEffect(() => {
    if (!conversationId) return;
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [conversationId, load]);

  const respond = async (action: "accept" | "decline") => {
    try {
      await request(`/messages/${encodeURIComponent(conversationId)}/actions`, "POST", { action });
      if (action === "decline") onBack();
      else await load();
    } catch (reason) {
      setSendError(reason);
    }
  };
  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(undefined);
    try {
      if (conversationId) {
        await request(`/messages/${encodeURIComponent(conversationId)}/messages`, "POST", {
          clientId: client.current,
          body: text
        });
        client.current = crypto.randomUUID();
        setBody("");
        await load();
      } else if (peer) {
        const started = await request<{ id: string }>("/messages", "POST", {
          recipientId: peer.id,
          body: text,
          clientId: client.current
        });
        client.current = crypto.randomUUID();
        setBody("");
        setConversationId(started.id);
        onStarted(started.id);
      }
      void loadInbox().catch(() => undefined);
    } catch (reason) {
      setSendError(reason);
    } finally {
      setSending(false);
      requestAnimationFrame(() => composer.current?.focus());
    }
  };

  const incomingRequest =
    thread?.conversation.requestState === "pending" && thread.conversation.requestBy !== data.session.profileId;
  const messages = [...(earlier?.messages || []), ...(thread?.messages || [])];
  const nextBefore = earlier ? earlier.nextBefore : thread?.nextBefore;
  return (
    <div className="messages-thread">
      <div className="messages-thread-head">
        <button type="button" className="icon-button" aria-label="All messages" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        {peer && <Avatar person={peer} size="small" />}
        {peer ? (
          <Link
            to={profilePath(peer)}
            onClick={() => {
              if (window.matchMedia?.("(max-width: 719px)").matches) closeMessages();
            }}
          >
            {peer.name}
          </Link>
        ) : (
          <span />
        )}
        {conversationId && hasAlloyWorkspace(access.data) && (
          <Link
            className="text-link small messages-in-alloy"
            to={`/alloy/messages/${encodeURIComponent(conversationId)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in Alloy <ArrowUpRight size={14} />
          </Link>
        )}
        <button
          type="button"
          className="icon-button messages-mobile-close"
          aria-label="Close messages"
          onClick={closeMessages}
        >
          <X size={20} />
        </button>
      </div>
      {resolving || (conversationId && !thread && !error) ? (
        <InlineLoader label="Loading conversation…" />
      ) : error && !thread ? (
        <Retry error={error} retry={conversationId ? load : () => setError(undefined)} />
      ) : (
        <div className="messages-transcript">
          {nextBefore && (
            <button
              type="button"
              className="text-link small"
              onClick={() =>
                void request<{ messages: Message[]; nextBefore: string | null }>(
                  `/messages/${encodeURIComponent(conversationId)}?before=${encodeURIComponent(nextBefore)}`
                ).then(
                  page => setEarlier({ messages: [...page.messages, ...(earlier?.messages || [])], nextBefore: page.nextBefore }),
                  setError
                )
              }
            >
              Earlier messages
            </button>
          )}
          {messages.length ? (
            <FoundryTranscript messages={messages} participant={peer?.name} />
          ) : (
            <p className="muted messages-empty">Say hello to {peer?.name || "them"}.</p>
          )}
        </div>
      )}
      {incomingRequest ? (
        <div className="messages-request">
          <p>{peer?.name || "This member"} wants to message you.</p>
          <div className="actions">
            <button type="button" className="button" onClick={() => void respond("accept")}>
              Accept
            </button>
            <button type="button" className="button subtle" onClick={() => void respond("decline")}>
              Decline
            </button>
          </div>
        </div>
      ) : (
        !resolving &&
        !(error && !thread) && (
          <form className="messages-composer" onSubmit={event => void send(event)}>
            <textarea
              ref={composer}
              aria-label={`Message ${peer?.name || ""}`.trim()}
              placeholder={`Message ${peer?.name || ""}`.trim()}
              maxLength={10000}
              rows={2}
              value={body}
              autoFocus
              onChange={event => setBody(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <button className="button" disabled={sending || !body.trim()}>
              Send
            </button>
          </form>
        )
      )}
      <ErrorBox error={sendError as Error | undefined} />
    </div>
  );
}

function Retry({ error, retry }: { error: unknown; retry: () => unknown }) {
  return (
    <div className="messages-empty">
      <ErrorBox error={error as Error} />
      <button type="button" className="button subtle" onClick={() => void retry()}>
        Retry
      </button>
    </div>
  );
}
