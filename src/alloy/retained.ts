import { alloyApi, type Conversation, type Detail, type Message, type Person } from "./api";
import type { LiveEvent } from "./live";
import { ServiceError } from "../domain/models";

// Preview responses do not identify their sender. Keep navigation and counts,
// but hide excerpts until source authorization has been checked again.
export function redactConversationPreview(row: Conversation): Conversation {
  return {
    ...row,
    lastMessage: undefined,
    alert: row.alert ? { ...row.alert, body: "" } : undefined
  };
}

export type RetainedData = {
  conversation?: Conversation;
  messages?: Message[];
  members?: Person[];
  nextBefore?: string;
};
export type HistoryData = RetainedData & { messages: Message[] };
export type HistoryKey = `thread:${string}` | `context:${string}`;
type CachedResource =
  | { kind: "main"; value: RetainedResource<Detail> }
  | { kind: "history"; value: RetainedResource<HistoryData> };
type Update<T> = T | undefined | ((previous: T | undefined) => T | undefined);
export type RetainedSnapshot<T> = {
  data?: T;
  error: string;
  loading: boolean;
  refreshing: boolean;
};
const errorCode = (error: unknown) =>
  error && typeof error === "object" && "code" in error ? String(error.code) : "";
/** An Amity AI answer whose sources could not be checked again: kept in its place without its text. */
const withheld = (message: Message): Message =>
  message.senderId === "amity-ai" && !message.deletedAt
    ? { ...message, body: "This answer could not be refreshed. Reload the page to see it.", mediaIds: [] }
    : message;
/** Earlier pages read again, at most, to check the answers held from them (50 messages a page). */
const RECHECK_PAGES = 10;
const ordered = (messages: Message[]) =>
  [...new Map(messages.map(message => [message.id, message])).values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  );

