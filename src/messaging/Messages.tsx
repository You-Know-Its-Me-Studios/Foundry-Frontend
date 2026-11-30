import { ChatCircle } from "@/components/icons";
import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import type { Conversation, Message, Person } from "../alloy/api";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import "./messages.css";

/** Foundry messaging. These are the member's one-to-one Alloy conversations, so a conversation
 * started here continues in Alloy, and the reverse, for anyone with Alloy access. */
export type Inbox = { conversations: Conversation[]; next?: string };
export type Thread = { conversation: Conversation; messages: Message[]; nextBefore: string | null };
export type MessageTarget = { conversationId: string } | { person: Person } | "inbox";

const DOCK_OPEN_EVENT = "foundry:dock-open";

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
if (typeof window !== "undefined") {
  window.addEventListener(DOCK_OPEN_EVENT, event => {
    const detail = (event as CustomEvent<string>).detail;
    if (detail !== "messages" && target !== null) publish(null);
  });
}
export const openMessages = (next: MessageTarget) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DOCK_OPEN_EVENT, { detail: "messages" }));
  }
  publish(next);
};
export const closeMessages = () => publish(null);

let unreadTotal: number | undefined;
const unreadListeners = new Set<() => void>();
const setUnread = (conversations: Conversation[]) => {
  unreadTotal = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
  unreadListeners.forEach(listener => listener());
};
export const loadInbox = async () => {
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
    let last = 0;
    const refresh = (event?: Event) => {
      if (document.visibilityState !== "visible") return;
      // Returning to the tab rechecks at most every 20 seconds.
      if (event?.type === "focus" && Date.now() - last < 20_000) return;
      last = Date.now();
      void loadInbox().catch(() => undefined);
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
  return (
    <Suspense fallback={null}>
      <MessagesDialog initial={current} />
    </Suspense>
  );
}

// The panel and its views load the first time messages open.
const MessagesDialog = lazy(() => import("./MessagesDialog").then(module => ({ default: module.MessagesDialog })));
