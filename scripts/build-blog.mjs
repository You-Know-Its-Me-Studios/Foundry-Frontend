// Builds the blog from content/blog/<slug>.md when the site is built (never in the browser):
// frontmatter is checked, the author must be approved (content/blog/authors.json), and markdown is
// rendered by markdown-content.mjs (heading anchors, highlighted code with a Copy button, callouts,
// tabs, sanitizing). It writes public/blog/posts.json (every published post, newest first),
// public/blog/data/<slug>.json (each post's HTML) and public/blog/rss.xml (the full posts).
// Drafts and files starting with "_" (such as _template.md) are left out of everything.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { ContentError, SLUG, checkImage as checkSiteImage, frontmatter as readFrontmatter, renderMarkdown } from "./markdown-content.mjs";

const ROOT = new URL("../", import.meta.url);
const SOURCE = new URL("content/blog/", ROOT);
const PUBLIC = new URL("public/", ROOT);
const OUTPUT = new URL("public/blog/", ROOT);
const ORIGIN = "https://joinfoundry.xyz";
const HANDLE = /^[A-Za-z0-9_.-]{1,64}$/;
const FIELDS = new Set(["title", "description", "publishedAt", "updatedAt", "tags", "cover", "author", "draft"]);

const fail = (file, message) => {
  throw new ContentError(`content/blog/${file}: ${message}`);
};
const frontmatter = (source, file) => readFrontmatter(source, FIELDS, message => fail(file, message));
const checkImage = (value, file, what) => checkSiteImage(value, what, PUBLIC, message => fail(file, message));

const isoDate = (value, file, key) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value) || !Number.isFinite(Date.parse(value)))
    fail(file, `${key} must be a date like 2026-11-27, or a time with its zone like 2026-11-27T14:30:00Z or 2026-11-27T09:30:00-05:00.`);
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value).toISOString();
};

function validate(data, body, file, approved) {
  // approved: handle (any case) -> profile id.
  const title = data.title, description = data.description;
  if (typeof title !== "string" || !title.trim() || title.length > 200) fail(file, "title is required (up to 200 characters).");
  if (typeof description !== "string" || !description.trim() || description.length > 400 || /\n/.test(description))
    fail(file, "description is required: one line, up to 400 characters.");
  const publishedAt = isoDate(data.publishedAt, file, "publishedAt");
  const updatedAt = data.updatedAt === undefined ? undefined : isoDate(data.updatedAt, file, "updatedAt");
  if (updatedAt && updatedAt < publishedAt) fail(file, "updatedAt can't be before publishedAt.");
  const tags = data.tags === undefined ? [] : data.tags;
  if (!Array.isArray(tags) || tags.length > 12 || tags.some(tag => typeof tag !== "string" || !SLUG.test(tag)))
    fail(file, "tags must be a list of up to 12 lowercase words or phrases with hyphens, like [claude-code, mcp].");
  if (typeof data.author !== "string" || !HANDLE.test(data.author)) fail(file, "author is required: a Foundry profile handle.");
  const authorId = approved.get(data.author.toLowerCase());
  if (!authorId) fail(file, `author "${data.author}" isn't an approved blog author. Add them to content/blog/authors.json first.`);
  if (data.draft !== undefined && typeof data.draft !== "boolean") fail(file, "draft must be true or false.");
  if (!body.trim()) fail(file, "has no content after the frontmatter.");
  return { title: title.trim(), description: description.trim(), publishedAt, updatedAt, tags: [...new Set(tags)], author: data.author, authorId, draft: data.draft === true };
}

const render = (body, file) =>
  renderMarkdown(body, { fail: message => fail(file, message), checkImageSource: src => checkImage(src, file, "The image"), reservedIds: ["comments"] });

