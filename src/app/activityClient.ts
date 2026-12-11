import { ServiceError } from "../domain/models";
import { isPreviewModeActive, request } from "../services/api";
import { routeApplication, routePattern } from "./activityRoute";

export type WorkflowId =
  "registration" | "marketplace-publish" | "course-publish" | "project-publish";
export type Outcome = "enter" | "step" | "complete" | "error" | "cancel" | "draft" | "abandon";
export type EventName =
  | "page.viewed"
  | "workflow.progress"
  | "upload.started"
  | "upload.failed"
  | "upload.retried"
  | "upload.completed"
  | "api.failed"
  | "client.error"
  | "draft.saved"
  | "marketplace.searched"
  | "content.impression";
export type Event = {
  id: string;
  name: EventName;
  visitorId: string;
  sessionId: string;
  ts: string;
  route: string;
  device: "desktop" | "mobile" | "tablet" | "unknown";
  browser: "chrome" | "safari" | "firefox" | "edge" | "opera" | "samsung" | "other";
  newVisitor?: boolean;
  referrerDomain?: string;
  ref?: string;
  utm?: Partial<Record<"source" | "medium" | "campaign" | "term" | "content", string>>;
  workflow?: { id: WorkflowId; step?: string; outcome: Outcome };
  props?: Record<string, string | number | boolean>;
};

export type FirstTouchAttribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  ref?: string;
  referrerDomain?: string;
  landingPath?: string;
  capturedAt?: string;
};

const VISITOR_KEY = "foundry:analytics:visitor";
const SESSION_KEY = "foundry:analytics:session";
const ATTRIBUTION_KEY = "foundry:attribution:first-touch:v1";
const SESSION_IDLE_MS = 30 * 60000;
let queue: Event[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let sending = false;
let inMemoryVisitor: string = crypto.randomUUID();
let inMemorySession: string = crypto.randomUUID();
let lastSeen = 0;
let newlyCreated = false;

/** Whether this browser sends analytics: never in development, under automation, or with Do Not
 * Track or Global Privacy Control. */
export const analyticsEnabled = () =>
  !import.meta.env.DEV &&
  !navigator.webdriver &&
  navigator.doNotTrack !== "1" &&
  !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
const enabled = analyticsEnabled;
const token = (value: string | null) =>
  value && /^[a-z0-9._+-]{1,64}$/i.test(value) ? value : undefined;

const validReferrerDomain = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().toLowerCase();
  return /^(?=.{1,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(trimmed) ? trimmed : undefined;
};

function currentExternalReferrerDomain(): string | undefined {
  if (typeof document === "undefined" || typeof location === "undefined") return undefined;
  try {
    const referrer = document.referrer ? new URL(document.referrer) : undefined;
    if (referrer && referrer.hostname !== location.hostname) {
      return validReferrerDomain(referrer.hostname);
    }
  } catch {
    /* Referrer may be an invalid URL; omit it. */
  }
  return undefined;
}

function readStoredAttribution(): FirstTouchAttribution | undefined {
  if (typeof localStorage === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return undefined;
    const cleaned: FirstTouchAttribution = {};
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"] as const) {
      const value = token(typeof parsed[key] === "string" ? parsed[key] : null);
      if (value) cleaned[key] = value;
    }
    const referrerDomain = validReferrerDomain(parsed.referrerDomain);
    if (referrerDomain) cleaned.referrerDomain = referrerDomain;
    if (typeof parsed.landingPath === "string" && /^\/[A-Za-z0-9._~:/-]{0,199}$/.test(parsed.landingPath)) {
      cleaned.landingPath = parsed.landingPath;
    }
    if (typeof parsed.capturedAt === "string" && parsed.capturedAt.length <= 40) {
      cleaned.capturedAt = parsed.capturedAt;
    }
    return Object.keys(cleaned).length ? cleaned : undefined;
  } catch {
    return undefined;
  }
}

/** Captures first-touch UTM, ?ref=, and external referrer domain once in localStorage on landing. */
export function captureFirstTouchAttribution(): FirstTouchAttribution | undefined {
  const existing = readStoredAttribution();
  if (existing) return existing;
  if (typeof location === "undefined") return undefined;
  const params = new URLSearchParams(location.search);
  const next: FirstTouchAttribution = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"] as const) {
    const value = token(params.get(key));
    if (value) next[key] = value;
  }
  const referrerDomain = currentExternalReferrerDomain();
  if (referrerDomain) next.referrerDomain = referrerDomain;
  if (!Object.keys(next).length) return undefined;
  next.landingPath = routePattern(location.pathname, location.hostname);
  next.capturedAt = new Date().toISOString();
  try {
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable; return the captured object in memory for this page view.
  }
  return next;
}

