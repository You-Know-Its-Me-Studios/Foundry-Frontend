import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationShell } from "../../worker/application-hosts";

// Minimal Cloudflare HTMLRewriter shim for Node unit tests of worker shell responses.
class FakeElement {
  removed = false;
  innerContent = "";
  attrs: Record<string, string>;
  appended = "";
  constructor(
    readonly tag: string,
    attrs: Record<string, string> = {},
  ) {
    this.attrs = { ...attrs };
  }
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
  setInnerContent(value: string) {
    this.innerContent = value;
  }
  remove() {
    this.removed = true;
  }
  append(markup: string) {
    this.appended += markup;
  }
}

class FakeHTMLRewriter {
  private readonly handlers: { selector: string; handler: { element?: (el: FakeElement) => void } }[] = [];
  on(selector: string, handler: { element?: (el: FakeElement) => void }) {
    this.handlers.push({ selector, handler });
    return this;
  }
  transform(response: Response): Response {
    const htmlEl = new FakeElement("html");
    const titleEl = new FakeElement("title");
    const canonicalEl = new FakeElement("link", { rel: "canonical", href: "" });
    const headEl = new FakeElement("head");
    for (const { selector, handler } of this.handlers) {
      if (selector === "html") handler.element?.(htmlEl);
      else if (selector === "title") handler.element?.(titleEl);
      else if (selector === 'link[rel="canonical"]') handler.element?.(canonicalEl);
      else if (selector === "head") handler.element?.(headEl);
    }
    const html = `<!doctype html><html${"data-play" in htmlEl.attrs ? " data-play" : ""}><head><title>${titleEl.innerContent}</title><link rel="canonical" href="${canonicalEl.attrs.href}" />${headEl.appended}</head><body><div id="root"></div></body></html>`;
    return new Response(html, { status: response.status, headers: response.headers });
  }
}

const mockAssets = {
  fetch: async () => new Response("<!doctype html><html><head><title>Foundry</title></head><body></body></html>", { headers: { "Content-Type": "text/html" } }),
} as unknown as Fetcher;

describe("Play Cloudflare Worker SEO, OG cards, and sitemap", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("declares Play sitemap in robots.txt and proxies /sitemap.xml from backend", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: URL | string) => {
      const href = String(input);
      if (href.endsWith("/play/public/sitemap.xml")) {
        return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://glint.joinfoundry.xyz/games/voltbreach</loc></url></urlset>', {
          status: 200,
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        });
      }
      return new Response("Not found", { status: 404 });
    }));

    const robots = await applicationShell(new Request("https://glint.joinfoundry.xyz/robots.txt"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(robots?.status).toBe(200);
    expect(await robots?.text()).toContain("Sitemap: https://glint.joinfoundry.xyz/sitemap.xml");

    const sitemap = await applicationShell(new Request("https://glint.joinfoundry.xyz/sitemap.xml"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(sitemap?.status).toBe(200);
    expect(sitemap?.headers.get("Content-Type")).toContain("application/xml");
    expect(await sitemap?.text()).toContain("https://glint.joinfoundry.xyz/games/voltbreach");
  });

  it("injects per-game title, cover og:image, VideoGame JSON-LD, and room invite unfurl metadata", async () => {
    vi.stubGlobal("HTMLRewriter", FakeHTMLRewriter);
    vi.stubGlobal("fetch", vi.fn(async (input: URL | string) => {
      const href = String(input);
      if (href.includes("/play/public/meta")) {
        return new Response(
          JSON.stringify({
            kind: "game",
            gameTitle: "Voltbreach",
            title: "Voltbreach · Glint",
            description: "High-voltage neon arena combat in your browser.",
            canonicalPath: "/games/voltbreach",
            imagePath: "/presentation-images/cover123/0123456789abcdef0123456789abcdef/1280.webp",
            imageWidth: 1280,
            imageHeight: 800,
            noindex: false,
            jsonLd: { "@context": "https://schema.org", "@type": "VideoGame", name: "Voltbreach" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not found", { status: 404 });
    }));

    // Standard game page gets cover OG image + JSON-LD + canonical.
    const gameRes = await applicationShell(new Request("https://glint.joinfoundry.xyz/games/voltbreach"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(gameRes?.status).toBe(200);
    expect(gameRes?.headers.get("X-Robots-Tag")).toBeNull();
    const gameHtml = await gameRes!.text();
    expect(gameHtml).toContain("<title>Voltbreach · Glint</title>");
    expect(gameHtml).toContain('property="og:image" content="https://glint.joinfoundry.xyz/presentation-images/cover123/0123456789abcdef0123456789abcdef/1280.webp"');
    expect(gameHtml).toContain('application/ld+json');
    expect(gameHtml).toContain('"@type":"VideoGame"');

    // Room invite URL tailors OG title/description for Discord/iMessage without leaking the room code and marks noindex, nofollow.
    const inviteRes = await applicationShell(new Request("https://glint.joinfoundry.xyz/games/voltbreach?room=ab7k"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(inviteRes?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(inviteRes?.headers.get("Cache-Control")).toBe("private, no-store");
    const inviteHtml = await inviteRes!.text();
    expect(inviteHtml).toContain("<title>Join Voltbreach · Glint</title>");
    expect(inviteHtml).toContain("play Voltbreach together right in your browser.");
    expect(inviteHtml).not.toContain("AB7K");
    expect(inviteHtml).toContain('rel="canonical" href="https://glint.joinfoundry.xyz/games/voltbreach"');
    expect(inviteHtml).not.toContain('application/ld+json');
  });
});
