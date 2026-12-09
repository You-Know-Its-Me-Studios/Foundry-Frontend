// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  detectBrowserName,
  sanitizeCrashEntry,
  sendGlintTelemetryBeacon,
} from "./telemetry";

describe("Glint runtime telemetry beacon", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sanitizes crash entries and drops empty messages", () => {
    expect(sanitizeCrashEntry({ message: "   ", stack: "at foo.js:1" })).toBeNull();
    const entry = sanitizeCrashEntry({
      message: "Uncaught ReferenceError: sprite is not defined",
      stack: "at update (game.js:42)",
    });
    expect(entry).not.toBeNull();
    expect(entry!.message).toBe("Uncaught ReferenceError: sprite is not defined");
    expect(entry!.stack).toBe("at update (game.js:42)");
    expect(Number.isNaN(Date.parse(entry!.at!))).toBe(false);
  });

  it("dispatches text/plain JSON via navigator.sendBeacon on unload beacons", async () => {
    const sendBeacon = vi.fn(() => true);
    Object.defineProperty(navigator, "sendBeacon", {
      configurable: true,
      value: sendBeacon,
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const ok = sendGlintTelemetryBeacon(
      {
        gameId: "game-42",
        sessionId: "sess-123456",
        sessionSeconds: 74,
        crashes: [
          {
            message: "WebGL context lost",
            stack: "at render (main.js:88)",
            at: "2026-12-09T10:00:00.000Z",
          },
        ],
      },
      { beacon: true },
    );

    expect(ok).toBe(true);
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();

    const [url, blob] = sendBeacon.mock.calls[0] as unknown as [string, Blob];
    expect(url).toMatch(/\/glint\/telemetry\/events$/);
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toContain("text/plain");
    const raw = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    const payload = JSON.parse(raw);
    expect(payload).toEqual(
      expect.objectContaining({
        gameId: "game-42",
        sessionId: "sess-123456",
        sessionSeconds: 74,
        browser: detectBrowserName(),
        device: expect.stringMatching(/^(desktop|mobile|tablet)$/),
        crashes: [
          {
            message: "WebGL context lost",
            stack: "at render (main.js:88)",
            at: "2026-12-09T10:00:00.000Z",
          },
        ],
      }),
    );
  });

  it("falls back to keepalive fetch for in-session telemetry beats and skips empty payloads", () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal("fetch", fetchSpy);

    expect(
      sendGlintTelemetryBeacon({ gameId: "", sessionId: "sess-123456", sessionSeconds: 10 }),
    ).toBe(false);
    expect(
      sendGlintTelemetryBeacon({ gameId: "game-42", sessionId: "sess-123456", sessionSeconds: 0 }),
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    const ok = sendGlintTelemetryBeacon({
      gameId: "game-42",
      sessionId: "sess-123456",
      sessionSeconds: 60,
    });
    expect(ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/glint\/telemetry\/events$/);
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    expect(init.credentials).toBe("include");
    const parsed = JSON.parse(String(init.body));
    expect(parsed.gameId).toBe("game-42");
    expect(parsed.sessionSeconds).toBe(60);
    expect(parsed.crashes).toEqual([]);
  });
});
