import { afterEach, describe, it, expect, vi } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
describe("HTTP Service Boundary", () => {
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
});
