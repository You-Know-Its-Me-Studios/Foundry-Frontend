import { isRequestCancelled, withReadScope } from "../services/connection";
import { publicResourceKey } from "./publicSnapshot";

export type ResourceSnapshot = { data: unknown; loaded: boolean; error?: Error; fetching: boolean };
export type ResourceLoader = (signal: AbortSignal) => Promise<unknown>;
export type ResourceOptions = {
  enabled?: boolean;
  automatic?: boolean;
  maxAge?: number;
  hubId?: string;
  roomId?: string;
  searchOnly?: boolean;
};
const empty = (): ResourceSnapshot => ({ data: undefined, loaded: false, fetching: false });
export const accessFailure = (error: unknown) =>
  !!error &&
  typeof error === "object" &&
  "code" in error &&
  ["AUTH", "UNAUTHENTICATED", "MFA_REQUIRED", "PERMISSION", "NOT_FOUND"].includes(
    String(error.code)
  );
export const editorResource = (key: string) =>
  /^(?:editor:|market-editor:|course-editor:|data:profile-edit:)/.test(key) ||
  /^data:project:.*"(?:collection|purpose)":"(?:edit|manage)"/.test(key);
export function resourceReferences(value: unknown, ids: Set<string>): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(item => resourceReferences(item, ids));
  return Object.entries(value).some(
    ([key, item]) =>
      (typeof item === "string" && /^(?:id|.*Id)$/.test(key) && ids.has(item)) ||
      (typeof item === "object" && resourceReferences(item, ids))
  );
}
export function resourceEntity(path: string) {
  const [pathname, search] = path.split("?");
  if (/^\/data\/(?:project|person)$/.test(pathname))
    return new URLSearchParams(search).get("targetId") || undefined;
  return pathname.match(
    /^\/(?:projects|profiles|courses|alloy\/(?:communities|conversations|artifacts|requests)|marketplace\/(?:products|stores)|community\/[^/]+)\/([^/]+)(?:\/|$)/
  )?.[1];
}

