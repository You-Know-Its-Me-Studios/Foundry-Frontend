import { describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";
import { createHash } from "node:crypto";
import { initialHeaderFitScript } from "../../src/app/headerFit";

describe("public edge security", () => {
  it("redirects plaintext requests before assets or public APIs and preserves task context", async () => {
    const fetch = vi.fn();
    const env: any = { ASSETS: { fetch } };
    for (const host of ["joinfoundry.xyz", "www.joinfoundry.xyz", "demo.joinfoundry.xyz", "portfolio.example"]) {
      const result = await worker.fetch(new Request(`http://${host}/projects?category=audio&page=2`), env);
      expect(result.status).toBe(308);
      expect(result.headers.get("Location")).toBe(`https://${host === "www.joinfoundry.xyz" ? "joinfoundry.xyz" : host}/projects?category=audio&page=2`);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("permits only the exact trusted header script under an enforced script policy", async () => {
    const result = await worker.fetch(new Request("https://www.joinfoundry.xyz/"), {} as any);
    expect(result.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
    expect(result.headers.get("Content-Security-Policy")).toContain(`'sha256-${createHash("sha256").update(initialHeaderFitScript()).digest("base64")}'`);
    expect(result.headers.get("Content-Security-Policy")).not.toContain("unsafe-inline");
    expect(result.headers.get("Content-Security-Policy")).toContain("https://static.cloudflareinsights.com");
    expect(result.headers.get("Content-Security-Policy-Report-Only")).toContain("connect-src");
    expect(result.headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
    expect(result.headers.get("Strict-Transport-Security")).not.toContain("includeSubDomains");
  });
});
