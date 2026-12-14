import { expect, it } from "vitest";
import { sitemapResource } from "../../worker/sitemaps";
import { robots } from "../../worker/discovery";

const generation = "00000000-0000-4000-8000-000000000001", prefix = `public-discovery/v1/generations/${generation}/`, hash = "a".repeat(64);
function fixture(roleName?: string, age = 0) {
  const body = new TextEncoder().encode('<urlset><url><loc>https://joinfoundry.xyz/projects/public/roles/open</loc></url></urlset>');
  const file = (name: string) => ({ key: prefix + name, path: `/sitemaps/${generation}/${name}`, sha256: hash, bytes: body.length });
  const generatedAt = new Date(Date.now() - age).toISOString();
  const manifest = { version: 1, fence: 1, generation, generatedAt, index: { key: prefix + "index.xml", sha256: hash, bytes: body.length }, files: [file("pages.xml"), ...(roleName ? [file(roleName)] : [])] };
  const object = { size: body.length, body, arrayBuffer: async () => body.slice().buffer, customMetadata: { sha256: hash }, httpEtag: '"fixture"', uploaded: new Date(generatedAt) };
  return { SITEMAPS: {
    get: async (key: string) => key.endsWith(".json") ? { size: 1000, json: async () => manifest } : object,
    head: async () => ({ size: body.length, customMetadata: { sha256: hash }, httpEtag: '"fixture"', uploaded: new Date(generatedAt) }),
  } as unknown as R2Bucket };
}
it("serves the current complete generation buffered at root /sitemap.xml, /sitemap-foundry.xml, and /sitemaps/all.xml plus optional role pages", async () => {
  for (const env of [fixture(), fixture("roles-1.xml")]) {
    for (const url of ["https://joinfoundry.xyz/sitemap.xml", "https://joinfoundry.xyz/sitemap-foundry.xml", "https://joinfoundry.xyz/sitemaps/all.xml"]) {
      const response = await sitemapResource(new Request(url), env);
      expect(response?.status).toBe(200);
      expect(response?.headers.get("Cache-Control")).toBe("public, max-age=300, no-transform");
      expect(response?.headers.get("Content-Length")).toBe(String((await response?.text())?.length));
      const head = await sitemapResource(new Request(url, { method: "HEAD" }), env);
      expect(head?.status).toBe(200);
      expect(head?.body).toBeNull();
    }
  }
  const response = await sitemapResource(new Request("https://joinfoundry.xyz/sitemaps/roles-1.xml"), fixture("roles-1.xml"));
  expect(response?.status).toBe(200);
  expect(response?.headers.get("Cache-Control")).toBe("public, max-age=300, no-transform");
  expect(await response?.text()).toContain("/projects/public/roles/open");
});
it("answers 304 Not Modified for matching strong or weak If-None-Match tags", async () => {
  for (const tag of ['"fixture"', 'W/"fixture"']) {
    const response = await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml", { headers: { "If-None-Match": tag } }), fixture());
    expect(response?.status).toBe(304);
    expect(response?.headers.get("ETag")).toBe('"fixture"');
    expect(response?.headers.get("Cache-Control")).toBe("public, max-age=300, no-transform");
  }
});
it("declares the root sitemap.xml, root sitemap-foundry.xml, and Glint sitemap in production robots.txt", () => {
  const text = robots(true);
  expect(text).toContain("Sitemap: https://joinfoundry.xyz/sitemap.xml");
  expect(text).toContain("Sitemap: https://joinfoundry.xyz/sitemap-foundry.xml");
  expect(text).toContain("Sitemap: https://joinfoundry.xyz/glint/sitemap.xml");
});
it("moves a generation URL, current or retired, to its stable URL", async () => {
  for (const name of [generation, "00000000-0000-4000-8000-000000000009"]) {
    const response = await sitemapResource(new Request(`https://joinfoundry.xyz/sitemaps/${name}/roles-1.xml`), fixture("roles-1.xml"));
    expect(response?.status).toBe(301);
    expect(response?.headers.get("location")).toBe("https://joinfoundry.xyz/sitemaps/roles-1.xml");
  }
});
it("serves the last good generation for seven days, then stops", async () => {
  const day = 24 * 60 * 60000;
  expect((await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml"), fixture(undefined, 6 * day)))?.status).toBe(200);
  expect((await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml"), fixture(undefined, 8 * day)))?.status).toBe(503);
});
it("keeps strict descriptor and filename validation for malformed role artifacts", async () => {
  const invalidManifest = await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml"), fixture("roles-0.xml"));
  expect(invalidManifest?.status).toBe(503);
  const response = await sitemapResource(new Request("https://joinfoundry.xyz/sitemaps/roles-0.xml"), fixture("roles-1.xml"));
  expect(response?.status).toBe(404);
});
