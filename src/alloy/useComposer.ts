import { useRef, useState } from "react";

type Composer = { body: string; mediaIds: string[]; replyToId?: string; threadId?: string };

// The conversation owns this state. Only submitted messages enter the delivery outbox.
export function useComposer() {
  const [draft, setDraft] = useState<Composer>({ body: "", mediaIds: [] });
  const latest = useRef(draft);
  function change(update: Partial<Composer>) {
    latest.current = { ...latest.current, ...update };
    setDraft(latest.current);
  }
  function clearIfMatches(body: string, mediaIds: string[]) {
    if (
      latest.current.body === body &&
      JSON.stringify(latest.current.mediaIds) === JSON.stringify(mediaIds)
    )
      change({ body: "", mediaIds: [], replyToId: undefined, threadId: undefined });
  }
  return { draft, change, clearIfMatches, snapshot: () => latest.current };
}
