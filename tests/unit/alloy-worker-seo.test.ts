import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationShell } from "../../worker/application-hosts";
import { ALLOY_DESCRIPTION, alloyPage, alloyRecentPosts, alloyRobots } from "../../worker/alloy-public";

// A minimal Cloudflare HTMLRewriter shim: it records what each handler does to the elements of a
// small alloy.html and prints the result.
class FakeElement {
  removed = false;
  content?: string;
  appended = "";
  constructor(readonly attrs: Record<string, string> = {}) {}
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
  setInnerContent(value: string) {
    this.content = value;
  }
  remove() {
    this.removed = true;
  }
  append(markup: string) {
    this.appended += markup;
  }
}
class FakeHTMLRewriter {
  private readonly handlers: [string, { element?: (element: FakeElement) => void }][] = [];
  on(selector: string, handler: { element?: (element: FakeElement) => void }) {
    this.handlers.push([selector, handler]);
    return this;
  }
  transform(response: Response): Response {
    const elements: Record<string, FakeElement> = {
      title: new FakeElement(),
      'meta[name="description"]': new FakeElement({ content: ALLOY_DESCRIPTION }),
      'meta[name="robots"]': new FakeElement({ content: "noindex, nofollow" }),
      'link[rel="canonical"]': new FakeElement({ href: "https://joinfoundry.xyz/alloy" }),
      head: new FakeElement(),
      "#root": new FakeElement(),
    };
    for (const [selector, handler] of this.handlers) if (elements[selector]) handler.element?.(elements[selector]);
    const { title, head } = elements, root = elements["#root"], canonical = elements['link[rel="canonical"]'];
    const html = `<html><head><title>${title.content ?? "Alloy"}</title><meta name="description" content="${elements['meta[name="description"]'].attrs.content}"><meta name="robots" content="${elements['meta[name="robots"]'].attrs.content}">${canonical.removed ? "" : `<link rel="canonical" href="${canonical.attrs.href}">`}${head.appended}</head><body><div id="root"><header id="family-bar-static"></header>${root.appended}</div></body></html>`;
    return new Response(html, { status: response.status, headers: response.headers });
  }
}

