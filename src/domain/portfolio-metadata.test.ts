import { afterEach, it, expect, vi } from "vitest";
import metadata from "../../netlify/edge-functions/portfolio-metadata";
afterEach(() => vi.restoreAllMocks());
const context = () => ({
  next: async () =>
    new Response(
      '<html><head><title>Foundry</title><meta name="description" content="default" /></head><body>App</body></html>',
      { headers: { "Content-Type": "text/html" } },
    ),
});
it("keeps the normal homepage outside portfolio metadata fetches", async () => {
  const fetch = vi.spyOn(globalThis, "fetch");
  await metadata(new Request("https://joinfoundry.xyz/"), context());
  expect(fetch).not.toHaveBeenCalled();
});
it("escapes portfolio metadata and selects only the demo namespace for the demo host", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      Response.json({
        title: "Avery <script>bad</script>",
        description: 'A "quoted" contribution',
        image: "https://demo.joinfoundry.xyz/media/avery.webp",
      }),
    );
  const response = await metadata(
      new Request("https://demo.joinfoundry.xyz/portfolio/avery"),
      context(),
    ),
    body = await response.text();
  expect(fetch.mock.calls[0][0]).toBe(
    "https://api.joinfoundry.xyz/api/showcase/domain/portfolio-metadata/avery",
  );
  expect(body).toContain("Avery &lt;script&gt;");
  expect(body).not.toContain("<script>bad");
  expect(body).toContain('property="og:title"');
});
it("preserves the working application when metadata is unavailable", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline"));
  expect(
    await (
      await metadata(new Request("https://portfolio.example.test/"), context())
    ).text(),
  ).toContain("<title>Foundry</title>");
});