/** One retained server response, independent of the lifetime of its route. */
export class PageResource {
  private value = empty();
  private listeners = new Set<() => void>();
  private readers = new Map<object, { load: ResourceLoader; automatic: boolean }>();
  private run?: { controller: AbortController; promise: Promise<void> };
  private stopped = false;
  private pageReads = new Map<AbortController, Promise<void>>();
  private supersededSearch = false;
  revision = 0;
  savedAt = 0;
  freshFor = 30_000;
  usedAt = Date.now();
  private size = 0;
  private unmeasured: { data: unknown } | undefined;
  /** Approximate memory, measured when the cache trims (in idle time), not on every write. */
  get bytes() {
    if (this.unmeasured) {
      this.size = (JSON.stringify(this.unmeasured.data)?.length || 0) * 2;
      this.unmeasured = undefined;
    }
    return this.size;
  }
  dirty = true;
  readonly scopes = new Set<string>();
  readonly paths = new Set<string>();
  private pages: { load: ResourceLoader; merge: (previous: unknown, page: unknown) => unknown }[] =
    [];
  constructor(
    readonly key: string,
    private changed: () => void,
    private denied: (entry: PageResource, error: Error) => void
  ) {}
  snapshot = () => this.value;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      this.usedAt = Date.now();
      this.retireUnusedSearch();
    };
  };
  get active() {
    return this.listeners.size > 0 || this.readers.size > 0;
  }
  get oversized() {
    return this.pages.length > 20;
  }
  private publish(next: ResourceSnapshot) {
    this.value = next;
    this.listeners.forEach(listener => listener());
  }
  attach(owner: object, load: ResourceLoader, automatic: boolean) {
    this.supersededSearch = false;
    this.readers.set(owner, { load, automatic });
    this.usedAt = Date.now();
    return () => {
      this.readers.delete(owner);
      this.usedAt = Date.now();
      this.retireUnusedSearch();
    };
  }
  /** A consumer selected another search key; ordinary unmount alone never retires a read. */
  supersedeSearch() {
    this.supersededSearch = true;
    this.retireUnusedSearch();
  }
  private retireUnusedSearch() {
    if (!this.supersededSearch || this.active || (!this.run && !this.pageReads.size)) return;
    this.cancel();
    this.dirty = true;
    this.publish({ ...this.value, fetching: false });
  }
  stale(maxAge = this.freshFor) {
    return this.dirty || !this.value.loaded || Date.now() - this.savedAt >= maxAge;
  }
  private waitForPages(signal: AbortSignal) {
    if (signal.aborted || !this.pageReads.size) return Promise.resolve();
    return new Promise<void>(resolve => {
      const finish = () => {
        signal.removeEventListener("abort", finish);
        resolve();
      };
      signal.addEventListener("abort", finish, { once: true });
      void Promise.all([...this.pageReads.values()]).then(finish);
    });
  }
  private install(data: unknown, fetching = false, loaded = data !== undefined) {
    this.savedAt = Date.now();
    this.unmeasured = { data };
    this.publish({ data, loaded, fetching });
    this.changed();
  }
  refresh = (load?: ResourceLoader, forceReader = false): Promise<void> => {
    if (this.stopped) return Promise.resolve();
    if (this.run) return this.run.promise;
    const read =
      load || [...this.readers.values()].find(reader => forceReader || reader.automatic)?.load;
    if (!read) return Promise.resolve();
    const revision = this.revision,
      run = { controller: new AbortController(), promise: Promise.resolve() };
    this.run = run;
    this.publish({ ...this.value, fetching: true, error: undefined });
    run.promise = (async () => {
      try {
        if (this.pageReads.size) await this.waitForPages(run.controller.signal);
        if (this.stopped || run.controller.signal.aborted || revision !== this.revision) return;
        let data = await withReadScope(
          run.controller.signal,
          () => read(run.controller.signal),
          path => this.paths.add(path)
        );
        if (this.pageReads.size) await this.waitForPages(run.controller.signal);
        for (const page of this.pages) {
          if (run.controller.signal.aborted || revision !== this.revision) return;
          const next = await withReadScope(
            run.controller.signal,
            () => page.load(run.controller.signal),
            path => this.paths.add(path)
          );
          data = page.merge(data, next);
        }
        if (this.stopped || run.controller.signal.aborted || revision !== this.revision) return;
        this.dirty = false;
        this.install(data, false, true);
      } catch (cause) {
        if (
          this.stopped ||
          run.controller.signal.aborted ||
          revision !== this.revision ||
          isRequestCancelled(cause)
        )
          return;
        const error =
          cause instanceof Error ? cause : new Error("This page couldn't load. Try again.");
        this.dirty = true;
        if (accessFailure(error)) {
          this.invalidate(true, error);
          this.denied(this, error);
        } else this.publish({ ...this.value, fetching: false, error });
      } finally {
        if (this.run === run) {
          this.run = undefined;
          // An upstream cancellation without cache invalidation must settle the
          // loading state too. Keep any authorized content and offer a retry.
          if (!this.stopped && revision === this.revision && this.value.fetching) {
            this.dirty = true;
            this.publish({
              ...this.value,
              fetching: false,
              error: this.value.error || new Error("The request was interrupted. Please retry.")
            });
          }
        }
      }
    })();
    return run.promise;
  };
  private cancel() {
    this.revision++;
    this.run?.controller.abort();
    this.run = undefined;
    for (const controller of this.pageReads.keys()) controller.abort();
    this.pageReads.clear();
  }
  async append(load: ResourceLoader, merge: (previous: unknown, page: unknown) => unknown) {
    if (this.stopped) return;
    const revision = this.revision;
    const controller = new AbortController();
    let settled!: () => void;
    this.pageReads.set(
      controller,
      new Promise<void>(resolve => {
        settled = resolve;
      })
    );
    try {
      const next = await withReadScope(
        controller.signal,
        () => load(controller.signal),
        path => this.paths.add(path)
      );
      if (this.stopped || controller.signal.aborted || revision !== this.revision) return;
      const data = merge(this.value.data, next);
      if (this.stopped || controller.signal.aborted || revision !== this.revision) return;
      this.pages.push({ load, merge });
      // This extends the same authorized population. Unlike an authoritative
      // set(), it must not cancel a background refresh waiting to replay pages
      // or erase a soft invalidation that still needs revalidation.
      this.install(data, !!this.run);
    } catch (cause) {
      if (controller.signal.aborted || revision !== this.revision || isRequestCancelled(cause))
        return;
      if (accessFailure(cause)) {
        const error =
          cause instanceof Error ? cause : new Error("This content is no longer available.");
        this.invalidate(true, error);
        this.denied(this, error);
      }
      throw cause;
    } finally {
      this.pageReads.delete(controller);
      settled();
    }
  }
  set(update: (previous: unknown) => unknown, expectedRevision?: number) {
    if (this.stopped || (expectedRevision !== undefined && expectedRevision !== this.revision))
      return;
    this.cancel();
    const data = update(this.value.data);
    this.dirty = false;
    this.install(data);
  }
  invalidate(remove = false, error?: Error) {
    if (this.stopped) return;
    if (!remove && this.pageReads.size) {
      this.run?.controller.abort();
      this.run = undefined;
      this.dirty = true;
      this.publish({ ...this.value, fetching: false });
      return;
    }
    this.cancel();
    this.dirty = true;
    if (remove) {
      this.pages = [];
      this.size = 0;
      this.unmeasured = undefined;
      this.publish({ ...empty(), error });
    } else this.publish({ ...this.value, fetching: false });
  }
  dispose() {
    this.invalidate(true);
    this.stopped = true;
    this.readers.clear();
  }
}

