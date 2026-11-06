import { afterEach, beforeEach, it, expect, vi } from "vitest";
let calls: { url: string; init: RequestInit }[];
beforeEach(() => {
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.resetModules();
  calls = [];
  vi.stubGlobal("window", {
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    location: { hostname: "joinfoundry.xyz" },
    dispatchEvent: vi.fn(),
  });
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
                application: "foundry", providers: [], csrfToken: "isolated-csrf",
              }
            : { attemptId: "server-bound-attempt" },
        ),
        { status: 200 },
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());
it("sends signing intent through credentialed CSRF-protected API requests with one /api prefix", async () => {
  const { request: apiRequest } = await import("../services/api");
  await apiRequest("/auth/identity/start", "POST", {
    legalName: "Renée O’Connor",
    disclosureVersion: "disclosure-v1",
    disclosureAccepted: true,
  });
  const request = calls.at(-1)!;
  expect(request.url).toMatch(/\/api\/auth\/identity\/start$/);
  expect(request.url).not.toContain("/api/api");
  expect(request.init.credentials).toBe("include");
  expect(request.init.headers).toMatchObject({
    "X-CSRF-Token": "isolated-csrf",
  });
  expect(JSON.parse(request.init.body as string)).toEqual({
    legalName: "Renée O’Connor",
    disclosureVersion: "disclosure-v1",
    disclosureAccepted: true,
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
    effectiveAt: "2026-10-25T00:00:00Z",
  };
  await agreementClient.consent(p, {
    attemptId: "attempt",
    legalName: "Sukarno",
    consentText: "Exact server consent",
  });
  const body = JSON.parse(calls.at(-1)!.init.body as string);
  expect(body).toEqual({
    policyId: p.id,
    version: p.version,
    digest: p.digest,
    accepted: true,
    attemptId: "attempt",
    legalName: "Sukarno",
    consentText: "Exact server consent",
  });
  expect(body).not.toHaveProperty("approved");
  expect(body).not.toHaveProperty("apiKey");
});
it("keeps demo requests within the demo API rather than live agreement routes", async () => {
  vi.stubGlobal("window", {
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    location: { hostname: "demo.joinfoundry.xyz" },
    dispatchEvent: vi.fn(),
  });
  const { agreementClient } = await import("../services/agreements");
  await agreementClient.account();
  expect(calls.at(-1)!.url).toMatch(
    /\/api\/showcase\/domain\/agreements\/account$/,
  );
});