const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
const ada = { id: "person-ada", name: "Ada <Lovelace>", handle: "ada" };
const post = (id: string, text: string, extra: Record<string, unknown> = {}) => ({
  id, author: ada, blocks: [{ kind: "text", text }], createdAt: "2026-12-02T19:26:51.691Z",
  replyCount: 1, bookmarked: false, mine: false, ...extra,
});
const root = post("post-root", "Shipped the level editor today.\n\nIt saves to the cloud.", { tag: "shipped" });
const reply = post("post-reply", "Looks great!", { replyingTo: ada });
const forked = post("post-fork", "Extending the save format for multiplayer.", { forkOf: root });
/** The signed-out Alloy Home API, as an anonymous visitor receives it. */
const publicApi: Record<string, unknown> = {
  "/alloy/home/feed": { items: [root, reply, forked] },
  "/alloy/home/posts/post-root": { post: root, focusId: "post-root", replies: [reply] },
  "/alloy/home/posts/post-reply": { post: root, focusId: "post-reply", replies: [reply] },
  "/alloy/home/posts/post-fork": { post: forked, focusId: "post-fork", replies: [] },
  "/alloy/home/posts/post-gone": { post: { id: "post-gone", deleted: true }, focusId: "post-gone", replies: [] },
  "/alloy/home/people/person-ada": { person: { ...ada, headline: "Engine programmer" }, viewerFollows: false, self: false },
  "/alloy/home/people/person-ada/posts": { items: [root] },
};
function stubApi({ down = false } = {}) {
  vi.stubGlobal("HTMLRewriter", FakeHTMLRewriter);
  const fetch = vi.fn(async (input: URL | string, init?: RequestInit) => {
    const path = new URL(String(input)).pathname.replace(/^\/api/, "");
    expect(new Headers(init?.headers).get("Cookie")).toBeNull();
    if (down) return new Response("Unavailable", { status: 503 });
    if (path in publicApi) return json(publicApi[path]);
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 404, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
const env = { API_BASE_URL: "https://api.joinfoundry.xyz/api" };
const assets = { fetch: async () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }) } as unknown as Fetcher;
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const open = async (path: string, userAgent = GOOGLEBOT) => {
  const fullPath = path === "/" ? "/alloy" : `/alloy${path}`;
  const response = (await applicationShell(new Request(`https://joinfoundry.xyz${fullPath}`, { headers: { "User-Agent": userAgent } }), assets, env))!;
  return { response, html: await response.text() };
};
const crawlerCopy = (html: string) => /<main class="alloy-crawler-fallback">([\s\S]*)<\/main>/.exec(html)?.[1] || "";

describe("Alloy public pages for search and AI crawlers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("lets crawlers reach Pulse, posts and profiles and nothing else", () => {
    const rules = alloyRobots().split(/\r?\n/);
    for (const rule of ["Allow: /pulse", "Allow: /posts/", "Allow: /people/", "Disallow: /"]) expect(rules).toContain(rule);
  });

  it("gives people the unchanged shell with no API read, whatever the page", async () => {
    const fetch = stubApi();
    for (const path of ["/", "/pulse", "/posts/post-root", "/people/person-ada", "/messages"]) {
      for (const userAgent of [BROWSER, "", "Mozilla/5.0 (compatible; GoogleOther)"]) {
        const { response, html } = await open(path, userAgent);
        const expectedCanonical = `https://joinfoundry.xyz${path === "/" ? "/alloy" : `/alloy${path}`}`;
        // The shell stays noindex with its unified joinfoundry.xyz/alloy canonical and the title "Alloy".
        expect(response.headers.get("X-Robots-Tag"), path).toBe("noindex, nofollow");
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(response.headers.get("Vary")).toBe("User-Agent");
        expect(html).toBe(`<html><head><title>Alloy</title><meta name="description" content="${ALLOY_DESCRIPTION}"><meta name="robots" content="noindex, nofollow"><link rel="canonical" href="${expectedCanonical}"></head><body><div id="root"><header id="family-bar-static"></header></div></body></html>`);
      }
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("renders Pulse from the public feed with its own title, description, canonical and Open Graph", async () => {
    stubApi();
    const { response, html } = await open("/pulse");
    expect(response.headers.get("X-Robots-Tag")).toBeNull();
    expect(response.headers.get("Vary")).toBe("User-Agent");
    expect(html).toContain('<title>Pulse · Alloy</title>');
    expect(html).toContain('<meta name="robots" content="index, follow">');
    expect(html).toContain('<link rel="canonical" href="https://joinfoundry.xyz/alloy/pulse">');
    expect(html).toContain('<meta property="og:url" content="https://joinfoundry.xyz/alloy/pulse">');
    // The crawler copy follows the static family bar, which the app replaces when it starts.
    expect(html).toMatch(/<header id="family-bar-static"><\/header><main class="alloy-crawler-fallback"><h1>Pulse<\/h1>/);
    const copy = crawlerCopy(html);
    expect(copy).toContain("<p>Shipped</p>");
    expect(copy).toContain("<p>Shipped the level editor today.</p><p>It saves to the cloud.</p>");
    expect(copy).toContain('<a href="/alloy/posts/post-root">');
    expect(copy).toContain('<a href="/alloy/people/person-ada"><strong>Ada &#60;Lovelace&#62;</strong></a> @ada');
    expect(copy).toContain('<blockquote><p>Forked from <a href="/alloy/people/person-ada">Ada &#60;Lovelace&#62;</a> · <a href="/alloy/posts/post-root">View original</a></p>');
    expect(copy).not.toContain("<Lovelace>");
    // "/alloy" and "/alloy/home" show the same feed and name /alloy/pulse as canonical.
    expect((await open("/home")).html).toContain('<link rel="canonical" href="https://joinfoundry.xyz/alloy/pulse">');
    const filtered = await open("/pulse?tag=shipped");
    expect(filtered.response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(crawlerCopy(filtered.html)).toBe("");
  });

  it("renders a post's whole thread at the root's address", async () => {
    stubApi();
    const { html } = await open("/posts/post-reply");
    expect(html).toContain('<link rel="canonical" href="https://joinfoundry.xyz/alloy/posts/post-root">');
    expect(html).toContain('<meta property="og:title" content="Ada &#60;Lovelace&#62; on Alloy: &#34;Shipped the level editor today. It saves to the cloud.&#34;">');
    expect(html).toContain('<meta name="description" content="Shipped the level editor today. It saves to the cloud.">');
    const copy = crawlerCopy(html);
    expect(copy).toContain("<h2>Replies</h2>");
    expect(copy).toContain('Replying to <a href="/alloy/people/person-ada">@ada</a>');
    expect(copy).toContain("<footer>1 reply</footer>");
    expect(copy).not.toContain("repost");
    expect(copy).not.toContain("spark");
  });

  it("renders a public profile with its posts", async () => {
    stubApi();
    const { response, html } = await open("/people/person-ada");
    expect(response.headers.get("X-Robots-Tag")).toBeNull();
    expect(html).toContain('<link rel="canonical" href="https://joinfoundry.xyz/alloy/people/person-ada">');
    expect(html).toContain('<meta name="description" content="Engine programmer">');
    const copy = crawlerCopy(html);
    expect(copy).toContain("<header><h1>Ada &#60;Lovelace&#62;</h1><p>@ada</p><p>Engine programmer</p></header>");
    expect(copy).not.toContain("Follower");
    expect(copy).not.toContain("Following");
    expect(copy).toContain("Shipped the level editor today.");
  });

  it("keeps missing and deleted pages out of search, and private pages too", async () => {
    stubApi();
    for (const path of ["/posts/post-missing", "/posts/post-gone", "/people/person-missing"]) {
      const { response, html } = await open(path);
      expect(response.headers.get("X-Robots-Tag"), path).toBe("noindex, follow");
      expect(crawlerCopy(html), path).toBe("");
    }
    const inbox = await open("/messages");
    expect(inbox.response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(inbox.html).toContain("<title>Alloy</title>");
  });

  it("falls back to today's shell when the API can't answer", async () => {
    stubApi({ down: true });
    for (const path of ["/pulse", "/posts/post-root", "/people/person-ada"]) {
      const page = await alloyPage(new Request(`https://joinfoundry.xyz/alloy${path}`), new URL(`https://joinfoundry.xyz${path}`), env);
      expect(page.html, path).toBeUndefined();
      expect(page.robots, path).toBe("index, follow");
      const { html } = await open(path);
      expect(crawlerCopy(html), path).toBe("");
      expect(html, path).toContain(`<link rel="canonical" href="https://joinfoundry.xyz/alloy${path}">`);
    }
  });

  it("lists recent top-level posts (including forks) from the public feed for IndexNow and fails loudly when it can't", async () => {
    stubApi();
    expect(await alloyRecentPosts(env)).toEqual([
      { loc: "https://joinfoundry.xyz/alloy/posts/post-root", lastmod: "2026-12-02T19:26:51.691Z" },
      { loc: "https://joinfoundry.xyz/alloy/posts/post-fork", lastmod: "2026-12-02T19:26:51.691Z" },
    ]);
    stubApi({ down: true });
    await expect(alloyRecentPosts(env)).rejects.toThrow();
  });
});
