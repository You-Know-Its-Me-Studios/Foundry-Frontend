import { describe, it, expect, vi, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import worker from "../../delivery-worker/index";
const secret = "ab".repeat(32),
  origin = "https://joinfoundry.xyz";
function token(changes = {}) {
  const body = Buffer.from(
    JSON.stringify({
      v: 1,
      id: "grant",
      fileId: "file",
      productId: "product",
      buyerId: "buyer",
      entitlementId: "entitlement",
      prefix: "",
      key: "marketplace/quarantine/file",
      kind: "download",
      name: "asset.txt",
      exp: Math.floor(Date.now() / 1000) + 300,
      origin,
      ...changes,
    }),
  ).toString("base64url");
  return (
    body + "." + createHmac("sha256", secret).update(body).digest("base64url")
  );
}
const env: any = {
  DELIVERY_SECRET: secret,
  API_URL: "https://api.joinfoundry.xyz",
  LIVE_ORIGIN: origin,
  DEMO_ORIGIN: "https://demo.joinfoundry.xyz",
  UPLOADS: {
    get: vi.fn(async () => ({
      body: new Response("private bytes").body,
      size: 13,
      httpEtag: '"test"',
      writeHttpMetadata: (h: Headers) => h.set("Content-Type", "text/plain"),
    })),
  },
};
const context: any = { waitUntil: vi.fn() };
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("Isolated Marketplace Delivery", () => {
  it("authorizes HEAD before reading storage without starting delivery", async () => {
    const fetcher = vi.fn(async (_url: string, _input: RequestInit) => Response.json({ authorized: true }));
    vi.stubGlobal("fetch", fetcher);
    const result = await worker.fetch(new Request(`https://delivery.test/download/${token()}/asset.txt`, { method: "HEAD" }), env, context);
    expect(result.status).toBe(200);
    expect(await result.text()).toBe("");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe("https://api.joinfoundry.xyz/api/webhooks/marketplace/authorize");
    expect(JSON.parse(fetcher.mock.calls[0][1].body as string)).not.toHaveProperty("event");
    expect(fetcher.mock.invocationCallOrder[0]).toBeLessThan(env.UPLOADS.get.mock.invocationCallOrder[0]);
  });
  it("denies revoked HEAD access before reading any object metadata", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: {} }, { status: 403 })));
    const result = await worker.fetch(new Request(`https://delivery.test/download/${token()}/asset.txt`, { method: "HEAD" }), env, context);
    expect(result.status).toBe(403);
    expect(env.UPLOADS.get).not.toHaveBeenCalled();
  });
  it("rejects missing, forged, expired and non-product grants", async () => {
    for (const t of [
      "forged",
      token({ exp: 1 }),
      token({ key: "private-agreements/secret" }),
      token({ origin: "https://other.test" }),
    ])
      expect(
        (
          await worker.fetch(
            new Request(`https://delivery.test/download/${t}/asset.txt`),
            env,
            context,
          )
        ).status,
      ).toBe(403);
  });
  it("rechecks entitlement before streaming and signs the original private callback body", async () => {
    const calls: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, input: RequestInit) => {
        calls.push([url, input]);
        return Response.json({ accepted: true });
      }),
    );
    const response = await worker.fetch(
      new Request(`https://delivery.test/download/${token()}/asset.txt`),
      env,
      context,
    );
    expect(await response.text()).toBe("private bytes");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    expect(calls[0][0]).toBe(
      "https://api.joinfoundry.xyz/api/webhooks/marketplace/delivery",
    );
    const body = calls[0][1].body as string;
    expect(calls[0][1].headers["X-Foundry-Delivery-Signature"]).toBe(
      createHmac("sha256", secret).update(body).digest("hex"),
    );
  });
  it("fails closed when private authorization fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: {} }, { status: 403 })),
    );
    expect(
      (
        await worker.fetch(
          new Request(`https://delivery.test/download/${token()}/asset.txt`),
          env,
          context,
        )
      ).status,
    ).toBe(403);
  });
  it("keeps browser builds scoped and isolates scripts from the application origin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ accepted: true })),
    );
    const grant = token({ kind: "play", prefix: "marketplace/browser/file/" });
    const result = await worker.fetch(
      new Request(`https://delivery.test/play/${grant}/index.html`),
      env,
      context,
    );
    await result.text();
    expect(result.headers.get("Content-Security-Policy")).toContain(
      "connect-src 'self'",
    );
    expect(result.headers.get("Permissions-Policy")).toContain("camera=()");
    const denied = await worker.fetch(
      new Request(`https://delivery.test/play/${grant}/%2e%2e%2fsecret`),
      env,
      context,
    );
    expect(denied.status).toBe(403);
  });
  it("uses only the authenticated demo content namespace for demo grants", async () => {
    const paths: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        paths.push(url);
        return url.endsWith("/content")
          ? new Response("demo bytes", {
              headers: { "Content-Type": "text/plain", "Content-Length": "10" },
            })
          : Response.json({ accepted: true });
      }),
    );
    const r = await worker.fetch(
      new Request(
        `https://delivery.test/download/${token({ demo: true, origin: env.DEMO_ORIGIN })}/asset.txt`,
      ),
      env,
      context,
    );
    expect(await r.text()).toBe("demo bytes");
    expect(paths[0]).toBe(
      "https://api.joinfoundry.xyz/api/webhooks/marketplace-demo/content",
    );
    expect(paths[1]).toBe(
      "https://api.joinfoundry.xyz/api/webhooks/marketplace-demo/delivery",
    );
  });
});
