// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { runPaymentJobs } from "../../worker/payment-jobs";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function immediateWaits() {
  vi.stubGlobal("setTimeout", (callback: () => void) => {
    queueMicrotask(callback);
    return 0;
  });
}
const env = {
  API_BASE_URL: "https://api.joinfoundry.xyz/api",
  PAYMENT_JOB_SECRET: "a1".repeat(32),
};
const event = { scheduledTime: Math.floor(Date.now() / 900000) * 900000 };
function success() {
  return new Response(
    JSON.stringify({
      protocol: "foundry-payments-maintenance-v1",
      id: String(event.scheduledTime),
      status: "completed",
    }),
    { headers: { "Content-Type": "application/json" } },
  );
}
it("signs a bounded job request without exposing a browser action", async () => {
  const fetch = vi.fn(async (_url: string, init: any) => {
    const stamp = init.headers["X-Foundry-Job-Time"];
    expect(init.headers["X-Foundry-Job-Signature"]).toBe(
      createHmac("sha256", Buffer.from(env.PAYMENT_JOB_SECRET, "hex"))
        .update(`POST\n/api/internal/payments/maintain\n${stamp}\n${init.body}`)
        .digest("hex"),
    );
    expect(init.redirect).toBe("manual");
    return success();
  });
  vi.stubGlobal("fetch", fetch);
  await runPaymentJobs(event, env);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("retries a cold start and gateway HTML without treating it as job success", async () => {
  immediateWaits();
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response("<html>Starting</html>"))
    .mockResolvedValueOnce(success());
  vi.stubGlobal("fetch", fetch);
  await runPaymentJobs(event, env);
  expect(fetch).toHaveBeenCalledTimes(3);
});
it("stops on bad authentication and bounds exhaustion", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status: 403 })),
  );
  await expect(runPaymentJobs(event, env)).rejects.toThrow("configuration");
  immediateWaits();
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  await expect(runPaymentJobs(event, env)).rejects.toThrow("durable work");
  expect(fetch).toHaveBeenCalledTimes(4);
});
it("rejects missing secrets and unexpected origins without making a request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(
    runPaymentJobs(event, { ...env, PAYMENT_JOB_SECRET: undefined }),
  ).rejects.toThrow("authentication");
  await expect(
    runPaymentJobs(event, { ...env, API_BASE_URL: "https://example.com" }),
  ).rejects.toThrow("origin");
  expect(fetch).not.toHaveBeenCalled();
});

it("refuses redirects without forwarding the signed request", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { Location: "https://example.invalid/collect" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(runPaymentJobs(event, env)).rejects.toThrow("configuration");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1].redirect).toBe("manual");
});
