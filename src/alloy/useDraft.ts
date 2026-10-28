import { useCallback, useEffect, useRef, useState } from "react";
import { alloyApi, type Draft } from "./api";
import { draftKey, readDraft } from "./drafts";
import { errorText } from "./state";
const blank: Draft = { body: "", mediaIds: [], revision: 0 };
const conflictText =
  "This draft changed on another device or tab. Your text is preserved. Choose which draft to keep.";
export function useDraft(profileId: string, conversationId: string) {
  const key = draftKey(profileId, conversationId),
    [draft, setDraft] = useState<Draft>(blank),
    [error, setError] = useState(""),
    [status, setStatus] = useState("Loading draft…");
  const latest = useRef<Draft>(blank),
    dirty = useRef(false),
    ready = useRef(false),
    saving = useRef(false),
    conflict = useRef(false),
    queued = useRef(false),
    generation = useRef(0);
  const install = (next: Draft) => {
    latest.current = next;
    setDraft(next);
  };
  const saveLocal = useCallback(
    (next: Draft, unsynced: boolean) => {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ ...next, updatedAt: Date.now(), unsynced }),
        );
      } catch {
        setError(
          "Your browser could not save this draft locally. Keep this tab open until it is synced.",
        );
      }
    },
    [key],
  );
  const sync = useCallback(async () => {
    if (!ready.current || !dirty.current || conflict.current) return;
    if (saving.current) {
      queued.current = true;
      return;
    }
    saving.current = true;
    const epoch = generation.current;
    const sent = latest.current;
    setStatus("Saving draft…");
    try {
      const result = await alloyApi.saveDraft(conversationId, sent);
      if (generation.current !== epoch) return;
      const changed =
        latest.current.body !== sent.body ||
        JSON.stringify(latest.current.mediaIds) !==
          JSON.stringify(sent.mediaIds);
      const next = { ...latest.current, revision: result.revision };
      install(next);
      dirty.current = changed;
      saveLocal(next, changed);
      setError("");
      setStatus(changed ? "Saving draft…" : "Draft synced");
    } catch (e) {
      if (generation.current === epoch) {
        setError(errorText(e));
        setStatus("Draft saved on this device");
        if (e && typeof e === "object" && "code" in e && e.code === "CONFLICT")
          conflict.current = true;
      }
    } finally {
      saving.current = false;
      if (queued.current && generation.current === epoch) {
        queued.current = false;
        void sync();
      }
    }
  }, [conversationId, saveLocal]);
  useEffect(() => {
    const epoch = ++generation.current;
    ready.current = false;
    dirty.current = false;
    conflict.current = false;
    install(blank);
    setError("");
    let local: ReturnType<typeof readDraft>;
    try {
      local = readDraft(localStorage, key);
    } catch {
      setError("This browser could not restore its saved draft.");
    }
    if (local) {
      install(local);
      dirty.current = !!local.unsynced;
    }
    const refresh = async () => {
      try {
        const server = await alloyApi.draft(conversationId);
        if (generation.current !== epoch) return;
        if (dirty.current) {
          if (server.revision > latest.current.revision) {
            conflict.current = true;
            setError(conflictText);
          }
        } else if (!saving.current) {
          install(server);
          saveLocal(server, false);
        }
        ready.current = true;
        if (dirty.current && !conflict.current) void sync();
        setStatus(
          dirty.current
            ? "Draft saved on this device"
            : server.body
              ? "Draft synced"
              : "",
        );
      } catch (e) {
        if (generation.current === epoch) {
          ready.current = true;
          setError(errorText(e));
          setStatus(
            dirty.current
              ? "Draft saved on this device"
              : "Draft sync unavailable",
          );
        }
      }
    };
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || saving.current) return;
      if (dirty.current) void sync();
      else void refresh();
    }, 12000);
    const storage = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return;
      const next = readDraft({ getItem: () => event.newValue }, key);
      if (!next) return;
      if (
        dirty.current &&
        (latest.current.body !== next.body ||
          JSON.stringify(latest.current.mediaIds) !==
            JSON.stringify(next.mediaIds))
      ) {
        conflict.current = true;
        setError(conflictText);
        return;
      }
      install(next);
      dirty.current = !!next.unsynced;
      setStatus(
        next.unsynced ? "Draft updated in another tab" : "Draft synced",
      );
    };
    window.addEventListener("storage", storage);
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener("storage", storage);
    };
  }, [conversationId, key, saveLocal, sync]);
  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => void sync(), 900);
    return () => clearTimeout(timer);
  }, [draft.body, draft.mediaIds, draft.replyToId, draft.threadId, sync]);
  function change(update: Partial<Draft>) {
    const next = { ...latest.current, ...update };
    dirty.current = true;
    install(next);
    saveLocal(next, true);
    setStatus("Draft saved on this device");
  }
  async function resolve(keepLocal: boolean) {
    try {
      const server = await alloyApi.draft(conversationId);
      conflict.current = false;
      if (keepLocal) {
        install({ ...latest.current, revision: server.revision });
        dirty.current = true;
        ready.current = true;
        await sync();
      } else {
        install(server);
        dirty.current = false;
        saveLocal(server, false);
        setError("");
        setStatus("Synced draft restored");
      }
    } catch (e) {
      setError(errorText(e));
    }
  }
  function clearIfMatches(body: string, mediaIds: string[]) {
    if (
      latest.current.body === body &&
      JSON.stringify(latest.current.mediaIds) === JSON.stringify(mediaIds)
    )
      change({
        body: "",
        mediaIds: [],
        replyToId: undefined,
        threadId: undefined,
      });
  }
  return { draft, change, status, error, resolve, sync, clearIfMatches };
}
