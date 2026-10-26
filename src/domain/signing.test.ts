import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { verificationLabels } from "./signing";
let calls: { url: string; init: RequestInit }[];
beforeEach(() => {
  vi.resetModules();
  calls = [];
  vi.stubGlobal("window", {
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
                csrfToken: "isolated-csrf",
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
  const { discordClient } = await import("../services/discord");
  await discordClient.startIdentity("Renée O’Connor", "disclosure-v1");
  const request = calls.at(-1)!;
  expect(request.url).toMatch(/\/api\/discord\/identity\/start$/);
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
  const { discordClient } = await import("../services/discord");
  const p = {
    id: "commercial:current",
    version: "internal-version",
    digest: "a".repeat(64),
    title: "Foundry Commercial Access Agreement",
    url: "https://joinfoundry.xyz/commercial-access-agreement",
    status: "published" as const,
    effectiveAt: "2026-10-25T00:00:00Z",
  };
  await discordClient.consent(p, "discord-identity", {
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
    discordUserId: "discord-identity",
    attemptId: "attempt",
    legalName: "Sukarno",
    consentText: "Exact server consent",
  });
  expect(body).not.toHaveProperty("approved");
  expect(body).not.toHaveProperty("apiKey");
});
it("keeps demo requests within the blocked demo API instead of production Discord routes", async () => {
  vi.stubGlobal("window", {
    location: { hostname: "demo.joinfoundry.xyz" },
    dispatchEvent: vi.fn(),
  });
  const { discordClient } = await import("../services/discord");
  await discordClient.connect();
  expect(calls.at(-1)!.url).toMatch(
    /\/api\/showcase\/domain\/discord\/connect$/,
  );
});
it("keeps mismatch and review distinct from a successful identity check", () => {
  expect(verificationLabels["name-mismatch"]).toBe("Name Needs Correction");
  expect(verificationLabels["in-review"]).toBe("Verification Under Review");
  expect(verificationLabels.approved).toBe("Identity Verified");
});
