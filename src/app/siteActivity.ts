import type { Event, EventName, Outcome, WorkflowId } from "./activityClient";

type Client = typeof import("./activityClient");
const RETRY_AFTER_FAILURE_MS = 60_000;
let clientPromise: Promise<Client | null> | undefined;
let retryAfter = 0;

function loadClient(): Promise<Client | null> {
  if (clientPromise) return clientPromise;
  if (Date.now() < retryAfter) return Promise.resolve(null);
  clientPromise = import("./activityClient").catch(() => {
    retryAfter = Date.now() + RETRY_AFTER_FAILURE_MS;
    clientPromise = undefined;
    return null;
  });
  return clientPromise;
}

function send(run: (client: Client) => void): void {
  void loadClient().then(client => {
    if (!client) return;
    try {
      run(client);
    } catch {
      /* Optional site activity cannot interrupt an application action. */
    }
  });
}

export function trackEvent(name: EventName, detail: Pick<Event, "workflow" | "props"> = {}): void {
  send(client => client.trackEvent(name, detail));
}

export function trackPageView(): void {
  send(client => client.trackPageView());
}

export function trackClientError(kind: "page" | "script" | "rejection"): void {
  send(client => client.trackClientError(kind));
}

export function trackWorkflow(id: WorkflowId, step: string, outcome: Outcome = "step"): void {
  send(client => client.trackWorkflow(id, step, outcome));
}

export async function flushEvents(): Promise<void> {
  const client = await loadClient();
  if (!client) return;
  try {
    await client.flushEvents();
  } catch {
    /* Optional site activity cannot interrupt an application action. */
  }
}
