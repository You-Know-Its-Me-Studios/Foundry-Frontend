import { alloyPath, ALLOY_ORIGIN } from "../domain/origins";
import type { Conversation } from "./api";

const origin = typeof window === "undefined" ? "https://joinfoundry.xyz" : window.location.origin;
export function conversationPath(conversationId: string) {
  return alloyPath(`/alloy/messages/${encodeURIComponent(conversationId)}`);
}

/** Return context is constrained by the already-authorized item's ownership. */
export function workbenchReturn(conversation: Conversation, candidate?: string | null) {
  const fallback = conversationPath(conversation.id);
  if (!candidate) return fallback;
  try {
    const url = new URL(candidate, origin);
    if (
      ![origin, ALLOY_ORIGIN, "https://joinfoundry.xyz"].includes(url.origin) ||
      url.username ||
      url.password
    )
      return fallback;
    url.pathname = alloyPath(url.pathname);
    if (url.pathname === fallback) {
      for (const key of [...url.searchParams.keys()])
        if (!["message", "thread", "panel", "request"].includes(key)) url.searchParams.delete(key);
      const panel = url.searchParams.get("panel");
      if (panel !== null && !["pins", "members", "request"].includes(panel))
        url.searchParams.delete("panel");
      if (url.searchParams.get("panel") !== "request") url.searchParams.delete("request");
      else {
        const request = url.searchParams.get("request");
        if (!request || request.length > 200) {
          url.searchParams.delete("panel");
          url.searchParams.delete("request");
        }
      }
      return url.pathname + url.search + url.hash;
    }
    if (
      conversation.kind === "room" &&
      conversation.communityId &&
      url.pathname ===
        alloyPath(`/alloy/communities/${encodeURIComponent(conversation.communityId)}`) &&
      (!url.search || url.searchParams.get("view") === "work")
    ) {
      for (const key of [...url.searchParams.keys()])
        if (!["view", "q", "roomId"].includes(key)) url.searchParams.delete(key);
      if (
        (url.searchParams.get("q") || "").length > 200 ||
        (url.searchParams.get("roomId") || "").length > 200
      )
        return fallback;
      return url.pathname + url.search;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function contributionPath(conversationId: string, artifactId: string, returnTo?: string) {
  const query = new URLSearchParams({ artifact: artifactId });
  if (returnTo) query.set("returnTo", returnTo);
  return `${conversationPath(conversationId)}?${query}`;
}
