import { API_BASE, applicationProfile, isPreviewModeActive } from "../services/api";
import { currentApplication } from "../services/application";
import { trackClientError, trackPageView } from "./siteActivity";

const TELEMETRY_URL = `${API_BASE}/telemetry`;

function sendTelemetryBeacon(payload: { browser: string; area: string; event: string }, onFail: () => void) {
  const body = JSON.stringify(payload);
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      if (navigator.sendBeacon(TELEMETRY_URL, new Blob([body], { type: "text/plain;charset=UTF-8" }))) {
        return;
      }
    } catch {
      /* Fall back to keepalive fetch below. */
    }
  }
  if (typeof fetch !== "function") {
    onFail();
    return;
  }
  void fetch(TELEMETRY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body,
    keepalive: true,
    credentials: "include"
  })
    .then(response => {
      if (!response.ok) onFail();
    })
    .catch(onFail);
}
export function pageArea(path = window.location.pathname) {
  if (window.location.hostname.startsWith("alloy.") || path.startsWith("/alloy")) return "alloy";
  if (path === "/") return "home";
  if (/^\/register/.test(path)) return "registration";
  if (/^\/(?:sign-in|forgot-password|reset-password)/.test(path)) return "sign-in";
  if (/^\/projects\/(?:new|[^/]+\/edit)/.test(path)) return "project-editor";
  if (/^\/projects\/[^/]+/.test(path)) return "project";
  if (/^\/(?:projects|people|roles)(?:\/|$)/.test(path)) return "discovery";
  if (path.startsWith("/marketplace")) return "marketplace";
  if (path.startsWith("/learning")) return "learning";
  if (/pricing|billing/.test(path)) return "billing";
  if (path.startsWith("/workspace")) return "workspace";
  return "other";
}
const sent = new Set<string>();
export function reportBrowserEvent(
  event: "view" | "page-error" | "script-error" | "unhandled-rejection"
) {
  if (isPreviewModeActive()) return;
  if (event === "view") trackPageView();
  else
    trackClientError(
      event === "page-error" ? "page" : event === "script-error" ? "script" : "rejection"
    );
  if (
    import.meta.env.DEV ||
    navigator.webdriver ||
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  )
    return;
  try {
    const area = pageArea(),
      key = `${new Date().toISOString().slice(0, 10)}:${applicationProfile(currentApplication()) || "visitor"}:${event}:${area}`;
    if (sent.has(key)) return;
    sent.add(key);
    let browser = sessionStorage.getItem("foundry-launch-session");
    if (!browser) {
      browser = crypto.randomUUID();
      sessionStorage.setItem("foundry-launch-session", browser);
    }
    // No location, search parameters, exception messages, stacks, or user content.
    sendTelemetryBeacon({ browser, area, event }, () => {
      sent.delete(key);
    });
  } catch {
    /* Storage or analytics failure must never prevent using the application. */
  }
}
export function installErrorReporting() {
  window.addEventListener("error", () => reportBrowserEvent("script-error"));
  window.addEventListener("unhandledrejection", () => reportBrowserEvent("unhandled-rejection"));
}
