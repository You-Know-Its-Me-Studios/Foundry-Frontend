import type { Conversation } from "./api";

export function isDirectConversation(
  conversation: Pick<Conversation, "kind" | "communityId" | "projectId" | "supportTicketId" | "service">
) {
  return (
    conversation.service !== "amity" &&
    (conversation.kind === "dm" || conversation.kind === "group") &&
    [conversation.communityId, conversation.projectId, conversation.supportTicketId].every(
      context => context == null || context === ""
    )
  );
}
export function directConversations(conversations: Conversation[]) {
  return conversations
    .filter(isDirectConversation)
    .sort(
      (a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "") || a.id.localeCompare(b.id)
    );
}

/** Contextual conversations remain usable when selected or already loaded, but
 * never consume the bounded population of recent Direct Messages. */
export function applyNavigationConversation(
  conversations: Conversation[],
  conversation: Conversation,
  selectedId?: string
) {
  if (
    !isDirectConversation(conversation) &&
    conversation.id !== selectedId &&
    !conversations.some(row => row.id === conversation.id)
  )
    return conversations;
  const existingIndex = conversations.findIndex(row => row.id === conversation.id);
  const rows =
    existingIndex >= 0
      ? conversations.map((row, index) => (index === existingIndex ? conversation : row))
      : [...conversations, conversation];
  const contextual = rows.filter(row => !isDirectConversation(row));
  const maximum = Math.max(50, conversations.filter(isDirectConversation).length);
  return [...contextual, ...directConversations(rows).slice(0, maximum)];
}

/** Opening a person never sends a message or creates a group. */
export function personMessageDestination(
  personId: string,
  actorId: string,
  conversations: Conversation[]
) {
  const existing = conversations.find(
    conversation =>
      conversation.kind === "dm" &&
      !conversation.service &&
      isDirectConversation(conversation) &&
      conversation.participantIds.length === 2 &&
      conversation.participantIds.includes(actorId) &&
      conversation.participantIds.includes(personId)
  );
  return existing
    ? `/alloy/messages/${encodeURIComponent(existing.id)}`
    : `/alloy/messages/new?to=${encodeURIComponent(personId)}`;
}
