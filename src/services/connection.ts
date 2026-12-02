import { ServiceError } from "../domain/models";
import type { Application } from "../domain/application";
import { currentApplication } from "./application";
import { DEV_PREVIEW_HOST } from "../domain/site-hosts";

export const API_ROOT = (
  typeof window !== "undefined" && window.location.hostname === DEV_PREVIEW_HOST
    ? `${window.location.origin}/api`
    : import.meta.env.VITE_API_BASE_URL ||
      (import.meta.env.DEV ? "http://localhost:3000/api" : "https://api.joinfoundry.xyz/api")
).replace(/\/+$/, "");
/** On the dev preview, addresses the API hands out for its own host go through the preview too,
 * where the browser has the dev session. Everywhere else the address is used unchanged. */
export function previewApiUrl(url: string) {
  if (typeof window === "undefined" || window.location.hostname !== DEV_PREVIEW_HOST) return url;
  return url.startsWith("https://api.joinfoundry.xyz/")
    ? `${window.location.origin}${url.slice("https://api.joinfoundry.xyz".length)}`
    : url;
}
const RECOVERY_LIMIT = 120_000;
const REQUEST_LIMIT = 15_000;
const transientStatuses = new Set([408, 429, 502, 503, 504]);
type ReadScope = {
  application: Application;
  signal?: AbortSignal;
  cycle?: Cycle;
  settled: boolean;
  onRead?: (path: string) => void;
};
export type RequestOptions = {
  application?: Application;
  signal?: AbortSignal;
  safeRead?: boolean;
  keepalive?: boolean;
  noStore?: boolean;
  scope?: ReadScope;
};
export type ConnectionSnapshot = { status: "idle" | "recovering" | "failed" };

export class ConnectionUnavailableError extends ServiceError {
  constructor() {
    super("STORAGE", "Foundry could not be reached. Please retry.");
    this.name = "ConnectionUnavailableError";
  }
}
export const isRequestCancelled = (error: unknown) =>
  error instanceof Error && error.name === "AbortError";
const cancelled = () => new DOMException("The request was canceled.", "AbortError");

type Cycle = {
  deadline: number;
  controller: AbortController;
  consumers: number;
  attempt: number;
  retryAfterAt: number;
  probe?: Promise<void>;
  expiry: ReturnType<typeof setTimeout>;
};
let cycle: Cycle | undefined;
let snapshot: ConnectionSnapshot = { status: "idle" };
const retryListeners = new Set<() => void>();
function setStatus(status: ConnectionSnapshot["status"]) {
  if (snapshot.status === status) return;
  snapshot = { status };
}
let currentScope: ReadScope | undefined;
const scopesBySignal = new WeakMap<AbortSignal, ReadScope>();
export function captureReadOptions(options: RequestOptions = {}): RequestOptions {
  const scope =
    options.scope ||
    currentScope ||
    (options.signal ? scopesBySignal.get(options.signal) : undefined);
  if (scope && !scope.cycle && !scope.settled && cycle && snapshot.status !== "failed") {
    scope.cycle = cycle;
    cycle.consumers++;
  }
  return {
    ...options,
    application: options.application || scope?.application,
    signal: options.signal || scope?.signal,
    scope
  };
}
export async function withReadScope<T>(
  signal: AbortSignal | undefined,
  loader: () => Promise<T>,
  onRead?: (path: string) => void
): Promise<T> {
  const previous = currentScope,
    scope: ReadScope = {
      application: currentApplication(),
      signal,
      settled: false,
      onRead: onRead || previous?.onRead
    };
  const previousForSignal = signal ? scopesBySignal.get(signal) : undefined;
  if (signal) scopesBySignal.set(signal, scope);
  try {
    let task: Promise<T>;
    currentScope = scope;
    try {
      task = loader();
    } finally {
      currentScope = previous;
    }
    return await task;
  } finally {
    scope.settled = true;
    if (scope.cycle) release(scope.cycle);
    if (signal && scopesBySignal.get(signal) === scope) {
      if (previousForSignal) scopesBySignal.set(signal, previousForSignal);
      else scopesBySignal.delete(signal);
    }
  }
}
export function subscribeRecoveryRetry(listener: () => void) {
  retryListeners.add(listener);
  return () => {
    retryListeners.delete(listener);
  };
}
function stop(active: Cycle) {
  clearTimeout(active.expiry);
  active.controller.abort(cancelled());
}
export const connectionRecovery = {
  subscribeRetry: subscribeRecoveryRetry,
  getSnapshot: () => snapshot,
  retry() {
    if (snapshot.status !== "failed") return false;
    clearTimeout(healing);
    healing = undefined;
    if (cycle) stop(cycle);
    cycle = undefined;
    setStatus("idle");
    retryListeners.forEach(listener => listener());
    return true;
  }
};
function expire(active: Cycle) {
  if (cycle !== active) return;
  setStatus("failed");
  active.controller.abort(new ConnectionUnavailableError());
  heal();
}
/** A read that was answered proves Foundry is reachable, so the limit starts again from now. It
 * measures time without any answer. Measured from the first read instead, two minutes of slow
 * but successful reads that overlapped ended with every read refused as unreachable. */
