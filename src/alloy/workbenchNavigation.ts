import type { Conversation } from "./api";

const origin = "https://joinfoundry.xyz";
export function conversationPath(conversationId: string) {
  return `/alloy/messages/${encodeURIComponent(conversationId)}`;
}

/** Return context is constrained by the already-authorized item's ownership. */
export function workbenchReturn(conversation: Conversation, candidate?: string | null) {
  const fallback = conversationPath(conversation.id);
  if (!candidate) return fallback;
  try {
    const url = new URL(candidate, origin);
    if (url.origin !== origin || url.username || url.password) return fallback;
    if (url.pathname === fallback) {
      for (const key of [...url.searchParams.keys()]) if (!["message", "thread", "panel"].includes(key)) url.searchParams.delete(key);
      if (url.searchParams.has("panel") && !["pins", "members"].includes(url.searchParams.get("panel")!)) url.searchParams.delete("panel");
      return url.pathname + url.search + url.hash;
    }
    if (conversation.kind === "room" && conversation.communityId && url.pathname === `/alloy/communities/${encodeURIComponent(conversation.communityId)}` && (!url.search || url.search === "?view=work")) {
      return url.pathname + url.search;
    }
  } catch { return fallback; }
  return fallback;
}

export function contributionPath(conversationId: string, artifactId: string, returnTo?: string) {
  const query = new URLSearchParams({ artifact: artifactId });
  if (returnTo) query.set("returnTo", returnTo);
  return `${conversationPath(conversationId)}?${query}`;
}
