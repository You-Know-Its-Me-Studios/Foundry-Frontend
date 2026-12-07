import { createElement, isValidElement, type ReactNode } from "react";
import { renderToString, renderToStaticMarkup } from "react-dom/server.browser";
import { StaticRouter } from "react-router-dom";
import { pages } from "../src/content/information-copy";
import { paths as learningGuides, startingGuideMarkdown } from "../src/content/learning-start";
import { informationMetadata } from "../src/content/information-metadata";
import { editorialGuide, editorialGuideMarkdown } from "../src/content/editorial-guides";
import { pageStructuredData, readGlintPass, readMembershipPlans, serializeStructuredData, SOCIAL_IMAGE, type GlintPassPrices, type MembershipPlans } from "../src/content/structured-data";
import { readBreadcrumbs, readPublicFacts, type Breadcrumb, type PublicFacts } from "../src/domain/public-facts";
import { canonicalPathFor, indexes, paginationSuffix, robotsFor, type RobotsDirective } from "../src/domain/seo";
import { ROADMAP_INTRO, roadmapMarkdown } from "../src/content/roadmap";
import { llmsSections } from "../src/content/llms-sections";
import { PublicHeader } from "./HomeDocument";
import { FoundryFooter } from "../src/components/FoundryFooter";
import { PublicPageDocument } from "./PublicDocument";
import { loadAllPublicPages } from "../src/app/publicPages";
import { legalContactEmail, supportContactEmail, policyContactText } from "../src/content/legal-contact";
import { emptyPublicView, publicResourceKey, PUBLIC_SNAPSHOT_ID, type PublicSnapshot } from "../src/app/publicSnapshot";
import { newsQuery } from "../src/domain/news";
import { brandedTitle } from "../src/domain/page-title";
import { SPRINTS_INTRO, SPRINTS_TITLE } from "../src/content/sprints-copy";
import { publicRedirect, publicRedirectResponse } from "./public-redirect";
import { publicReadHeaders } from "./edge-identity";
import { PUBLIC_CRAWLER_GROUP, PRIVATE_CRAWL_PATHS } from "./crawler-policy";
import { DEV_PREVIEW_HOST } from "../src/domain/site-hosts";
import { BLOG_DESCRIPTION, BLOG_FEED_PATH, BLOG_PATH, BLOG_TITLE, absoluteCover, readBlogAuthor, readBlogIndex, readBlogPost } from "../src/domain/blog";
import { HELP_DESCRIPTION, HELP_PATH, HELP_TITLE, helpArticlePath, helpSectionHeading, helpSectionPath, readHelpArticle, readHelpIndex, sectionArticles, type HelpIndex } from "../src/domain/help";

