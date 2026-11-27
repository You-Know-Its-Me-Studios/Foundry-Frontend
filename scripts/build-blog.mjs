// Builds the blog from content/blog/<slug>.md when the site is built (never in the browser):
// frontmatter is checked, the author must be approved (content/blog/authors.json), markdown is
// rendered with an anchor on every heading, code is highlighted with a copy button, and the result
// is sanitized. It writes public/blog/posts.json (every published post, newest first),
// public/blog/data/<slug>.json (each post's HTML) and public/blog/rss.xml (the full posts).
// Drafts and files starting with "_" (such as _template.md) are left out of everything.
import { access, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { marked } from "marked";
import hljs from "highlight.js";
import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";

const ROOT = new URL("../", import.meta.url);
const SOURCE = new URL("content/blog/", ROOT);
const PUBLIC = new URL("public/", ROOT);
const OUTPUT = new URL("public/blog/", ROOT);
const ORIGIN = "https://joinfoundry.xyz";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HANDLE = /^[A-Za-z0-9_.-]{1,64}$/;
const FIELDS = new Set(["title", "description", "publishedAt", "updatedAt", "tags", "cover", "author", "draft"]);
const WORDS_PER_MINUTE = 220;

class BlogError extends Error {}
const fail = (file, message) => {
  throw new BlogError(`content/blog/${file}: ${message}`);
};

/** One value: "quoted", 'quoted', true, false, or plain text. */
function scalar(raw, file, key) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      fail(file, `${key} has an unclosed or invalid "quoted" value.`);
    }
  }
  if (value.startsWith("'")) {
    if (!value.endsWith("'") || value.length < 2) fail(file, `${key} has an unclosed 'quoted' value.`);
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}
/** [a, "b, c", d] */
function inlineList(raw, file, key) {
  const value = raw.trim();
  if (!value.endsWith("]")) fail(file, `${key} starts a [list] that never closes.`);
  const inner = value.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let current = "", quote = "";
  for (const character of inner) {
    if (quote) {
      current += character;
      if (character === quote) quote = "";
    } else if (character === '"' || character === "'") {
      quote = character;
      current += character;
    } else if (character === ",") {
      items.push(scalar(current, file, key));
      current = "";
    } else current += character;
  }
  if (quote) fail(file, `${key} has an unclosed quote in its list.`);
  items.push(scalar(current, file, key));
  return items;
}
/** The frontmatter between the opening "---" lines: key: value pairs and lists, nothing else. */
function frontmatter(source, file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) fail(file, "must start with a frontmatter block between --- lines.");
  const data = {};
  const lines = match[1].split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([A-Za-z]+):(?:[ \t]+(.*))?$/.exec(line);
    if (!field) fail(file, `can't read the frontmatter line "${line}". Use "key: value".`);
    const [, key, raw = ""] = field;
    if (!FIELDS.has(key)) fail(file, `"${key}" isn't a blog field. Use ${[...FIELDS].join(", ")}.`);
    if (key in data) fail(file, `"${key}" appears twice.`);
    if (!raw.trim()) {
      const items = [];
      while (index + 1 < lines.length && /^[ \t]+-[ \t]+/.test(lines[index + 1])) items.push(scalar(lines[++index].replace(/^[ \t]+-[ \t]+/, ""), file, key));
      data[key] = items;
    } else data[key] = raw.trim().startsWith("[") ? inlineList(raw, file, key) : scalar(raw, file, key);
  }
  return { data, body: match[2] };
}

