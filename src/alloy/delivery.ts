import { alloyApi, type Message } from "./api";
import { amityApi } from "./Amity";
import type { LiveEvent } from "./live";
import { ServiceError } from "../domain/models";
import { ConversationCache } from "./retained";

export type OutgoingMessage = Readonly<{
  clientId: string;
  conversationId: string;
  senderId: string;
  body: string;
  mediaIds: string[];
  replyToId?: string;
  threadId?: string;
  mentionIds: string[];
  createdAt: string;
  amity: boolean;
  amityMode?: "fast" | "deep";
}>;
export type TimelineMessage = Message & {
  delivery?: "pending" | "failed" | "rejected";
  deliveryError?: string;
  /** A message still being sent that asks Amity AI. */
  amity?: boolean;
};
export const messageIdentity = (message: Message) =>
  `${message.conversationId}:${message.senderId}:${message.submissionId || message.clientId || message.id}`;
export function mergeMessages<T extends Message>(older: T[], newer: T[]): T[] {
  return [
    ...new Map([...older, ...newer].map(message => [messageIdentity(message), message])).values()
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Submitted payloads live for this authenticated app session, never in storage. */
export class MessagingSession {
  readonly positions = new Map<string, import("./useTimelineScroll").TimelinePosition>();
  readonly conversations = new ConversationCache(
    id => this.receive({ seq: 0, type: "conversation.revoked", conversationId: id }),
    id => {
      for (const key of this.positions.keys())
        if (key.startsWith(`${id}:`)) this.positions.delete(key);
    },
    conversationId => this.receive({ seq: 0, type: "conversation.authorized", conversationId })
  );
  private rows: TimelineMessage[] = [];
  private listeners = new Set<() => void>();
  private eventListeners = new Set<(event: LiveEvent) => void>();
  private pending = new Map<
    string,
    {
      payload: OutgoingMessage;
      maximum?: number;
      running: boolean;
      generation: number;
    }
  >();
  private active = true;
  private epoch = 0;
  private revoked = new Set<string>();
  constructor(readonly profileId: string) {}
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.rows;
  onEvent = (fn: (event: LiveEvent) => void) => {
    this.eventListeners.add(fn);
    return () => {
      this.eventListeners.delete(fn);
    };
  };
  private publish() {
    for (const listener of this.listeners) listener();
  }
  receive(event: LiveEvent) {
    if (!this.active) return;
    if (["sources.changed", "access.changed", "access.recheck"].includes(event.type)) {
      this.rows = this.rows.filter(row => row.senderId !== "amity-ai");
      this.publish();
    }
    this.conversations.receive(event);
    if (event.conversation) this.revoked.delete(event.conversation.id);
    if (event.type === "conversation.authorized" && event.conversationId)
      this.revoked.delete(event.conversationId);
    if (event.type === "conversation.revoked") {
      this.revoked.add(event.conversationId!);
      this.rows = this.rows.filter(row => row.conversationId !== event.conversationId);
      for (const [key, item] of this.pending)
        if (item.payload.conversationId === event.conversationId) this.pending.delete(key);
      for (const key of this.positions.keys())
        if (key.startsWith(`${event.conversationId}:`)) this.positions.delete(key);
      this.publish();
    }
    if (event.type === "message.removed") {
      this.rows = this.rows.filter(row => row.id !== event.targetId);
      this.publish();
    }
    if (event.message) this.confirm(event.message);
    for (const listener of this.eventListeners) listener(event);
  }
  confirm(message: Message, fromHttp = false) {
    if (!this.active || this.revoked.has(message.conversationId)) return;
    const key = messageIdentity(message),
      previous = this.rows.find(row => messageIdentity(row) === key);
    // An event may already contain an edit/delete newer than this HTTP ack.
    if (fromHttp && previous && !previous.delivery) return;
    this.rows = mergeMessages(this.rows, [message]);
    if (this.rows.length > 1000)
      this.rows = this.rows.filter(
        row => row.delivery || this.rows.indexOf(row) >= this.rows.length - 1000
      );
    this.pending.delete(key);
    this.publish();
  }
  enqueue(payload: OutgoingMessage) {
    if (!this.active || payload.senderId !== this.profileId) return;
    if (this.revoked.has(payload.conversationId)) return;
    const frozen = Object.freeze({
      ...payload,
      mediaIds: [...payload.mediaIds],
      mentionIds: [...payload.mentionIds]
    });
    Object.freeze(frozen.mediaIds);
    Object.freeze(frozen.mentionIds);
    const message: TimelineMessage = {
      ...frozen,
      id: `pending-${payload.clientId}`,
      delivery: "pending",
      reactions: {}
    };
    this.pending.set(messageIdentity(message), {
      payload: frozen,
      running: false,
      generation: 0
    });
    this.rows = mergeMessages(this.rows, [message]);
    this.publish();
    void this.retry(messageIdentity(message));
  }
  async retry(key: string) {
    const item = this.pending.get(key);
    if (!this.active || !item || item.running) return;
    item.running = true;
    this.rows = this.rows.map(row =>
      messageIdentity(row) === key ? { ...row, delivery: "pending", deliveryError: undefined } : row
    );
    this.publish();
    const { payload, generation } = item,
      epoch = this.epoch;
    const current = () =>
      this.active &&
      this.epoch === epoch &&
      this.pending.get(key) === item &&
      item.generation === generation &&
      !this.revoked.has(payload.conversationId);
    try {
      let message: Message;
      if (payload.amity) {
        if (item.maximum === undefined) {
          const quote = await amityApi.quote(
            payload.conversationId,
            payload.body,
            new AbortController().signal,
            payload.amityMode
          );
          if (!quote.enabled)
            throw new ServiceError(
              "PERMISSION",
              quote.reason || "Amity AI is temporarily unavailable."
            );
          item.maximum = quote.maximumUnits;
        }
        if (!current()) return;
        const result = await amityApi.submit({
          conversationId: payload.conversationId,
          clientId: payload.clientId,
          body: payload.body,
          threadId: payload.threadId,
          maxChargeUnits: item.maximum,
          mode: payload.amityMode
        });
        if (!result.message)
          throw new Error("Delivery could not be confirmed. Retry this message.");
        message = result.message;
      } else {
        message = await alloyApi.send(payload.conversationId, {
          clientId: payload.clientId,
          body: payload.body,
          mediaIds: [...payload.mediaIds],
          replyToId: payload.replyToId,
          threadId: payload.threadId,
          mentionIds: [...payload.mentionIds]
        });
      }
      if (current()) this.confirm(message, true);
    } catch (error) {
      if (!current()) return;
      const rejected =
        error instanceof ServiceError &&
        ["PERMISSION", "VALIDATION", "CONFLICT", "NOT_FOUND", "USAGE_LIMIT"].includes(error.code);
      this.rows = this.rows.map(row =>
        messageIdentity(row) === key
          ? {
              ...row,
              delivery: rejected ? "rejected" : "failed",
              deliveryError:
                error instanceof Error
                  ? error.message
                  : "Connection interrupted. Retry this message."
            }
          : row
      );
      this.publish();
    } finally {
      item.running = false;
    }
  }
  resume() {
    this.active = true;
  }
  dispose() {
    this.conversations.clear();
    this.positions.clear();
    this.epoch++;
    this.active = false;
    this.revoked.clear();
    this.rows = [];
    this.pending.clear();
    this.publish();
  }
}