import { CANONICAL_ORIGIN, DIRECTORY_PATHS, INFORMATION_PATHS as informative, POLICY_PATHS as policies, STATIC_PATHS, ADDITIONAL_PUBLIC_PATHS, publicDynamicPath, publicIndexCandidate } from "../src/domain/public-routes";
export { CANONICAL_ORIGIN, DIRECTORY_PATHS, STATIC_PATHS, publicDynamicPath };
/** Where a redirect from this request should land: the dev preview stays on its own host. */
export const siteOrigin = (url: URL) => (url.hostname === DEV_PREVIEW_HOST ? url.origin : CANONICAL_ORIGIN);
const disallowed = PRIVATE_CRAWL_PATHS;
type Env = { API_BASE_URL: string; PAYMENT_JOB_SECRET?: string; publicRequest?: Request; ASSETS?: Fetcher };
export interface PublicPage { path: string; title: string; description: string; image?: string; redirect?: string; sections: { heading?: string; paragraphs: string[]; links?: { label: string; href: string }[] }[] }
export interface PageContent { path: string; title: string; description: string; html: string; shellOnly?: boolean; redirect?: string; markdown?: string; image?: string; snapshot?: PublicSnapshot; demo?: boolean; facts?: PublicFacts; breadcrumbs?: Breadcrumb[]; plans?: MembershipPlans; glintPass?: GlintPassPrices }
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
  return ["# Public content may be indexed for search and retrieved by user-requested agents; model training or fine-tuning on member content is not authorized without explicit creator permission.", ...PUBLIC_CRAWLER_GROUP, "Allow: /", ...disallowed.map(path => `Disallow: ${path}`), "", `Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`, ""].join("\n");
}
export function llms(): string {
  return `# Foundry\n\n> Foundry is a site for indie builders making software, developer tools, coding-agent hooks and MCPs, automation utilities and games, and any software or game creator can join. Hive-Coding, as Foundry uses the term, means building with AI as a team and reviewing every change.Alloy is Foundry's chat and team workspace, and Glint is its browser-game arcade. One account signs in to all three, and each Alloy conversation keeps its own access rules.\n\nPublic information may be indexed for search and retrieved by user-requested AI agents. Crawling member content for foundation model training or fine-tuning is not authorized without explicit creator permission. Authentication, visibility, purchase access, and content permissions still apply. These discovery files do not authorize account actions.\n\n## About and Help\n- [About Foundry](${CANONICAL_ORIGIN}/about.md): People, projects, Learning, and Marketplace.\n- [How Foundry Works](${CANONICAL_ORIGIN}/help/foundry/how-it-works.md): Selling, building with Alloy, Proofline and learning.\n- [Help Center](${CANONICAL_ORIGIN}/help.md): Guides for Foundry, Alloy and Glint, and developer docs.\n- [Full Help Center and Guides](${CANONICAL_ORIGIN}/llms-full.txt): The full text of every Help Center article and public guide in one file.\n- [Foundry MCP](${CANONICAL_ORIGIN}/help/developers/mcp.md): Connect AI agents to Foundry: endpoints, clients, permissions and tools.\n- [Glint SDK Quickstart](${CANONICAL_ORIGIN}/help/developers/glint-sdk.md): Build and publish browser games on Glint.\n- [What Is Hive-Coding?](${CANONICAL_ORIGIN}/learning/hive-coding.md): Building software and games with AI as a team on Foundry.\n${llmsSections()}\n## Public Discovery\n- [People](${CANONICAL_ORIGIN}/people): Public profiles and work evidence.\n- [Projects](${CANONICAL_ORIGIN}/projects): Published projects and their openings.\n- [Courses](${CANONICAL_ORIGIN}/learning/courses): Self-paced instruction; paid or protected lessons require access.\n- [Sessions](${CANONICAL_ORIGIN}/learning/sessions): Hosted learning.\n- [Challenges](${CANONICAL_ORIGIN}/learning/challenges): Evergreen learning materials.\n- [Marketplace](${CANONICAL_ORIGIN}/marketplace): Public product listings, including free and paid offerings.\n- [XML Sitemap](${CANONICAL_ORIGIN}/sitemap.xml): Eligible canonical public pages.\n\n## Policies\n- [Terms of Service](${CANONICAL_ORIGIN}/terms.md)\n- [Privacy Policy](${CANONICAL_ORIGIN}/privacy.md)\n- [Community Guidelines](${CANONICAL_ORIGIN}/guidelines.md)\n- [Crawler Preferences](${CANONICAL_ORIGIN}/robots.txt)\n- [Agent Capabilities](${CANONICAL_ORIGIN}/agents.txt): Public discovery only; no agent action protocol is advertised.\n`;
}
export function agents(): string {
  // agents-txt/agents-txt v1.0 draft permits a comment-only file when no action protocol is implemented.
  return `# agents.txt\n# Standard: https://agents-txt.com (agents-txt/agents-txt v1.0 draft)\n# Site: ${CANONICAL_ORIGIN}\n# Public discovery: ${CANONICAL_ORIGIN}/llms.txt\n# Page inventory: ${CANONICAL_ORIGIN}/sitemap.xml\n# Crawler preferences: ${CANONICAL_ORIGIN}/robots.txt\n# Public HTML and linked Markdown are available without an agent-specific action protocol.\n`;
}
function textResponse(body: string, type: string, status = 200, cache = "public, max-age=300") {
  return new Response(body, { status, headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" } });
}
/** The Glint Pass prices the Glint Pass page shows (GET /glint/pass), or undefined when they can't be
 * read in time; the structured data then leaves the Glint Pass offers out. */
const glintPassPrices = (env: Env): Promise<GlintPassPrices | undefined> =>
  api(env, "/glint/pass", 2500).then(
    value => readGlintPass(isObject(value) ? value.offer : undefined),
    error => { console.error("Glint Pass prices unavailable", error instanceof Error ? error.message : "Unknown failure"); return undefined; }
  );

async function api(env: Env, path: string, timeoutMs = 10000): Promise<unknown> {
  let endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}${path}`);
  const policyRead = Object.values(policies).some(kind => path.split("?")[0] === `/policies/${kind}`);
  const seen = new Set([endpoint.href]);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let redirects = 0; redirects <= 3; redirects++) {
    // Sign each exact destination separately. All other API redirects remain
    // unavailable; only a withdrawn public policy may select a replacement.
    const headers = env.publicRequest ? await publicReadHeaders(endpoint, env.publicRequest, env.PAYMENT_JOB_SECRET) : { Accept: "application/json" };
    const response = await fetch(endpoint, { headers, redirect: "manual", signal, cache: "no-store" });
    if (response.status === 308 && policyRead) {
      const location = response.headers.get("location");
      if (!location || redirects === 3) throw new DiscoveryFailure(503);
      const replacement = new URL(location, endpoint);
      const parameters = [...replacement.searchParams];
      if (replacement.origin !== endpoint.origin || replacement.pathname !== endpoint.pathname || replacement.username || replacement.password || replacement.hash || parameters.length !== 1 || parameters[0][0] !== "version" || !/^[\w.-]{1,100}$/.test(parameters[0][1]) || seen.has(replacement.href)) throw new DiscoveryFailure(503);
      await response.body?.cancel();
      endpoint = replacement;
      seen.add(endpoint.href);
      continue;
    }
    if (!response.ok) throw new DiscoveryFailure(response.status === 404 || response.status === 403 ? 404 : 503);
    if (!response.headers.get("content-type")?.includes("application/json")) throw new DiscoveryFailure(503);
    const text = await response.text();
    if (text.length > 2_000_000) throw new DiscoveryFailure(503);
    return JSON.parse(text);
  }
  throw new DiscoveryFailure(503);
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
function renderPublic(snapshot: PublicSnapshot, apiBase: string) {
  snapshot.apiBase = apiBase;
  return renderToString(createElement(PublicPageDocument, { snapshot, apiBase }));
}
function publicSnapshot(path: string, query: string, resources: PublicSnapshot["resources"] = []): PublicSnapshot {
  return { version: 1, location: path + (query ? `?${query}` : ""), data: emptyPublicView(), resources };
}
function staticContent(path: string, query = "", apiBase = ""): PageContent | undefined {
  const editorial = editorialGuide(path);
  if (editorial) {
    const snapshot = publicSnapshot(path, query);
    return { path, title: editorial.title, description: editorial.description, snapshot, html: renderPublic(snapshot, apiBase), markdown: editorialGuideMarkdown(editorial) };
  }
  const guide = /^\/learning\/start\/(join|project|work)$/.exec(path);
  if (guide) {
    const value = learningGuides[guide[1] as keyof typeof learningGuides];
    const snapshot = publicSnapshot(path, query);
    return { path, title: value.title, description: value.intro, snapshot, html: renderPublic(snapshot, apiBase), markdown: startingGuideMarkdown(value) };
  }
  if (path === "/roadmap") {
    const snapshot = publicSnapshot(path, query);
    return { path, title: informationMetadata[path].title, description: ROADMAP_INTRO, snapshot, html: renderPublic(snapshot, apiBase), markdown: roadmapMarkdown() };
  }
  if (!informative.includes(path)) return;
  const sections = pages[path.slice(1)].sections;
  const title = informationMetadata[path].title, description = pages[path.slice(1)].intro;
  const snapshot = publicSnapshot(path, query);
  return { path, title, description, snapshot, html: renderPublic(snapshot, apiBase), markdown: `# ${title}\n\n${description}\n\n${sections.map(section => `## ${section.title}\n\n${nodeMarkdown(section.body).trim()}`).join("\n\n")}\n` };
}
/** A store handle, a profile's old id or a renamed profile's old slug resolves to the record's current path. */
const aliasKinds = /^\/(stores|people|portfolio)\/[a-zA-Z0-9_-]+$/;
const recordAlias = (from: string, to: unknown) => typeof to === "string" && aliasKinds.test(from) && aliasKinds.test(to) && from.split("/")[1] === to.split("/")[1];
export function readPublicPage(value: unknown, path: string): PageContent {
  if (!isObject(value) || value.path !== path && !recordAlias(path, value.path) || !canonicalPath(value.path) || typeof value.title !== "string" || typeof value.description !== "string" || !Array.isArray(value.sections) || value.sections.length > 200) throw new DiscoveryFailure(503);
  value.sections.forEach(section => {
    if (!isObject(section) || (section.heading !== undefined && typeof section.heading !== "string") || !Array.isArray(section.paragraphs) || section.paragraphs.some(p => typeof p !== "string") || section.paragraphs.length > 200) throw new DiscoveryFailure(503);
    const links = section.links === undefined ? [] : section.links;
    if (!Array.isArray(links) || links.length > 200 || links.some(link => !isObject(link) || typeof link.label !== "string" || typeof link.href !== "string" || !href(link.href))) throw new DiscoveryFailure(503);
  });
  const image = typeof value.image === "string" && href(value.image);
  const redirect = value.redirect === undefined ? undefined : publicRedirect(value.redirect, CANONICAL_ORIGIN + path);
  if (value.redirect !== undefined && !redirect) throw new DiscoveryFailure(503);
  if (value.demo !== undefined && typeof value.demo !== "boolean") throw new DiscoveryFailure(503);
  // Malformed structured-data input drops the structured data, never the page.
  let facts: PublicFacts | undefined, breadcrumbs: Breadcrumb[] | undefined;
  try { facts = readPublicFacts(value.facts); breadcrumbs = readBreadcrumbs(value.breadcrumbs); } catch { facts = undefined; breadcrumbs = undefined; }
  return { path: String(value.path), title: value.title, description: value.description, image: image || undefined, redirect, html: "", demo: value.demo === true, facts, breadcrumbs };
}
/** A file a content build wrote to public/ (public/blog, public/help). A missing file is answered
 * with the application's HTML (single-page fallback), so anything but JSON is missing. */
async function contentAsset(env: Env, path: string): Promise<unknown> {
  if (!env.ASSETS || !env.publicRequest) throw new DiscoveryFailure(503);
  const response = await env.ASSETS.fetch(new Request(new URL(path, env.publicRequest.url)));
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) {
    await response.body?.cancel();
    throw new DiscoveryFailure(response.ok || response.status === 404 ? 404 : 503);
  }
  const text = await response.text();
  if (text.length > 3_000_000) throw new DiscoveryFailure(503);
  return JSON.parse(text);
}
/** /blog and /blog/<slug>, rendered from the build's files with the post's own title, description,
 * cover and Article facts. The author's name and photo come from their Foundry profile; if that
 * read fails the post still renders and the browser loads the byline. */
