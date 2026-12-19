import type { RobotsDirective } from "../src/domain/seo";
/** The agent presentation: the same public page people receive, re-rendered as a compact,
 * semantic HTML document for verified AI retrieval agents. Its body is projected from the
 * exact server render people get (same content pipeline, publication checks, status codes and
 * canonical URL), so the two presentations cannot drift apart. What it leaves out is
 * presentation only: the application shell and its scripts, the hydration data, styling,
 * decorative graphics and controls that need a browser. */

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** Removed with everything inside: code, graphics, media and controls that need a browser. */
const DROP = new Set([
  "script", "style", "noscript", "template", "svg", "math", "button", "select", "textarea", "form", "label",
  "fieldset", "dialog", "nav", "audio", "video", "canvas", "iframe", "object", "datalist", "output", "progress", "meter"
]);
/** Kept as elements; anything else is unwrapped to its content. */
const KEEP = new Set([
  "article", "section", "h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "dl", "dt", "dd", "table", "caption",
  "thead", "tbody", "tfoot", "tr", "th", "td", "blockquote", "pre", "code", "figure", "figcaption", "a", "strong", "em",
  "br", "hr", "time", "img", "abbr", "sub", "sup", "address", "mark", "q", "cite", "kbd", "samp", "s", "del", "ins"
]);
const RENAME: Record<string, string> = { b: "strong", i: "em" };
/** Unwrapped containers that separate their content from what follows. */
const BLOCK = new Set(["div", "main", "aside", "header", "footer", "details", "hgroup", "search"]);
const ATTRIBUTES: Record<string, string[]> = {
  a: ["href"],
  img: ["src", "alt"],
  time: ["datetime"],
  th: ["colspan", "rowspan", "scope"],
  td: ["colspan", "rowspan"],
  tr: ["id"],
  ol: ["start", "reversed"],
  abbr: ["title"],
  h1: ["id"], h2: ["id"], h3: ["id"], h4: ["id"], h5: ["id"], h6: ["id"], section: ["id"], article: ["id"]
};
const SAFE_URL = /^(?:\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i;
/** Containers whose content starts and ends on its own line. */
const CONTAINER = new Set(["article", "section", "ul", "ol", "dl", "table", "thead", "tbody", "tfoot", "tr", "blockquote", "figure"]);
/** Elements that end a line. */
const LINE = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "dt", "dd", "caption", "pre", "figcaption", "address"]);
/** Running text: links and images inside it stay inline; elsewhere each gets its own line. */
const FLOW = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd", "li", "td", "th", "blockquote", "caption", "pre", "figcaption", "address"]);

const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|[^<]+|</g;
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function attributes(source: string) {
  const values = new Map<string, string>();
  for (const match of source.matchAll(ATTRIBUTE)) values.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? "");
  return values;
}

/** Projects server-rendered application HTML to its semantic content. The input is React's
 * own escaped output, so text and attribute values are emitted as they are. Only the page's
 * `<main>` is used when it has one. */
