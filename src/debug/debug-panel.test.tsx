// @vitest-environment jsdom
import React, { act, Suspense, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  authClient,
  clearSessionState,
  isPreviewModeActive,
  isRealDebugCapable,
  request,
  setClientPreviewOverrides,
  setPreviewHeaderProvider,
  subscribeDebugCapable
} from "../services/api";
import { connectionRecovery } from "../services/connection";
import {
  detectGlintDeviceClass,
  isGlintMobileApp,
  isGlintTouchDevice
} from "../glint/surface";
import { connectAlloyLive } from "../alloy/live";
import { AnalyticsConsent } from "../components/AnalyticsConsent";
import { PolicyNotices } from "../components/PolicyNotices";
import { AppProvider, useApp } from "../app/state";
import { PERSONA_PRESETS } from "./presets";
import {
  cleanServerOverrides,
  decodeBase64UrlUtf8,
  decodePreviewHeader,
  encodeBase64UrlUtf8,
  encodePreviewHeader,
  hasActiveOverrides,
  PREVIEW_STORAGE_KEY,
  previewStore,
  summarizePreview
} from "./previewStore";
import DebugPanelHost from "./DebugPanelHost";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function sessionBody(overrides: Record<string, unknown> = {}) {
  return {
    application: "foundry",
    providers: [],
    csrfToken: "csrf-debug-test",
    profileId: "founder-1",
    account: {
      email: "founder@example.test",
      emailVerified: true,
      hasPassword: true,
      providers: [],
      emailNotifications: true,
      fullAccess: true
    },
    ...overrides
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  previewStore.teardown();
  setPreviewHeaderProvider(null);
  setClientPreviewOverrides(null);
  clearSessionState("foundry");
  connectionRecovery.retry();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  previewStore.teardown();
  setPreviewHeaderProvider(null);
  setClientPreviewOverrides(null);
  clearSessionState("foundry");
  connectionRecovery.retry();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Debug Panel Preview Encoding & Presets", () => {
  it("encodes and decodes base64url UTF-8 JSON without padding or unsafe characters", () => {
    const raw = JSON.stringify({
      tier: "free",
      fullAccess: false,
      maintenance: { level: "warning", message: "Maintenance at 12:00 UTC + café 🚀" }
    });
    const encoded = encodeBase64UrlUtf8(raw);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeBase64UrlUtf8(encoded)).toBe(raw);

    const header = encodePreviewHeader({
      tier: "free",
      fullAccess: false,
      authState: "real",
      perspective: "default",
      screenMode: "real",
      maintenance: { level: "warning", message: "Maintenance at 12:00 UTC + café 🚀" }
    });
    expect(header).toBeTruthy();
    expect(header).not.toMatch(/[+/=]/);
    expect(decodePreviewHeader(header!)).toEqual({
      tier: "free",
      fullAccess: false,
      maintenance: { level: "warning", message: "Maintenance at 12:00 UTC + café 🚀" }
    });
  });

  it("returns null preview header when no server overrides are active", () => {
    expect(encodePreviewHeader({})).toBeNull();
    expect(
      encodePreviewHeader({
        authState: "real",
        workspaceAreasMode: "real",
        perspective: "default",
        screenMode: "real"
      })
    ).toBeNull();
    expect(cleanServerOverrides({ amity: {}, featureOverrides: {}, restrictions: {} })).toEqual({});
  });

  it("includes all 9 persona presets and applies mobile & touch overrides cleanly", () => {
    expect(PERSONA_PRESETS).toHaveLength(9);
    const ids = PERSONA_PRESETS.map(p => p.id);
    expect(ids).toEqual([
      "real",
      "cold-visitor",
      "unverified-signup",
      "day1-free",
      "pro-creator-no-payouts",
      "studio-seller-ready",
      "probation-tester",
      "top-tier-tester",
      "mobile-player-exhausted"
    ]);

    const fetcher = vi.fn(async (url: string) => {
      if (url.endsWith("/auth/session")) return jsonResponse(sessionBody({ debugCapable: true }));
      return jsonResponse({ active: false, overrides: null });
    });
    vi.stubGlobal("fetch", fetcher);

    previewStore.init();
    previewStore.applyPreset("mobile-player-exhausted");
    const snap = previewStore.getSnapshot();
    expect(snap.server).toMatchObject({
      fullAccess: false,
      tier: "free",
      screenMode: "mobile",
      glintMeter: "free_exhausted"
    });
    expect(snap.client).toMatchObject({
      screenMode: "mobile",
      touchEmulation: "coarse"
    });
    expect(detectGlintDeviceClass()).toBe("mobile");
    expect(isGlintTouchDevice()).toBe(true);
    expect(isGlintMobileApp()).toBe(false);
    expect(isPreviewModeActive()).toBe(true);
    expect(summarizePreview(snap)).toContain("0m Exhausted");

    previewStore.updateServer({ screenMode: "mobile_app" });
    expect(isGlintMobileApp()).toBe(true);
    expect(detectGlintDeviceClass()).toBe("mobile");

    previewStore.applyPreset("real");
    expect(hasActiveOverrides(previewStore.getSnapshot())).toBe(false);
    expect(isPreviewModeActive()).toBe(false);
    expect(window.sessionStorage.getItem(PREVIEW_STORAGE_KEY)).toBeNull();
  });
});