/** The post's HTML for feed readers: absolute links and images, no copy buttons or tab controls. */
function feedHtml(html, slug) {
  const dom = new JSDOM(`<!doctype html><body><article>${html}</article></body>`);
  const article = dom.window.document.querySelector("article");
  article.querySelectorAll(".md-copy, .md-anchor, .md-tabs-list").forEach(node => node.remove());
  article.querySelectorAll(".md-tab-panel[hidden]").forEach(node => node.removeAttribute("hidden"));
  for (const node of article.querySelectorAll("[href], [src]")) {
    for (const attribute of ["href", "src"]) {
      const value = node.getAttribute(attribute);
      if (!value) continue;
      if (value.startsWith("#")) node.setAttribute(attribute, `${ORIGIN}/blog/${slug}${value}`);
      else if (/^\/(?!\/)/.test(value)) node.setAttribute(attribute, ORIGIN + value);
    }
  }
  return article.innerHTML;
}
const xml = value => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]);
const cdata = value => `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
const rfc822 = value => new Date(value).toUTCString();

function rss(posts) {
  const latest = posts.reduce((max, post) => ((post.updatedAt || post.publishedAt) > max ? post.updatedAt || post.publishedAt : max), "");
  const items = posts.map(post => [
    "<item>",
    `<title>${xml(post.title)}</title>`,
    `<link>${ORIGIN}/blog/${post.slug}</link>`,
    `<guid isPermaLink="true">${ORIGIN}/blog/${post.slug}</guid>`,
    `<pubDate>${rfc822(post.publishedAt)}</pubDate>`,
    ...post.tags.map(tag => `<category>${xml(tag)}</category>`),
    `<description>${xml(post.description)}</description>`,
    `<content:encoded>${cdata(feedHtml(post.html, post.slug))}</content:encoded>`,
    "</item>",
  ].join("")).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>Foundry Blog</title><link>${ORIGIN}/blog</link><description>The Foundry blog.</description><language>en</language><atom:link href="${ORIGIN}/blog/rss.xml" rel="self" type="application/rss+xml"/>${latest ? `<lastBuildDate>${rfc822(latest)}</lastBuildDate>` : ""}${items}</channel></rss>\n`;
}

async function build() {
  const authors = JSON.parse(await readFile(new URL("authors.json", SOURCE), "utf8"));
  // Authors are approved by Foundry profile id; the handle is only how posts name them. A renamed
  // handle can't hand a post to whoever takes the old one.
  if (!Array.isArray(authors.authors) || authors.authors.some(author => !author || typeof author.handle !== "string" || !HANDLE.test(author.handle) || typeof author.profileId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(author.profileId)))
    throw new ContentError("content/blog/authors.json: authors must be a list of { \"handle\": \"<handle>\", \"profileId\": \"<Foundry profile id>\" }.");
  const approved = new Map(authors.authors.map(author => [author.handle.toLowerCase(), author.profileId]));
  const files = (await readdir(SOURCE)).filter(file => file.endsWith(".md") && !file.startsWith("_")).sort();
  const posts = [];
  for (const file of files) {
    const slug = file.slice(0, -3);
    if (!SLUG.test(slug)) fail(file, "the file name is the post's address: lowercase letters, numbers and hyphens, like my-post.md.");
    const { data, body } = frontmatter(await readFile(new URL(file, SOURCE), "utf8"), file);
    const meta = validate(data, body, file, approved);
    if (meta.draft) continue;
    const cover = data.cover === undefined ? undefined : await checkImage(data.cover, file, "cover");
    const rendered = await render(body, file);
    posts.push({ slug, title: meta.title, description: meta.description, publishedAt: meta.publishedAt, ...(meta.updatedAt ? { updatedAt: meta.updatedAt } : {}), tags: meta.tags, ...(cover ? { cover } : {}), author: meta.author, authorId: meta.authorId, readingMinutes: rendered.readingMinutes, html: rendered.html, headings: rendered.headings });
  }
  posts.sort((a, b) => (a.publishedAt === b.publishedAt ? a.slug.localeCompare(b.slug) : a.publishedAt < b.publishedAt ? 1 : -1));
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(new URL("data/", OUTPUT), { recursive: true });
  const summary = ({ html: _html, headings: _headings, ...rest }) => rest;
  await writeFile(new URL("posts.json", OUTPUT), JSON.stringify({ version: 1, authors: [...new Set(approved.values())], posts: posts.map(summary) }, null, 2) + "\n");
  for (const post of posts) await writeFile(new URL(`data/${post.slug}.json`, OUTPUT), JSON.stringify(post) + "\n");
  await writeFile(new URL("rss.xml", OUTPUT), rss(posts));
  console.log(`Blog: ${posts.length} published post${posts.length === 1 ? "" : "s"} built from ${files.length} file${files.length === 1 ? "" : "s"}.`);
}

try {
  await build();
} catch (error) {
  if (error instanceof ContentError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
