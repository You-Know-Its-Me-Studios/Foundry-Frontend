import { isApplication, resolveApplication, type Application } from "../domain/application";
export type { Application } from "../domain/application";

export const currentApplication = (): Application =>
  typeof window === "undefined"
    ? "foundry"
    : resolveApplication(window.location.pathname, window.location.search);
/** A WebDriver-controlled browser says so, so its views and downloads are never counted. */
const automated = () => typeof navigator !== "undefined" && navigator.webdriver === true;
export const applicationHeaders = (application = currentApplication()) => ({
  "X-Foundry-App": application,
  ...(automated() ? { "X-Foundry-Automation": "1" } : {})
});
export function applicationUrl(value: string, application = currentApplication()) {
  const url = new URL(
    value,
    typeof window === "undefined" ? "https://joinfoundry.xyz" : window.location.origin
  );
  url.searchParams.set("app", application);
  return url.toString();
}
const controllers: Record<Application, AbortController> = {
  foundry: new AbortController(),
  alloy: new AbortController()
};
export function cancelApplicationRequests(application: Application) {
  controllers[application].abort(
    new DOMException("This application session changed.", "AbortError")
  );
  controllers[application] = new AbortController();
}
export function applicationRequestScope(application: Application, signal?: AbortSignal) {
  const controller = new AbortController(),
    appSignal = controllers[application].signal;
  const cancel = () => controller.abort(signal?.aborted ? signal.reason : appSignal.reason);
  appSignal.addEventListener("abort", cancel, { once: true });
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted || appSignal.aborted) cancel();
  return {
    signal: controller.signal,
    dispose() {
      appSignal.removeEventListener("abort", cancel);
      signal?.removeEventListener("abort", cancel);
    }
  };
}
export function dispatchAccountEvent(
  name: "foundry-account-changed" | "foundry-session-expired" | "foundry-onboarding-required",
  application = currentApplication()
) {
  window.dispatchEvent(new CustomEvent(name, { detail: { application } }));
}
export function eventForApplication(event: Event, application: Application) {
  const detail = (event as CustomEvent<{ application?: Application }>).detail;
  return (detail?.application || currentApplication()) === application;
}
type SessionControl = {
  type: "logout" | "security-revoked";
  applications: Application[];
  id: string;
  profileId?: string;
};
const controlListeners = new Set<
  (
    applications: Application[],
    profileId: string | undefined,
    reason: SessionControl["type"]
  ) => Application[]
>();
const seen = new Set<string>();
let channel: BroadcastChannel | undefined;
let listening = false;
const controlKey = "foundry-session-control";
function receive(value: unknown) {
  if (!value || typeof value !== "object") return;
  const message = value as Partial<SessionControl>;
  if (
    !["logout", "security-revoked"].includes(message.type || "") ||
    (message.profileId !== undefined &&
      (typeof message.profileId !== "string" ||
        !message.profileId ||
        message.profileId.length > 200)) ||
    typeof message.id !== "string" ||
    !message.id ||
    message.id.length > 100 ||
    !Array.isArray(message.applications) ||
    message.applications.length < 1 ||
    message.applications.length > 2 ||
    !message.applications.every(isApplication) ||
    seen.has(message.id)
  )
    return;
  const applications = message.applications;
  const reason = message.type;
  if (!applications || !reason) return;
  seen.add(message.id);
  if (seen.size > 100) {
    const oldest = seen.values().next().value;
    if (oldest !== undefined) seen.delete(oldest);
  }
  const affected = new Set<Application>(reason === "logout" ? applications : []);
  controlListeners.forEach(listener =>
    listener(
      applications,
      reason === "security-revoked" ? message.profileId : undefined,
      reason
    ).forEach(application => affected.add(application))
  );
  for (const application of affected) {
    cancelApplicationRequests(application);
    dispatchAccountEvent("foundry-account-changed", application);
  }
}
function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(controlKey);
      channel.addEventListener("message", event => receive(event.data));
    } catch {
      channel =
        undefined; /* Storage events provide the fallback when the browser blocks channels. */
    }
  }
  window.addEventListener("storage", event => {
    if (event.key !== controlKey || !event.newValue) return;
    try {
      receive(JSON.parse(event.newValue));
    } catch {
      /* Ignore invalid control messages from browser storage. */
    }
  });
}
export function subscribeSessionControl(
  listener: (
    applications: Application[],
    profileId: string | undefined,
    reason: SessionControl["type"]
  ) => Application[]
) {
  listen();
  controlListeners.add(listener);
  return () => {
    controlListeners.delete(listener);
  };
}
function broadcast(message: SessionControl) {
  listen();
  receive(message);
  try {
    channel?.postMessage(message);
  } catch {
    /* Storage events below still notify other tabs. */
  }
  // This fallback stores only a transient logout signal, never credentials or tokens.
  try {
    localStorage.setItem(controlKey, JSON.stringify(message));
    localStorage.removeItem(controlKey);
  } catch {
    /* BroadcastChannel and the local event still deliver when storage is unavailable. */
  }
}

export function broadcastLogout(applications: Application[]) {
  broadcast({ type: "logout", applications, id: crypto.randomUUID() });
}
export function broadcastSecurityRevocation(
  profileId?: string | null,
  applications: Application[] = ["foundry", "alloy"]
) {
  broadcast({
    type: "security-revoked",
    applications,
    id: crypto.randomUUID(),
    ...(profileId ? { profileId } : {})
  });
}
