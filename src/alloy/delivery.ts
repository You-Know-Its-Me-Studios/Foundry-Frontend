export type OutgoingMessage = {
  clientId: string;
  body: string;
  mediaIds: string[];
  replyToId?: string;
  threadId?: string;
  mentionIds: string[];
  createdAt: string;
  status: "pending" | "failed";
  error?: string;
  fluxMaxChargeUnits?: number;
};
export function outboxKey(profileId: string, conversationId: string) {
  return `foundry:alloy:outbox:${profileId}:${conversationId}`;
}
export function readOutbox(
  storage: Pick<Storage, "getItem">,
  key: string,
): OutgoingMessage[] {
  const value = storage.getItem(key);
  if (!value) return [];
  try {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (item): item is OutgoingMessage =>
          !!item &&
          typeof item === "object" &&
          typeof item.clientId === "string" &&
          typeof item.body === "string" &&
          Array.isArray(item.mediaIds),
      )
      .map((item) => ({
        ...item,
        status: "failed",
        error: "Delivery was interrupted. Retry to confirm this message.",
      }));
  } catch {
    return [];
  }
}
export function reconcileOutbox(
  outbox: OutgoingMessage[],
  messages: { clientId?: string }[],
) {
  const sent = new Set(messages.map((m) => m.clientId).filter(Boolean));
  return outbox.filter((message) => !sent.has(message.clientId));
}
export function mergeMessages<T extends { id: string; createdAt: string }>(
  older: T[],
  newer: T[],
) {
  return [
    ...new Map(
      [...older, ...newer].map((message) => [message.id, message]),
    ).values(),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