describe("Zero-Leakage Capability Gate & API Wire Headers", () => {
  it("never loads or mounts the lazy debug panel when isRealDebugCapable() is false", async () => {
    let sessionCalls = 0;
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname.replace(/^\/api/, "");
      if (path === "/auth/session") {
        sessionCalls++;
        if (sessionCalls === 1) {
          return jsonResponse(
            sessionBody({
              account: {
                email: "regular@example.test",
                emailVerified: true,
                hasPassword: true,
                providers: [],
                emailNotifications: true,
                fullAccess: false
              }
            })
          );
        }
        if (sessionCalls === 2) {
          return jsonResponse(sessionBody({ debugCapable: true }));
        }
        return jsonResponse({
          application: "foundry",
          providers: [],
          csrfToken: "csrf-sim",
          profileId: null,
          account: null,
          previewActive: true
        });
      }
      if (path === "/auth/logout" && init?.method === "POST") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ active: false, overrides: null });
    });
    vi.stubGlobal("fetch", fetcher);

    await authClient.session();
    expect(isRealDebugCapable()).toBe(false);

    const lazyLoader = vi.fn(async () => ({ default: DebugPanelHost }));
    const LazyPanel = React.lazy(lazyLoader);
    function Gate() {
      const capable = useSyncExternalStore(
        subscribeDebugCapable,
        isRealDebugCapable,
        () => false
      );
      if (!capable) return null;
      return (
        <Suspense fallback={null}>
          <LazyPanel />
        </Suspense>
      );
    }

    await act(async () => root.render(<Gate />));
    expect(lazyLoader).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe("");

    // Now simulate a fullAccess session returning debugCapable: true.
    await act(async () => {
      await authClient.session();
    });
    expect(isRealDebugCapable()).toBe(true);
    expect(lazyLoader).toHaveBeenCalledTimes(1);

    // Even when simulating signed_out with previewActive: true, real capability stays true.
    await act(async () => {
      await authClient.session();
    });
    expect(isRealDebugCapable()).toBe(true);

    // Explicit logout clears realDebugCapable.
    await act(async () => {
      await authClient.logout();
    });
    expect(isRealDebugCapable()).toBe(false);
  });

  it("attaches X-Foundry-Preview, X-Foundry-Screen, X-Foundry-Client and handles 409 PREVIEW_MODE_READ_ONLY", async () => {
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname.replace(/^\/api/, "");
      if (path === "/auth/session") return jsonResponse(sessionBody({ debugCapable: true }));
      if (path === "/profiles/me" && init?.method === "PATCH") {
        return jsonResponse(
          {
            error: {
              code: "PREVIEW_MODE_READ_ONLY",
              message: "Blocked in Preview Mode (read-only). Reset to Real Account to make changes."
            }
          },
          409
        );
      }
      return jsonResponse({});
    });
    vi.stubGlobal("fetch", fetcher);

    const headerValue = encodePreviewHeader({ fullAccess: false, tier: "free", screenMode: "mobile_app" });
    setPreviewHeaderProvider(() => ({
      previewHeader: headerValue,
      screenMode: "mobile_app",
      clientMode: "mobile"
    }));

    const blockedEvents: string[] = [];
    const onBlocked = (event: Event) => {
      blockedEvents.push((event as CustomEvent<{ message?: string }>).detail?.message || "");
    };
    window.addEventListener("foundry:preview-blocked", onBlocked);

    await authClient.session();
    await expect(request("/profiles/me", "PATCH", { headline: "Should fail" })).rejects.toMatchObject({
      code: "PREVIEW_MODE_READ_ONLY"
    });

    window.removeEventListener("foundry:preview-blocked", onBlocked);

    const mutationCall = fetcher.mock.calls.find(
      ([url, init]) => String(url).endsWith("/profiles/me") && init?.method === "PATCH"
    );
    expect(mutationCall?.[1]?.headers).toMatchObject({
      "X-Foundry-Preview": headerValue,
      "X-Foundry-Screen": "mobile",
      "X-Foundry-Client": "mobile"
    });
    expect(blockedEvents).toEqual([
      "Blocked in Preview Mode (read-only). Reset to Real Account to make changes."
    ]);
  });
});

