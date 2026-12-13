import { FOUNDRY_ORIGIN } from "../src/domain/origins";
import { PUBLIC_CRAWLER_GROUP } from "./crawler-policy";
import { publicReadHeaders } from "./edge-identity";
import { INDEXNOW_KEY } from "./indexnow";

export const ALLOY_SHARE_IMAGE = `${FOUNDRY_ORIGIN}/media/alloy-share-card.png?v=unified`;

/** Social link-preview bots that need Alloy's Open Graph card and dynamic title/description. */
export const SOCIAL_UNFURL_BOTS = [
  "Twitterbot",
  "Discordbot",
  "Slackbot",
  "Slack-ImgProxy",
  "LinkedInBot",
  "WhatsApp",
  "TelegramBot",
  "facebookexternalhit",
  "Facebot",
  "Meta-ExternalAgent",
  "Applebot",
  "Pinterestbot",
  "Embedly",
  "Iframely",
  "Bluesky",
  "Mastodon",
] as const;
const socialUnfurlBot = new RegExp(
  String.raw`(?:^|[^A-Za-z0-9-])(?:${SOCIAL_UNFURL_BOTS.join("|")})(?:[/;)\s-]|$)`,
  "i",
);
export const isSocialUnfurlBot = (request: Request) => {
  const agent = request.headers.get("User-Agent");
  return !!agent && agent.length <= 1024 && socialUnfurlBot.test(agent);
};

/** Alloy's public pages are Pulse (the feed), Pulse posts and members' Pulse profiles, which
 * signed-out visitors can read (Backend/src/alloy/home-routes.ts). Everything else on the Alloy host
 * needs an account and stays out of search. `/` and `/home` show the same feed as `/pulse` to a
 * signed-out visitor. */
const FEED_PATHS = ["/", "/home", "/pulse"];
const FEED_PATH = "/pulse";
const POST_PATH = /^\/posts\/([a-zA-Z0-9_-]{1,100})$/;
const PERSON_PATH = /^\/people\/([a-zA-Z0-9_-]{1,100})$/;
const INDEX = "index, follow";
/** The shell's own description (alloy.html), kept for Pulse and every private page. */
export const ALLOY_DESCRIPTION = "Alloy is Foundry's chat and team workspace: messages, a creator feed, and project Hubs with Rooms, Kanban boards and Workbench reviews.";

export function alloyRobots(): string {
  return [
    ...PUBLIC_CRAWLER_GROUP,
    // The feed's other addresses and query variants stay fetchable so crawlers see their canonical and noindex.
    "Allow: /$",
    "Allow: /?",
    "Allow: /home",
    `Allow: ${FEED_PATH}`,
    "Allow: /posts/",
    "Allow: /people/",
    "Allow: /llms.txt",
    `Allow: /${INDEXNOW_KEY}.txt`,
    // The scripts, styles and images the public pages render with.
    "Allow: /assets/",
    "Allow: /media/",
    "Allow: /presentation-images/",
    "Allow: /application-branding.js",
    "Disallow: /",
    "",
  ].join("\n");
}

type Env = { API_BASE_URL?: string; PAYMENT_JOB_SECRET?: string };
type Person = { id: string; name: string; handle?: string; headline?: string };
type Block = { kind: "text"; text: string } | { kind: "code"; code: string };
type ForkedPost =
  | { id: string; unavailable: true }
  | { id: string; author: Person; blocks: Block[]; createdAt: string };
type Post = {
  id: string;
  author: Person;
  blocks: Block[];
  tag?: string;
  createdAt: string;
  replyingTo?: Person;
  forkOf?: ForkedPost;
  link?: { url: string; title: string };
  resolvedEmbed?: { title: string; href: string };
  replyCount: number;
};

/** One signed-out read of the Alloy Home API: the value, "missing" for a 404, or undefined when
 * the API can't answer. */
