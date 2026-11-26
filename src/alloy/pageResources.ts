import { resourceReferences, type PageResourceCache } from "../app/resources";
import type { LiveEvent } from "./live";

const protectedPage =
  /^(?:community:|briefing:|briefing-catchup:|board:|board-task:|board-task-comments:|board-options:|room-section:|room-search:|artifact:|artifact-history:|work-request:|amity-requests:|alloy-search:|alloy-activity:|alloy-directory:|alloy-people:|alloy-person:|alloy-invite:|media-url:)/;
export function reconcilePageResources(cache: PageResourceCache, event: LiveEvent) {
  if (event.type === "amity.changed") void cache.invalidate(key => key === "amity-usage");
  if (event.type === "connection.reconcile") {
    cache.refreshActive();
    return;
  }
  // Only the server may identify append-only iteration/observation or descriptive
  // Hub changes. Durable domain events refresh working data without unmounting
  // an active editor; derived Amity answers still require source revalidation.
  if (event.type === "sources.changed" && event.contentOnly === true) {
    void cache.invalidate(key => /^amity-requests:/.test(key), true);
    void cache.invalidate(key => protectedPage.test(key) && !/^amity-requests:/.test(key));
    return;
  }
  const hub = event.communityId || event.conversation?.communityId;
  const ids = new Set(
    [hub, event.conversationId, event.targetId].filter((id): id is string => !!id)
  );
  const access =
    /^(?:access|membership)\./.test(event.type) ||
    /\.revoked$/.test(event.type) ||
    event.type === "sources.changed";
  const changed =
    access ||
    event.type === "reset" ||
    /^(?:message|artifact|annotation|request|pin|task|community|conversation|amity)\./.test(
      event.type
    );
  if (!changed) return;
  const revoked = /\.revoked$/.test(event.type);
  void cache.invalidate(
    (key, data, entry) => {
      if (!protectedPage.test(key)) return false;
      if (access && (/^alloy-(?:directory|people|person):/.test(key) || !entry.snapshot().loaded))
        return true;
      if ((event.type === "reset" && !ids.size) || (access && !ids.size)) return true;
      if (/^(?:alloy-search:|alloy-activity:)/.test(key)) return true;
      if (hub && (entry.scopes.has(`hub:${hub}`) || key.split(":")[1] === hub)) return true;
      if (event.conversationId && entry.scopes.has(`room:${event.conversationId}`)) return true;
      return [...ids].some(id => key.split(":").includes(id)) || resourceReferences(data, ids);
    },
    access,
    !revoked,
    revoked ? new Error("Your access to this content has changed.") : undefined
  );
}
