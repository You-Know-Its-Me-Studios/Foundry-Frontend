import { afterEach, describe, it, expect, vi } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
describe("HTTP Service Boundary", () => {
  it("keeps setup confirmation responses separate from enrollment secrets and submits only the bound email proof", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          csrfToken: "isolated",
          profileId: "isolated-account",
          account: null,
        }),
      )
      .mockResolvedValueOnce(json({ confirmationRequired: true }))
      .mockResolvedValueOnce(json({ confirmed: true }))
      .mockResolvedValueOnce(new Response(undefined, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(authClient.mfa.enrollment()).resolves.toEqual({
      confirmationRequired: true,
    });
    await authClient.mfa.confirmEmail("isolated-bound-id", "12345678");
    expect(fetcher.mock.calls[2][0]).toMatch(
      /\/auth\/mfa\/confirmation\/email$/,
    );
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({
      confirmationId: "isolated-bound-id",
      code: "12345678",
    });
    await authClient.mfa.cancelEnrollment();
    expect(fetcher.mock.calls[3][0]).toMatch(
      /\/auth\/mfa\/enrollment\/cancel$/,
    );
    expect(fetcher.mock.calls[3][1].headers["X-CSRF-Token"]).toBe("isolated");
  });
  it("keeps one API prefix, sends credentials and CSRF, and preserves validation fields", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:3000/api/");
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            csrfToken: "csrf-test-only",
            profileId: null,
            account: null,
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "VALIDATION",
              message: "Check the amount.",
              fields: { cashMax: "Maximum must be at least the minimum." },
            },
          }),
          { status: 422 },
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const { request } = await import("./api");
    await expect(
      request("/offers", "POST", { note: "Keep this input." }),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      fields: { cashMax: "Maximum must be at least the minimum." },
    });
    expect(fetcher.mock.calls[1][0]).toBe("http://localhost:3000/api/offers");
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      credentials: "include",
      headers: { "X-CSRF-Token": "csrf-test-only" },
      body: JSON.stringify({ note: "Keep this input." }),
    });
  });
  it("returns a recoverable network error without selecting sample data", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            csrfToken: "csrf-test-only",
            profileId: null,
            account: null,
          }),
        ),
      )
      .mockRejectedValueOnce(new TypeError("Network error"));
    vi.stubGlobal("fetch", fetcher);
    const { HttpFoundry, isDemoMode } = await import("./api");
    expect(isDemoMode).toBe(false);
    await expect(new HttpFoundry().view()).rejects.toMatchObject({
      code: "STORAGE",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("keeps pending MFA login separate from an authenticated account", async () => {
    vi.stubGlobal("window", {
      location: { hostname: "localhost" },
      dispatchEvent: vi.fn(),
    });
    const challenge = {
      expiresAt: "2030-01-01T00:00:00Z",
      next: "/workspace/messages",
    };
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({ csrfToken: "initial", profileId: null, account: null }),
      )
      .mockResolvedValueOnce(json({ mfaRequired: true, ...challenge }))
      .mockResolvedValueOnce(
        json({
          csrfToken: "pending",
          profileId: null,
          account: null,
          mfaChallenge: challenge,
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(
      authClient.login(
        "isolated@example.test",
        "isolated-password",
        challenge.next,
      ),
    ).resolves.toEqual({ mfaRequired: true, ...challenge });
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
      email: "isolated@example.test",
      password: "isolated-password",
      next: challenge.next,
    });
    expect(fetcher.mock.calls[2][0]).toMatch(/\/auth\/session$/);
  });
  it("returns one-time recovery codes before any follow-up request can fail", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          csrfToken: "isolated",
          profileId: "isolated-account",
          account: null,
        }),
      )
      .mockResolvedValueOnce(json({ recoveryCodes: ["ISOLATED-CODE"] }));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(
      authClient.mfa.confirm("isolated-enrollment", "123456"),
    ).resolves.toEqual({ recoveryCodes: ["ISOLATED-CODE"] });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][0]).toMatch(
      /\/auth\/mfa\/enrollment\/confirm$/,
    );
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      credentials: "include",
      headers: { "X-CSRF-Token": "isolated" },
      body: JSON.stringify({
        enrollmentId: "isolated-enrollment",
        code: "123456",
      }),
    });
  });
  it("refreshes CSRF after challenge completion before the next mutation", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({ csrfToken: "pending", profileId: null, account: null }),
      )
      .mockResolvedValueOnce(
        json({ profileId: "isolated-account", next: "/workspace" }),
      )
      .mockResolvedValueOnce(
        json({
          csrfToken: "rotated",
          profileId: "isolated-account",
          account: null,
        }),
      )
      .mockResolvedValueOnce(json({ disabled: true }));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await authClient.mfa.challenge("ISOLATED-CODE");
    await authClient.session();
    await authClient.mfa.disable("123456");
    expect(fetcher.mock.calls[3][1].headers["X-CSRF-Token"]).toBe("rotated");
  });
});