/** Reads (or lazily captures) first-touch attribution for attaching to account registration. */
export function readFirstTouchAttribution(): FirstTouchAttribution | undefined {
  return readStoredAttribution() || captureFirstTouchAttribution();
}

function identity() {
  let visitorId = inMemoryVisitor;
  let sessionId = inMemorySession;
  const now = Date.now();
  try {
    const savedVisitor = localStorage.getItem(VISITOR_KEY);
    if (savedVisitor && /^[0-9a-f-]{36}$/i.test(savedVisitor)) visitorId = savedVisitor;
    else {
      visitorId = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, visitorId);
      newlyCreated = true;
    }
    const savedSession = sessionStorage.getItem(SESSION_KEY);
    if (savedSession) {
      const parsed = JSON.parse(savedSession) as { id?: string; at?: number };
      if (
        parsed.id &&
        /^[0-9a-f-]{36}$/i.test(parsed.id) &&
        parsed.at &&
        now - parsed.at < SESSION_IDLE_MS
      )
        sessionId = parsed.id;
      else sessionId = crypto.randomUUID();
    } else sessionId = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: sessionId, at: now }));
  } catch {
    if (now - lastSeen >= SESSION_IDLE_MS) inMemorySession = crypto.randomUUID();
    visitorId = inMemoryVisitor;
    sessionId = inMemorySession;
  }
  lastSeen = now;
  return { visitorId, sessionId };
}

/** This browser's analytics visitor id, the same one its events carry. */
export const analyticsVisitorId = () => identity().visitorId;

function device(): Event["device"] {
  const width = window.innerWidth;
  if (!Number.isFinite(width)) return "unknown";
  return width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}
function browser(): Event["browser"] {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "edge";
  if (/SamsungBrowser\//.test(ua)) return "samsung";
  if (/OPR\//.test(ua)) return "opera";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = undefined;
    void flushEvents();
  }, 1200);
}

export function trackEvent(name: EventName, detail: Pick<Event, "workflow" | "props"> = {}) {
  if (!enabled() || isPreviewModeActive()) return;
  const { visitorId, sessionId } = identity();
  const application = routeApplication(location.pathname, location.hostname);
  const event: Event = {
    id: crypto.randomUUID(),
    name,
    visitorId,
    sessionId,
    ts: new Date().toISOString(),
    route: routePattern(location.pathname, location.hostname),
    device: device(),
    browser: browser(),
    ...detail
  };
  if (name === "page.viewed") {
    const firstTouch = captureFirstTouchAttribution();
    event.props = { application, ...(detail.props || {}) };
    if (newlyCreated) {
      event.newVisitor = true;
      newlyCreated = false;
    }
    const referrerDomain = currentExternalReferrerDomain() || firstTouch?.referrerDomain;
    if (referrerDomain) event.referrerDomain = referrerDomain;
    const params = new URLSearchParams(location.search),
      utm: NonNullable<Event["utm"]> = {};
    for (const key of ["source", "medium", "campaign", "term", "content"] as const) {
      const value = token(params.get(`utm_${key}`)) || firstTouch?.[`utm_${key}`];
      if (value) utm[key] = value;
    }
    if (Object.keys(utm).length) event.utm = utm;
    const ref = token(params.get("ref")) || firstTouch?.ref;
    if (ref) event.ref = ref;
  }
  queue.push(event);
  if (queue.length > 100) queue = queue.slice(-100);
  schedule();
}

export function trackPageView() {
  captureFirstTouchAttribution();
  trackEvent("page.viewed");
}
export function trackClientError(kind: "page" | "script" | "rejection") {
  trackEvent("client.error", { props: { kind } });
}
export function trackWorkflow(id: WorkflowId, step: string, outcome: Outcome = "step") {
  trackEvent("workflow.progress", { workflow: { id, step, outcome } });
}

export async function flushEvents(): Promise<void> {
  if (sending || !queue.length || !enabled()) return;
  if (isPreviewModeActive()) {
    queue = [];
    return;
  }
  sending = true;
  const batch = queue.splice(0, 50);
  try {
    await request("/analytics/events", "POST", { events: batch }, { keepalive: true, safeRead: true });
  } catch (error) {
    // Drop non-retryable validation, permission, or preview rejections so one bad event never loops forever.
    const permanent =
      error instanceof ServiceError &&
      ["VALIDATION", "PERMISSION", "PREVIEW_MODE_READ_ONLY"].includes(error.code);
    if (!permanent) queue = [...batch, ...queue].slice(-100);
  } finally {
    sending = false;
    if (queue.length) {
      timer = setTimeout(() => {
        timer = undefined;
        void flushEvents();
      }, 10000);
    }
  }
}

if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushEvents();
  });