export function projectContent(html: string): string {
  const tokens = [...html.matchAll(TOKEN)];
  let start = 0,
    end = tokens.length;
  const mainAt = tokens.findIndex(token => !token[1] && token[2]?.toLowerCase() === "main");
  if (mainAt >= 0) {
    let depth = 0;
    for (let index = mainAt; index < tokens.length; index++) {
      const name = tokens[index][2]?.toLowerCase();
      if (name !== "main") continue;
      if (tokens[index][1]) depth--;
      else if (!tokens[index][4]) depth++;
      if (depth === 0) {
        start = mainAt + 1;
        end = index;
        break;
      }
    }
  }
  const out: string[] = [];
  /** Open source elements and what each became: an emitted tag, unwrapped, or dropped. */
  const stack: { name: string; emitted?: string; drop?: boolean; block?: boolean; summary?: boolean; link?: boolean }[] = [];
  let dropping = 0;
  const inFlow = () => stack.some(entry => entry.summary || (entry.emitted && FLOW.has(entry.emitted)));
  for (let index = start; index < end; index++) {
    const [token, closing, rawName, rawAttributes = "", selfClosing] = tokens[index];
    if (token.startsWith("<!--")) continue;
    if (!rawName) {
      if (!dropping) out.push(token === "<" ? "&lt;" : token);
      continue;
    }
    const name = rawName.toLowerCase();
    if (closing) {
      const at = stack.map(entry => entry.name).lastIndexOf(name);
      if (at < 0) continue;
      for (const entry of stack.splice(at).reverse()) {
        if (entry.drop) dropping--;
        else if (!dropping) {
          if (entry.summary) out.push("</strong></p>\n");
          else if (entry.emitted) {
            out.push(`</${entry.emitted}>`);
            if (CONTAINER.has(entry.emitted) || LINE.has(entry.emitted) || (entry.emitted === "a" && !inFlow())) out.push("\n");
          } else if (entry.block || (entry.link && !inFlow())) out.push("\n");
        }
      }
      continue;
    }
    const values = attributes(rawAttributes);
    const cls = values.get("class") || "";
    const isTabPanel = values.get("role") === "tabpanel" || /(?:^|\s)md-tab-panel(?:\s|$)/.test(cls);
    const isDecorativeAnchor = name === "a" && /(?:^|\s)md-anchor(?:\s|$)/.test(cls);
    const isOmittedChrome = /(?:^|\s)(?:skip-link|help-sidebar)(?:\s|$)/.test(cls);
    const hidden = (!isTabPanel && values.has("hidden")) || values.get("aria-hidden") === "true" || isOmittedChrome || isDecorativeAnchor;
    const isVoid = VOID.has(name) || !!selfClosing;
    if (DROP.has(name) || hidden || (dropping && !isVoid)) {
      if (!isVoid) {
        stack.push({ name, drop: true });
        dropping++;
      }
      continue;
    }
    if (dropping) continue;
    const isCodeBar = name === "div" && /(?:^|\s)md-code-bar(?:\s|$)/.test(cls);
    const isCallout = name === "aside" && /(?:^|\s)md-callout(?:\s|$)/.test(cls);
    const tag = isCallout ? "blockquote" : RENAME[name] || name;
    if (tag === "summary" || isCodeBar) {
      if (!isVoid) stack.push({ name, summary: true });
      out.push("<p><strong>");
      continue;
    }
    if (!KEEP.has(tag)) {
      if (!isVoid) stack.push({ name, block: BLOCK.has(name) });
      if (BLOCK.has(name)) out.push("\n");
      continue;
    }
    const kept: string[] = [];
    for (const attribute of ATTRIBUTES[tag] || []) {
      const value = values.get(attribute);
      if (value === undefined) continue;
      if ((attribute === "href" || attribute === "src") && !SAFE_URL.test(value.trim())) continue;
      kept.push(value === "" ? attribute : `${attribute}="${value.replace(/"/g, "&quot;")}"`);
    }
    if (tag === "img" && (!values.get("alt")?.trim() || !kept.some(item => item.startsWith("src=")))) continue;
    if (tag === "a" && !kept.some(item => item.startsWith("href="))) {
      // An unsafe link keeps its text, unlinked.
      if (!isVoid) stack.push({ name, link: true });
      continue;
    }
    out.push(`<${tag}${kept.length ? ` ${kept.join(" ")}` : ""}>`);
    if (CONTAINER.has(tag) || (tag === "img" && !inFlow())) out.push("\n");
    if (!isVoid) stack.push({ name, emitted: tag });
  }
  let result = out.join("");
  // Elements left without content once controls and decoration are gone.
  const empty = /<(p|li|a|strong|em|h[1-6]|section|article|figure|figcaption|dd|dt|ul|ol|dl|blockquote|code|pre|th|td|tr|thead|tbody|tfoot|table|caption|time|abbr|cite|q|mark|sub|sup|address)(?:\s[^>]*)?>(?:\s|&nbsp;)*<\/\1>\n?/g;
  for (let previous = ""; previous !== result; ) {
    previous = result;
    result = result.replace(empty, "");
  }
  return result
    .split(/(<pre\b[^>]*>[\s\S]*?<\/pre>)/gi)
    .map((chunk, index) => (index % 2 === 1 ? chunk : chunk.replace(/[ \t]*\n[\s\n]*/g, "\n")))
    .join("")
    .trim();
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

/** A site's name and primary public destinations, as on its pages' navigation. */
export type AgentSite = { name: string; links: readonly (readonly [string, string])[] };

/** Foundry's primary public destinations, as on every page's navigation. */
const FOUNDRY_SITE: AgentSite = {
  name: "Foundry",
  links: [
    ["/", "Home"], ["/projects", "Projects"], ["/people", "People"], ["/learning/courses", "Learning"],
    ["/marketplace", "Marketplace"], ["/pricing", "Pricing"], ["/help/foundry/how-it-works", "How It Works"], ["/about", "About"], ["/help", "Help"]
  ]
};

export function renderAgentDocument(input: {
  title: string;
  description: string;
  canonical: string;
  robots: RobotsDirective;
  content: string;
  markdown?: string;
  structuredData?: string;
  site?: AgentSite;
}) {
  const site = input.site || FOUNDRY_SITE;
  const body = /<h1[\s>]/.test(input.content) ? input.content : `<h1>${escapeHtml(input.title)}</h1>\n${input.content}`;
  const head = [
    '<meta charset="utf-8">',
    `<title>${escapeHtml(input.title)}</title>`,
    `<meta name="description" content="${escapeHtml(input.description)}">`,
    `<meta name="robots" content="${input.robots}">`,
    `<link rel="canonical" href="${escapeHtml(input.canonical)}">`,
    input.markdown ? `<link rel="alternate" type="text/markdown" href="${escapeHtml(input.markdown)}">` : "",
    '<link rel="describedby" href="/llms.txt">',
    input.structuredData ? `<script type="application/ld+json">${input.structuredData}</script>` : ""
  ].filter(Boolean);
  return [
    "<!doctype html>",
    '<html lang="en">',
    `<head>\n${head.join("\n")}\n</head>`,
    "<body>",
    `<header>\n<p><a href="/">${escapeHtml(site.name)}</a></p>\n<nav aria-label="${escapeHtml(site.name)}">\n<ul>\n${site.links.map(([href, label]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join("\n")}\n</ul>\n</nav>\n</header>`,
    `<main>\n${body}\n</main>`,
    `<footer>\n<p>Canonical page: <a href="${escapeHtml(input.canonical)}">${escapeHtml(input.canonical)}</a></p>\n<p><a href="/llms.txt">Site guide for AI agents</a> · <a href="/sitemap.xml">Sitemap</a></p>\n</footer>`,
    "</body>",
    "</html>",
    ""
  ].join("\n");
}
