import { afterEach, beforeEach, expect, it, vi } from "vitest";

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers }
  });
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test/api");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("shares one readiness sequence between concurrent API and public news reads", async () => {
  const attempts = new Map<string, number>();
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith("/ready")) return json({ status: Date.now() >= 5000 ? "ready" : "starting" });
    const attempt = (attempts.get(url) || 0) + 1;
    attempts.set(url, attempt);
    return attempt === 1 ? json({}, 503) : json({ url });
  });
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const pending = Promise.all([
    fetchJsonWithRecovery(`${API_ROOT}/view`),
    fetchJsonWithRecovery(`${API_ROOT}/news/home`),
    fetchJsonWithRecovery(`${API_ROOT}/marketplace/products`)
  ]);
  await vi.advanceTimersByTimeAsync(7000);
  expect((await pending).map(({ data }) => data)).toHaveLength(3);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/ready"))).toHaveLength(3);
  expect([...attempts.values()]).toEqual([2, 2, 2]);
  expect(connectionRecovery.getSnapshot().status).toBe("idle");
  expect(vi.getTimerCount()).toBe(0);
});

it("tracks recovery and restoration without changing request results", async () => {
  let reads = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/ready")
        ? json({ status: "ready" })
        : ++reads === 1
          ? json({}, 503)
          : json({ value: 7 })
    )
  );
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const pending = fetchJsonWithRecovery(`${API_ROOT}/view`);
  await vi.advanceTimersByTimeAsync(0);
  expect(connectionRecovery.getSnapshot().status).toBe("recovering");
  await vi.advanceTimersByTimeAsync(1000);
  expect((await pending).data).toEqual({ value: 7 });
  expect(connectionRecovery.getSnapshot().status).toBe("idle");
});

it("does not accept HTML, non-ready JSON, wrong content types, or unsuccessful readiness responses", async () => {
  let readyCalls = 0,
    dataCalls = 0;
  const fetcher = vi.fn(async (url: string) => {
    if (!url.endsWith("/ready")) return ++dataCalls === 1 ? json({}, 503) : json({ success: true });
    return [
      new Response("<html>Starting</html>", {
        headers: { "Content-Type": "text/html" }
      }),
      json({ status: "ok" }),
      new Response('{"status":"ready"}', {
        headers: { "Content-Type": "text/plain" }
      }),
      json({ status: "ready" }, 503),
      json({ status: "ready" })
    ][readyCalls++];
  });
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
  const pending = fetchJsonWithRecovery(`${API_ROOT}/news/home`);
  await vi.advanceTimersByTimeAsync(15000);
  expect(dataCalls).toBe(1);
  await vi.advanceTimersByTimeAsync(10000);
  expect((await pending).data).toEqual({ success: true });
  expect(readyCalls).toBe(5);
  const probe = fetcher.mock.calls.find(([url]) => url.endsWith("/ready"))!;
  expect((probe as unknown as [string, RequestInit])[1]).toMatchObject({
    credentials: "omit",
    cache: "no-store",
    redirect: "error"
  });
});

it("honors Retry-After without exceeding the overall recovery window", async () => {
  let dataCalls = 0;
  const fetcher = vi.fn(async (url: string) =>
    url.endsWith("/ready")
      ? json({ status: "ready" })
      : ++dataCalls === 1
        ? json({}, 503, { "Retry-After": "45" })
        : json({ loaded: true })
  );
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
  const pending = fetchJsonWithRecovery(`${API_ROOT}/view`);
  await vi.advanceTimersByTimeAsync(44999);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect((await pending).data).toEqual({ loaded: true });
});

it("shares recovery through the real authenticated-session and public-news clients", async () => {
  const attempts = new Map<string, number>();
  const fetcher = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith("/ready")) return json({ status: "ready" });
    const count = (attempts.get(url) || 0) + 1;
    attempts.set(url, count);
    if (count === 1) return json({}, 503);
    return json(
      url.endsWith("/auth/session")
        ? {
            profileId: null,
            account: null,
            application: "foundry",
            providers: [],
            csrfToken: "isolated"
          }
        : { items: [] }
    );
  });
  vi.stubGlobal("fetch", fetcher);
  const { authClient } = await import("./api");
  const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
  const pending = Promise.all([
    authClient.session(),
    fetchJsonWithRecovery<{ items: unknown[] }>(`${API_ROOT}/discovery/pricing`, { credentials: "omit" }).then(
      result => result.data
    )
  ]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await pending).toEqual([
    {
      profileId: null,
      account: null,
      application: "foundry",
      providers: [],
      csrfToken: "isolated"
    },
    { items: [] }
  ]);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/ready"))).toHaveLength(1);
  expect(fetcher.mock.calls.find(([url]) => url.endsWith("/discovery/pricing"))?.[1]?.credentials).toBe(
    "omit"
  );
  expect(fetcher.mock.calls.find(([url]) => url.endsWith("/auth/session"))?.[1]?.credentials).toBe(
    "include"
  );
});

