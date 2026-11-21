import { ArrowLeft, ArrowUpRight, ChatCircle, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { hasAlloyWorkspace, useAlloyAccess } from "../alloy/access";
import type { Conversation, Message, Person } from "../alloy/api";
import { useApp, usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryTranscript } from "../components/FoundryTranscript";
import { InlineLoader } from "../components/loading/Loaders";
import { Avatar, ErrorBox } from "../components/ui";
import { request } from "../services/api";
import "./messages.css";
import { profilePath } from "../domain/profile-path";

/** Foundry messaging. These are the member's one-to-one Alloy conversations, so a conversation
 * started here continues in Alloy, and the reverse, for anyone with Alloy access. */
type Inbox = { conversations: Conversation[]; next?: string };
type Thread = { conversation: Conversation; messages: Message[]; nextBefore: string | null };
export type MessageTarget = { conversationId: string } | { person: Person } | "inbox";

let target: MessageTarget | null = null;
const listeners = new Set<() => void>();
const publish = (next: MessageTarget | null) => {
  target = next;
  listeners.forEach(listener => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const openMessages = (next: MessageTarget) => publish(next);
const closeMessages = () => publish(null);

let unreadTotal: number | undefined;
const unreadListeners = new Set<() => void>();
const setUnread = (conversations: Conversation[]) => {
  unreadTotal = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
  unreadListeners.forEach(listener => listener());
};
const loadInbox = async () => {
  const inbox = await request<Inbox>("/messages");
  setUnread(inbox.conversations);
  return inbox;
};

/** The header button: opens or closes the inbox and shows the unread count. */
export function MessagesButton() {
  const open = useSyncExternalStore(subscribe, () => target !== null, () => false);
  const unread = useSyncExternalStore(
    listener => {
      unreadListeners.add(listener);
      return () => void unreadListeners.delete(listener);
    },
    () => unreadTotal,
    () => undefined
  );
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void loadInbox().catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return (
    <span className="notification-menu">
      <button
        type="button"
        className="icon-button notification-link"
        aria-label={`Messages${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        onClick={() => (open ? closeMessages() : openMessages("inbox"))}
      >
        <ChatCircle size={20} />
        {!!unread && (
          <span className="notification-count" aria-hidden="true">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    </span>
  );
}

/** Mounted once in Foundry. Opens from the header, a profile, or a `?message=` link. */
export function MessagesHost() {
  const current = useSyncExternalStore(subscribe, () => target, () => null);
  const person = usePerson();
  const [params, setParams] = useSearchParams();
  const linked = params.get("message");
  useEffect(() => {
    if (!linked) return;
    openMessages({ conversationId: linked });
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        next.delete("message");
        return next;
      },
      { replace: true }
    );
  }, [linked, setParams]);
  if (!current || !person) return null;
  return <MessagesDialog initial={current} />;
}

/** A panel docked to the side of the page. The page stays visible and usable behind it. */
function MessagesDialog({ initial }: { initial: MessageTarget }) {
  const [view, setView] = useState<MessageTarget>(initial);
  useEffect(() => setView(initial), [initial]);
  const titleId = useId();
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
    return () => opener.current?.focus?.();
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
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  if (!inbox)
    return error ? (
      <Retry error={error} retry={refresh} />
    ) : (
      <InlineLoader label="Loading messages…" />
    );
  if (!inbox.conversations.length)
    return <p className="muted messages-empty">No messages yet. Open someone’s profile and choose Message.</p>;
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
        {peer ? <Link to={profilePath(peer)}>{peer.name}</Link> : <span />}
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