async function blogContent(env: Env, path: string, slug: string | undefined, query: string): Promise<PageContent> {
  if (!slug) {
    let index;
    try { index = readBlogIndex(await contentAsset(env, "/blog/posts.json")); }
    catch (error) { throw error instanceof DiscoveryFailure ? error : new DiscoveryFailure(503); }
    const page: PageContent = { path, title: BLOG_TITLE, description: BLOG_DESCRIPTION, html: "" };
    page.snapshot = publicSnapshot(path, query, [{ key: "blog-index", data: index }]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    return page;
  }
  let post;
  try { post = readBlogPost(await contentAsset(env, `/blog/data/${slug}.json`), slug); }
  catch (error) { throw error instanceof DiscoveryFailure ? error : new DiscoveryFailure(503); }
  let author = null;
  try { author = readBlogAuthor(await api(env, `/blog/authors/${encodeURIComponent(post.authorId)}`)); } catch { author = null; }
  const image = absoluteCover(post.cover, CANONICAL_ORIGIN);
  const page: PageContent = {
    path, title: post.title, description: post.description, html: "", ...(image ? { image } : {}),
    facts: { type: "article", name: post.title, description: post.description, ...(image ? { image } : {}), datePublished: post.publishedAt, ...(post.updatedAt ? { dateModified: post.updatedAt } : {}), ...(author ? { author: { name: author.name, url: CANONICAL_ORIGIN + author.path } } : {}), keywords: post.tags },
  };
  page.snapshot = publicSnapshot(path, query, [{ key: `blog-post:${slug}`, data: post }, ...(author ? [{ key: `blog-author:${post.authorId}`, data: author }] : [])]);
  page.html = renderPublic(page.snapshot, env.API_BASE_URL);
  const plainBody = post.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  page.markdown = `# ${post.title}\n\n${post.description}\n\n${plainBody}\n`;
  return page;
}
/** /help, /help/<section> and /help/<section>/<slug>, rendered from the Help build's files with
 * each page's own title, description, breadcrumbs and markdown (for agents). */
async function helpContent(env: Env, path: string, sectionId: string | undefined, slug: string | undefined, query: string): Promise<PageContent> {
  let index: HelpIndex;
  try { index = readHelpIndex(await contentAsset(env, "/help/index.json")); }
  catch (error) { throw error instanceof DiscoveryFailure ? error : new DiscoveryFailure(503); }
  const home = { name: HELP_TITLE, path: "/help" };
  const render = (page: PageContent, resources: PublicSnapshot["resources"]) => {
    page.snapshot = publicSnapshot(path, query, [{ key: "help-index", data: index }, ...resources]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    return page;
  };
  if (!sectionId) {
    const markdown = `# ${HELP_TITLE}\n\n${HELP_DESCRIPTION}\n\n${index.sections.map(section => `## ${section.title}\n\n${section.description}\n\n${sectionArticles(index, section.id).map(article => `- [${article.title}](${CANONICAL_ORIGIN}${helpArticlePath(article.section, article.slug)}.md): ${article.description}`).join("\n")}`).join("\n\n")}\n`;
    return render({ path, title: HELP_TITLE, description: HELP_DESCRIPTION, html: "", markdown }, []);
  }
  const section = index.sections.find(entry => entry.id === sectionId);
  if (!section) throw new DiscoveryFailure(404);
  const sectionCrumb = { name: section.title, path: helpSectionPath(section.id) };
  if (!slug) {
    const bySlug = new Map(index.articles.filter(article => article.section === section.id).map(article => [article.slug, article]));
    const markdown = `# ${helpSectionHeading(section)}\n\n${section.description}\n\n${section.groups.map(group => `## ${group.title}\n\n${group.articles.map(articleSlug => bySlug.get(articleSlug)).filter(article => !!article).map(article => `- [${article!.title}](${CANONICAL_ORIGIN}${helpArticlePath(section.id, article!.slug)}.md): ${article!.description}`).join("\n")}`).join("\n\n")}\n`;
    return render({ path, title: helpSectionHeading(section), description: section.description, html: "", markdown, breadcrumbs: [home, sectionCrumb] }, []);
  }
  let article;
  try { article = readHelpArticle(await contentAsset(env, `/help/data/${section.id}/${slug}.json`), section.id, slug); }
  catch (error) { throw error instanceof DiscoveryFailure ? error : new DiscoveryFailure(503); }
  return render(
    { path, title: article.title, description: article.description, html: "", markdown: article.markdown, breadcrumbs: [home, sectionCrumb, { name: article.title, path }] },
    // The page uses the HTML; the markdown is only for the .md version, so the seed leaves it out.
    [{ key: `help-article:${section.id}/${slug}`, data: { ...article, markdown: "" } }]
  );
}
async function content(env: Env, path: string, version?: string | null, query = ""): Promise<PageContent | undefined> {
  // Every render below is synchronous; the page components are loaded once per isolate.
  await loadAllPublicPages();
  const local = staticContent(path, query, env.API_BASE_URL);
  if (local) return local;
  const blog = BLOG_PATH.exec(path);
  if (blog) return blogContent(env, path, blog[1], query);
  const help = HELP_PATH.exec(path);
  if (help) return helpContent(env, path, help[1], help[2], query);
  if (path === "/news") {
    const params = new URLSearchParams(query), { topics, page: number, invalidTopic } = newsQuery(params);
    if (invalidTopic) throw new DiscoveryFailure(404);
    const request = new URLSearchParams({ page: String(number) }); topics.forEach(topic => request.append("topic", topic));
    const value = await api(env, `/news?${request}`);
    if (!isObject(value) || !Array.isArray(value.items) || value.items.length > 100) throw new DiscoveryFailure(503);
    value.items.forEach(item => {
      if (!isObject(item) || typeof item.title !== "string" || typeof item.url !== "string" || !href(item.url) || typeof item.publisher !== "string") throw new DiscoveryFailure(503);
    });
    const page: PageContent = { path, title: "AI Development News", description: "News for people making software and games with AI.", html: "" };
    page.snapshot = publicSnapshot(path, query, [{ key: `news:${topics.join(",")}:${number}:false`, data: value }]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    return page;
  }
  if (path === "/pricing") {
    const [value, glintPass] = await Promise.all([api(env, "/discovery/pricing"), glintPassPrices(env)]);
    const pricing = isObject(value) && value.pricing;
    if (!isObject(pricing) || ["freeIntroductions", "plusIntroductions", "plusMonthly", "plusAnnual"].some(key => !Number.isSafeInteger(pricing[key]) || Number(pricing[key]) < 0)) throw new DiscoveryFailure(503);
    const page: PageContent = { path, title: "Plans & Pricing", description: "Compare Foundry's Free, Solo, Creator, and Studio memberships by monthly project bids, Amity AI credits, cloud storage, studio tools, and Marketplace seller fees.", html: "", plans: readMembershipPlans(pricing), glintPass };
    page.snapshot = publicSnapshot(path, query, [{ key: "pricing", data: value }]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    return page;
  }
  if (path === "/marketplace/seller-agreement") {
    const value = await api(env, "/marketplace/policies/seller");
    if (!isObject(value) || typeof value.id !== "string" || typeof value.version !== "string" || typeof value.digest !== "string" || typeof value.title !== "string" || typeof value.effectiveAt !== "string" || !Array.isArray(value.sections) || value.sections.length > 100 || value.sections.some(section => !isObject(section) || typeof section.title !== "string" || typeof section.text !== "string")) throw new DiscoveryFailure(503);
    const page = readPublicPage({ path, title: value.title, description: informationMetadata[path].description, sections: value.sections.map(section => ({ heading: section.title, paragraphs: [section.text] })) }, path);
    page.snapshot = publicSnapshot(path, query, [{ key: "policy:marketplace-seller:current", data: value }]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    page.markdown = `# ${page.title}\n\n${value.sections.map(section => `## ${section.title}\n\n${section.text}`).join("\n\n")}\n`;
    return page;
  }
  if (policies[path]) {
    if (version && !/^[\w.-]{1,100}$/.test(version)) throw new DiscoveryFailure(404);
    const value = await api(env, `/policies/${policies[path]}${version ? `?version=${encodeURIComponent(version)}` : ""}`);
    if (!isObject(value) || value.status !== "published" || typeof value.title !== "string" || !Array.isArray(value.sections)) throw new DiscoveryFailure(503);
    const recordedContact = isObject(value.operator) && typeof value.operator.contact === "string" ? value.operator.contact : "";
    const contactDisplayCorrected = value.contactDisplayCorrected === true || Boolean(recordedContact && recordedContact !== legalContactEmail && recordedContact !== supportContactEmail);
    const sections = value.sections.map(section => {
      if (!isObject(section) || typeof section.title !== "string" || !Array.isArray(section.paragraphs) || section.paragraphs.some(text => typeof text !== "string")) throw new DiscoveryFailure(503);
      return { ...section, title: section.title, paragraphs: section.paragraphs.map(text => policyContactText(text as string, recordedContact)) };
    });
    // Keep the source digest explicit while serializing only the corrected public
    // contact display. This display operation never records an acceptance.
    const display = {
      ...value,
      operator: isObject(value.operator) ? { ...value.operator, contact: recordedContact === supportContactEmail ? supportContactEmail : legalContactEmail } : value.operator,
      sections,
      ...(contactDisplayCorrected ? { contactDisplayCorrected: true, sourceDigest: value.sourceDigest || value.digest } : {})
    };
    const page = readPublicPage({ path, title: value.title, description: informationMetadata[path].description, sections: sections.map(section => ({ heading: section.title, paragraphs: section.paragraphs })) }, path);
    page.markdown = `# ${page.title}\n\n${contactDisplayCorrected ? "Contact details below use Foundry’s current inboxes. This contact-corrected display does not record a new acceptance. Downloaded agreement copies identify any administrative corrections.\n\n" : ""}${sections.map(section => `## ${section.title}\n\n${section.paragraphs.join("\n\n")}`).join("\n\n")}\n`;
    page.snapshot = publicSnapshot(path, query, [{ key: `policy:${policies[path]}:${version || undefined}`, data: display }]);
    page.html = renderPublic(page.snapshot, env.API_BASE_URL);
    return page;
  }
  // Sprint pages are not rendered at the edge, so only their title, summary and share image are read.
  if (path === "/learning/sprints" || path === "/learning/sprints/new")
    return { path, title: path === "/learning/sprints" ? SPRINTS_TITLE : "Host a Sprint", description: SPRINTS_INTRO, html: "" };
  if (/^\/learning\/sprints\/(?!new$)[a-zA-Z0-9_-]+$/.test(path))
    return readPublicPage(await api(env, `/discovery/page?${new URLSearchParams({ path })}`), path);
  if (path === "/try/business-card") {
    const title = "Free 3D Digital Business Card Studio";
    const description = "Design a free 3D digital business card with QR code, vCard contact download, and shareable link in 60 seconds. No sign-up required to try.";
    return {
      path,
      title,
      description,
      html: `<section class="container narrow section content-stack"><h1>${escape(title)}</h1><p>${escape(description)}</p></section>`,
    };
  }
  const linkHubMatch = /^\/links\/([a-zA-Z0-9_-]{1,80})$/.exec(path);
  if (linkHubMatch) {
    try {
      const value = await api(env, `/public/links/${encodeURIComponent(linkHubMatch[1])}`, 3000);
      if (isObject(value) && isObject(value.hub) && isObject(value.profile)) {
        const hub = value.hub, profile = value.profile;
        const name = (typeof hub.headline === "string" && hub.headline.trim()) || (typeof profile.name === "string" && profile.name.trim()) || linkHubMatch[1];
        const handle = typeof profile.handle === "string" ? profile.handle.replace(/^@+/, "") : "";
        const bio = (typeof hub.bio === "string" && hub.bio.trim()) || (typeof profile.headline === "string" && profile.headline.trim()) || "";
        const title = handle ? `${name} (@${handle}) · Links` : `${name} · Links`;
        const description = bio || `Explore links, digital business card, portfolio, and projects from ${name} on Foundry.`;
        const image = typeof profile.avatar === "string" ? href(profile.avatar) : undefined;
        const links = Array.isArray(hub.links) ? hub.links.filter(item => isObject(item) && typeof item.label === "string" && typeof item.url === "string" && href(item.url)) : [];
        const listHtml = links.length ? `<ul>${links.map(item => `<li><a href="${escape(String(item.url))}">${escape(String(item.label))}</a></li>`).join("")}</ul>` : "";
        return {
          path,
          title,
          description,
          ...(image ? { image } : {}),
          html: `<section class="container narrow section content-stack"><h1>${escape(name)}</h1>${bio ? `<p>${escape(bio)}</p>` : ""}${listHtml}</section>`,
        };
      }
    } catch (error) {
      if (error instanceof DiscoveryFailure && error.status === 404) throw error;
    }
    return {
      path,
      title: "Creator Links",
      description: "Explore creator links, digital business card, portfolio, and projects on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  const presskitMatch = /^\/projects\/([a-zA-Z0-9_-]{1,100})\/presskit$/.exec(path);
  if (presskitMatch) {
    try {
      const value = await api(env, `/public/projects/${encodeURIComponent(presskitMatch[1])}/presskit`, 3000);
      if (isObject(value) && isObject(value.project)) {
        const proj = value.project;
        const name = typeof proj.name === "string" && proj.name.trim() ? proj.name.trim() : "Project";
        const tagline = typeof proj.tagline === "string" ? proj.tagline.trim() : "";
        const overview = typeof proj.overview === "string" ? proj.overview.trim() : "";
        const title = `${name} Presskit`;
        const description = (tagline || overview.slice(0, 220) || `Official project presskit, fact sheet, verified team credits, and public work samples for ${name} on Foundry.`);
        return {
          path,
          title,
          description,
          html: `<section class="container narrow section content-stack"><h1>${escape(title)}</h1>${tagline ? `<p>${escape(tagline)}</p>` : ""}${overview ? `<p>${escape(overview)}</p>` : ""}</section>`,
        };
      }
    } catch (error) {
      if (error instanceof DiscoveryFailure && error.status === 404) throw error;
    }
    return {
      path,
      title: "Project Presskit",
      description: "Official project presskit, fact sheet, verified team credits, and public work samples on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  if (path === "/jams") {
    const title = "Glint Game Jams";
    const description = "Branded community and studio game jams on Foundry and Glint with browser-playable galleries, voting, and participant profile badges.";
    let listHtml = "";
    try {
      const value = await api(env, "/glint/jams", 2500);
      const items = isObject(value) && Array.isArray(value.items) ? value.items : [];
      const rows = items.filter(item => isObject(item) && typeof item.slug === "string" && typeof item.title === "string");
      if (rows.length) {
        listHtml = `<ul>${rows.slice(0, 30).map(item => `<li><a href="/jams/${escape(encodeURIComponent(String(item.slug)))}">${escape(String(item.title))}</a>${typeof item.theme === "string" && item.theme ? ` · ${escape(item.theme)}` : ""}</li>`).join("")}</ul>`;
      }
    } catch {
      /* Leave list empty if the upstream feed is momentarily unavailable. */
    }
    return {
      path,
      title,
      description,
      html: `<section class="container narrow section content-stack"><h1>${escape(title)}</h1><p>${escape(description)}</p>${listHtml}</section>`,
    };
  }
  const jamMatch = /^\/jams\/([a-zA-Z0-9_-]{1,80})$/.exec(path);
  if (jamMatch) {
    try {
      const value = await api(env, `/glint/jams/${encodeURIComponent(jamMatch[1])}`, 3000);
      if (isObject(value) && isObject(value.jam)) {
        const jam = value.jam;
        const name = typeof jam.title === "string" && jam.title.trim() ? jam.title.trim() : "Glint Game Jam";
        const theme = typeof jam.theme === "string" ? jam.theme.trim() : "";
        const rawDesc = typeof jam.description === "string" ? jam.description.trim() : "";
        const title = `${name} · Glint Game Jam`;
        const description = (rawDesc ? (theme ? `Theme: ${theme}. ${rawDesc}` : rawDesc) : `Play browser game entries and vote in ${name} on Foundry and Glint.`).slice(0, 240);
        const submissions = Array.isArray(value.submissions) ? value.submissions.filter(item => isObject(item) && typeof item.gameTitle === "string") : [];
        const subsHtml = submissions.length
          ? `<ul>${submissions.slice(0, 50).map(item => `<li>${escape(String(item.gameTitle))}${typeof item.authorName === "string" ? ` by ${escape(item.authorName)}` : ""}</li>`).join("")}</ul>`
          : "";
        return {
          path,
          title,
          description,
          html: `<section class="container narrow section content-stack"><h1>${escape(name)}</h1>${theme ? `<p>Theme: ${escape(theme)}</p>` : ""}${rawDesc ? `<p>${escape(rawDesc)}</p>` : ""}${subsHtml}</section>`,
        };
      }
    } catch (error) {
      if (error instanceof DiscoveryFailure && error.status === 404) throw error;
    }
    return {
      path,
      title: "Glint Game Jam",
      description: "Play browser game entries, vote, and earn participant badges in Glint Game Jams on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  if (/^\/card\/[^/]+$/.test(path)) {
    return {
      path,
      title: "Digital Business Card",
      description: "View contact details, portfolio links, and save contact card on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  if (/^\/proposal\/[^/]+$/.test(path)) {
    return {
      path,
      title: "Project Proposal",
      description: "Review project scope, milestones, deliverables, and terms on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  if (/^\/review\/[^/]+$/.test(path)) {
    return {
      path,
      title: "Client Review Portal",
      description: "Inspect project milestones, build iterations, and leave review feedback on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  if (path === "/" || publicDynamicPath(path)) {
    // The home page's structured data lists the current plan prices from the pricing page's own source,
    // and the Glint Pass prices from the Glint Pass page's. Without them the page still renders, and its
    // structured data leaves those offers out.
    const [value, pricing, glintPass] = await Promise.all([
      api(env, `/discovery/representation?${new URLSearchParams({ path, query })}`),
      path === "/" ? api(env, "/discovery/pricing", 2500).catch(error => { console.error("Home page pricing unavailable", error instanceof Error ? error.message : "Unknown failure"); return undefined; }) : undefined,
      path === "/" ? glintPassPrices(env) : undefined
    ]);
    if (!isObject(value)) throw new DiscoveryFailure(503);
    const page = readPublicPage(value.page, path);
    if (path === "/") {
      page.title = informationMetadata["/"].title;
      page.description = informationMetadata["/"].description;
      page.plans = readMembershipPlans(isObject(pricing) ? pricing.pricing : undefined);
      page.glintPass = glintPass;
    }
    if (page.redirect) return page;
    if (!isObject(value.snapshot)) throw new DiscoveryFailure(503);
    const snapshot = value.snapshot as unknown as PublicSnapshot;
    if (snapshot.version !== 1 || snapshot.location !== path + (query ? `?${query}` : "") || !snapshot.data || snapshot.data.session?.profileId !== null || !Array.isArray(snapshot.resources) || snapshot.resources.length > 80 || snapshot.resources.some(entry => !entry || typeof entry.key !== "string" || !publicResourceKey(entry.key))) throw new DiscoveryFailure(503);
    page.snapshot = snapshot; page.html = renderPublic(snapshot, env.API_BASE_URL);
    if (!page.markdown) {
      const rawSections = isObject(value.page) && Array.isArray((value.page as { sections?: unknown[] }).sections)
        ? ((value.page as { sections: { heading?: string; paragraphs?: string[]; links?: { label?: string; href?: string }[] }[] }).sections)
        : [];
      const mdBlocks = [`# ${page.title}`, page.description];
      for (const sec of rawSections) {
        if (sec.heading) mdBlocks.push(`## ${sec.heading}`);
        if (Array.isArray(sec.paragraphs) && sec.paragraphs.length) mdBlocks.push(sec.paragraphs.join("\n\n"));
        if (Array.isArray(sec.links) && sec.links.length) {
          mdBlocks.push(sec.links.map(l => `- [${l.label || l.href}](${l.href})`).join("\n"));
        }
      }
      page.markdown = `${mdBlocks.filter(Boolean).join("\n\n")}\n`;
    }
    return page;
  }
}
export async function discoveryResource(request: Request, env: Env): Promise<Response | undefined> {
  env = { ...env, publicRequest: request };
  const url = new URL(request.url), path = url.pathname, production = url.hostname === "joinfoundry.xyz";
  if (!["GET", "HEAD"].includes(request.method)) return;
  try {
    let response: Response | undefined;
    if (path === "/robots.txt") response = textResponse(robots(production), "text/plain");
    else if (path === "/llms.txt") response = textResponse(llms(), "text/plain");
    else if (path === "/agents.txt") response = textResponse(agents(), "text/plain");
    else if (/^\/feeds\/(roles|devlogs|marketplace|glint|courses)\.(rss|xml|json)$/.test(path)) {
      const m = /^\/feeds\/(roles|devlogs|marketplace|glint|courses)\.(rss|xml|json)$/.exec(path)!;
      const fmt = m[2] === "json" ? "json" : "rss";
      const upstream = await fetch(`${env.API_BASE_URL.replace(/\/$/, "")}/discovery/feeds/${m[1]}?format=${fmt}`, {
        headers: { Accept: fmt === "json" ? "application/feed+json" : "application/rss+xml" },
      });
      if (!upstream.ok) throw new DiscoveryFailure(upstream.status === 404 ? 404 : 503);
      const body = await upstream.text();
      response = new Response(body, {
        status: 200,
        headers: {
          "Content-Type": fmt === "json" ? "application/feed+json; charset=utf-8" : "application/rss+xml; charset=utf-8",
          "Cache-Control": "public, max-age=120",
        },
      });
    } else if (path.endsWith(".md")) {
      const source = path.slice(0, -3);
      const helpSource = source === "/help" || /^\/help\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(source);
      const blogSource = BLOG_PATH.test(source);
      const entitySource = publicDynamicPath(source) || /^\/portfolio\/[a-zA-Z0-9_-]+$/.test(source);
      if ((!STATIC_PATHS.includes(source) && !helpSource && !blogSource && !entitySource) || source === "/") return;
      const page = await content(env, source, url.searchParams.get("version"), url.search.slice(1));
      if (page?.redirect) return publicRedirectResponse(page.redirect, request.url);
      if (!page?.markdown) throw new DiscoveryFailure(404);
      response = textResponse(page.markdown, "text/markdown", 200, policies[source] ? "no-store" : "public, max-age=300");
      response.headers.set("Link", `<${CANONICAL_ORIGIN}${source}>; rel="canonical", <${CANONICAL_ORIGIN}/llms.txt>; rel="describedby"`);
      response.headers.set("X-Robots-Tag", "noindex");
    } else if (path.endsWith(".json") && !path.startsWith("/blog/") && !path.startsWith("/help/")) {
      const source = path.slice(0, -5);
      if (!publicDynamicPath(source) && !STATIC_PATHS.includes(source)) return;
      if (source === "/") return;
      const page = await content(env, source, url.searchParams.get("version"), url.search.slice(1));
      if (page?.redirect) return publicRedirectResponse(page.redirect, request.url);
      if (!page) throw new DiscoveryFailure(404);
      const jsonBody = JSON.stringify(
        {
          schema: "foundry-entity/1",
          path: source,
          canonicalUrl: `${CANONICAL_ORIGIN}${source}`,
          title: page.title,
          description: page.description,
          ...(page.facts ? { facts: page.facts } : {}),
          ...(page.breadcrumbs ? { breadcrumbs: page.breadcrumbs } : {}),
          ...(page.markdown ? { markdown: page.markdown } : {}),
        },
        null,
        2,
      );
      response = new Response(jsonBody, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=180",
          Link: `<${CANONICAL_ORIGIN}${source}>; rel="canonical"`,
          "X-Robots-Tag": "noindex",
        },
      });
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
const privatePath = (pathname: string) =>
  /^\/(workspace|manage|sign-in|register|sign-up|verify-email|forgot-password|reset-password|card|proposal|review|welcome)(\/|$)/.test(pathname) || /^\/alloy(?:\/|$)/.test(pathname) || /^\/oauth\/consent\/[^/]+$/.test(pathname) || pathname === "/identity/complete" || pathname === "/projects/new" || /\/edit\/?$/.test(pathname) || pathname === "/marketplace/cart" || /\/learning\/courses\/[^/]+\/(lessons|tests)\//.test(pathname);
/** The public page for a URL and its HTTP status, shared by every presentation of it (the
 * application's server-rendered page and the agent presentation). Public records are
 * re-authorized on every request, so privacy changes and unpublishing take effect at once. */
export async function resolvePublicPage(request: Request, env: Env): Promise<{ page?: PageContent; status: number }> {
  env = { ...env, publicRequest: request };
  const url = new URL(request.url);
  let page: PageContent | undefined, status = 200;
  try { page = await content(env, url.pathname, url.searchParams.get("version"), url.search.slice(1)); }
  catch (error) {
    status = error instanceof DiscoveryFailure ? error.status : 503;
    if (status === 503) console.error("Public page retrieval failed", error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure");
    page = { path: url.pathname, title: status === 404 ? "Page Not Found" : "Temporarily Unavailable", description: status === 404 ? "This page is unavailable or is not public." : "This page could not be loaded. Please retry.", html: status === 404 ? '<section class="container narrow section content-stack"><h1>Page Not Found</h1><p>This page may have moved or may not be public.</p><a class="button" href="/">Return Home</a><a class="text-link" href="/projects">Browse Projects</a></section>' : '<section class="container narrow section content-stack" role="alert"><h1>We Couldn’t Load This Page</h1><p>Please try again shortly.</p><a class="button" href="/">Return Home</a></section>' };
  }
  const knownApplication = privatePath(url.pathname) || /^\/community(\/|$)/.test(url.pathname) || ["/marketplace/sell", "/marketplace/seller-agreement", "/learning/tools"].includes(url.pathname) || /^\/projects\/[^/]+\/roles\/[^/]+$/.test(url.pathname) || /^\/receipts\/[^/]+$/.test(url.pathname) || /^\/learning\/(?:solutions|submissions)\/[^/]+$/.test(url.pathname) || (url.hostname === DEV_PREVIEW_HOST && /^\/glint(?:\/|$)/.test(url.pathname));
  if (!page && !knownApplication) {
    status = 404;
    page = { path: url.pathname, title: "Page Not Found", description: "This page is unavailable.", html: '<section class="container narrow section content-stack"><h1>Page Not Found</h1><p>Check the address or explore current projects.</p><a class="button" href="/">Return Home</a><a class="text-link" href="/projects">Browse Projects</a></section>' };
  }
  return { page, status };
}
/** The robots directive for this response; the same answer for every presentation. */
export function publicRobots(url: URL, page: PageContent | undefined, status: number): RobotsDirective {
  const eligible = !!page && status === 200 && url.hostname === "joinfoundry.xyz" && publicIndexCandidate(url.pathname) && !privatePath(url.pathname);
  return robotsFor({ path: url.pathname, search: url.search, eligible, demo: page?.demo });
}
export const publicCanonical = (url: URL, page: PageContent | undefined) =>
  CANONICAL_ORIGIN + canonicalPathFor(page?.path || url.pathname, url.search);
/** Only a listing page that loaded carries its page number; an error page is titled by what it is. */
export const publicTitle = (url: URL, page: PageContent, status: number) =>
  brandedTitle(page.title + (status === 200 ? paginationSuffix(url.pathname, url.search) : ""));
/** Structured data only describes indexable, non-demo pages. */
export const publicStructuredData = (url: URL, page: PageContent | undefined, robots: RobotsDirective) =>
  page && indexes(robots) ? pageStructuredData(url.pathname, page) : undefined;
export async function discoveryDocument(request: Request, env: Env, response: Response): Promise<Response> {
  const url = new URL(request.url);
  if (!["GET", "HEAD"].includes(request.method) || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  const resolved = await resolvePublicPage(request, env);
  const page = resolved.page;
  const status = resolved.status === 200 ? response.status : resolved.status;
  if (page?.redirect) return publicRedirectResponse(page.redirect, request.url);
  if (page && page.path !== url.pathname) return new Response(null, { status: 301, headers: { Location: siteOrigin(url) + page.path + url.search, "Cache-Control": "no-store" } });
  if (page && !page.snapshot && !page.shellOnly && page.html) {
    // Static controls have no handlers yet. Native links remain usable, while
    // editing/toggling waits for the real controller rather than losing input.
    page.html = await new HTMLRewriter()
      .on("button,input,select,textarea", { element: element => { element.setAttribute("disabled", ""); } })
      .on("summary", { element: element => { element.setAttribute("inert", ""); element.setAttribute("aria-disabled", "true"); } })
      .transform(new Response(page.html)).text();
  }
  const robotsDirective = publicRobots(url, page, status);
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store"); headers.delete("Content-Length"); headers.delete("ETag");
  if (indexes(robotsDirective)) headers.delete("X-Robots-Tag");
  else headers.set("X-Robots-Tag", robotsDirective);
  const canonical = publicCanonical(url, page);
  const structured = publicStructuredData(url, page, robotsDirective);
  const schema = structured ? `<script id="foundry-structured-data" type="application/ld+json">${serializeStructuredData(structured)}</script>` : "";
  // Share cards carry the same branded title as the browser tab; image alt text stays the plain title.
  const shareTitle = page ? escape(publicTitle(url, page, status)) : "";
  const article = page?.facts?.type === "article" ? page.facts : undefined;
  const articleTags = article ? `<meta property="article:published_time" content="${escape(article.datePublished)}">${article.dateModified ? `<meta property="article:modified_time" content="${escape(article.dateModified)}">` : ""}${article.keywords.map(tag => `<meta property="article:tag" content="${escape(tag)}">`).join("")}` : "";
  // Every blog page advertises the feed for readers and browsers.
  const feed = BLOG_PATH.test(url.pathname) ? `<link rel="alternate" type="application/rss+xml" title="Foundry Blog" href="${CANONICAL_ORIGIN}${BLOG_FEED_PATH}">` : "";
  const tags = `<meta name="robots" content="${robotsDirective}"><link rel="canonical" href="${escape(canonical)}">${page ? `<meta name="description" data-foundry-path="${escape(page.path)}" data-foundry-public="${status === 200 && publicIndexCandidate(url.pathname)}" data-foundry-robots="${robotsDirective}" content="${escape(page.description)}"><meta property="og:site_name" content="Foundry"><meta property="og:title" content="${shareTitle}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:type" content="${article ? "article" : "website"}">${articleTags}<meta property="og:image" content="${escape(page.image || SOCIAL_IMAGE)}"><meta property="og:image:alt" content="${escape(page.title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${escape(page.image || SOCIAL_IMAGE)}"><meta name="twitter:image:alt" content="${escape(page.title)}"><meta name="twitter:title" content="${shareTitle}"><meta name="twitter:description" content="${escape(page.description)}">` : ""}${feed}<link rel="describedby" href="/llms.txt">${page?.markdown ? `<link rel="alternate" type="text/markdown" href="${escape(page.path)}.md">` : ""}`;
  const rewritten = new HTMLRewriter()
    .on("title", { element: element => { if (page) { element.setInnerContent(publicTitle(url, page, status)); element.setAttribute("data-foundry-path", url.pathname); } } })
    .on('link[data-foundry-serif-font]', { element: element => { if (!page || url.pathname === "/" || DIRECTORY_PATHS.includes(url.pathname) || /^\/alloy(?:\/|$)/.test(url.pathname)) element.remove(); } })
    .on('meta[name="robots"], link[rel="canonical"], meta[name="description"], meta[property^="og:"], meta[property^="article:"], meta[name^="twitter:"], link[rel="describedby"], link[rel="alternate"][type="text/markdown"], link[rel="alternate"][type="application/rss+xml"], #foundry-structured-data', { element: element => { element.remove(); } })
    .on("head", { element: element => { element.append(tags + schema, { html: true }); } })
    .on("#root", { element: element => {
      if (!page || page.shellOnly) return;
      const header = page.snapshot ? "" : renderToStaticMarkup(createElement(StaticRouter, { location: url.pathname }, createElement(PublicHeader, { pathname: url.pathname })));
      const footer = page.snapshot ? "" : renderToStaticMarkup(createElement(StaticRouter, { location: url.pathname }, createElement(FoundryFooter)));
      const snapshot = page.snapshot ? `<script id="${PUBLIC_SNAPSHOT_ID}" type="application/json">${JSON.stringify(page.snapshot).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")}</script>` : "";
      element.setInnerContent(page.snapshot ? page.html : `<a class="skip-link" href="#main">Skip to content</a>${header}<div class="app-content" data-application="foundry"><main id="main">${page.html}</main>${footer}</div>`, { html: true });
      // Reading the seed must not mutate the DOM React will hydrate.
      if (snapshot) element.after(snapshot, { html: true });
    } })
    .transform(new Response(response.body, { status, headers }));
  return request.method === "HEAD" ? new Response(null, rewritten) : rewritten;
}