const isoDate = (value, file, key) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value) || !Number.isFinite(Date.parse(value)))
    fail(file, `${key} must be a date like 2026-11-27, or a time with its zone like 2026-11-27T14:30:00Z or 2026-11-27T09:30:00-05:00.`);
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value).toISOString();
};
async function exists(url) {
  try {
    await access(url);
    return true;
  } catch {
    return false;
  }
}
/** A site path must be a file in public/; an outside image must be https. */
async function checkImage(value, file, what) {
  if (typeof value !== "string" || !value) fail(file, `${what} needs an address.`);
  if (/^https:\/\//.test(value)) return value;
  if (!/^\/(?!\/)/.test(value)) fail(file, `${what} must be a site path like /media/blog/cover.png or an https address.`);
  let path;
  try { path = decodeURI(value.split(/[?#]/)[0]); } catch { fail(file, `${what} ${value} isn't a valid address.`); }
  if (!(await exists(new URL(`.${path}`, PUBLIC)))) fail(file, `${what} ${value} isn't in public/.`);
  return value;
}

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

/** GitHub-style heading ids: lowercase words joined by hyphens, numbered when repeated. */
function headingId(text, seen, reserved) {
  let base = text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-") || "section";
  if (reserved(base)) base = `${base}-section`;
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count ? `${base}-${count}` : base;
}
const escapeHtml = value => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

const window = new JSDOM("").window;
const purify = createDOMPurify(window);

async function render(body, file) {
  const raw = marked.parse(body, { gfm: true, async: false });
  const dom = new JSDOM(`<!doctype html><html><body><article>${raw}</article></body></html>`);
  const document = dom.window.document, article = document.querySelector("article");
  // The post title is the page's h1, so the post's own top-level headings become h2.
  for (const h1 of [...article.querySelectorAll("h1")]) {
    const h2 = document.createElement("h2");
    h2.innerHTML = h1.innerHTML;
    h1.replaceWith(h2);
  }
  // An id that names a document or form property, or one the page already uses, is renamed so the
  // sanitizer keeps it and it can't shadow anything on the page.
  const form = document.createElement("form");
  const reserved = id => id in document || id in form || ["root", "main", "comments"].includes(id) || id.startsWith("foundry-");
  const seen = new Map(), headings = [];
  for (const heading of article.querySelectorAll("h2, h3, h4, h5, h6")) {
    const label = heading.textContent.trim();
    const id = headingId(label, seen, reserved);
    heading.id = id;
    const anchor = document.createElement("a");
    anchor.className = "blog-anchor";
    anchor.href = `#${id}`;
    anchor.setAttribute("aria-label", `Link to ${label}`);
    anchor.textContent = "#";
    heading.append(anchor);
    const depth = Number(heading.tagName.slice(1));
    if (depth <= 3) headings.push({ id, text: label, depth });
  }
  for (const pre of [...article.querySelectorAll("pre")]) {
    const code = pre.querySelector("code");
    const source = (code || pre).textContent;
    const language = /(?:^|\s)language-([\w+#.-]+)/.exec(code?.className || "")?.[1];
    const known = language && hljs.getLanguage(language);
    const wrapper = document.createElement("div");
    wrapper.className = "blog-code";
    const bar = document.createElement("div");
    bar.className = "blog-code-bar";
    const name = document.createElement("span");
    name.textContent = known ? known.name || language : language || "Code";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "blog-copy";
    copy.setAttribute("data-copy-code", "");
    copy.setAttribute("aria-label", "Copy code");
    copy.textContent = "Copy";
    bar.append(name, copy);
    const block = document.createElement("pre");
    const highlighted = document.createElement("code");
    highlighted.className = known ? `hljs language-${language}` : "hljs";
    highlighted.innerHTML = known ? hljs.highlight(source.replace(/\n$/, ""), { language, ignoreIllegals: true }).value : escapeHtml(source.replace(/\n$/, ""));
    block.append(highlighted);
    wrapper.append(bar, block);
    pre.replaceWith(wrapper);
  }
  for (const table of [...article.querySelectorAll("table")]) {
    const wrapper = document.createElement("div");
    wrapper.className = "blog-table";
    table.replaceWith(wrapper);
    wrapper.append(table);
  }
  for (const link of article.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href");
    if (!/^https?:\/\//i.test(href)) continue;
    let host;
    try { host = new URL(href).hostname; } catch { fail(file, `the link ${href} isn't a valid address.`); }
    if (host !== "joinfoundry.xyz") link.setAttribute("rel", "noopener noreferrer");
  }
  for (const image of article.querySelectorAll("img")) {
    if (!image.getAttribute("alt")?.trim()) fail(file, `the image ${image.getAttribute("src")} needs alt text: ![What it shows](${image.getAttribute("src")}).`);
    await checkImage(image.getAttribute("src"), file, "The image");
    image.setAttribute("loading", "lazy");
    image.setAttribute("decoding", "async");
  }
  const words = article.textContent.trim().split(/\s+/).filter(Boolean).length;
  const html = purify.sanitize(article.innerHTML, { ADD_ATTR: ["loading", "decoding"], FORBID_TAGS: ["style", "form", "input", "textarea", "select", "iframe"] });
  return { html, headings, readingMinutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) };
}

/** The post's HTML for feed readers: absolute links and images, and no copy buttons. */
function feedHtml(html, slug) {
  const dom = new JSDOM(`<!doctype html><body><article>${html}</article></body>`);
  const article = dom.window.document.querySelector("article");
  article.querySelectorAll(".blog-copy, .blog-anchor").forEach(node => node.remove());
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
    throw new BlogError("content/blog/authors.json: authors must be a list of { \"handle\": \"<handle>\", \"profileId\": \"<Foundry profile id>\" }.");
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
  if (error instanceof BlogError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
