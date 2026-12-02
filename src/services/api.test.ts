import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
function browserWindow(path = "/") {
  const events = new EventTarget();
  const dispatch = vi.fn((event: Event) => events.dispatchEvent(event));
  vi.stubGlobal("window", {
    location: new URL(path, "http://localhost"),
    dispatchEvent: dispatch,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events)
  });
  return dispatch;
}
beforeEach(() => {
  browserWindow();
  // These single-tab request tests exercise the supported storage-event fallback.
  vi.stubGlobal("BroadcastChannel", undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.useRealTimers();
});
describe("HTTP Service Boundary", () => {
  it("reports onboarding restrictions without broadcasting an account change or losing the session", async () => {
    const dispatch = browserWindow();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "ONBOARDING_REQUIRED", message: "Complete account setup." }
          }),
          { status: 403 }
        )
      );
    vi.stubGlobal("fetch", fetcher);
    const { request } = await import("./api");
    await expect(request("/restricted")).rejects.toMatchObject({ code: "ONBOARDING_REQUIRED" });
    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch.mock.calls[0][0].type).toBe("foundry-onboarding-required");
    // A GET carries no CSRF token, so it does not wait for the session request.
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it.each([
    {},
    { error: "Proxy response" },
    { application: "foundry", providers: [], csrfToken: "isolated", profileId: null },
    {
      application: "foundry",
      providers: [],
      csrfToken: "isolated",
      profileId: "member",
      account: null
    },
    {
      application: "foundry",
      providers: [],
      csrfToken: "isolated",
      profileId: null,
      account: { emailVerified: true }
    },
    {
      application: "foundry",
      providers: [],
      csrfToken: "isolated",
      profileId: null,
      account: null,
      mfaChallenge: { expiresAt: "invalid", next: "/workspace" }
    }
  ])("does not expose malformed session JSON as signed-out state: %j", async value => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(value)));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(authClient.session()).rejects.toMatchObject({
      code: "STORAGE"
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("deduplicates session reads while letting subscribers cancel independently", async () => {
    let resolveSession!: (response: Response) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<Response>(resolve => {
          resolveSession = resolve;
        })
    );
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    const first = new AbortController(),
      second = new AbortController();
    const one = expect(authClient.session(first.signal)).rejects.toMatchObject({
      name: "AbortError"
    });
    const two = authClient.session(second.signal);
    await Promise.resolve();
    first.abort();
    await one;
    resolveSession(
      new Response(
        JSON.stringify({
          application: "foundry",
          providers: [],
          csrfToken: "isolated",
          profileId: null,
          account: null
        })
      )
    );
    await expect(two).resolves.toMatchObject({
      profileId: null,
      account: null
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("lets a read alongside the session after a session ends complete instead of cancelling it", async () => {
    browserWindow();
    let signedIn = true;
    const order: string[] = [];
    const fetcher = vi.fn(async (url: string) => {
      const path = new URL(url).pathname.replace(/^\/api/, "");
      order.push(path);
      if (path === "/auth/session")
        return new Response(
          JSON.stringify({
            application: "foundry",
            providers: [],
            csrfToken: signedIn ? "member-token" : "anonymous-token",
            profileId: signedIn ? "member" : null,
            account: signedIn ? { emailVerified: true } : null
          })
        );
      if (path === "/expired") {
        signedIn = false;
        return new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Sign in." } }), { status: 401 });
      }
      // The view answers after the session request, as it usually does.
      await new Promise(resolve => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ ok: true }));
    });
    vi.stubGlobal("fetch", fetcher);
    const { authClient, request } = await import("./api");
    await authClient.session();
    await expect(request("/expired")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    order.length = 0;
    const [session, view] = await Promise.all([authClient.session(), request<{ ok: boolean }>("/view")]);
    expect(session.profileId).toBeNull();
    expect(view).toEqual({ ok: true });
    // The read waited for the replacement session, so the account change could not cancel it.
    expect(order).toEqual(["/auth/session", "/view"]);
  });
  it("does not let a pre-login session replace the new account's CSRF token", async () => {
    browserWindow();
    let reads = 0,
      resolveStale!: (value: Response) => void;
    const fetcher = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith("/auth/session")) {
        reads++;
        if (reads === 2)
          return new Promise<Response>(resolve => {
            resolveStale = resolve;
          });
        return new Response(
          JSON.stringify({
            application: "foundry",
            providers: [],
            csrfToken: reads === 1 ? "old" : "current",
            profileId: reads === 1 ? null : "member",
            account: reads === 1 ? null : { emailVerified: true }
          })
        );
      }
      if (url.endsWith("/auth/login"))
        return new Response(JSON.stringify({ profileId: "member", emailVerified: true }));
      return new Response(undefined, { status: 204 });
    });
    vi.stubGlobal("fetch", fetcher);
    const { authClient, request } = await import("./api");
    await authClient.session();
    const stale = expect(authClient.session()).rejects.toMatchObject({
      name: "AbortError"
    });
    await Promise.resolve();
    await authClient.login("isolated@example.test", "isolated-password");
    await stale;
    resolveStale(
      new Response(
        JSON.stringify({
          application: "foundry",
          providers: [],
          csrfToken: "stale",
          profileId: null,
          account: null
        })
      )
    );
    await Promise.resolve();
    await request("/profiles/me", "PATCH", { headline: "Keep this text" });
    expect(fetcher.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
      "X-CSRF-Token": "current"
    });
    expect(reads).toBe(3);
  });
  it("preserves a real 401 and does not turn it into readiness polling", async () => {
    const dispatch = browserWindow();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "PERMISSION", message: "Sign in again." }
          }),
          { status: 401 }
        )
      );
    vi.stubGlobal("fetch", fetcher);
    const { request } = await import("./api");
    await expect(request("/private")).rejects.toMatchObject({
      code: "PERMISSION",
      message: "Sign in again."
    });
    expect(dispatch).toHaveBeenCalledOnce();
    // A GET carries no CSRF token, so it does not wait for the session request.
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not replay an uncertain mutation gateway response", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            application: "foundry",
            providers: [],
            csrfToken: "isolated",
            profileId: null,
            account: null
          })
        )
      )
      .mockResolvedValueOnce(new Response("Gateway unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    const { request } = await import("./api");
    await expect(
      request("/commerce/checkout", "POST", { quoteId: "isolated" })
    ).rejects.toMatchObject({
      message: expect.stringContaining("couldn't confirm whether this went through")
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("keeps setup confirmation responses separate from enrollment secrets and submits only the bound email proof", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          application: "foundry",
          providers: [],
          csrfToken: "isolated",
          profileId: "isolated-account",
          account: { emailVerified: true }
        })
      )
      .mockResolvedValueOnce(json({ confirmationRequired: true }))
      .mockResolvedValueOnce(json({ confirmed: true }))
      .mockResolvedValueOnce(new Response(undefined, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(authClient.mfa.enrollment()).resolves.toEqual({
      confirmationRequired: true
    });
    await authClient.mfa.confirmEmail("isolated-bound-id", "12345678");
    expect(fetcher.mock.calls[2][0]).toMatch(/\/auth\/mfa\/confirmation\/email$/);
    expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({
      confirmationId: "isolated-bound-id",
      code: "12345678"
    });
    await authClient.mfa.cancelEnrollment();
    expect(fetcher.mock.calls[3][0]).toMatch(/\/auth\/mfa\/enrollment\/cancel$/);
    expect(fetcher.mock.calls[3][1].headers["X-CSRF-Token"]).toBe("isolated");
  });
  it("keeps one API prefix, sends credentials and CSRF, and preserves validation fields", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:3000/api/");
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            application: "foundry",
            providers: [],
            csrfToken: "csrf-test-only",
            profileId: null,
            account: null
          })
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "VALIDATION",
              message: "Check the amount.",
              fields: { cashMax: "Maximum must be at least the minimum." }
            }
          }),
          { status: 422 }
        )
      );
    vi.stubGlobal("fetch", fetcher);
    const { request } = await import("./api");
    await expect(request("/offers", "POST", { note: "Keep this input." })).rejects.toMatchObject({
      code: "VALIDATION",
      fields: { cashMax: "Maximum must be at least the minimum." }
    });
    expect(fetcher.mock.calls[1][0]).toBe("http://localhost:3000/api/offers");
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      credentials: "include",
      headers: { "X-CSRF-Token": "csrf-test-only" },
      body: JSON.stringify({ note: "Keep this input." })
    });
  });
  it("returns a bounded recoverable network error without selecting sample data", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async (url: string) => {
      if (url.endsWith("/auth/session"))
        return new Response(
          JSON.stringify({
            application: "foundry",
            providers: [],
            csrfToken: "csrf-test-only",
            profileId: null,
            account: null
          })
        );
      throw new TypeError("Network error");
    });
    vi.stubGlobal("fetch", fetcher);
    const { HttpFoundry } = await import("./api");
    const result = new HttpFoundry().view();
    const rejection = expect(result).rejects.toMatchObject({ code: "STORAGE" });
    await vi.advanceTimersByTimeAsync(120000);
    await rejection;
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/view"))).toHaveLength(1);
  });
  it("keeps pending MFA login separate from an authenticated account", async () => {
    browserWindow("/sign-in?app=alloy");
    const challenge = {
      expiresAt: "2030-01-01T00:00:00Z",
      next: "/alloy/messages"
    };
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          application: "alloy",
          providers: [],
          csrfToken: "initial",
          profileId: null,
          account: null
        })
      )
      .mockResolvedValueOnce(json({ mfaRequired: true, ...challenge }))
      .mockResolvedValueOnce(
        json({
          application: "alloy",
          providers: [],
          csrfToken: "pending",
          profileId: null,
          account: null,
          mfaChallenge: challenge
        })
      );
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(
      authClient.login("isolated@example.test", "isolated-password", challenge.next)
    ).resolves.toEqual({ mfaRequired: true, ...challenge });
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
      email: "isolated@example.test",
      password: "isolated-password",
      next: challenge.next
    });
    expect(fetcher.mock.calls[2][0]).toMatch(/\/auth\/session$/);
    expect(fetcher.mock.calls[1][1].headers["X-Foundry-App"]).toBe("alloy");
  });
  it("returns one-time recovery codes before any follow-up request can fail", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          application: "foundry",
          providers: [],
          csrfToken: "isolated",
          profileId: "isolated-account",
          account: { emailVerified: true }
        })
      )
      .mockResolvedValueOnce(json({ recoveryCodes: ["ISOLATED-CODE"] }));
    vi.stubGlobal("fetch", fetcher);
    const { authClient } = await import("./api");
    await expect(authClient.mfa.confirm("isolated-enrollment", "123456")).resolves.toEqual({
      recoveryCodes: ["ISOLATED-CODE"]
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][0]).toMatch(/\/auth\/mfa\/enrollment\/confirm$/);
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      credentials: "include",
      headers: { "X-CSRF-Token": "isolated" },
      body: JSON.stringify({
        enrollmentId: "isolated-enrollment",
        code: "123456"
      })
    });
  });
  it("refreshes CSRF after challenge completion before the next mutation", async () => {
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          application: "foundry",
          providers: [],
          csrfToken: "pending",
          profileId: null,
          account: null
        })
      )
      .mockResolvedValueOnce(json({ profileId: "isolated-account", next: "/workspace" }))
      .mockResolvedValueOnce(
        json({
          application: "foundry",
          providers: [],
          csrfToken: "rotated",
          profileId: "isolated-account",
          account: { emailVerified: true }
        })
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