it("a Retry-After beyond the budget does not prolong recovery or trigger another request", async () => {
  const fetcher = vi.fn().mockResolvedValue(json({}, 503, { "Retry-After": "600" }));
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const rejected = expect(fetchJsonWithRecovery(`${API_ROOT}/view`)).rejects.toMatchObject({
    code: "STORAGE"
  });
  await vi.advanceTimersByTimeAsync(120000);
  await rejected;
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(connectionRecovery.getSnapshot().status).toBe("failed");
  // Background /ready self-heal is scheduled after failure and clears on explicit retry.
  expect(connectionRecovery.retry()).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("counts initial fetch and a hanging response body inside the same 120 seconds", async () => {
  let attempts = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/ready")) return json({ status: "ready" });
      attempts++;
      if (attempts === 1) return new Promise<Response>(() => {});
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "Content-Type": "application/json" }),
        json: () => new Promise(() => {})
      };
    })
  );
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const rejection = expect(fetchJsonWithRecovery(`${API_ROOT}/view`)).rejects.toMatchObject({
    code: "STORAGE"
  });
  await vi.advanceTimersByTimeAsync(119999);
  expect(connectionRecovery.getSnapshot().status).toBe("recovering");
  await vi.advanceTimersByTimeAsync(1);
  await rejection;
  expect(connectionRecovery.getSnapshot().status).toBe("failed");
});

it("resets the recovery deadline after an answered read across sequential scoped reads", async () => {
  let firstCalls = 0,
    firstCompleted = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/ready"))
        return json({ status: !firstCompleted && Date.now() >= 99000 ? "ready" : "starting" });
      if (url.endsWith("/first"))
        return ++firstCalls === 1 ? json({}, 503) : json({ session: true });
      return new Promise<Response>(() => {});
    })
  );
  const { fetchJsonWithRecovery, API_ROOT, withReadScope, connectionRecovery } =
    await import("./connection");
  const controller = new AbortController();
  const pending = withReadScope(controller.signal, async () => {
    await fetchJsonWithRecovery(`${API_ROOT}/first`, {}, { signal: controller.signal });
    firstCompleted = true;
    await fetchJsonWithRecovery(`${API_ROOT}/second`, {}, { signal: controller.signal });
  });
  const rejection = expect(pending).rejects.toMatchObject({ code: "STORAGE" });
  await vi.advanceTimersByTimeAsync(120000);
  expect(firstCompleted).toBe(true);
  // Answering /first proved reachability and reset the 120s deadline for /second.
  await vi.advanceTimersByTimeAsync(120000);
  await rejection;
  expect(connectionRecovery.getSnapshot().status).toBe("failed");
  expect(connectionRecovery.retry()).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("latches exhaustion for reads while healing polls /ready until explicit Retry or readiness", async () => {
  const fetcher = vi.fn().mockRejectedValue(new TypeError("Network unavailable"));
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const rejected = expect(fetchJsonWithRecovery(`${API_ROOT}/news/home`)).rejects.toMatchObject({
    code: "STORAGE"
  });
  await vi.advanceTimersByTimeAsync(120000);
  await rejected;
  const viewCallsBefore = fetcher.mock.calls.filter(([url]) => String(url).endsWith("/view")).length;
  await expect(fetchJsonWithRecovery(`${API_ROOT}/view`)).rejects.toMatchObject({
    code: "STORAGE"
  });
  await vi.advanceTimersByTimeAsync(30000);
  // No failed page reads are re-sent while latched; only /ready self-heal probes run.
  expect(fetcher.mock.calls.filter(([url]) => String(url).endsWith("/view"))).toHaveLength(
    viewCallsBefore
  );
  expect(fetcher.mock.calls.filter(([url]) => String(url).endsWith("/ready")).length).toBeGreaterThan(0);
  const listener = vi.fn(),
    unsubscribe = connectionRecovery.subscribeRetry(listener);
  expect(connectionRecovery.retry()).toBe(true);
  expect(connectionRecovery.retry()).toBe(false);
  expect(listener).toHaveBeenCalledTimes(1);
  fetcher.mockResolvedValue(json({ restored: true }));
  expect((await fetchJsonWithRecovery(`${API_ROOT}/view`)).data).toEqual({
    restored: true
  });
  unsubscribe();
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels one subscriber without interrupting another and stops when all demand is gone", async () => {
  const fetcher = vi.fn().mockRejectedValue(new TypeError("Network unavailable"));
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT, connectionRecovery } = await import("./connection");
  const first = new AbortController(),
    second = new AbortController();
  const one = expect(
    fetchJsonWithRecovery(`${API_ROOT}/view`, {}, { signal: first.signal })
  ).rejects.toMatchObject({ name: "AbortError" });
  const two = expect(
    fetchJsonWithRecovery(`${API_ROOT}/news/home`, {}, { signal: second.signal })
  ).rejects.toMatchObject({ name: "AbortError" });
  await vi.advanceTimersByTimeAsync(1000);
  first.abort();
  await one;
  expect(connectionRecovery.getSnapshot().status).toBe("recovering");
  second.abort();
  await two;
  await vi.advanceTimersByTimeAsync(0);
  expect(connectionRecovery.getSnapshot().status).toBe("idle");
  expect(vi.getTimerCount()).toBe(0);
  const calls = fetcher.mock.calls.length;
  await expect(
    fetchJsonWithRecovery(`${API_ROOT}/view`, {}, { signal: first.signal })
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(fetcher).toHaveBeenCalledTimes(calls);
});