/** A session-owned resource. Unmounting a view does not discard authorized history. */
export class RetainedResource<T extends RetainedData> {
  private value: RetainedSnapshot<T> = {
    error: "",
    loading: true,
    refreshing: false
  };
  readonly listeners = new Set<() => void>();
  private run?: {
    controller: AbortController;
    promise: Promise<void>;
    again: boolean;
    patches: ((value: T | undefined) => T | undefined)[];
  };
  private generation = 0;
  private stopped = false;
  /** Set when what this member may read has changed: the next successful refresh decides again
   * which Amity AI answers they can still see. */
  private recheck = false;
  private loader?: (signal: AbortSignal) => Promise<T>;
  constructor(
    private revoke: () => void,
    private trimmed: () => void,
    private loaded: (data: RetainedData) => void,
    private history?: (before: string, signal: AbortSignal) => Promise<RetainedData>
  ) {}
  snapshot = () => this.value;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      this.trimmed();
    };
  };
  private publish(value: RetainedSnapshot<T>) {
    this.value = value;
    this.listeners.forEach(listener => listener());
  }
  setData = (update: Update<T>) => {
    if (this.stopped) return;
    const apply = (typeof update === "function" ? update : () => update) as (
      previous: T | undefined
    ) => T | undefined;
    this.run?.patches.push(apply);
    const data = apply(this.value.data);
    if (data !== this.value.data) this.publish({ ...this.value, data });
  };
  refresh = (load: (signal: AbortSignal) => Promise<T>, fresh = false): Promise<void> => {
    if (this.stopped) return Promise.resolve();
    this.loader = load;
    if (this.run) {
      this.run.again ||= fresh;
      return this.run.promise;
    }
    const generation = this.generation;
    const run = {
      controller: new AbortController(),
      promise: Promise.resolve(),
      again: false,
      patches: [] as ((value: T | undefined) => T | undefined)[]
    };
    this.run = run;
    const current = () =>
      !this.stopped &&
      this.generation === generation &&
      this.run === run &&
      !run.controller.signal.aborted;
    run.promise = (async () => {
      do {
        run.again = false;
        run.patches = [];
        this.publish({
          ...this.value,
          loading: !this.value.data,
          refreshing: true
        });
        // A change that arrives during this load raises the flag again and runs another pass.
        const rechecking = this.recheck;
        this.recheck = false;
        try {
          const boundary = this.value.data?.messages?.at(-1);
          const next = await load(run.controller.signal);
          if (!current()) {
            this.recheck ||= rechecking;
            return;
          }
          // Bridge a newly fetched tail back to the retained history. Keeping an
          // older pagination cursor alone would hide missed messages in between.
          let page: RetainedData = next;
          while (
            this.history &&
            boundary &&
            page.nextBefore &&
            page.messages?.length &&
            !page.messages.some(
              message => message.id === boundary.id || message.createdAt < boundary.createdAt
            )
          ) {
            page = await this.history(page.nextBefore, run.controller.signal);
            if (!current()) {
              this.recheck ||= rechecking;
              return;
            }
            next.messages = ordered([...(page.messages || []), ...(next.messages || [])]);
          }
          // Answers held from earlier pages are read again too, so they are checked, not withheld.
          if (rechecking && this.history) {
            const answers = (this.value.data?.messages || []).filter(
              message => message.senderId === "amity-ai" && !message.deletedAt
            );
            for (let pages = 0; pages < RECHECK_PAGES; pages++) {
              const oldest = next.messages?.[0];
              if (
                !oldest ||
                !page.nextBefore ||
                !answers.some(answer => answer.createdAt < oldest.createdAt)
              )
                break;
              page = await this.history(page.nextBefore, run.controller.signal);
              if (!current()) {
                this.recheck ||= rechecking;
                return;
              }
              if (!page.messages?.length) break;
              next.messages = ordered([...page.messages, ...(next.messages || [])]);
            }
          }
          const previous = this.value.data;
          let merged: T | undefined = next;
          if (previous?.messages && next.messages) {
            // The server has just decided again on every answer in this read. An answer held here
            // from further back than the read reached was not part of it, so its text is withheld.
            const read = new Set(next.messages.map(message => message.id));
            const held = rechecking
              ? previous.messages.map(message => (read.has(message.id) ? message : withheld(message)))
              : previous.messages;
            const messages = ordered([...held, ...next.messages]);
            merged = {
              ...next,
              messages,
              nextBefore: previous.messages.length ? previous.nextBefore : next.nextBefore
            };
            if (previous.members && next.members)
              merged.members = [
                ...new Map(
                  [...previous.members, ...next.members].map(person => [person.id, person])
                ).values()
              ];
          }
          for (const patch of run.patches) merged = patch(merged);
          this.publish({
            data: merged,
            loading: false,
            refreshing: false,
            error: ""
          });
          if (merged && current()) this.loaded(merged);
        } catch (error) {
          if (!current()) {
            this.recheck ||= rechecking;
            return;
          }
          // Answers that could not be checked again are withheld until a refresh succeeds.
          if (rechecking) {
            this.recheck = true;
            const data = this.value.data;
            if (data?.messages)
              this.value = { ...this.value, data: { ...data, messages: data.messages.map(withheld) } };
          }
          const code = errorCode(error);
          if (
            code === "NOT_FOUND" &&
            error instanceof ServiceError &&
            error.fields.target === "message"
          ) {
            this.invalidate(error.message);
            return;
          }
          if (["AUTH", "PERMISSION", "NOT_FOUND"].includes(code)) {
            this.revoke();
            return;
          }
          this.publish({
            ...this.value,
            loading: false,
            refreshing: false,
            error:
              error instanceof Error
                ? error.message
                : "This conversation could not refresh. Please retry."
          });
        }
      } while (current() && run.again);
    })().finally(() => {
      if (this.run === run) this.run = undefined;
      this.trimmed();
    });
    return run.promise;
  };
  async revalidate() {
    if (!this.loader || !this.value.data) return;
    await this.refresh(this.loader, true);
    // A reset cursor is acknowledged only after catch-up succeeds. Revoked
    // resources have no data and need no history recovery.
    if (this.value.data && this.value.error) throw new Error(this.value.error);
  }
  invalidate = (message = "") => {
    this.generation++;
    this.run?.controller.abort();
    this.run = undefined;
    this.publish({ error: message, loading: !message, refreshing: false });
  };
  dispose() {
    this.invalidate();
    this.stopped = true;
  }
  /** What this member may read has changed. Amity AI answers stay on the page while the next
   * refresh asks the server which of them the member can still see; each is then replaced by
   * what the server returns. An answer that cannot be checked again is withheld. */
  recheckSources() {
    if (this.stopped) return;
    this.recheck = true;
    if (this.run) this.run.again = true;
    this.setData(previous =>
      previous?.messages && previous.conversation
        ? { ...previous, conversation: redactConversationPreview(previous.conversation) }
        : previous
    );
  }
  receive(event: LiveEvent, key: string) {
    this.setData(previous => {
      if (!previous) return previous;
      let next = previous;
      if (event.conversation && previous.conversation)
        next = { ...next, conversation: event.conversation };
      if (event.message && previous.messages) {
        const message = event.message;
        if (previous.messages.some(row => row.id === message.id))
          next = {
            ...next,
            messages: previous.messages.map(row => (row.id === message.id ? message : row))
          };
        else if (
          event.type === "message.created" &&
          (key === "main" || key === `thread:${message.threadId}`)
        )
          next = {
            ...next,
            messages: ordered([...previous.messages, message])
          };
        const author = event.author;
        if (author && previous.members)
          next = {
            ...next,
            members: [...previous.members.filter(person => person.id !== author.id), author]
          };
      }
      if (event.type === "message.removed" && previous.messages)
        next = {
          ...next,
          messages: previous.messages.filter(message => message.id !== event.targetId)
        };
      return next;
    });
  }
}

