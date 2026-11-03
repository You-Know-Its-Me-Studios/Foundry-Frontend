import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { publicReadHeaders } from "../../worker/edge-identity";

describe("public read identity", () => {
  it("signs the actual API target and Cloudflare-provided visitor, never a browser forwarding header", async () => {
    const secret = "b".repeat(64), target = new URL("https://api.joinfoundry.xyz/api/discovery/representation?path=%2Fprojects");
    const headers = await publicReadHeaders(target, new Request("https://joinfoundry.xyz/projects", { headers: { "CF-Connecting-IP": "192.0.2.8", "X-Forwarded-For": "192.0.2.99", Cookie: "private=secret" } }), secret);
    expect(headers.get("X-Foundry-Client-IP")).toBe("192.0.2.8");
    expect(headers.get("Cookie")).toBeNull();
    const expected = createHmac("sha256", Buffer.from(secret, "hex")).update(`public-read-v1\nGET\n${target.pathname}${target.search}\n${headers.get("X-Foundry-Client-Time")}\n192.0.2.8`).digest("hex");
    expect(headers.get("X-Foundry-Client-Signature")).toBe(expected);
    expect((await publicReadHeaders(target, new Request("https://joinfoundry.xyz/projects"), secret)).has("X-Foundry-Client-Signature")).toBe(false);
  });
});
