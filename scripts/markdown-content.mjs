// Markdown rendering shared by the site's content builds (build-blog.mjs, build-help.mjs). Runs
// when the site is built, never in the browser: frontmatter is parsed, markdown becomes HTML with an
// anchor on every heading, code is highlighted with a Copy button, and the result is sanitized.
//
// Beyond GitHub-flavored markdown it understands:
// - Callouts: a blockquote starting with [!NOTE], [!TIP] or [!WARNING].
// - Tabs: consecutive code blocks whose info string names a tab, like ```js tab="Phaser".
// - Code tables: a table row whose first cell is a code like GL001 gets that code as its id, so
//   search results and links can point straight at it.
import { access } from "node:fs/promises";
import { Marked } from "marked";
import hljs from "highlight.js";
import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";

export class ContentError extends Error {}
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WORDS_PER_MINUTE = 220;
const CALLOUTS = { NOTE: "Note", TIP: "Tip", WARNING: "Warning" };
const CODE_ROW = /^[A-Z]{2,4}\d{3}$/;

/** One value: "quoted", 'quoted', true, false, or plain text. */
function scalar(raw, fail, key) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      fail(`${key} has an unclosed or invalid "quoted" value.`);
    }
  }
  if (value.startsWith("'")) {
    if (!value.endsWith("'") || value.length < 2) fail(`${key} has an unclosed 'quoted' value.`);
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}
/** [a, "b, c", d] */
function inlineList(raw, fail, key) {
  const value = raw.trim();
  if (!value.endsWith("]")) fail(`${key} starts a [list] that never closes.`);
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
      items.push(scalar(current, fail, key));
      current = "";
    } else current += character;
  }
  if (quote) fail(`${key} has an unclosed quote in its list.`);
  items.push(scalar(current, fail, key));
  return items;
}
/** The frontmatter between the opening "---" lines: key: value pairs and lists, nothing else.
 * `fields` is the set of keys the content type allows; `fail(message)` throws a ContentError. */
export function frontmatter(source, fields, fail) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) fail("must start with a frontmatter block between --- lines.");
  const data = {};
  const lines = match[1].split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([A-Za-z]+):(?:[ \t]+(.*))?$/.exec(line);
    if (!field) fail(`can't read the frontmatter line "${line}". Use "key: value".`);
    const [, key, raw = ""] = field;
    if (!fields.has(key)) fail(`"${key}" isn't a field here. Use ${[...fields].join(", ")}.`);
    if (key in data) fail(`"${key}" appears twice.`);
    if (!raw.trim()) {
      const items = [];
      while (index + 1 < lines.length && /^[ \t]+-[ \t]+/.test(lines[index + 1])) items.push(scalar(lines[++index].replace(/^[ \t]+-[ \t]+/, ""), fail, key));
      data[key] = items;
    } else data[key] = raw.trim().startsWith("[") ? inlineList(raw, fail, key) : scalar(raw, fail, key);
  }
  return { data, body: match[2] };
}

