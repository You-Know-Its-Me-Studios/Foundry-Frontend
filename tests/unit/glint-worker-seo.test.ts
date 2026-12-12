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
    const rootEl = new FakeElement("div", { id: "root" });
    for (const { selector, handler } of this.handlers) {
      if (selector === "html") handler.element?.(htmlEl);
      else if (selector === "title") handler.element?.(titleEl);
      else if (selector === 'link[rel="canonical"]') handler.element?.(canonicalEl);
      else if (selector === "head") handler.element?.(headEl);
      else if (selector === "#root") handler.element?.(rootEl);
    }
    const html = `<!doctype html><html${"data-glint" in htmlEl.attrs ? " data-glint" : ""}><head><title>${titleEl.innerContent}</title><link rel="canonical" href="${canonicalEl.attrs.href}" />${headEl.appended}</head><body><div id="root">${rootEl.innerContent}</div></body></html>`;
    return new Response(html, { status: response.status, headers: response.headers });
  }
}

const API = "https://api.joinfoundry.xyz/api";
const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
const card = (slug: string, title: string, extra: Record<string, unknown> = {}) => ({
  id: `game-${slug}`,
  ownerId: "creator-1",
  slug,
  title,
  description: `${title} in your browser.`,
  state: "published",
  price: 0,
  revision: 1,
  rightsConfirmed: true,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-20T00:00:00.000Z",
  publishedAt: "2026-11-01T00:00:00.000Z",
  sample: false,
  genres: ["arcade"],
  controls: ["keyboard", "gamepad"],
  orientation: "landscape",
  advanced: false,
  screenshots: [],
  contentRating: null,
  creator: { id: "creator-1", name: "Nova Works", handle: "novaworks" },
  rating: { average: 4.5, count: 12 },
  ...extra,
});
const voltbreach = card("voltbreach", "Voltbreach", { description: "High-voltage neon arena combat in your browser." });
const skyline = card("skyline-drift", "Skyline Drift");
const genres = { items: [{ value: "arcade", label: "Arcade" }] };
const pass = { offer: { available: true, monthly: 499, annual: 4900 }, status: { active: false } };
/** The public endpoints Glint's pages read, as an anonymous visitor receives them. */
const publicApi: Record<string, unknown> = {
  "/glint/home": { featured: voltbreach, continuing: [], trending: [voltbreach, skyline], newest: [skyline, voltbreach], genres: genres.items, rows: [] },
  "/glint/pass": pass,
  "/glint/genres": genres,
  "/glint/games/voltbreach": {
    game: voltbreach,
    creator: { ...voltbreach.creator, followers: 3, viewerFollows: false, self: false, proofline: { earned: true, identityVerified: false } },
    plays: 1200,
    updatedAt: "2026-11-20T00:00:00.000Z",
    xray: null,
    leaderboards: [{ key: "score", name: "High score", sort: "desc" }],
    achievementCount: 1,
    more: [skyline],
    viewer: { signedIn: false, manager: false, owned: false, wishlisted: false, review: null, canRate: false },
    meter: { demoRemaining: null },
  },
  "/glint/games/voltbreach/reviews": { items: [{ id: "r1", rating: 5, text: "Fast, loud and fair.", authorName: "Pixel", acquisition: "free", createdAt: "2026-11-21T00:00:00.000Z", updatedAt: "2026-11-21T00:00:00.000Z" }] },
  "/glint/games/voltbreach/achievements": { total: 1, unlockedCount: 0, items: [{ key: "first", name: "First Spark", description: "Win a round.", icon: null, hidden: false, unlocked: false, unlockedAt: null, unlockCount: 4, unlockRate: 0.25 }] },
  "/glint/games/voltbreach/sdk/leaderboards/score": { entries: [{ rank: 1, playerId: "p1", displayName: "Arcwright", score: 9001, metadata: null, submittedAt: "2026-11-22T00:00:00.000Z" }] },
};
const gameMeta = {
  kind: "game",
  gameTitle: "Voltbreach",
  title: "Voltbreach · Glint",
  description: "High-voltage neon arena combat in your browser.",
  canonicalPath: "/games/voltbreach",
  noindex: false,
  jsonLd: { "@context": "https://schema.org", "@type": "VideoGame", name: "Voltbreach" },
  ssrHtml: "<h1>Voltbreach</h1><p>Short summary.</p>",
};
/** Serves the public endpoints and /glint/public/meta (a null meta is the backend's not-found
 * answer); `down` makes every page read fail. Returns the fetch mock. */
