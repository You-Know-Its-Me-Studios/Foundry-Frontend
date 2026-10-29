import type { Conversation } from "./api";

export function isDirectConversation(conversation: Conversation) {
  return (conversation.kind === "dm" || conversation.kind === "group") &&
    !conversation.communityId && !conversation.projectId && !conversation.supportTicketId;
}
export function directConversations(conversations: Conversation[]) {
  return conversations.filter(isDirectConversation).sort((a, b) =>
    (b.updatedAt || "").localeCompare(a.updatedAt || "") || a.id.localeCompare(b.id));
}