async function readPublic(request: Request, path: string, env?: Env): Promise<unknown> {
  if (!env?.API_BASE_URL) return undefined;
  try {
    const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/alloy/home${path}`);
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
    const response = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (response.status === 404) {
      await response.body?.cancel();
      return "missing";
    }
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
      await response.body?.cancel();
      return undefined;
    }
    return await response.json();
  } catch {
    return undefined;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isId = (value: unknown): value is string => isText(value) && /^[a-zA-Z0-9_-]{1,100}$/.test(value);

function readPerson(value: unknown): Person | undefined {
  if (!isObject(value) || !isId(value.id) || !isText(value.name)) return undefined;
  return { id: value.id, name: value.name, handle: isText(value.handle) ? value.handle : undefined, headline: isText(value.headline) ? value.headline : undefined };
}
function readPost(value: unknown): Post | undefined {
  if (!isObject(value) || !isId(value.id) || !isText(value.createdAt) || !Array.isArray(value.blocks)) return undefined;
  const author = readPerson(value.author);
  if (!author) return undefined;
  const blocks = value.blocks.flatMap((block): Block[] =>
    isObject(block) && block.kind === "text" && isText(block.text) ? [{ kind: "text", text: block.text }]
      : isObject(block) && block.kind === "code" && isText(block.code) ? [{ kind: "code", code: block.code }] : []);
  const count = (field: unknown) => (typeof field === "number" && Number.isFinite(field) && field >= 0 ? field : 0);
  const link = isObject(value.link) && isText(value.link.url) && isText(value.link.title) && /^https?:\/\//i.test(value.link.url) ? { url: value.link.url, title: value.link.title } : undefined;
  // An embed links to its Foundry page; a site path belongs to Foundry, not this host.
  const embedHref = isObject(value.resolvedEmbed) && isText(value.resolvedEmbed.href) ? (/^\/(?!\/)/.test(value.resolvedEmbed.href) ? FOUNDRY_ORIGIN + value.resolvedEmbed.href : /^https:\/\//i.test(value.resolvedEmbed.href) ? value.resolvedEmbed.href : undefined) : undefined;
  const embed = isObject(value.resolvedEmbed) && isText(value.resolvedEmbed.title) && embedHref ? { title: value.resolvedEmbed.title, href: embedHref } : undefined;
  let forkOf: ForkedPost | undefined;
  if (isObject(value.forkOf) && isId(value.forkOf.id)) {
    if (value.forkOf.unavailable === true) {
      forkOf = { id: value.forkOf.id, unavailable: true };
    } else {
      const forkAuthor = readPerson(value.forkOf.author);
      if (forkAuthor && isText(value.forkOf.createdAt) && Array.isArray(value.forkOf.blocks)) {
        const forkBlocks = value.forkOf.blocks.flatMap((block): Block[] =>
          isObject(block) && block.kind === "text" && isText(block.text) ? [{ kind: "text", text: block.text }]
            : isObject(block) && block.kind === "code" && isText(block.code) ? [{ kind: "code", code: block.code }] : []);
        forkOf = { id: value.forkOf.id, author: forkAuthor, blocks: forkBlocks, createdAt: value.forkOf.createdAt };
      }
    }
  }
  return {
    id: value.id, author, blocks, createdAt: value.createdAt,
    tag: isText(value.tag) ? value.tag : undefined,
    replyingTo: readPerson(value.replyingTo), forkOf,
    link, resolvedEmbed: embed,
    replyCount: count(value.replyCount),
  };
}
const readPosts = (value: unknown) => (isObject(value) && Array.isArray(value.items) ? value.items.map(readPost).filter((post): post is Post => !!post) : []);

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);
const plainText = (post: Post) => post.blocks.map(block => (block.kind === "text" ? block.text : block.code)).join(" ").replace(/\s+/g, " ").trim();
function excerpt(value: string, length: number) {
  if (value.length <= length) return value;
  const cut = value.slice(0, length - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), length / 2)).trimEnd()}…`;
}
/** The post tags (src/alloy/homeApi.ts HOME_TAGS). */
const TAGS: Record<string, string> = { shipped: "Shipped", "build-log": "Build Log", feedback: "Feedback", code: "Code", recruiting: "Recruiting" };
const personHref = (person: Person, prefix = "") => `${prefix}/people/${encodeURIComponent(person.id)}`;
const plural = (count: number, one: string, many: string) => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
const day = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
};