/** In-memory only: at most 20 inactive conversations / 5,000 retained messages. */
export class ConversationCache {
  private entries = new Map<
    string,
    {
      resources: Map<string, CachedResource>;
      communityId?: string;
    }
  >();
  private revisions = new Map<string, number>();
  constructor(
    private revoked: (id: string) => void,
    private evicted: (id: string) => void,
    private accepted: (id: string) => void
  ) {}
  private entry(id: string) {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { resources: new Map() };
      this.entries.set(id, entry);
    }
    this.entries.delete(id);
    this.entries.set(id, entry);
    return entry;
  }
  main(id: string): RetainedResource<Detail> {
    const entry = this.entry(id),
      cached = entry.resources.get("main");
    if (cached?.kind === "main") return cached.value;
    const value = this.create<Detail>(id, "main");
    entry.resources.set("main", { kind: "main", value });
    return value;
  }
  history(id: string, key: HistoryKey): RetainedResource<HistoryData> {
    const entry = this.entry(id),
      cached = entry.resources.get(key);
    if (cached?.kind === "history") return cached.value;
    const value = this.create<HistoryData>(id, key);
    entry.resources.set(key, { kind: "history", value });
    return value;
  }
  private create<T extends RetainedData>(id: string, key: string): RetainedResource<T> {
    const thread = key.startsWith("thread:") ? key.slice(7) : undefined;
    const history =
      key === "main" || thread
        ? (before: string, signal: AbortSignal) =>
            alloyApi.messages(id, before, undefined, thread, undefined, signal)
        : undefined;
    return new RetainedResource<T>(
      () => this.revoked(id),
      () => this.trim(),
      data => {
        if (data.conversation) this.accepted(data.conversation.id);
      },
      history
    );
  }
  async revalidate(ids = this.ids()) {
    for (const id of ids) {
      const entry = this.entries.get(id);
      if (!entry) continue;
      for (const [key, { value: resource }] of entry.resources)
        if (key === "main" || (key.startsWith("thread:") && key !== "thread:"))
          await resource.revalidate();
    }
  }
  ids(communityId?: string) {
    return [...this.entries]
      .filter(
        ([, entry]) =>
          !communityId ||
          entry.communityId === communityId ||
          [...entry.resources.values()].some(
            ({ value: resource }) =>
              resource.snapshot().data?.conversation?.communityId === communityId
          )
      )
      .map(([id]) => id);
  }
  revision(id: string) {
    return this.revisions.get(id) || 0;
  }
  messageIds(ids = this.ids()) {
    return this.messages(ids).map(message => message.id);
  }
  messages(ids = this.ids()) {
    return [
      ...new Map(
        ids
          .flatMap(id =>
            [...(this.entries.get(id)?.resources.values() || [])].flatMap(
              ({ value: resource }) => resource.snapshot().data?.messages || []
            )
          )
          .map(message => [message.id, message])
      ).values()
    ];
  }
  private trim() {
    for (const entry of this.entries.values()) {
      for (const [key, { value: resource }] of entry.resources) {
        if (entry.resources.size <= 12) break;
        if (key !== "main" && !resource.listeners.size) {
          resource.dispose();
          entry.resources.delete(key);
        }
      }
    }
    let messages = this.messageIds().length;
    for (const [id, entry] of this.entries) {
      if (this.entries.size <= 20 && messages <= 5000) break;
      if ([...entry.resources.values()].some(({ value: resource }) => resource.listeners.size))
        continue;
      messages -= this.messageIds([id]).length;
      this.entries.delete(id);
      entry.resources.forEach(({ value: resource }) => resource.dispose());
      this.evicted(id);
    }
  }
  receive(event: LiveEvent) {
    if (["sources.changed", "access.changed", "access.recheck"].includes(event.type)) {
      for (const entry of this.entries.values())
        for (const { value: resource } of entry.resources.values()) resource.recheckSources();
    }
    const id = event.conversationId || event.conversation?.id;
    if (!id) return;
    if (event.type === "conversation.revoked") this.revisions.set(id, this.revision(id) + 1);
    const entry = this.entries.get(id);
    if (!entry) return;
    if (event.type === "conversation.revoked") {
      entry.resources.forEach(({ value: resource }) =>
        resource.invalidate("This conversation is no longer available.")
      );
      return;
    }
    if (!event.conversation && !event.message && event.type !== "message.removed") return;
    if (event.conversation) entry.communityId = event.conversation.communityId;
    for (const [key, { value: resource }] of entry.resources) resource.receive(event, key);
  }
  clear() {
    const entries = [...this.entries.values()];
    this.entries.clear();
    this.revisions.clear();
    entries.forEach(entry => entry.resources.forEach(({ value: resource }) => resource.dispose()));
  }
}
