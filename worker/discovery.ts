import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server.browser";
import { StaticRouter } from "react-router-dom";
import { pages, faq } from "../src/content/information-copy";
import { paths as learningGuides } from "../src/content/learning-start";
import { informationMetadata } from "../src/content/information-metadata";
import { homeCopy } from "../src/home/content";
import { stages } from "../src/home/stages";

import { CANONICAL_ORIGIN, DIRECTORY_PATHS, INFORMATION_PATHS as informative, POLICY_PATHS as policies, STATIC_PATHS, ADDITIONAL_PUBLIC_PATHS, publicDynamicPath, publicIndexCandidate } from "../src/domain/public-routes";
export { CANONICAL_ORIGIN, DIRECTORY_PATHS, STATIC_PATHS, publicDynamicPath };
const disallowed = ["/alloy", "/workspace", "/manage", "/moderation", "/api/", "/sign-in", "/register", "/onboarding", "/forgot-password", "/reset-password", "/verify-email", "/marketplace/cart", "/projects/new", "/projects/*/edit", "/learning/courses/*/tests/", "/*?*"];
const bots = ["*", "Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "Claude-SearchBot", "ClaudeBot", "Claude-User", "Google-Extended", "PerplexityBot", "Perplexity-User", "Applebot", "Applebot-Extended", "CCBot"];
type Env = { API_BASE_URL: string };
export interface PublicPage { path: string; title: string; description: string; image?: string; sections: { heading?: string; paragraphs: string[]; links?: { label: string; href: string }[] }[] }
export interface PageContent { path: string; title: string; description: string; html: string; markdown?: string; image?: string }
class DiscoveryFailure extends Error { constructor(readonly status: number) { super("Public content is unavailable"); } }
export function escape(value: string) { return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); }
export function canonicalPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value) || value.length > 1800) return;
  const url = new URL(value, CANONICAL_ORIGIN);
  if (url.origin !== CANONICAL_ORIGIN || url.search || url.hash || url.pathname !== value || (value.length > 1 && value.endsWith("/"))) return;
  return value;
}
function href(value: string): string | undefined {
  try { const url = new URL(value, CANONICAL_ORIGIN); return ["https:", "http:"].includes(url.protocol) ? url.href : undefined; } catch { return; }
}
export function robots(production = true): string {
  if (!production) return "User-agent: *\nDisallow: /\n";
  // A single group gives every declared crawler the same exclusions; no bot-specific override drops them.
  return ["# Public content may be searched, retrieved by agents, and used for model training or fine-tuning.", ...bots.map(bot => `User-agent: ${bot}`), "Content-Signal: search=yes, ai-input=yes, ai-train=yes", "Allow: /", ...disallowed.map(path => `Disallow: ${path}`), "", `Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`, ""].join("\n");
}
export function llms(): string {
  return `# Foundry\n\n> Foundry connects people making software, games, and digital work. Alloy is its communication application, with shared identity and separately authorized conversations.\n\nPublic information may be indexed for search, retrieved by AI agents, and crawled for model training and fine-tuning. Authentication, visibility, purchase access, and content permissions still apply. These discovery files do not authorize account actions.\n\n## About and Help\n- [About Foundry](${CANONICAL_ORIGIN}/about.md): People, projects, Learning, and Marketplace.\n- [How It Works](${CANONICAL_ORIGIN}/how-it-works.md): Collaboration and clear expectations.\n- [Help](${CANONICAL_ORIGIN}/help.md): Accounts, products, and Alloy conversations.\n\n## Public Discovery\n- [People](${CANONICAL_ORIGIN}/people): Public profiles and work evidence.\n- [Projects](${CANONICAL_ORIGIN}/projects): Published projects and their openings.\n- [Courses](${CANONICAL_ORIGIN}/learning/courses): Self-paced instruction; paid or protected lessons require access.\n- [Sessions](${CANONICAL_ORIGIN}/learning/sessions): Hosted learning.\n- [Challenges](${CANONICAL_ORIGIN}/learning/challenges): Organized creation activities.\n- [Marketplace](${CANONICAL_ORIGIN}/marketplace): Public product listings, including free and paid offerings.\n- [XML Sitemap](${CANONICAL_ORIGIN}/sitemap.xml): Eligible canonical public pages.\n\n## Policies\n- [Terms of Service](${CANONICAL_ORIGIN}/terms.md)\n- [Privacy Policy](${CANONICAL_ORIGIN}/privacy.md)\n- [Community Guidelines](${CANONICAL_ORIGIN}/guidelines.md)\n- [Crawler Preferences](${CANONICAL_ORIGIN}/robots.txt)\n- [Agent Capabilities](${CANONICAL_ORIGIN}/agents.txt): Public discovery only; no agent action protocol is advertised.\n`;
}
export function agents(): string {
  // agents-txt/agents-txt v1.0 draft permits a comment-only file when no action protocol is implemented.
  return `# agents.txt\n# Standard: https://agents-txt.com (agents-txt/agents-txt v1.0 draft)\n# Site: ${CANONICAL_ORIGIN}\n# Public discovery: ${CANONICAL_ORIGIN}/llms.txt\n# Page inventory: ${CANONICAL_ORIGIN}/sitemap.xml\n# Crawler preferences: ${CANONICAL_ORIGIN}/robots.txt\n# Public HTML and linked Markdown are available without an agent-specific action protocol.\n`;
}
function textResponse(body: string, type: string, status = 200, cache = "public, max-age=300") {
  return new Response(body, { status, headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" } });
}
async function api(env: Env, path: string): Promise<unknown> {
  const response = await fetch(`${env.API_BASE_URL.replace(/\/+$/, "")}${path}`, { headers: { Accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(10000), cache: "no-store" });
  if (!response.ok) throw new DiscoveryFailure(response.status === 404 || response.status === 403 ? 404 : 503);
  if (!response.headers.get("content-type")?.includes("application/json")) throw new DiscoveryFailure(503);
  const text = await response.text();
  if (text.length > 2_000_000) throw new DiscoveryFailure(503);
  return JSON.parse(text);
}
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function nodeMarkdown(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node).replace(/\s+/g, " ");
  if (Array.isArray(node)) return node.map(nodeMarkdown).join("");
  if (!isValidElement<{ children?: ReactNode; to?: string; href?: string }>(node)) return "";
  const text = nodeMarkdown(node.props.children), link = node.props.to || node.props.href;
  if (link) return `[${text}](${link.startsWith("/") ? CANONICAL_ORIGIN + link : link})`;
  if (node.type === "p") return text + "\n\n";
  if (node.type === "li") return `- ${text}\n`;
  if (node.type === "strong") return `**${text}**`;
  return text;
}
function staticContent(path: string): PageContent | undefined {
  if (path === "/") return {
    path, title: informationMetadata["/"].title, description: homeCopy.description,
    html: `<h1>${escape(homeCopy.headline)}</h1><p>${escape(homeCopy.introduction)}</p><p><a href="/register?app=foundry&amp;next=%2Fprojects%2Fnew">Start a Project</a> · <a href="/projects">Explore Projects</a></p><section><h2>From Idea to Finished Work</h2><p>Example Project: Night Signal. An illustrative project, not a live listing.</p>${stages.map(stage => `<section><h3>${stage.label}: ${escape(stage.title)}</h3><p>${escape(stage.detail)}</p><p>${escape(stage.note)}</p></section>`).join("")}</section><section><h2>Find Your Team. Find Your Flow.</h2><p>Meet through Foundry. Bring the conversation into Alloy, where Hubs, Rooms and the Workbench give your team a place to develop the work.</p><a href="/alloy">Open Alloy</a></section><nav aria-label="Explore Foundry">${[["/projects", "Projects"], ["/people", "People"], ["/learning", "Learning"], ["/marketplace", "Marketplace"], ["/pricing", "Pricing"], ["/about", "About"], ["/how-it-works", "How It Works"], ["/news", "News"], ["/help", "Help & FAQ"], ["/terms", "Terms of Service"], ["/privacy", "Privacy Policy"], ["/commercial-access-agreement", "Commercial Access Agreement"]].map(([href, label]) => `<p><a href="${href}">${escape(label)}</a></p>`).join("")}</nav>`,
  };
  const guide = /^\/learning\/start\/(join|project|work)$/.exec(path);
  if (guide) {
    const value = learningGuides[guide[1] as keyof typeof learningGuides];
    return { path, title: value.title, description: value.intro, html: `<h1>${escape(value.title)}</h1><p>${escape(value.intro)}</p>${value.steps.map(([heading, body]) => `<section><h2>${escape(heading)}</h2><p>${escape(body)}</p></section>`).join("")}<a href="${escape(value.to)}">${escape(value.action)}</a>`, markdown: `# ${value.title}\n\n${value.intro}\n\n${value.steps.map(([heading, body]) => `## ${heading}\n\n${body}`).join("\n\n")}\n` };
  }
  if (!informative.includes(path)) return;
  const sections = path === "/help" ? faq.flatMap(group => group.items.map(([title, body], index) => ({ id: `${group.id}-${index}`, title, body }))) : pages[path.slice(1)].sections;
  const title = informationMetadata[path].title, description = path === "/help" ? "Practical answers for accounts, recruitment, collaboration, and support." : pages[path.slice(1)].intro;
  const children = createElement("article", null, createElement("h1", null, title), createElement("p", null, description), ...sections.map(section => createElement("section", { id: section.id, key: section.id }, createElement("h2", null, section.title), section.body)));
  return { path, title, description, html: renderToStaticMarkup(createElement(StaticRouter, { location: path }, children)), markdown: `# ${title}\n\n${description}\n\n${sections.map(section => `## ${section.title}\n\n${nodeMarkdown(section.body).trim()}`).join("\n\n")}\n` };
}
export function readPublicPage(value: unknown, path: string): PageContent {
  const storeAlias = isObject(value) && /^\/stores\/[a-zA-Z0-9_-]+$/.test(path) && typeof value.path === "string" && /^\/stores\/[a-zA-Z0-9_-]+$/.test(value.path);
  if (!isObject(value) || value.path !== path && !storeAlias || !canonicalPath(value.path) || typeof value.title !== "string" || typeof value.description !== "string" || !Array.isArray(value.sections) || value.sections.length > 200) throw new DiscoveryFailure(503);
  const sections = value.sections.map(section => {
    if (!isObject(section) || (section.heading !== undefined && typeof section.heading !== "string") || !Array.isArray(section.paragraphs) || section.paragraphs.some(p => typeof p !== "string") || section.paragraphs.length > 200) throw new DiscoveryFailure(503);
    const links = section.links === undefined ? [] : section.links;
    if (!Array.isArray(links) || links.length > 200 || links.some(link => !isObject(link) || typeof link.label !== "string" || typeof link.href !== "string" || !href(link.href))) throw new DiscoveryFailure(503);
    return `<section>${section.heading ? `<h2>${escape(section.heading)}</h2>` : ""}${section.paragraphs.map(p => `<p class="preserve-lines">${escape(p)}</p>`).join("")}${links.length ? `<ul>${links.map(link => `<li><a href="${escape(href(link.href)!)}">${escape(link.label)}</a></li>`).join("")}</ul>` : ""}</section>`;
  }).join("");
  const image = typeof value.image === "string" && href(value.image);
  return { path: String(value.path), title: value.title, description: value.description, image: image || undefined, html: `<h1>${escape(value.title)}</h1><p>${escape(value.description)}</p>${sections}` };
}
async function content(env: Env, path: string, version?: string | null): Promise<PageContent | undefined> {
  const local = staticContent(path);
  if (local) return local;
  if (path === "/news") {
    const value = await api(env, "/news?page=1");
    if (!isObject(value) || !Array.isArray(value.items) || value.items.length > 100) throw new DiscoveryFailure(503);
    const sections = value.items.map(item => {
      if (!isObject(item) || typeof item.title !== "string" || typeof item.url !== "string" || typeof item.publisher !== "string") throw new DiscoveryFailure(503);
      return { heading: item.title, paragraphs: [item.publisher, ...(typeof item.excerpt === "string" ? [item.excerpt] : [])], links: [{ label: "Read at Source", href: item.url }] };
    });
    return readPublicPage({ path, title: "AI Development News", description: "News for people making software and games with AI.", sections }, path);
  }
  if (path === "/pricing") {
    const value = await api(env, "/commerce/pricing"), pricing = isObject(value) && value.pricing;
    if (!isObject(pricing) || ["freeIntroductions", "plusIntroductions", "plusMonthly", "plusAnnual", "packCredits", "packPrice"].some(key => !Number.isSafeInteger(pricing[key]) || Number(pricing[key]) < 0)) throw new DiscoveryFailure(503);
    const money = (value: unknown) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) / 100);
    return readPublicPage({ path, title: "Plans & Pricing", description: "Applications, replies and existing collaborations stay free.", sections: [
      { heading: "Free", paragraphs: [`${pricing.freeIntroductions} new introductions per calendar month.`, "Project and People Discovery. Applications and Conversations."] },
      { heading: "Foundry Plus", paragraphs: [`${money(pricing.plusMonthly)} per month or ${money(pricing.plusAnnual)} per year.`, `${pricing.plusIntroductions} new introductions per calendar month.`] },
      { heading: "Introduction Credit Pack", paragraphs: [`${pricing.packCredits} credits for ${money(pricing.packPrice)}.`] },
    ] }, path);
  }
  if (policies[path]) {
    if (version && !/^[\w.-]{1,100}$/.test(version)) throw new DiscoveryFailure(404);
    const value = await api(env, `/policies/${policies[path]}${version ? `?version=${encodeURIComponent(version)}` : ""}`);
    if (!isObject(value) || value.status !== "published" || typeof value.title !== "string" || !Array.isArray(value.sections)) throw new DiscoveryFailure(503);
    const page = readPublicPage({ path, title: value.title, description: informationMetadata[path].description, sections: value.sections.map(section => isObject(section) ? { heading: section.title, paragraphs: section.paragraphs } : section) }, path);
    page.markdown = `# ${page.title}\n\n${(value.sections as { title: string; paragraphs: string[] }[]).map(section => `## ${section.title}\n\n${section.paragraphs.join("\n\n")}`).join("\n\n")}\n`;
    return page;
  }
  if (publicDynamicPath(path)) return readPublicPage(await api(env, `/discovery/page?path=${encodeURIComponent(path)}`), path);
}
export async function discoveryResource(request: Request, env: Env): Promise<Response | undefined> {
  const url = new URL(request.url), path = url.pathname, production = url.hostname === "joinfoundry.xyz";
  if (!["GET", "HEAD"].includes(request.method)) return;
  try {
    let response: Response | undefined;
    if (path === "/robots.txt") response = textResponse(robots(production), "text/plain");
    else if (path === "/llms.txt") response = textResponse(llms(), "text/plain");
    else if (path === "/agents.txt") response = textResponse(agents(), "text/plain");
    else if (path.endsWith(".md")) {
      const source = path.slice(0, -3);
      if (!STATIC_PATHS.includes(source) || source === "/") return;
      const page = await content(env, source, url.searchParams.get("version"));
      if (!page?.markdown) throw new DiscoveryFailure(404);
      response = textResponse(page.markdown, "text/markdown", 200, policies[source] ? "no-store" : "public, max-age=300");
      response.headers.set("Link", `<${CANONICAL_ORIGIN}${source}>; rel="canonical", <${CANONICAL_ORIGIN}/llms.txt>; rel="describedby"`);
      response.headers.set("X-Robots-Tag", "noindex");
    }
    if (response) {
      if (!production) response.headers.set("X-Robots-Tag", "noindex, nofollow");
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
  } catch (error) {
    const status = error instanceof DiscoveryFailure ? error.status : 503;
    if (status === 503) console.error("Public discovery retrieval failed", error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure");
    return textResponse(status === 404 ? "Not Found\n" : "Discovery is temporarily unavailable.\n", "text/plain", status, "no-store");
  }
}
export async function discoveryDocument(request: Request, env: Env, response: Response): Promise<Response> {
  const url = new URL(request.url);
  if (!["GET", "HEAD"].includes(request.method) || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  let page: PageContent | undefined, status = response.status;
  let unavailableApplicationDetail = false;
  try { page = await content(env, url.pathname, url.searchParams.get("version")); }
  catch (error) {
    status = error instanceof DiscoveryFailure ? error.status : 503;
    if (status === 503) console.error("Public page retrieval failed", error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure");
    if (status === 404 && publicDynamicPath(url.pathname) && !DIRECTORY_PATHS.includes(url.pathname)) unavailableApplicationDetail = true;
    else page = { path: url.pathname, title: status === 404 ? "Page Not Found" : "Temporarily Unavailable", description: status === 404 ? "This page is unavailable or is not public." : "This page could not be loaded. Please retry.", html: status === 404 ? "<h1>Page Not Found</h1><p>This page is unavailable or is not public.</p>" : "<h1>Temporarily Unavailable</h1><p>Please retry shortly.</p>" };
  }
  if (page && page.path !== url.pathname) return new Response(null, { status: 301, headers: { Location: CANONICAL_ORIGIN + page.path + url.search, "Cache-Control": "no-store" } });
  const privatePath = /^\/(alloy|workspace|manage|moderation|sign-in|register|onboarding|verify-email|forgot-password|reset-password)(\/|$)/.test(url.pathname) || url.pathname === "/projects/new" || /\/edit\/?$/.test(url.pathname) || url.pathname === "/marketplace/cart" || /\/learning\/courses\/[^/]+\/(lessons|tests)\//.test(url.pathname);
  const knownApplication = privatePath || /^\/(administration|community|demo)(\/|$)/.test(url.pathname) || ["/marketplace/sell", "/marketplace/seller-agreement", "/learning/reviews"].includes(url.pathname) || /^\/projects\/[^/]+\/roles\/[^/]+$/.test(url.pathname);
  if (!page && !knownApplication && !unavailableApplicationDetail) {
    status = 404;
    page = { path: url.pathname, title: "Page Not Found", description: "This page is unavailable.", html: "<h1>Page Not Found</h1><p>This page is unavailable.</p>" };
  }
  const indexable = !!page && status === 200 && url.hostname === "joinfoundry.xyz" && !url.search && publicIndexCandidate(url.pathname) && !privatePath;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store"); headers.delete("Content-Length"); headers.delete("ETag");
  if (!indexable) headers.set("X-Robots-Tag", "noindex, nofollow");
  const canonical = CANONICAL_ORIGIN + (url.pathname === "/learning" && !url.search ? "/learning/courses" : page?.path || url.pathname);
  const tags = `<meta name="robots" content="${indexable ? "index, follow" : "noindex, nofollow"}"><link rel="canonical" href="${escape(canonical)}">${page ? `<meta name="description" data-foundry-path="${escape(page.path)}" data-foundry-public="${status === 200 && publicIndexCandidate(url.pathname)}" content="${escape(page.description)}"><meta property="og:title" content="${escape(page.title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:url" content="${escape(canonical)}">${page.image ? `<meta property="og:image" content="${escape(page.image)}">` : ""}` : ""}<link rel="describedby" href="/llms.txt">${page?.markdown ? `<link rel="alternate" type="text/markdown" href="${escape(page.path)}.md">` : ""}`;
  const rewritten = new HTMLRewriter()
    .on('meta[name="robots"], link[rel="canonical"], meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="describedby"], link[rel="alternate"][type="text/markdown"]', { element: element => { element.remove(); } })
    .on("head", { element: element => { element.append(tags, { html: true }); } })
    .on("#root", { element: element => { if (page) element.setInnerContent(`<header class="site-header"><div class="site-header-inner"><a class="brand" href="/" aria-label="Foundry Home"><img src="/media/foundry-mark.webp?v=amber" alt=""><span>foundry</span></a><nav aria-label="Main Navigation"><a href="/projects">Projects</a> · <a href="/people">People</a> · <a href="/learning">Learning</a> · <a href="/marketplace">Marketplace</a></nav></div></header><main id="main" class="container section prose-page">${page.html}</main><footer class="container"><a href="/terms">Terms of Service</a> · <a href="/privacy">Privacy Policy</a> · <a href="/help">Help</a></footer>`, { html: true }); } })
    .transform(new Response(response.body, { status, headers }));
  return request.method === "HEAD" ? new Response(null, rewritten) : rewritten;
}