function answered(active: Cycle) {
  if (cycle !== active || snapshot.status === "failed") return;
  clearTimeout(active.expiry);
  active.deadline = Date.now() + RECOVERY_LIMIT;
  active.expiry = setTimeout(() => expire(active), RECOVERY_LIMIT);
}
let healing: ReturnType<typeof setTimeout> | undefined;
/** While reads are refused, Foundry is asked every ten seconds whether it is back. When it
 * answers, the pages that were waiting load again on their own, as if Retry had been pressed,
 * so nobody has to reload the page. */
function heal() {
  clearTimeout(healing);
  healing = setTimeout(async () => {
    healing = undefined;
    if (snapshot.status !== "failed") return;
    try {
      const { response, data } = await fetchJson<{ status?: string }>(
        `${API_ROOT}/ready`,
        {
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
          headers: { Accept: "application/json" }
        },
        [],
        10_000
      );
      if (response.ok && data?.status === "ready") {
        connectionRecovery.retry();
        return;
      }
    } catch {
      // Still unreachable: ask again below.
    }
    if (snapshot.status === "failed") heal();
  }, 10_000);
}
function acquire(scope?: ReadScope) {
  if (snapshot.status === "failed") throw new ConnectionUnavailableError();
  if (scope?.cycle) {
    scope.cycle.consumers++;
    return scope.cycle;
  }
  if (!cycle) {
    const active = {
      deadline: Date.now() + RECOVERY_LIMIT,
      controller: new AbortController(),
      consumers: 0,
      attempt: 0,
      retryAfterAt: 0
    } as Cycle;
    active.expiry = setTimeout(() => expire(active), RECOVERY_LIMIT);
    cycle = active;
  }
  cycle.consumers++;
  if (scope && !scope.settled) {
    scope.cycle = cycle;
    cycle.consumers++;
  }
  return cycle;
}
function release(active: Cycle) {
  active.consumers--;
  if (!active.consumers) {
    stop(active);
    if (cycle === active && snapshot.status !== "failed") {
      cycle = undefined;
      setStatus("idle");
    }
  }
}
function abortable<T>(operation: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason || cancelled());
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    operation.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
function linkedSignal(signals: (AbortSignal | undefined)[], milliseconds: number) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException("Request timed out.", "TimeoutError")),
    Math.max(0, milliseconds)
  );
  const linked: [AbortSignal, () => void][] = [];
  for (const signal of signals)
    if (signal) {
      const abort = () => controller.abort(signal.reason || cancelled());
      if (signal.aborted) abort();
      else {
        signal.addEventListener("abort", abort, { once: true });
        linked.push([signal, abort]);
      }
    }
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer);
      for (const [signal, abort] of linked) signal.removeEventListener("abort", abort);
    }
  };
}
async function pause(milliseconds: number, signal: AbortSignal) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await abortable(
      new Promise<void>(resolve => {
        timer = setTimeout(resolve, milliseconds);
      }),
      signal
    );
  } finally {
    clearTimeout(timer);
  }
}
function retryAfter(response: Response) {
  const header = response.headers.get("Retry-After");
  if (!header) return 0;
  const seconds = Number(header);
  return Number.isFinite(seconds)
    ? Math.max(0, seconds * 1000)
    : Math.max(0, Date.parse(header) - Date.now()) || 0;
}
async function fetchJson<T>(
  url: string,
  init: RequestInit,
  signals: (AbortSignal | undefined)[],
  limit: number
) {
  const linked = linkedSignal(signals, limit);
  try {
    const response = await abortable(fetch(url, { ...init, signal: linked.signal }), linked.signal);
    // Parse the body within the same deadline as fetch. An HTTP response alone
    // cannot turn a hanging body or an HTML gateway document into valid data.
    const data =
      response.status === 204
        ? undefined
        : await abortable(
            response.json().catch((error: unknown) => {
              if (response.ok) throw error;
              return undefined;
            }),
            linked.signal
          );
    return { response, data: data as T };
  } finally {
    linked.dispose();
  }
}
function remaining(active: Cycle) {
  const milliseconds = active.deadline - Date.now();
  if (milliseconds <= 0) {
    expire(active);
    throw new ConnectionUnavailableError();
  }
  return milliseconds;
}
async function pollReady(active: Cycle) {
  while (true) {
    const backoff = Math.min(10_000, 1_000 * 2 ** Math.min(active.attempt++, 4));
    const delay = Math.max(backoff * (0.8 + Math.random() * 0.4), active.retryAfterAt - Date.now());
    await pause(Math.min(delay, remaining(active)), active.controller.signal);
    remaining(active);
    try {
      const { response, data } = await fetchJson<{ status?: string }>(
        `${API_ROOT}/ready`,
        {
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
          headers: { Accept: "application/json" }
        },
        [active.controller.signal],
        Math.min(10_000, remaining(active))
      );
      active.retryAfterAt = Math.max(active.retryAfterAt, Date.now() + retryAfter(response));
      if (
        response.ok &&
        /^application\/(?:[\w.+-]+\+)?json(?:\s*;|$)/i.test(
          response.headers.get("Content-Type") || ""
        ) &&
        data?.status === "ready"
      )
        return;
    } catch (error) {
      if (active.controller.signal.aborted) throw active.controller.signal.reason || error;
      // The bounded next probe is the recovery for network, body and gateway failures.
    }
  }
}
async function recover(active: Cycle, signal?: AbortSignal) {
  if (cycle === active && snapshot.status !== "failed") setStatus("recovering");
  active.probe ??= pollReady(active).finally(() => {
    active.probe = undefined;
  });
  return signal ? abortable(active.probe, signal) : active.probe;
}
function replayable(url: string, method: string, explicitlySafe: boolean) {
  if (!url.startsWith(`${API_ROOT}/`)) return false;
  const path = url
    .replace(API_ROOT, "")
    .split("?")[0]
    .replace(/^\/showcase\/domain/, "");
  if (method === "GET")
    return !/^\/auth\/(?:google|github)(?:\/|$)|\/(?:download|callback|connect|unsubscribe)(?:\/|$)/.test(
      path
    );
  return (
    explicitlySafe &&
    method === "POST" &&
    (["/catalog/projects", "/catalog/people"].includes(path) ||
      /^\/community\/[a-z-]+\/search$/.test(path))
  );
}