it.each([401, 403, 404, 409, 422])(
  "preserves HTTP %i without starting cold-start probes",
  async status => {
    const fetcher = vi.fn().mockResolvedValue(json({ error: { code: "VALIDATION" } }, status));
    vi.stubGlobal("fetch", fetcher);
    const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
    expect((await fetchJsonWithRecovery(`${API_ROOT}/view`)).response.status).toBe(status);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  }
);

it.each(["POST", "PUT", "PATCH", "DELETE"])(
  "never replays a %s mutation, even with mistaken safeRead opt-in",
  async method => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("Response was lost"));
    vi.stubGlobal("fetch", fetcher);
    const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
    await expect(
      fetchJsonWithRecovery(
        `${API_ROOT}/auth/mfa/enrollment/confirm`,
        { method },
        { safeRead: true }
      )
    ).rejects.toMatchObject({
      code: "STORAGE",
      message: expect.stringContaining("couldn't confirm whether this went through")
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  }
);

it.each([
  "/auth/google",
  "/community/resources/test/download/version",
  "/marketplace/unsubscribe/member/token"
])("does not replay side-effect GET %s", async path => {
  const fetcher = vi.fn().mockRejectedValue(new TypeError("Response was lost"));
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
  await expect(fetchJsonWithRecovery(`${API_ROOT}${path}`)).rejects.toMatchObject({
    code: "STORAGE"
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("retries only explicitly opted-in read-only search POSTs with the same payload", async () => {
  let calls = 0;
  const fetcher = vi.fn(async (url: string) =>
    url.endsWith("/ready")
      ? json({ status: "ready" })
      : ++calls === 1
        ? json({}, 503)
        : json({ items: [] })
  );
  vi.stubGlobal("fetch", fetcher);
  const { fetchJsonWithRecovery, API_ROOT } = await import("./connection");
  const init = {
    method: "POST",
    body: '{"search":"game"}',
    headers: { "X-CSRF-Token": "isolated" }
  };
  const pending = fetchJsonWithRecovery(`${API_ROOT}/catalog/projects`, init, {
    safeRead: true
  });
  await vi.advanceTimersByTimeAsync(1000);
  await pending;
  const searches = fetcher.mock.calls.filter(([url]) => url.endsWith("/catalog/projects"));
  expect(searches).toHaveLength(2);
  for (const call of searches)
    expect((call as unknown as [string, RequestInit])[1]).toMatchObject(init);
});

it("cleans up a synchronous scoped loader failure", async () => {
  const { withReadScope, connectionRecovery } = await import("./connection");
  await expect(
    withReadScope(new AbortController().signal, () => {
      throw new Error("Invalid loader");
    })
  ).rejects.toThrow("Invalid loader");
  expect(connectionRecovery.getSnapshot().status).toBe("idle");
  expect(vi.getTimerCount()).toBe(0);
});
