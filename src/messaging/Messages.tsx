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

export const loadInbox = () => request<Inbox>("/messages");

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