export async function fetchJsonWithRecovery<T>(
  url: string,
  init: RequestInit = {},
  options: RequestOptions = {}
): Promise<{ response: Response; data: T }> {
  options = captureReadOptions(options);
  const signal = options.signal || init.signal || undefined;
  if (signal?.aborted) throw signal.reason || cancelled();
  const method = (init.method || "GET").toUpperCase();
  if (!replayable(url, method, !!options.safeRead)) {
    try {
      return await fetchJson<T>(url, init, [signal], 45_000);
    } catch (error) {
      if (signal?.aborted) throw signal.reason || cancelled();
      throw error instanceof ServiceError
        ? error
        : new ServiceError(
            "STORAGE",
            "We couldn't confirm whether this went through. Check before trying again."
          );
    }
  }
  const active = acquire(options.scope);
  try {
    while (true) {
      if (active.probe) await recover(active, signal);
      try {
        const result = await fetchJson<T>(
          url,
          init,
          [signal, active.controller.signal],
          Math.min(REQUEST_LIMIT, remaining(active))
        );
        if (!transientStatuses.has(result.response.status)) {
          answered(active);
          return result;
        }
        active.retryAfterAt = Math.max(
          active.retryAfterAt,
          Date.now() + retryAfter(result.response)
        );
      } catch (error) {
        if (signal?.aborted) throw signal.reason || cancelled();
        if (active.controller.signal.aborted) throw active.controller.signal.reason || error;
      }
      await recover(active, signal);
    }
  } finally {
    release(active);
  }
}
