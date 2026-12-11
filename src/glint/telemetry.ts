import { API_BASE, isPreviewModeActive } from "../services/api";
import { detectGlintDeviceClass } from "./surface";

export type GlintTelemetryCrash = {
  message: string;
  stack: string;
  at?: string;
};

export type GlintTelemetryEventPayload = {
  gameId: string;
  sessionId: string;
  browser: string;
  gpu: string;
  device: "desktop" | "mobile" | "tablet";
  sessionSeconds: number;
  crashes: GlintTelemetryCrash[];
};

const TELEMETRY_URL = `${API_BASE}/glint/telemetry/events`;

let cachedGpu: string | undefined;

export function detectBrowserName(): string {
  if (typeof navigator === "undefined" || !navigator.userAgent) return "Unknown";
  const ua = navigator.userAgent;
  if (/Edg\//i.test(ua)) return "Edge";
  if (/OPR\/|Opera/i.test(ua)) return "Opera";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Chrome\/|CriOS\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Unknown";
}

export function detectGpuRenderer(): string {
  if (cachedGpu !== undefined) return cachedGpu;
  if (typeof document === "undefined") {
    cachedGpu = "Unknown";
    return cachedGpu;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) {
      cachedGpu = "Unknown";
      return cachedGpu;
    }
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    const raw = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const cleaned = typeof raw === "string" ? raw.trim().slice(0, 120) : "";
    cachedGpu = cleaned || "Unknown";
  } catch {
    cachedGpu = "Unknown";
  }
  return cachedGpu;
}

export function sanitizeCrashEntry(input: { message?: unknown; stack?: unknown; at?: unknown }): GlintTelemetryCrash | null {
  const message = String(input.message ?? "").trim().slice(0, 400);
  if (!message) return null;
  const stack = String(input.stack ?? "").trim().slice(0, 1500);
  const at = typeof input.at === "string" && !Number.isNaN(Date.parse(input.at)) ? input.at : new Date().toISOString();
  return { message, stack, at };
}

/**
 * Dispatches a real runtime telemetry/crash beacon to `POST /api/glint/telemetry/events`.
 * Uses `navigator.sendBeacon` (with `text/plain` JSON, accepted ahead of CSRF by the backend)
 * during page unload/tab-hide so session duration and runtime crashes are never dropped.
 */
export function sendGlintTelemetryBeacon(
  input: {
    gameId: string;
    sessionId: string;
    sessionSeconds: number;
    crashes?: GlintTelemetryCrash[];
  },
  options: { beacon?: boolean } = {},
): boolean {
  if (isPreviewModeActive()) return false;
  const gameId = input.gameId.trim().slice(0, 160);
  const sessionId = input.sessionId.trim().slice(0, 100);
  if (!gameId || sessionId.length < 4) return false;

  const sessionSeconds = Math.max(0, Math.min(86400, Math.round(input.sessionSeconds)));
  const crashes = (input.crashes || []).slice(0, 10);
  if (sessionSeconds === 0 && crashes.length === 0) return false;

  const payload: GlintTelemetryEventPayload = {
    gameId,
    sessionId,
    browser: detectBrowserName().slice(0, 80),
    gpu: detectGpuRenderer().slice(0, 120),
    device: detectGlintDeviceClass(),
    sessionSeconds,
    crashes,
  };
  const body = JSON.stringify(payload);

  if (options.beacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const sent = navigator.sendBeacon(TELEMETRY_URL, new Blob([body], { type: "text/plain;charset=UTF-8" }));
      if (sent) return true;
    } catch {
      // Fall through to keepalive fetch when sendBeacon is unavailable or rejects.
    }
  }

  if (typeof fetch !== "function") return false;
  try {
    void fetch(TELEMETRY_URL, {
      method: "POST",
      headers: {
        "Content-Type": options.beacon ? "text/plain;charset=UTF-8" : "application/json",
      },
      body,
      keepalive: true,
      credentials: "include",
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