function textBlock(text: string) {
  return text.replace(/\r\n?/g, "\n").split(/\n{2,}/).map(paragraph => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
}
/** A post as the app shows it (src/alloy/HomePosts.tsx PostCard), in plain HTML. */
function postHtml(post: Post, prefix = "") {
  const forkHtml = !post.forkOf
    ? ""
    : "unavailable" in post.forkOf
      ? `<blockquote><p>Original post is unavailable.</p></blockquote>`
      : `<blockquote><p>Forked from <a href="${personHref(post.forkOf.author, prefix)}">${escapeHtml(post.forkOf.author.name)}</a> · <a href="${prefix}/posts/${encodeURIComponent(post.forkOf.id)}">View original</a></p>${post.forkOf.blocks.map(block => (block.kind === "text" ? textBlock(block.text) : `<pre><code>${escapeHtml(block.code)}</code></pre>`)).join("")}</blockquote>`;
  const parts = [
    post.tag && TAGS[post.tag] ? `<p>${TAGS[post.tag]}</p>` : "",
    `<header><a href="${personHref(post.author, prefix)}"><strong>${escapeHtml(post.author.name)}</strong></a>${post.author.handle ? ` @${escapeHtml(post.author.handle)}` : ""} · <a href="${prefix}/posts/${encodeURIComponent(post.id)}"><time datetime="${escapeHtml(post.createdAt)}">${day(post.createdAt)}</time></a></header>`,
    post.replyingTo ? `<p>Replying to <a href="${personHref(post.replyingTo, prefix)}">@${escapeHtml(post.replyingTo.handle || post.replyingTo.name)}</a></p>` : "",
    ...post.blocks.map(block => (block.kind === "text" ? textBlock(block.text) : `<pre><code>${escapeHtml(block.code)}</code></pre>`)),
    post.link ? `<p><a href="${escapeHtml(post.link.url)}" rel="nofollow ugc">${escapeHtml(post.link.title)}</a></p>` : "",
    post.resolvedEmbed ? `<p><a href="${escapeHtml(post.resolvedEmbed.href)}">${escapeHtml(post.resolvedEmbed.title)}</a></p>` : "",
    forkHtml,
    `<footer>${plural(post.replyCount, "reply", "replies")}</footer>`,
  ];
  return `<article aria-label="Post by ${escapeHtml(post.author.name)}">${parts.join("")}</article>`;
}
const postList = (posts: Post[], empty: string, prefix = "") => (posts.length ? posts.map(post => postHtml(post, prefix)).join("") : `<p>${empty}</p>`);

/** An Alloy page for the edge: its canonical address, robots directive, title and description,
 * and, for a public page the API could read, the page's content as plain HTML for crawlers that
 * run no scripts. */
export type AlloyPage = { canonical: string; robots: string; title: string; description: string; html?: string };

const shell = (canonical: string, robots: string): AlloyPage => ({ canonical, robots, title: "Alloy | Foundry", description: ALLOY_DESCRIPTION });

export async function alloyPage(
  request: Request,
  url: URL,
  env?: Env,
  base: { origin?: string; prefix?: string } = { origin: FOUNDRY_ORIGIN, prefix: "/alloy" },
): Promise<AlloyPage> {
  const origin = base.origin ?? FOUNDRY_ORIGIN;
  const prefix = base.prefix ?? "/alloy";
  const path = (sub: string) => (sub === "/" ? (prefix || "/") : `${prefix}${sub}`);
  const own = origin + path(url.pathname);
  if (FEED_PATHS.includes(url.pathname)) {
    const canonical = origin + path(FEED_PATH);
    if (url.search) return { ...shell(canonical, "noindex, follow"), title: "Alloy Pulse | Foundry" };
    const feed = await readPublic(request, "/feed", env);
    const page = { ...shell(canonical, INDEX), title: "Alloy Pulse | Foundry" };
    return isObject(feed) && Array.isArray(feed.items) ? { ...page, html: `<h1>Pulse</h1>${postList(readPosts(feed), "No posts yet.", prefix)}` } : page;
  }
  const post = POST_PATH.exec(url.pathname);
  if (post) {
    const thread = await readPublic(request, `/posts/${encodeURIComponent(post[1])}`, env);
    if (thread === "missing") return shell(own, "noindex, follow");
    // When the API can't answer, the page keeps its own address and stays indexable.
    if (!isObject(thread) || !isObject(thread.post) || !isId(thread.post.id)) return shell(own, INDEX);
    // Opening a reply shows its whole thread, so the root is the canonical page.
    const canonical = `${origin}${prefix}/posts/${thread.post.id}`;
    if (thread.post.deleted === true) return shell(canonical, "noindex, follow");
    const root = readPost(thread.post);
    if (!root) return shell(canonical, INDEX);
    const text = plainText(root);
    const replies = Array.isArray(thread.replies) ? thread.replies.map(readPost).filter((reply): reply is Post => !!reply) : [];
    return {
      canonical, robots: INDEX,
      title: text ? `${root.author.name} on Alloy: "${excerpt(text, 70)}" | Foundry` : `Post by ${root.author.name} · Alloy | Foundry`,
      description: text ? excerpt(text, 200) : `A post by ${root.author.name} on Alloy.`,
      html: `${postHtml(root, prefix)}<h2>Replies</h2>${postList(replies, "No replies yet.", prefix)}`,
    };
  }
  const person = PERSON_PATH.exec(url.pathname);
  if (person) {
    const id = encodeURIComponent(person[1]);
    const [profile, posts] = await Promise.all([readPublic(request, `/people/${id}`, env), readPublic(request, `/people/${id}/posts`, env)]);
    if (profile === "missing") return shell(own, "noindex, follow");
    const member = isObject(profile) ? readPerson(profile.person) : undefined;
    if (!isObject(profile) || !member) return shell(own, INDEX);
    const canonical = `${origin}${prefix}/people/${member.id}`;
    const head = `<header><h1>${escapeHtml(member.name)}</h1>${member.handle ? `<p>@${escapeHtml(member.handle)}</p>` : ""}${member.headline ? `<p>${escapeHtml(member.headline)}</p>` : ""}</header>`;
    return {
      canonical, robots: INDEX,
      title: `${member.name}${member.handle ? ` (@${member.handle})` : ""} · Alloy | Foundry`,
      description: member.headline ? excerpt(member.headline, 200) : `${member.name}'s posts on Alloy.`,
      // Without the posts the profile is still the member's real page; it just lists none.
      html: `${head}<h2>Posts</h2>${isObject(posts) && Array.isArray(posts.items) ? postList(readPosts(posts), "No posts yet.", prefix) : ""}`,
    };
  }
  return shell(own, "noindex, nofollow");
}
export const indexesAlloyPage = (robots: string) => robots === INDEX;

/** For the hourly IndexNow job (worker/indexnow.ts): the top-level posts on the first page of the
 * public Pulse feed with when they were posted. Replies are left out because a reply's canonical
 * page is its thread's root. Throws when the feed can't be read. */
export async function alloyRecentPosts(env: Env): Promise<{ loc: string; lastmod: string }[]> {
  const feed = await readPublic(new Request(`${FOUNDRY_ORIGIN}/alloy${FEED_PATH}`), "/feed", env);
  if (!isObject(feed) || !Array.isArray(feed.items)) throw new Error("The public Pulse feed could not be read.");
  return readPosts(feed)
    .filter(post => !post.replyingTo)
    .map(post => ({ loc: `${FOUNDRY_ORIGIN}/alloy/posts/${post.id}`, lastmod: post.createdAt }));
}

export function alloyLlms(): string {
  return [
    "# Alloy (by Foundry)",
    "",
    "> Alloy is Foundry's real-time team workspace and creator community: Hubs with Rooms and Threads, Kanban boards, visual Workbench build reviews, Anchored decisions, Amity AI, and the public Pulse creator feed. One free Foundry account signs in to Foundry, Alloy, and Glint.",
    "",
    "## Public Pages on Alloy",
    `- [Pulse Creator Feed](${FOUNDRY_ORIGIN}/alloy/pulse): Public updates, shipped work, code snippets, build logs, and recruiting posts from indie creators.`,
    `- [Robots Policy](${FOUNDRY_ORIGIN}/robots.txt): Crawler rules for public pages.`,
    "",
    "## Connected Foundry Ecosystem",
    `- [Foundry Main Platform](${FOUNDRY_ORIGIN}/): Projects, open roles, Marketplace, Learning, and free instant creator tools.`,
    `- [Foundry llms.txt](${FOUNDRY_ORIGIN}/llms.txt): Complete public page index for Foundry.`,
    `- [Foundry Full Docs (llms-full.txt)](${FOUNDRY_ORIGIN}/llms-full.txt): Full text of every Help Center article, developer guide, and blog summary.`,
    `- [What Alloy Is (Help Guide)](${FOUNDRY_ORIGIN}/help/alloy/what-is-alloy.md): Hubs, Rooms, Kanban boards, Workbench, Pulse, and Amity AI.`,
    `- [Foundry MCP Quickstart](${FOUNDRY_ORIGIN}/mcp): Connect Claude Code, Cursor, and Codex to Hubs, Kanban locks, and Session Capsules.`,
    `- [Glint Browser Games](${FOUNDRY_ORIGIN}/glint): Instant-play indie HTML5 and WebGL games, multiplayer rooms, and Game Jams.`,
    `- [Glint SDK llms.txt](${FOUNDRY_ORIGIN}/glint/llms.txt): Glint SDK, CLI, and sandbox rules for AI coding agents.`,
    "",
  ].join("\n");
}

/** The crawler copy's own styles. A crawler that runs scripts has data-theme set by
 * application-branding.js and gets the app, which replaces #root; one that doesn't reads the copy. */
const CRAWLER_STYLE = `<style>html[data-theme] .alloy-crawler-fallback{display:none}.alloy-crawler-fallback{max-width:680px;margin:0 auto;padding:16px 20px 48px;font:16px/1.5 system-ui,sans-serif}.alloy-crawler-fallback article{padding:12px 0;border-bottom:1px solid #d8ccb6}.alloy-crawler-fallback pre{overflow-x:auto}.alloy-crawler-footer{margin-top:32px;padding-top:16px;border-top:1px solid #d8ccb6;font-size:14px}.alloy-crawler-footer a{margin-right:12px}</style>`;

const CRAWLER_FOOTER = `<footer class="alloy-crawler-footer"><nav aria-label="Foundry Ecosystem"><a href="${FOUNDRY_ORIGIN}/">Foundry</a><a href="${FOUNDRY_ORIGIN}/projects">Projects</a><a href="${FOUNDRY_ORIGIN}/marketplace">Marketplace</a><a href="${FOUNDRY_ORIGIN}/blog">Blog</a><a href="${FOUNDRY_ORIGIN}/pricing">Pricing</a><a href="${FOUNDRY_ORIGIN}/help/alloy/what-is-alloy">Alloy Docs</a><a href="${FOUNDRY_ORIGIN}/glint">Glint Browser Games</a><a href="${FOUNDRY_ORIGIN}/glint/jams">Glint Game Jams</a></nav></footer>`;

/** The Alloy shell (alloy.html) for a search, AI, or social unfurl crawler (worker/crawler-policy.ts):
 * the page's robots directive, title, description, canonical and Open Graph tags, and its crawler copy
 * after the static family bar in #root. People get the plain shell (worker/application-hosts.ts). */
export function renderAlloyPage(response: Response, page: AlloyPage): Response {
  if (indexesAlloyPage(page.robots)) response.headers.delete("X-Robots-Tag");
  else response.headers.set("X-Robots-Tag", page.robots);
  const title = escapeHtml(page.title), description = escapeHtml(page.description), canonical = escapeHtml(page.canonical);
  const head = [
    `<link rel="canonical" href="${canonical}">`,
    `<link rel="describedby" href="/llms.txt">`,
    `<meta property="og:site_name" content="Foundry">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${ALLOY_SHARE_IMAGE}">`,
    `<meta property="og:image:type" content="image/png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${title}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${ALLOY_SHARE_IMAGE}">`,
    `<meta name="twitter:image:alt" content="${title}">`,
    ...(page.html ? [CRAWLER_STYLE] : []),
  ].join("");
  return new HTMLRewriter()
    .on("title", { element: element => { element.setInnerContent(page.title); } })
    .on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", "/media/foundry-mark.svg?v=unified"); } })
    .on('meta[name="description"]', { element: element => { element.setAttribute("content", page.description); } })
    .on('meta[name="robots"]', { element: element => { element.setAttribute("content", page.robots); } })
    .on('link[rel="canonical"]', { element: element => { element.remove(); } })
    .on('meta[property^="og:"]', { element: element => { element.remove(); } })
    .on('meta[name^="twitter:"]', { element: element => { element.remove(); } })
    .on("head", { element: element => { element.append(head, { html: true }); } })
    .on("#root", { element: element => { if (page.html) element.append(`<main class="alloy-crawler-fallback">${page.html}${CRAWLER_FOOTER}</main>`, { html: true }); } })
    .transform(response);
}
