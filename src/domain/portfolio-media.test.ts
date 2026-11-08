import { afterEach, expect, it, vi } from "vitest";
import { portfolioMedia } from "../../worker/portfolio-media";
afterEach(() => vi.unstubAllGlobals());
it("delivers only currently selected anonymous custom-host media without forwarding credentials", async () => {
  let selected = true;
  const calls: { url: string; headers: Headers }[] = [];
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    calls.push({ url, headers: new Headers(options.headers) });
    if (url.includes("portfolio-host"))
      return Response.json({
        portfolio: { selectedWorkIds: selected ? ["work"] : [] },
        profile: { portfolio: [{ id: "work", mediaId: "image" }] },
      });
    if (url.endsWith("/url"))
      return Response.json({
        url: "https://api.example.test/api/media/image/image/original",
      });
    return new Response("approved image bytes", {
      headers: { "Content-Type": "image/webp" },
    });
  });
  const request = new Request(
    "https://portfolio.example/portfolio-media/image",
    {
      headers: {
        Cookie: "private=not-forwarded",
        Authorization: "Bearer not-forwarded",
      },
    },
  );
  const response = await portfolioMedia(request, {
    API_BASE_URL: "https://api.example.test/api",
  });
  expect(response?.status).toBe(200);
  expect(await response?.text()).toBe("approved image bytes");
  expect(response?.headers.get("Cache-Control")).toBe("no-store");
  expect(
    calls.every(
      (call) =>
        !call.headers.has("Cookie") && !call.headers.has("Authorization"),
    ),
  ).toBe(true);
  selected = false;
  calls.length = 0;
  expect(
    (
      await portfolioMedia(request, {
        API_BASE_URL: "https://api.example.test/api",
      })
    )?.status,
  ).toBe(404);
  expect(calls).toHaveLength(1);
});
it("rejects external delivery redirects instead of becoming a generic media proxy", async () => {
  let reads = 0;
  vi.stubGlobal("fetch", async () =>
    ++reads === 1
      ? Response.json({
          portfolio: { selectedWorkIds: ["work"] },
          profile: { portfolio: [{ id: "work", mediaId: "image" }] },
        })
      : Response.json({ url: "https://outside.example/private" }),
  );
  const result = await portfolioMedia(
    new Request("https://portfolio.example/portfolio-media/image"),
    { API_BASE_URL: "https://api.example.test/api" },
  );
  expect(result?.status).toBe(404);
  expect(reads).toBe(2);
});
it("keeps non-image public attachments downloadable without exposing active content inline", async () => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.includes("portfolio-host")
      ? Response.json({
          portfolio: { selectedWorkIds: ["work"] },
          profile: { portfolio: [{ id: "work", mediaId: "document" }] },
        })
      : url.endsWith("/url")
        ? Response.json({
            url: "https://api.example.test/api/media/document/content",
          })
        : new Response("fixture attachment", {
            headers: { "Content-Type": "text/html" },
          }),
  );
  const env = { API_BASE_URL: "https://api.example.test/api" };
  expect(
    (
      await portfolioMedia(
        new Request("https://portfolio.example/portfolio-media/document"),
        env,
      )
    )?.status,
  ).toBe(404);
  const download = await portfolioMedia(
    new Request(
      "https://portfolio.example/portfolio-media/document/attachment",
    ),
    env,
  );
  expect(download?.status).toBe(200);
  expect(download?.headers.get("Content-Type")).toBe(
    "application/octet-stream",
  );
  expect(download?.headers.get("Content-Disposition")).toBe("attachment");
  expect(download?.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(download?.headers.get("Content-Security-Policy")).toContain("sandbox");
});
