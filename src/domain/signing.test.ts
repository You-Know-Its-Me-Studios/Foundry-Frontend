import { afterEach, beforeEach, it, expect, vi } from "vitest";
let calls: { url: string; init: RequestInit }[];
beforeEach(() => {
  vi.resetModules();
  calls = [];
  const events = new EventTarget();
  vi.stubGlobal("window", {
    location: new URL("https://joinfoundry.xyz/workspace/agreements"),
    dispatchEvent: events.dispatchEvent.bind(events),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events)
  });
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify(
          url.endsWith("/auth/session")
            ? {
                profileId: "member",
                account: { emailVerified: true },
                application: "foundry",
                providers: [],
                csrfToken: "isolated-csrf"
              }
            : { attemptId: "server-bound-attempt" }
        ),
        { status: 200 }
      );
    })
  );
});
afterEach(() => vi.unstubAllGlobals());
it("sends signing intent through credentialed CSRF-protected API requests with one /api prefix", async () => {
  const { request: apiRequest } = await import("../services/api");
  await apiRequest("/auth/identity/start", "POST", {
    disclosureVersion: "disclosure-v1",
    disclosureAccepted: true
  });
  const request = calls.at(-1)!;
  expect(request.url).toMatch(/\/api\/auth\/identity\/start$/);
  expect(request.url).not.toContain("/api/api");
  expect(request.init.credentials).toBe("include");
  expect(request.init.headers).toMatchObject({
    "X-CSRF-Token": "isolated-csrf"
  });
  expect(JSON.parse(request.init.body as string)).toEqual({
    disclosureVersion: "disclosure-v1",
    disclosureAccepted: true
  });
});
it("preserves the exact server consent and document revision without provider secrets or approval flags", async () => {
  const { agreementClient } = await import("../services/agreements");
  const p = {
    id: "commercial:current",
    version: "internal-version",
    digest: "a".repeat(64),
    title: "Foundry Commercial Access Agreement",
    url: "https://joinfoundry.xyz/commercial-access-agreement",
    status: "published" as const,
    effectiveAt: "2026-10-25T00:00:00Z"
  };
  await agreementClient.consent(p, {
    attemptId: "attempt",
    consentText: "Exact server consent"
  });
  const body = JSON.parse(calls.at(-1)!.init.body as string);
  expect(body).toEqual({
    policyId: p.id,
    version: p.version,
    digest: p.digest,
    accepted: true,
    attemptId: "attempt",
    consentText: "Exact server consent"
  });
  expect(body).not.toHaveProperty("approved");
  expect(body).not.toHaveProperty("apiKey");
});
