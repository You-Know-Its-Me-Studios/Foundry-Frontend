import { expect, it } from "vitest";
import { sitemapResource } from "../../worker/sitemaps";

const generation = "00000000-0000-4000-8000-000000000001", prefix = `public-discovery/v1/generations/${generation}/`, hash = "a".repeat(64);
function fixture(roleName?: string) {
  const body = new TextEncoder().encode('<urlset><url><loc>https://joinfoundry.xyz/projects/public/roles/open</loc></url></urlset>');
  const file = (name: string) => ({ key: prefix + name, path: `/sitemaps/${generation}/${name}`, sha256: hash, bytes: body.length });
  const generatedAt = new Date().toISOString();
  const manifest = { version: 1, fence: 1, generation, generatedAt, index: { key: prefix + "index.xml", sha256: hash, bytes: body.length }, files: [file("pages.xml"), ...(roleName ? [file(roleName)] : [])] };
  return { SITEMAPS: { get: async (key: string) => key.endsWith(".json") ? { size: 1000, json: async () => manifest } : { size: body.length, body, customMetadata: { sha256: hash }, httpEtag: '"fixture"', uploaded: new Date(generatedAt) } } as unknown as R2Bucket };
}
it("serves the current complete generation and optional role pages", async () => {
  for (const env of [fixture(), fixture("roles-1.xml")]) {
    const response = await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml"), env);
    expect(response?.status).toBe(200);
  }
  const response = await sitemapResource(new Request(`https://joinfoundry.xyz/sitemaps/${generation}/roles-1.xml`), fixture("roles-1.xml"));
  expect(response?.status).toBe(200);
  expect(await response?.text()).toContain("/projects/public/roles/open");
});
it("keeps strict descriptor and filename validation for malformed role artifacts", async () => {
  const invalidManifest = await sitemapResource(new Request("https://joinfoundry.xyz/sitemap.xml"), fixture("roles-0.xml"));
  expect(invalidManifest?.status).toBe(503);
  const response = await sitemapResource(new Request("https://joinfoundry.xyz/sitemaps/roles-0.xml"), fixture("roles-1.xml"));
  expect(response?.status).toBe(404);
});
