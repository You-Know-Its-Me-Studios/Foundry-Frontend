import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import worker from "../../worker/index";

const ADS_TXT_PATH = resolve(process.cwd(), "public/ads.txt");
const ADS_TXT_CONTENT = readFileSync(ADS_TXT_PATH, "utf8");

function makeEnv() {
  return {
    API_BASE_URL: "https://api.joinfoundry.xyz/api",
    ASSETS: {
      fetch: async (input: RequestInfo | URL) => {
        const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
        if (url.pathname === "/ads.txt") {
          return new Response(ADS_TXT_CONTENT, {
            status: 200,
            headers: { "Content-Type": "text/plain" },
          });
        }
        return new Response("<!doctype html><html></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    } as unknown as Fetcher,
  };
}

const ctx = {} as ExecutionContext;

describe("Worker ads.txt delivery and HTTP redirect behavior", () => {
  it("stores public/ads.txt with LF line endings and exact AdSense publisher line", () => {
    expect(ADS_TXT_CONTENT).not.toContain("\r");
    expect(ADS_TXT_CONTENT.trim()).toBe("google.com, pub-2273116991881774, DIRECT, f08c47fec0942fa0");
  });

  it("redirects HTTP GET/HEAD requests to HTTPS with 301 and preserves 308 for POST", async () => {
    const env = makeEnv();

    for (const [method, url, expectedLocation] of [
      ["GET", "http://joinfoundry.xyz/ads.txt", "https://joinfoundry.xyz/ads.txt"],
      ["HEAD", "http://joinfoundry.xyz/ads.txt", "https://joinfoundry.xyz/ads.txt"],
      ["GET", "http://www.joinfoundry.xyz/ads.txt", "https://joinfoundry.xyz/ads.txt"],
    ] as const) {
      const res = await worker.fetch(new Request(url, { method }), env, ctx);
      expect(res.status, `${method} ${url}`).toBe(301);
      expect(res.headers.get("location")).toBe(expectedLocation);
    }

    const postRes = await worker.fetch(new Request("http://joinfoundry.xyz/api/test", { method: "POST" }), env, ctx);
    expect(postRes.status).toBe(308);
    expect(postRes.headers.get("location")).toBe("https://joinfoundry.xyz/api/test");
  });

  it("serves https://joinfoundry.xyz/ads.txt for GET and HEAD with clean text/plain; charset=utf-8 headers", async () => {
    const env = makeEnv();
    const expectedBytes = new TextEncoder().encode(ADS_TXT_CONTENT).byteLength;

    const getRes = await worker.fetch(new Request("https://joinfoundry.xyz/ads.txt", { method: "GET" }), env, ctx);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(getRes.headers.get("content-length")).toBe(String(expectedBytes));
    expect(getRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(getRes.headers.get("strict-transport-security")).toBe("max-age=31536000; includeSubDomains");
    expect(getRes.headers.get("content-security-policy")).toBeNull();
    expect(await getRes.text()).toBe(ADS_TXT_CONTENT);

    const headRes = await worker.fetch(new Request("https://joinfoundry.xyz/ads.txt", { method: "HEAD" }), env, ctx);
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(headRes.headers.get("content-length")).toBe(String(expectedBytes));
    expect(await headRes.text()).toBe("");
  });
});