/** Owned by AppProvider: never persisted, shared across routes, reset at session boundaries. */
export class PageResourceCache {
  private entries = new Map<string, PageResource>();
  private publicSeeds = new Set<string>();
  private positions = new Map<string, { x: number; y: number }>();
  private selections = new Map<string, unknown>();
  private scheduled = new Map<PageResource, { force: boolean; promise: Promise<void> }>();
  epoch = 0;
  onDenied?: (entry: PageResource, error: Error) => void;
  seedPublic(entries: { key: string; data: unknown }[]) {
    for (const { key, data } of entries) {
      if (!publicResourceKey(key)) continue;
      const entry = this.get(key);
      // Fresh for an anonymous visitor; AppProvider revalidates seeds when a session is signed in.
      entry.set(() => data);
      this.publicSeeds.add(key);
    }
  }
  hasPublicSeed(key: string) {
    return this.publicSeeds.has(key);
  }
  get(key: string) {
    let entry = this.entries.get(key);
    if (!entry) {
      entry = new PageResource(
        key,
        () => this.trimSoon(),
        (resource, error) => this.onDenied?.(resource, error)
      );
      this.entries.set(key, entry);
    }
    entry.usedAt = Date.now();
    return entry;
  }
  invalidate(
    matches: (key: string, data: unknown, entry: PageResource) => boolean,
    remove = false,
    refresh = true,
    error?: Error,
    forceReaders = false
  ) {
    const reads: Promise<void>[] = [];
    for (const entry of this.entries.values())
      if (matches(entry.key, entry.snapshot().data, entry)) {
        entry.invalidate(remove, error);
        if (refresh && entry.active) reads.push(this.schedule(entry, forceReaders));
      }
    return Promise.all(reads).then(() => {});
  }
  private schedule(entry: PageResource, force: boolean) {
    const pending = this.scheduled.get(entry);
    if (pending) {
      pending.force ||= force;
      return pending.promise;
    }
    const next = { force, promise: Promise.resolve() };
    next.promise = Promise.resolve().then(async () => {
      this.scheduled.delete(entry);
      await entry.refresh(undefined, next.force);
    });
    this.scheduled.set(entry, next);
    return next.promise;
  }
  refreshActive(retry = false) {
    for (const entry of this.entries.values())
      if (
        entry.active &&
        (retry ? !!entry.snapshot().error || !entry.snapshot().loaded : entry.stale())
      )
        void entry.refresh();
    this.trim();
  }
  clear() {
    this.epoch++;
    this.publicSeeds.clear();
    for (const entry of this.entries.values()) entry.dispose();
    this.entries.clear();
    this.positions.clear();
    this.selections.clear();
  }
  position(key: string, next?: { x: number; y: number }) {
    if (next) {
      this.positions.delete(key);
      this.positions.set(key, next);
      if (this.positions.size > 100) {
        const oldest = this.positions.keys().next().value;
        if (oldest !== undefined) this.positions.delete(oldest);
      }
    }
    return this.positions.get(key);
  }
  selection<T>(key: string, initial: T): T {
    return this.selections.has(key) ? (this.selections.get(key) as T) : initial;
  }
  select(key: string, next: unknown) {
    this.selections.delete(key);
    this.selections.set(key, next);
    if (this.selections.size > 100) {
      const oldest = this.selections.keys().next().value;
      if (oldest !== undefined) this.selections.delete(oldest);
    }
  }
  private trimPending = false;
  /** Trims once the page is idle, so a burst of writes measures and trims once. */
  private trimSoon() {
    if (this.trimPending) return;
    this.trimPending = true;
    const run = () => {
      this.trimPending = false;
      this.trim();
    };
    if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 2000 });
    else setTimeout(run, 0);
  }
  private trim() {
    let bytes = [...this.entries.values()].reduce((sum, entry) => sum + entry.bytes, 0);
    const inactive = [...this.entries.values()]
      .filter(entry => !entry.active)
      .sort((a, b) => a.usedAt - b.usedAt);
    for (const entry of inactive) {
      if (
        !entry.oversized &&
        this.entries.size <= 160 &&
        bytes <= 20 * 1024 * 1024 &&
        Date.now() - entry.usedAt < 15 * 60_000
      )
        continue;
      bytes -= entry.bytes;
      entry.dispose();
      this.entries.delete(entry.key);
    }
  }
}