export async function exists(url) {
  try {
    await access(url);
    return true;
  } catch {
    return false;
  }
}
/** A site path must be a file in public/; an outside image must be https. */
export async function checkImage(value, what, publicRoot, fail) {
  if (typeof value !== "string" || !value) fail(`${what} needs an address.`);
  if (/^https:\/\//.test(value)) return value;
  if (!/^\/(?!\/)/.test(value)) fail(`${what} must be a site path like /media/blog/cover.png or an https address.`);
  let path;
  try { path = decodeURI(value.split(/[?#]/)[0]); } catch { fail(`${what} ${value} isn't a valid address.`); }
  if (!(await exists(new URL(`.${path}`, publicRoot)))) fail(`${what} ${value} isn't in public/.`);
  return value;
}

/** GitHub-style heading ids: lowercase words joined by hyphens, numbered when repeated. */
function headingId(text, seen, reserved) {
  let base = text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-") || "section";
  if (reserved(base)) base = `${base}-section`;
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count ? `${base}-${count}` : base;
}
export const escapeHtml = value => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

// A code block's info string is its language, optionally followed by tab="Label".
const markdown = new Marked({ gfm: true, async: false });
markdown.use({
  renderer: {
    code({ text, lang }) {
      const info = (lang || "").trim();
      const language = /^[\w+#.-]+/.exec(info)?.[0] || "";
      const tab = /\btab="([^"]{1,40})"/.exec(info)?.[1];
      return `<pre${tab ? ` data-tab="${escapeHtml(tab)}"` : ""}><code${language ? ` class="language-${escapeHtml(language)}"` : ""}>${escapeHtml(text)}</code></pre>\n`;
    },
  },
});

const purify = createDOMPurify(new JSDOM("").window);

/** The next element sibling, skipping whitespace. */
const nextElement = node => {
  let next = node.nextSibling;
  while (next && next.nodeType === 3 && !next.textContent.trim()) next = next.nextSibling;
  return next && next.nodeType === 1 ? next : null;
};

/**
 * Renders a markdown body to sanitized HTML.
 * - fail(message) throws a ContentError naming the file.
 * - checkImageSource(src) validates an image address (throws through fail).
 * - reservedIds: ids the page around the content already uses.
 * Returns the HTML, the h2/h3 headings, code rows, the word count and reading minutes.
 */
export async function renderMarkdown(body, { fail, checkImageSource, reservedIds = [] }) {
  const raw = markdown.parse(body);
  const dom = new JSDOM(`<!doctype html><html><body><article>${raw}</article></body></html>`);
  const document = dom.window.document, article = document.querySelector("article");
  // The page title is the page's h1, so the content's own top-level headings become h2.
  for (const h1 of [...article.querySelectorAll("h1")]) {
    const h2 = document.createElement("h2");
    h2.innerHTML = h1.innerHTML;
    h1.replaceWith(h2);
  }
  // An id that names a document or form property, or one the page already uses, is renamed so the
  // sanitizer keeps it and it can't shadow anything on the page.
  const form = document.createElement("form");
  const reserved = id => id in document || id in form || ["root", "main", ...reservedIds].includes(id) || id.startsWith("foundry-");
  const seen = new Map(), headings = [];
  for (const heading of article.querySelectorAll("h2, h3, h4, h5, h6")) {
    // "## Package X-Ray {#package-xray}" sets the heading's id, so a link that must stay stable
    // doesn't depend on the heading's wording.
    const last = heading.lastChild;
    const explicit = last?.nodeType === 3 ? /\s*\{#([a-z0-9]+(?:-[a-z0-9]+)*)\}\s*$/.exec(last.textContent) : null;
    if (explicit) last.textContent = last.textContent.slice(0, explicit.index);
    const label = heading.textContent.trim();
    if (explicit && (seen.has(explicit[1]) || reserved(explicit[1]))) fail(`the heading id #${explicit[1]} is already used on this page.`);
    const id = explicit ? (seen.set(explicit[1], 1), explicit[1]) : headingId(label, seen, reserved);
    heading.id = id;
    const anchor = document.createElement("a");
    anchor.className = "md-anchor";
    anchor.href = `#${id}`;
    anchor.setAttribute("aria-label", `Link to ${label}`);
    anchor.textContent = "#";
    heading.append(anchor);
    const depth = Number(heading.tagName.slice(1));
    if (depth <= 3) headings.push({ id, text: label, depth });
  }

  // Callouts.
  for (const quote of [...article.querySelectorAll("blockquote")]) {
    const first = quote.firstElementChild;
    const marker = first?.tagName === "P" ? /^\s*\[!([A-Za-z]+)\]/.exec(first.textContent) : null;
    if (!marker) continue;
    const kind = marker[1].toUpperCase();
    if (!CALLOUTS[kind]) fail(`[!${marker[1]}] isn't a callout. Use [!NOTE], [!TIP] or [!WARNING].`);
    // Drop the marker (and the line break after it) from the first paragraph.
    let node = first.firstChild;
    while (node && node.nodeType === 3 && !node.textContent.trim()) node = node.nextSibling;
    if (node?.nodeType === 3) node.textContent = node.textContent.replace(/^\s*\[![A-Za-z]+\]\s*/, "");
    if (node?.nextSibling?.nodeName === "BR" && !node.textContent.trim()) node.nextSibling.remove();
    if (!first.textContent.trim() && !first.querySelector("img")) first.remove();
    const aside = document.createElement("aside");
    aside.className = `md-callout md-callout-${kind.toLowerCase()}`;
    aside.setAttribute("role", "note");
    const title = document.createElement("p");
    title.className = "md-callout-title";
    title.textContent = CALLOUTS[kind];
    aside.append(title, ...quote.childNodes);
    quote.replaceWith(aside);
  }

  // Code blocks: highlighted, with a language or tab label and a Copy button.
  for (const pre of [...article.querySelectorAll("pre")]) {
    const code = pre.querySelector("code");
    const source = (code || pre).textContent;
    const language = /(?:^|\s)language-([\w+#.-]+)/.exec(code?.className || "")?.[1];
    const known = language && hljs.getLanguage(language);
    const tab = pre.getAttribute("data-tab");
    const wrapper = document.createElement("div");
    wrapper.className = "md-code";
    if (tab) wrapper.setAttribute("data-tab", tab);
    const bar = document.createElement("div");
    bar.className = "md-code-bar";
    const name = document.createElement("span");
    name.textContent = tab || (known ? known.name || language : language || "Code");
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "md-copy";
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

  // Tabs: two or more labelled code blocks in a row become one tab set. The first tab shows; the
  // page switches tabs (every set with the same label switches together).
  let tabSets = 0;
  for (const start of [...article.querySelectorAll(".md-code[data-tab]")]) {
    if (!start.isConnected || start.parentElement?.classList.contains("md-tab-panel")) continue;
    const group = [start];
    for (let next = nextElement(start); next?.matches(".md-code[data-tab]"); next = nextElement(next)) group.push(next);
    if (group.length < 2) continue;
    const labels = group.map(block => block.getAttribute("data-tab"));
    if (new Set(labels).size !== labels.length) fail(`a tab set uses the label "${labels.find((label, index) => labels.indexOf(label) !== index)}" twice.`);
    const set = ++tabSets;
    const container = document.createElement("div");
    container.className = "md-tabs";
    container.setAttribute("data-tabs", "");
    const list = document.createElement("div");
    list.className = "md-tabs-list";
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-label", "Examples");
    container.append(list);
    start.before(container);
    group.forEach((block, index) => {
      const id = `tabs-${set}-${index + 1}`;
      const button = document.createElement("button");
      button.type = "button";
      button.id = id;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(index === 0));
      button.setAttribute("aria-controls", `${id}-panel`);
      button.setAttribute("tabindex", index === 0 ? "0" : "-1");
      button.setAttribute("data-tab-label", labels[index]);
      button.textContent = labels[index];
      list.append(button);
      const panel = document.createElement("div");
      panel.className = "md-tab-panel";
      panel.id = `${id}-panel`;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", id);
      if (index) panel.setAttribute("hidden", "");
      panel.append(block);
      container.append(panel);
    });
  }

  // Tables scroll on narrow screens; a row starting with a code is linkable by that code.
  const codes = [];
  for (const table of [...article.querySelectorAll("table")]) {
    const wrapper = document.createElement("div");
    wrapper.className = "md-table";
    table.replaceWith(wrapper);
    wrapper.append(table);
    for (const row of table.querySelectorAll("tbody tr")) {
      const cells = [...row.cells].map(cell => cell.textContent.trim());
      if (!CODE_ROW.test(cells[0] || "")) continue;
      const id = cells[0].toLowerCase();
      if (seen.has(id) || reserved(id)) fail(`the code ${cells[0]} appears in more than one table row.`);
      seen.set(id, 1);
      row.id = id;
      codes.push({ code: cells[0], id, summary: cells.slice(1).join(" · ").slice(0, 240) });
    }
  }

  for (const link of article.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href");
    if (!/^https?:\/\//i.test(href)) continue;
    let host;
    try { host = new URL(href).hostname; } catch { fail(`the link ${href} isn't a valid address.`); }
    if (host !== "joinfoundry.xyz") link.setAttribute("rel", "noopener noreferrer");
  }
  for (const image of article.querySelectorAll("img")) {
    if (!image.getAttribute("alt")?.trim()) fail(`the image ${image.getAttribute("src")} needs alt text: ![What it shows](${image.getAttribute("src")}).`);
    await checkImageSource(image.getAttribute("src"));
    image.setAttribute("loading", "lazy");
    image.setAttribute("decoding", "async");
  }
  const words = article.textContent.trim().split(/\s+/).filter(Boolean).length;
  const links = [...article.querySelectorAll("a[href]")].map(link => link.getAttribute("href"));
  const html = purify.sanitize(article.innerHTML, { ADD_ATTR: ["loading", "decoding"], FORBID_TAGS: ["style", "form", "input", "textarea", "select", "iframe"] });
  return { html, headings, codes, links, words, readingMinutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) };
}
