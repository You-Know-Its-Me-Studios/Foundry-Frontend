import { describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";
import { createHash } from "node:crypto";
import { initialHeaderFitScript } from "../../src/app/headerFit";

describe("public edge security", () => {
  it("redirects plaintext requests before assets or public APIs and preserves task context", async () => {
    const fetch = vi.fn();
    const env: any = { ASSETS: { fetch } };
    for (const host of ["joinfoundry.xyz", "www.joinfoundry.xyz", "portfolio.example"]) {
      const result = await worker.fetch(new Request(`http://${host}/projects?category=audio&page=2`), env);
      expect(result.status).toBe(308);
      expect(result.headers.get("Location")).toBe(`https://${host === "www.joinfoundry.xyz" ? "joinfoundry.xyz" : host}/projects?category=audio&page=2`);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("enforces the complete application policy and hashes the trusted header script", async () => {
    const result = await worker.fetch(new Request("https://www.joinfoundry.xyz/"), {} as any);
    const policy = result.headers.get("Content-Security-Policy")!;
    const scriptPolicy = policy.split(";").find((directive) => directive.trim().startsWith("script-src"))!;
    expect(scriptPolicy).toContain("script-src 'self'");
    expect(scriptPolicy).toContain(`'sha256-${createHash("sha256").update(initialHeaderFitScript()).digest("base64")}'`);
    expect(scriptPolicy).not.toContain("unsafe-inline");
    expect(scriptPolicy).toContain("https://static.cloudflareinsights.com");
    expect(policy).toContain("connect-src");
    expect(policy).toContain("form-action 'self'");
    expect(result.headers.get("Content-Security-Policy-Report-Only")).toBeNull();
    expect(result.headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
    expect(result.headers.get("Strict-Transport-Security")).not.toContain("includeSubDomains");
  });
});
