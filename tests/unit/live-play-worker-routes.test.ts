import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePublicPage } from "../../worker/discovery";

const env = {
  API_BASE_URL: "https://api.joinfoundry.xyz/api",
};

describe("Worker route resolution for Live & Play and application routes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns HTTP 200 with real titles (never Page Not Found) for all Live & Play index routes", async () => {
    const cases: Array<[string, string]> = [
      ["/creator", "Watch"],
      ["/watch", "Watch"],
      ["/live", "Code with Me"],
      ["/showdowns", "Showdowns"],
      ["/build-together", "Build Together"],
      ["/series", "Weekly Episodes"],
      ["/sprints", "Micro-Sprints"],
    ];

    for (const [pathname, expectedTitle] of cases) {
      const resolved = await resolvePublicPage(new Request(`https://joinfoundry.xyz${pathname}`), env);
      expect(resolved.status, pathname).toBe(200);
      expect(resolved.page?.title, pathname).toBe(expectedTitle);
      expect(resolved.page?.shellOnly, pathname).toBe(true);
    }
  });

  it("returns HTTP 200 with entity title or clean shell fallback for dynamic Live & Play routes", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("/video/channels/josh")) {
        return new Response(
          JSON.stringify({
            channel: { title: "Josh Dev", description: "Building Foundry live." },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/video/videos/vid_123")) {
        return new Response(
          JSON.stringify({
            video: { title: "Shader Breakdown", description: "Live shader build." },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    });

    const channel = await resolvePublicPage(new Request("https://joinfoundry.xyz/channel/josh"), env);
    expect(channel.status).toBe(200);
    expect(channel.page?.title).toBe("Josh Dev");

    const video = await resolvePublicPage(new Request("https://joinfoundry.xyz/watch/vid_123"), env);
    expect(video.status).toBe(200);
    expect(video.page?.title).toBe("Shader Breakdown");

    // Private/missing stream still falls back to HTTP 200 shellOnly so SPA handles auth/empty state cleanly
    const stream = await resolvePublicPage(new Request("https://joinfoundry.xyz/live/my-stream"), env);
    expect(stream.status).toBe(200);
    expect(stream.page?.title).toBe("Code with Me");

    const sprint = await resolvePublicPage(new Request("https://joinfoundry.xyz/sprints/mech-7d"), env);
    expect(sprint.status).toBe(200);
    expect(sprint.page?.title).toBe("Micro-Sprint");
  });

  it("still returns HTTP 404 Page Not Found for genuinely unknown paths", async () => {
    const missing = await resolvePublicPage(
      new Request("https://joinfoundry.xyz/does-not-exist-xyz-999"),
      env,
    );
    expect(missing.status).toBe(404);
    expect(missing.page?.title).toBe("Page Not Found");
  });
});