describe("DebugPanelHost UI, Active Preview Bar, Reset & Read-Only Toast", () => {
  it("opens via custom event and Ctrl+Shift+D, shows PreviewBar, handles 409 toast, syncs, and resets", async () => {
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname.replace(/^\/api/, "");
      if (path === "/auth/session") return jsonResponse(sessionBody({ debugCapable: true }));
      if (path === "/debug/preview" && (!init?.method || init.method === "GET")) {
        return jsonResponse({ active: false, overrides: null });
      }
      if (path === "/debug/preview" && (init?.method === "PUT" || init?.method === "DELETE")) {
        return jsonResponse({ ok: true });
      }
      if (path === "/projects" && init?.method === "POST") {
        return jsonResponse(
          {
            error: {
              code: "PREVIEW_MODE_READ_ONLY",
              message: "Blocked in Preview Mode (read-only). Reset to Real Account to make changes."
            }
          },
          409
        );
      }
      return jsonResponse({});
    });
    vi.stubGlobal("fetch", fetcher);

    await authClient.session();
    await act(async () => root.render(<DebugPanelHost />));

    // Drawer is collapsed by default.
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector('[aria-label="Active Preview Mode"]')).toBeNull();

    // Open via AccountMenu custom event.
    await act(async () => {
      window.dispatchEvent(new CustomEvent("foundry:open-debug-panel"));
    });
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();

    // Click the "Unverified New Signup" preset.
    const presetBtn = [...container.querySelectorAll("button")].find(
      b => b.textContent === "Unverified New Signup"
    )!;
    await act(async () => {
      presetBtn.click();
    });

    const bar = container.querySelector('[aria-label="Active Preview Mode"]');
    expect(bar).not.toBeNull();
    expect(bar?.textContent).toContain("Previewing as:");
    expect(bar?.textContent).toContain("Unverified Email");
    expect(bar?.textContent).toContain("Free");
    expect(bar?.textContent).toContain("Read-Only");

    // Enable cross-app sync toggle -> calls PUT /debug/preview.
    const syncCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => {
      syncCheckbox.click();
    });
    const putCalls = fetcher.mock.calls.filter(
      ([url, init]) => url.endsWith("/debug/preview") && init?.method === "PUT"
    );
    expect(putCalls).toHaveLength(1);
    expect(JSON.parse(String(putCalls[0][1]?.body))).toEqual({
      overrides: {
        fullAccess: false,
        tier: "free",
        authState: "unverified_email",
        glintMeter: "unverified_15m"
      }
    });

    // Triggering a mutation hits 409 and renders inline read-only toast in PreviewBar.
    await act(async () => {
      await expect(request("/projects", "POST", { title: "Blocked" })).rejects.toMatchObject({
        code: "PREVIEW_MODE_READ_ONLY"
      });
    });
    const toast = container.querySelector('[role="status"]');
    expect(toast?.textContent).toContain("Blocked in Preview Mode (read-only)");

    // Close drawer via Ctrl+Shift+D.
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "D", ctrlKey: true, shiftKey: true })
      );
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    // Click "Reset to Real" in PreviewBar -> clears overrides and calls DELETE /debug/preview.
    const resetBtn = [...container.querySelectorAll("button")].find(
      b => b.textContent === "Reset to Real"
    )!;
    await act(async () => {
      resetBtn.click();
    });
    expect(container.querySelector('[aria-label="Active Preview Mode"]')).toBeNull();
    expect(isPreviewModeActive()).toBe(false);
    const deleteCalls = fetcher.mock.calls.filter(
      ([url, init]) => url.endsWith("/debug/preview") && init?.method === "DELETE"
    );
    expect(deleteCalls.length).toBeGreaterThanOrEqual(1);
  });

  it("pauses Alloy SSE while preview mode is active and previews AnalyticsConsent without mutating real choice", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new ReadableStream({ start(c) { c.close(); } }), {
        status: 200,
        headers: { "Content-Type": "text/event-stream" }
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    // Activate preview header before connecting Alloy SSE.
    setPreviewHeaderProvider(() => ({
      previewHeader: encodePreviewHeader({ fullAccess: false })
    }));
    const disconnect = connectAlloyLive(1, vi.fn(), vi.fn(), vi.fn());
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
    disconnect();

    // AnalyticsConsent preview forces banner visible without touching real window.foundryAnalytics.
    const setChoice = vi.fn();
    window.foundryAnalytics = {
      available: true,
      choice: () => "denied",
      setChoice,
      route: () => undefined
    };
    setClientPreviewOverrides({ analyticsConsent: "undecided" });
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/workspace"]}>
          <AnalyticsConsent />
        </MemoryRouter>
      )
    );
    expect(container.querySelector(".analytics-consent")).not.toBeNull();
    const acceptBtn = [...container.querySelectorAll("button")].find(
      b => b.textContent === "Accept analytics"
    )!;
    await act(async () => acceptBtn.click());
    expect(setChoice).not.toHaveBeenCalled();
    expect(container.querySelector(".analytics-consent")).toBeNull();
    delete window.foundryAnalytics;
  });

  it("bypasses newestIdentity latch when previewActive is true and renders PolicyNotices overrides", async () => {
    let phase = 1;
    const fetcher = vi.fn(async (url: string) => {
      const path = new URL(url).pathname.replace(/^\/api/, "");
      if (path === "/auth/session") {
        if (phase === 1) {
          return jsonResponse(
            sessionBody({
              debugCapable: true,
              account: {
                email: "founder@example.test",
                emailVerified: true,
                hasPassword: true,
                providers: [],
                emailNotifications: true,
                fullAccess: true,
                identityVerified: true,
                identityStatus: "verified",
                identityRevision: 5
              }
            })
          );
        }
        return jsonResponse(
          sessionBody({
            debugCapable: true,
            previewActive: true,
            account: {
              email: "founder@example.test",
              emailVerified: true,
              hasPassword: true,
              providers: [],
              emailNotifications: true,
              fullAccess: false,
              identityVerified: false,
              identityStatus: "not-started",
              identityRevision: 1
            }
          })
        );
      }
      if (path === "/view") {
        return jsonResponse({
          schemaVersion: 6,
          revision: phase,
          session: { profileId: "founder-1" },
          profiles: [],
          projects: [],
          roles: [],
          applications: [],
          expressionsOfInterest: [],
          savedSearches: [],
          invitations: [],
          offers: [],
          memberships: [],
          updates: [],
          milestones: [],
          saved: [],
          notifications: [],
          media: [],
          reports: [],
          blockedPeople: []
        });
      }
      if (path === "/platform/state") {
        return jsonResponse({
          maintenance: { active: false, message: "", level: "info" },
          registrationOpen: true,
          features: []
        });
      }
      return jsonResponse([]);
    });
    vi.stubGlobal("fetch", fetcher);

    let capturedApp: ReturnType<typeof useApp> | undefined;
    function AppProbe() {
      const app = useApp();
      capturedApp = app;
      return (
        <>
          <span data-identity>{app.account?.identityStatus || "none"}</span>
          <PolicyNotices />
        </>
      );
    }

    await act(async () =>
      root.render(
        <MemoryRouter>
          <AppProvider>
            <AppProbe />
          </AppProvider>
        </MemoryRouter>
      )
    );
    expect(capturedApp?.account?.identityStatus).toBe("verified");
    expect(capturedApp?.account?.identityVerified).toBe(true);
    expect(capturedApp?.realDebugCapable).toBe(true);

    // Downgrade Didit status from rev 5 -> rev 1 under previewActive: true.
    phase = 2;
    setPreviewHeaderProvider(() => ({
      previewHeader: encodePreviewHeader({ identityStatus: "not-started" })
    }));
    await act(async () => {
      await capturedApp?.refreshAccount();
    });
    expect(capturedApp?.account?.identityStatus).toBe("not-started");
    expect(capturedApp?.account?.identityVerified).toBe(false);
    expect(capturedApp?.previewActive).toBe(true);

    // Preview express PolicyNotices banner without auto-posting /auth/policy-notices/seen.
    await act(async () => {
      setClientPreviewOverrides({ policyNotice: "express" });
    });
    expect(container.textContent).toContain("Terms of Service Updated");
    expect(container.textContent).toContain("Agree and Continue");

    // Hide PolicyNotices via "none" override.
    await act(async () => {
      setClientPreviewOverrides({ policyNotice: "none" });
    });
    expect(container.textContent).not.toContain("Terms of Service Updated");
  });
});
