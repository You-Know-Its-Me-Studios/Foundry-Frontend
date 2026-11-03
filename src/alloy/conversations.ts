import type { Conversation } from "./api";

export function isDirectConversation(conversation: Conversation) {
  return (conversation.kind === "dm" || conversation.kind === "group") &&
    !conversation.communityId && !conversation.projectId && !conversation.supportTicketId;
}
export function directConversations(conversations: Conversation[]) {
  return conversations.filter(isDirectConversation).sort((a, b) =>
    (b.updatedAt || "").localeCompare(a.updatedAt || "") || a.id.localeCompare(b.id));
}

/** Opening a person never sends a message or creates a group. */
export function personMessageDestination(personId: string, actorId: string, conversations: Conversation[]) {
  const existing = conversations.find(conversation => conversation.kind === "dm" && !conversation.service &&
    !conversation.communityId && !conversation.projectId && !conversation.supportTicketId &&
    conversation.participantIds.length === 2 && conversation.participantIds.includes(actorId) && conversation.participantIds.includes(personId));
  return existing ? `/alloy/messages/${encodeURIComponent(existing.id)}` : `/alloy/messages/new?to=${encodeURIComponent(personId)}`;
}