function stubPublicApi(meta: Record<string, unknown> | null, { down = false } = {}) {
  vi.stubGlobal("HTMLRewriter", FakeHTMLRewriter);
  const fetchMock = vi.fn(async (input: URL | string) => {
    const endpoint = new URL(String(input));
    const path = endpoint.pathname.replace(/^\/api/, "");
    if (path === "/glint/public/meta")
      return meta ? json(meta) : new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Not found." } }), { status: 404, headers: { "Content-Type": "application/json" } });
    if (down) return new Response("Unavailable", { status: 503 });
    if (path === "/glint/games") return json({ items: [voltbreach, skyline], page: 1, pageSize: 24, total: 2 });
    return path in publicApi ? json(publicApi[path]) : new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const readPaths = (fetchMock: ReturnType<typeof vi.fn>) => fetchMock.mock.calls.map(([input]) => new URL(String(input)).pathname.replace(/^\/api/, ""));
const GOOGLEBOT = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const asCrawler = (href: string) => new Request(href, { headers: { "User-Agent": GOOGLEBOT } });
const asPerson = (href: string) => new Request(href, { headers: { "User-Agent": CHROME } });
const crawlerCopy = (html: string) => /<div class="glint-crawler-fallback">([\s\S]*)<\/div><\/div><\/body>/.exec(html)?.[1] || "";

const mockAssets = {
  fetch: async () => new Response("<!doctype html><html><head><title>Foundry</title></head><body></body></html>", { headers: { "Content-Type": "text/html" } }),
} as unknown as Fetcher;

describe("Glint Cloudflare Worker SEO, OG cards, and sitemap", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("declares Glint sitemap in robots.txt and proxies /sitemap.xml from backend", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: URL | string) => {
      const href = String(input);
      if (href.endsWith("/glint/public/sitemap.xml")) {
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
      if (href.includes("/glint/public/meta")) {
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

    // Standard game page on unified joinfoundry.xyz/glint/* gets cover OG image + JSON-LD + canonical.
    const gameRes = await applicationShell(new Request("https://joinfoundry.xyz/glint/games/voltbreach"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(gameRes?.status).toBe(200);
    expect(gameRes?.headers.get("X-Robots-Tag")).toBeNull();
    const gameHtml = await gameRes!.text();
    expect(gameHtml).toContain("<title>Voltbreach · Glint</title>");
    expect(gameHtml).toContain('rel="canonical" href="https://joinfoundry.xyz/glint/games/voltbreach"');
    expect(gameHtml).toContain('property="og:image" content="https://joinfoundry.xyz/presentation-images/cover123/0123456789abcdef0123456789abcdef/1280.webp"');
    expect(gameHtml).toContain('application/ld+json');
    expect(gameHtml).toContain('"@type":"VideoGame"');

    // Room invite URL tailors OG title/description for Discord/iMessage without leaking the room code and marks noindex, nofollow.
    const inviteRes = await applicationShell(new Request("https://joinfoundry.xyz/glint/games/voltbreach?room=ab7k"), mockAssets, {
      API_BASE_URL: "https://api.joinfoundry.xyz/api",
    });
    expect(inviteRes?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(inviteRes?.headers.get("Cache-Control")).toBe("private, no-store");
    const inviteHtml = await inviteRes!.text();
    expect(inviteHtml).toContain("<title>Join Voltbreach · Glint</title>");
    expect(inviteHtml).toContain("play Voltbreach together in your browser.");
    expect(inviteHtml).not.toContain("AB7K");
    expect(inviteHtml).toContain('rel="canonical" href="https://joinfoundry.xyz/glint/games/voltbreach"');
    expect(inviteHtml).not.toContain('application/ld+json');
  });

  it("renders a game page's full public content for crawlers on unified joinfoundry.xyz/glint/*, with its meta and no-store", async () => {
    stubPublicApi(gameMeta);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await applicationShell(asCrawler("https://joinfoundry.xyz/glint/games/voltbreach"), mockAssets, { API_BASE_URL: API });
    expect(res?.status).toBe(200);
    expect(res?.headers.get("Cache-Control")).toBe("no-store");
    expect(res?.headers.get("Vary")).toContain("User-Agent");
    expect(res?.headers.get("X-Robots-Tag")).toBeNull();
    const html = await res!.text();
    expect(html).toContain("<title>Voltbreach · Glint</title>");
    expect(html).toContain('"@type":"VideoGame"');
    const page = crawlerCopy(html);
    expect(page).toContain('<main class="glint-main" id="main">');
    expect(page).toMatch(/<h1[^>]*>Voltbreach<\/h1>/);
    for (const heading of ["About", "Controls", "Leaderboards", "Achievements", "Ratings"]) expect(page).toContain(`<h2>${heading}</h2>`);
    expect(page).toContain("High-voltage neon arena combat in your browser.");
    expect(page).toContain("Arcwright");
    expect(page).toContain("First Spark");
    expect(page).toContain("Fast, loud and fair.");
    expect(page).toMatch(/href="\/glint\/creators\/novaworks"/);
    expect(page).toMatch(/href="\/glint\/games\/skyline-drift"/);
    expect(page).not.toContain("Short summary.");
    // Controls do nothing until the app starts, so the copy shows them off.
    expect(page).not.toMatch(/<button(?![^>]*disabled)[^>]*>/);
  });

  it("renders the arcade home for crawlers from the same shelves the app shows", async () => {
    stubPublicApi({ kind: "home", title: "Glint · Browser games", description: "Play indie browser games.", canonicalPath: "/", noindex: false, jsonLd: null, ssrHtml: "<h1>Glint</h1>" });
    const res = await applicationShell(asCrawler("https://joinfoundry.xyz/glint"), mockAssets, { API_BASE_URL: API });
    expect(res?.headers.get("Cache-Control")).toBe("no-store");
    const page = crawlerCopy(await res!.text());
    expect(page).toMatch(/<h1 class="glint-marquee-title"><a href="\/glint\/games\/voltbreach"[^>]*>Voltbreach<\/a><\/h1>/);
    expect(page).toContain("Trending Now");
    expect(page).toContain("New on Glint");
    expect(page).toContain("Skyline Drift");
    expect(page).toContain("Unmetered play on free games");
    expect(page).toContain('href="/glint/genres/arcade"');
  });

  it("keeps noindex pages noindex while giving them the same crawler copy", async () => {
    stubPublicApi({ kind: "search", title: "All games · Glint", description: "Browse games.", canonicalPath: "/search", noindex: false, jsonLd: null, ssrHtml: "<h1>All games</h1>" });
    const res = await applicationShell(asCrawler("https://joinfoundry.xyz/glint/search?q=volt"), mockAssets, { API_BASE_URL: API });
    expect(res?.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(res?.headers.get("Cache-Control")).toBe("no-store");
    const html = await res!.text();
    expect(html).toMatch(/<meta name="robots" content="noindex/);
    const page = crawlerCopy(html);
    expect(page).toContain("<h1>Results for &quot;volt&quot;</h1>");
    expect(page).toContain("Voltbreach");

    stubPublicApi(gameMeta);
    const invite = await applicationShell(asCrawler("https://joinfoundry.xyz/glint/games/voltbreach?room=ab7k"), mockAssets, { API_BASE_URL: API });
    expect(invite?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(invite?.headers.get("Cache-Control")).toBe("private, no-store");
    const inviteHtml = await invite!.text();
    expect(inviteHtml).not.toMatch(/ab7k/i);
    expect(crawlerCopy(inviteHtml)).toContain("<h2>About</h2>");
  });

  it("falls back to the short summary when the page's reads fail", async () => {
    stubPublicApi(gameMeta, { down: true });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await applicationShell(asCrawler("https://joinfoundry.xyz/glint/games/voltbreach"), mockAssets, { API_BASE_URL: API });
    expect(res?.status).toBe(200);
    expect(crawlerCopy(await res!.text())).toBe("<h1>Voltbreach</h1><p>Short summary.</p>");
    expect(errors).toHaveBeenCalled();
  });

  it("gives people the plain shell with its short summary and no reads beyond the meta read", async () => {
    for (const href of ["https://joinfoundry.xyz/glint/games/voltbreach", "https://joinfoundry.xyz/glint", "https://joinfoundry.xyz/glint/creators/novaworks"]) {
      const fetchMock = stubPublicApi(gameMeta);
      const res = await applicationShell(asPerson(href), mockAssets, { API_BASE_URL: API });
      expect(res?.status).toBe(200);
      expect(res?.headers.get("Cache-Control")).toBe("no-store");
      expect(res?.headers.get("Vary")).toContain("User-Agent");
      expect(crawlerCopy(await res!.text())).toBe("<h1>Voltbreach</h1><p>Short summary.</p>");
      expect(readPaths(fetchMock)).toEqual(["/glint/public/meta"]);
    }
  });

  it("answers 404 for a game or creator that doesn't exist, for people and crawlers alike", async () => {
    for (const href of ["https://joinfoundry.xyz/glint/games/no-such-game", "https://joinfoundry.xyz/glint/creators/nobody"]) {
      for (const request of [asPerson(href), asCrawler(href)]) {
        stubPublicApi(null);
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await applicationShell(request, mockAssets, { API_BASE_URL: API });
        expect(res?.status).toBe(404);
        expect(res?.headers.get("Cache-Control")).toBe("no-store");
        const html = await res!.text();
        expect(html).toContain("<title>Glint</title>");
        expect(crawlerCopy(html)).toBe("");
      }
    }
    // A failed meta read is not proof that the page is missing.
    vi.stubGlobal("HTMLRewriter", FakeHTMLRewriter);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Unavailable", { status: 503 })));
    const down = await applicationShell(asPerson("https://joinfoundry.xyz/glint/games/voltbreach"), mockAssets, { API_BASE_URL: API });
    expect(down?.status).toBe(200);
  });
});
