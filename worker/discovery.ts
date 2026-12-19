import { createElement, isValidElement, type ReactNode } from "react";
import { renderToString, renderToStaticMarkup } from "react-dom/server.browser";
import { StaticRouter } from "react-router-dom";
import { pages } from "../src/content/information-copy";
import { helpFaqMarkdown, helpFaqPlainText } from "../src/content/help-faq";
import { paths as learningGuides, startingGuideMarkdown } from "../src/content/learning-start";
import { informationMetadata } from "../src/content/information-metadata";
import { pageStructuredData, readGlintPass, readMembershipPlans, serializeStructuredData, SOCIAL_IMAGE, type GlintPassPrices, type MembershipPlans, type StructuredFaqItem, type StructuredWebApp } from "../src/content/structured-data";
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
import { hasMemberHintCookie } from "../src/app/sessionHint";
import { brandedTitle } from "../src/domain/page-title";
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
export interface PageContent { path: string; title: string; description: string; html: string; shellOnly?: boolean; redirect?: string; markdown?: string; image?: string; snapshot?: PublicSnapshot; demo?: boolean; facts?: PublicFacts; breadcrumbs?: Breadcrumb[]; plans?: MembershipPlans; glintPass?: GlintPassPrices; webApp?: StructuredWebApp; faq?: StructuredFaqItem[]; keywords?: string[]; ogType?: "article" | "website"; canonicalUrl?: string }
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
  return [
    "# Public content may be indexed for search and retrieved by user-requested agents; model training or fine-tuning on member content is not authorized without explicit creator permission.",
    ...PUBLIC_CRAWLER_GROUP,
    "Allow: /",
    ...disallowed.map(path => `Disallow: ${path}`),
    "",
    `Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`,
    `Sitemap: ${CANONICAL_ORIGIN}/sitemap-foundry.xml`,
    `Sitemap: ${CANONICAL_ORIGIN}/glint/sitemap.xml`,
    "",
  ].join("\n");
}
export function llms(): string {
  return `# Foundry

> Build, test, ship, and play software and games under one account: Foundry Projects and Alloy Hubs, merit-ranked human UX Testing, Package X-Ray inspected Marketplace and Courses, Creator Channels, and Glint HTML5/WebGL browser arcade. Hive-Coding means building with AI as a team over MCP while humans own architecture, review diffs, and ship verified work.

Public information may be indexed for search and retrieved by user-requested AI agents. Crawling member content for foundation model training or fine-tuning is not authorized without explicit creator permission. Authentication, visibility, purchase access, and content permissions still apply. These discovery files do not authorize account actions.

## About and Help
- [About Foundry](${CANONICAL_ORIGIN}/about.md): Why Foundry exists, the four stages, who Foundry is built for, and the standards we enforce.
- [Pricing & Plans](${CANONICAL_ORIGIN}/pricing): Free ($0, 10% fee, 5 GB), Creator Suite ($15/mo, 5% Commerce fee, +100 GB), Alloy Suite ($15/mo, 400 Amity Deep credits, 75 project applications, +100 GB), Live Suite ($15/mo, 5% Live fee, 1,200 min video), Player Pass ($3.99/mo), Foundry Complete ($39/mo or $390/yr, all 4 suites, 3% fee across Commerce & Live, 250 GB), plus stackable +250 GB Storage ($10/mo).
- [Foundry UX Testing](${CANONICAL_ORIGIN}/testing): Merit-ranked human UX testing and playtests with free options and direct Stripe payouts for Glint, web apps, TestFlight, and X-Ray inspected APKs/ZIPs.
- [Foundry Blog](${CANONICAL_ORIGIN}/blog): Engineering guides on AI coding agents, MCP workflows, local LLMs, and game asset pipelines.
- [How Foundry Works](${CANONICAL_ORIGIN}/help/foundry/how-it-works.md): Selling, building with Alloy, Proofline, UX Testing, Glint, Live, and courses.
- [Help Center](${CANONICAL_ORIGIN}/help.md): Complete index of guides for Foundry, Alloy, Glint, and Developers, plus Common Questions (FAQ).
- [Foundry Help Index](${CANONICAL_ORIGIN}/help/foundry.md): Accounts, profiles, projects, UX Testing, Marketplace, Live channels, tools, and memberships.
- [Alloy Help Index](${CANONICAL_ORIGIN}/help/alloy.md): Hubs, Rooms, Pulse, Kanban, Workbench, and Amity AI.
- [Glint Help Index](${CANONICAL_ORIGIN}/help/glint.md): Playing games, Player Pass, Glint Game Jams, Glint Studio, and telemetry.
- [Developer Docs Index](${CANONICAL_ORIGIN}/help/developers.md): Foundry MCP, Glint SDK, and Course SDK.
- [Full Help Center and Guides](${CANONICAL_ORIGIN}/llms-full.txt): The full text of every Help Center article, FAQ, public guide, and blog summary in one file.
- [Foundry MCP Quickstart](${CANONICAL_ORIGIN}/mcp): Copy-paste MCP setup for Claude Code, Cursor, Codex, Claude.ai, and ChatGPT (14 zero-auth tools at https://api.joinfoundry.xyz/mcp/public + 71 member tools at https://api.joinfoundry.xyz/mcp).
- [Foundry MCP Reference](${CANONICAL_ORIGIN}/help/developers/mcp.md): Connect AI agents to Foundry: endpoints, clients, permissions, kill-switch, and tools.
- [Package X-Ray Guide](${CANONICAL_ORIGIN}/help/foundry/package-xray.md): Automated static inspection for Marketplace releases, Glint builds, Testing uploads, and guest ZIPs.
- [UX Testing Guide](${CANONICAL_ORIGIN}/help/foundry/ux-testing.md): Human playtests, merit ranks, direct Stripe payouts, and CLI playtest reports.
- [Foundry Live and Creator Channels](${CANONICAL_ORIGIN}/help/foundry/live-and-creator-channels.md): Watch Hub, My Channel Studio, Code with Me, Showdowns, Build Together, Series, and Micro-Sprints.
- [Get Your Game on Glint in 60 Seconds](${CANONICAL_ORIGIN}/help/developers/glint-in-60-seconds.md): Install @foundry-ykims/foundry, prep your game folder, preview locally, and upload to Glint.
- [Glint SDK Quickstart](${CANONICAL_ORIGIN}/help/developers/glint-sdk.md): Build and publish browser games on Glint.
- [What Is Hive-Coding?](${CANONICAL_ORIGIN}/help/foundry/hive-coding.md): Building software and games with AI as a team on Foundry.

## Free Instant Tools (No Sign-Up Required)
- [Free 3D Business Card Studio](${CANONICAL_ORIGIN}/business-card): Design a 3D digital business card with QR code, vCard download, and 300-DPI print PDF/PNG export.
- [Package X-Ray ZIP Scanner](${CANONICAL_ORIGIN}/try/package-xray): Scan any ZIP archive for outbound URLs, obfuscation, system touchpoints, and SHA-256 checksums.
- [GitHub Repo Importer & README Badges](${CANONICAL_ORIGIN}/try/github-import): Preview a Foundry project card and live GitHub README milestone badges from any public repo URL.
- [Free Local Resume Builder](${CANONICAL_ORIGIN}/try/resume): Build and export watermark-free PDF and Word (.docx) resumes locally in your browser.

## Comparisons
- [Foundry vs itch.io](${CANONICAL_ORIGIN}/compare/itch-io): Browser game hosting, multiplayer SDK, Package X-Ray, and transparent fees.
- [Foundry vs Gumroad](${CANONICAL_ORIGIN}/compare/gumroad): Flat 10% free fee (no $0.50 surcharge), 5% Creator Suite and 3% Foundry Complete tiers, and unified Stripe Connect payouts.
- [Foundry vs Linktree for Developers](${CANONICAL_ORIGIN}/compare/linktree-for-developers): Free basic Link-in-Bio, 3D Business Card Studio, earned Proofline, and Creator Suite white-label portfolios.
- [Foundry vs presskit() / press kitty](${CANONICAL_ORIGIN}/compare/dopresskit-press-kitty): Free auto-compiled live project presskits, verified credits, and Markdown fact sheets.
- [Foundry Alloy vs Discord for Game Teams](${CANONICAL_ORIGIN}/compare/discord-for-game-teams): Hubs, Kanban boards, visual Workbench build reviews, Pinned Decisions, and MCP file-scope locks.
- [Foundry UX Testing vs testfi.app & getplaytests.dev](${CANONICAL_ORIGIN}/compare/playtesting-platforms): Free UX testing options and direct Stripe payouts, merit-ranked human testers, inline Glint draft launches, Package X-Ray binary scans, and 1-click Alloy Kanban export.
- [Foundry UX Testing vs PlaytestCloud & UserTesting](${CANONICAL_ORIGIN}/compare/playtestcloud-usertesting): Human UX testing with free tests or $3-$500 direct Stripe payouts, chaptered 30-minute screen+mic recordings, annotated screenshots, screeners, and no annual contract.
${llmsSections()}
## Public Discovery
- [Projects](${CANONICAL_ORIGIN}/projects): Published projects and open roles.
- [UX Testing](${CANONICAL_ORIGIN}/testing): Merit-ranked human UX testing with free and paid options for games and apps.
- [Marketplace](${CANONICAL_ORIGIN}/marketplace): Public product listings, free and paid, inspected with Package X-Ray.
- [Courses](${CANONICAL_ORIGIN}/learning/courses): Self-paced instruction; paid or protected lessons require access.
- [People](${CANONICAL_ORIGIN}/people): Public profiles, earned Proofline, and work evidence.
- [Glint Game Jams](${CANONICAL_ORIGIN}/glint/jams): Free browser-playable game jams on Glint.
- [Foundry Live & Watch](${CANONICAL_ORIGIN}/creator): Creator channels, Code with Me streams, Showdowns, Build Together (In Development), Episodic Series, and Micro-Sprints.
- [Alloy Team Workspace](${CANONICAL_ORIGIN}/alloy/llms.txt): Public Pulse devlogs and Alloy discovery.
- [Glint Browser Arcade](${CANONICAL_ORIGIN}/glint/llms.txt): Instant-play HTML5/WebGL games and Glint SDK docs.
- [XML Sitemap](${CANONICAL_ORIGIN}/sitemap.xml): Eligible canonical public pages.

## Feeds (RSS & JSON Feed)
- [Blog RSS Feed](${CANONICAL_ORIGIN}/blog/rss.xml)
- [Open Roles Feed](${CANONICAL_ORIGIN}/feeds/roles.rss)
- [Project Devlogs Feed](${CANONICAL_ORIGIN}/feeds/devlogs.rss)
- [Marketplace Releases Feed](${CANONICAL_ORIGIN}/feeds/marketplace.rss)
- [Glint Games Feed](${CANONICAL_ORIGIN}/feeds/glint.rss)
- [Courses Feed](${CANONICAL_ORIGIN}/feeds/courses.rss)

## Policies
- [Terms of Service](${CANONICAL_ORIGIN}/terms.md)
- [Privacy Policy](${CANONICAL_ORIGIN}/privacy.md)
- [Community Guidelines](${CANONICAL_ORIGIN}/guidelines.md)
- [Crawler Preferences](${CANONICAL_ORIGIN}/robots.txt)
- [Agent Capabilities](${CANONICAL_ORIGIN}/agents.txt): Public discovery only; no agent action protocol is advertised.
`;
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
  if (path === "/testing") {
    const snapshot = publicSnapshot(path, query);
    const meta = informationMetadata["/testing"];
    return {
      path,
      title: meta.title,
      description: meta.description,
      snapshot,
      html: renderPublic(snapshot, apiBase),
      markdown: `# ${meta.title}\n\n${meta.description}\n`
    };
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
  const [author, index] = await Promise.all([
    api(env, `/blog/authors/${encodeURIComponent(post.authorId)}`).then(readBlogAuthor).catch(() => null),
    contentAsset(env, "/blog/posts.json").then(readBlogIndex).catch(() => null),
  ]);
  const image = absoluteCover(post.cover, CANONICAL_ORIGIN);
  const page: PageContent = {
    path, title: post.title, description: post.description, html: "", ...(image ? { image } : {}),
    facts: { type: "article", name: post.title, description: post.description, ...(image ? { image } : {}), datePublished: post.publishedAt, ...(post.updatedAt ? { dateModified: post.updatedAt } : {}), ...(author ? { author: { name: author.name, url: CANONICAL_ORIGIN + author.path } } : {}), keywords: post.tags },
  };
  page.snapshot = publicSnapshot(path, query, [
    { key: `blog-post:${slug}`, data: post },
    ...(author ? [{ key: `blog-author:${post.authorId}`, data: author }] : []),
    ...(index ? [{ key: "blog-index", data: index }] : []),
  ]);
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
    const sectionsMarkdown = index.sections
      .map(
        section =>
          `## ${section.title}\n\n${section.description}\n\n${sectionArticles(index, section.id)
            .map(
              article =>
                `- [${article.title}](${CANONICAL_ORIGIN}${helpArticlePath(article.section, article.slug)}.md): ${article.description}`
            )
            .join("\n")}`
      )
      .join("\n\n");
    const policiesMarkdown = [
      "## Status, Support, and Policies",
      `- [System Status](https://status.joinfoundry.xyz)`,
      `- Support: [${supportContactEmail}](mailto:${supportContactEmail})`,
      `- Legal & Privacy Requests: [${legalContactEmail}](mailto:${legalContactEmail})`,
      `- [Terms of Service](${CANONICAL_ORIGIN}/terms.md)`,
      `- [Privacy Policy](${CANONICAL_ORIGIN}/privacy.md)`,
      `- [Community Guidelines](${CANONICAL_ORIGIN}/guidelines.md)`
    ].join("\n");
    const markdown = `# ${HELP_TITLE}\n\n${HELP_DESCRIPTION}\n\n${sectionsMarkdown}\n\n${helpFaqMarkdown(supportContactEmail, legalContactEmail)}\n\n${policiesMarkdown}\n`;
    return render(
      {
        path,
        title: HELP_TITLE,
        description: HELP_DESCRIPTION,
        html: "",
        markdown,
        breadcrumbs: [home],
        faq: helpFaqPlainText(supportContactEmail, legalContactEmail)
      },
      []
    );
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
    {
      path,
      title: article.title,
      description: article.description,
      html: "",
      markdown: article.markdown,
      keywords: article.keywords,
      ogType: "article",
      breadcrumbs: [home, sectionCrumb, { name: article.title, path }]
    },
    // The page uses the HTML; the markdown is only for the .md version, so the seed leaves it out.
    [{ key: `help-article:${section.id}/${slug}`, data: { ...article, markdown: "" } }]
  );
}
const WEDGE_PAGES: Record<string, {
  title: string;
  description: string;
  eyebrow: string;
  category: string;
  bullets: string[];
  links: { label: string; href: string }[];
  faq: StructuredFaqItem[];
}> = {
  "/business-card": {
    title: "Free 3D Digital Business Card Studio",
    description: "Design a free 3D digital business card with QR code, vCard contact download, 300-DPI PNG export, and shareable link in 60 seconds. No sign-up required to try.",
    eyebrow: "Free Instant Tool",
    category: "DesignApplication",
    bullets: [
      "Six unbranded embossed, foil, frosted glass, brushed titanium, and carbon starter templates plus a custom studio canvas.",
      "Live-updating preview for your name, role, studio, and website with instant front and back flip.",
      "Export a 300-DPI PNG for free or claim a free Foundry account for a live share link, QR code, and downloadable vCard contact file."
    ],
    links: [
      { label: "Create Free Account", href: "/register" },
      { label: "Foundry vs Linktree for Developers", href: "/compare/linktree-for-developers" },
      { label: "Explore Foundry", href: "/" }
    ],
    faq: [
      { question: "Is the 3D Business Card Studio free to use without signing up?", answer: "Yes. You can design and preview your 3D business card and export a 300-DPI PNG immediately at joinfoundry.xyz/business-card with no account required. Claim a free Foundry account to publish your live QR code link and vCard contact file." },
      { question: "Does the business card include Foundry watermarks?", answer: "No. All six starter templates and the custom canvas creator are completely unbranded and free on every Foundry plan." }
    ]
  },
  "/try/package-xray": {
    title: "Package X-Ray: Free ZIP Security Scanner for Dev Tools & Assets",
    description: "Scan any ZIP archive for Claude Code skills, MCP servers, plugins, or game asset packs without signing in. Inspect source readability, outbound network hosts, sensitive path touchpoints, file tree, and SHA-256 checksums.",
    eyebrow: "Free Security Scanner",
    category: "SecurityApplication",
    bullets: [
      "Static in-memory ZIP inspection with zero file persistence on the server.",
      "Flags obfuscated scripts, outbound URLs, shell execution, and sensitive path access (.env, .ssh, credentials).",
      "Generates a complete file tree and SHA-256 checksum so buyers and teams can verify every package before running it."
    ],
    links: [
      { label: "Browse X-Ray Verified Marketplace", href: "/marketplace" },
      { label: "Package X-Ray Help Guide", href: "/help/foundry/package-xray" },
      { label: "Publish a Tool Free", href: "/register" }
    ],
    faq: [
      { question: "What does Package X-Ray check inside a ZIP file?", answer: "Package X-Ray inspects the file tree, computes a SHA-256 checksum, detects obfuscated or packed scripts, lists outbound network hosts, and highlights system touchpoints like shell commands, filesystem writes, or .env and .ssh access." },
      { question: "Does the free Package X-Ray scanner store my uploaded ZIP?", answer: "No. Public scans at joinfoundry.xyz/try/package-xray run in memory and discard the archive immediately after returning your inspection report." }
    ]
  },
  "/try/github-import": {
    title: "Free GitHub Repo Importer & Dynamic README Badges",
    description: "Paste any public GitHub repository URL to preview a Foundry project page, suggested collaborator roles, and live SVG milestone and recruitment badges for your README. No sign-up required to preview.",
    eyebrow: "Free Instant Tool",
    category: "DeveloperApplication",
    bullets: [
      "Instant project brief preview generated from your public GitHub repository metadata and topics.",
      "Live dynamic SVG badges for your GitHub README showing project milestones and open collaborator roles.",
      "Save and publish free on Foundry to recruit contributors with clear written terms."
    ],
    links: [
      { label: "Browse Recruiting Projects", href: "/projects" },
      { label: "Create Free Account", href: "/register" },
      { label: "How to Start a Collaborative Project", href: "/help/foundry/starting-project" }
    ],
    faq: [
      { question: "Do I need a Foundry account to preview a GitHub repo import?", answer: "No. Paste any public GitHub repository URL at joinfoundry.xyz/try/github-import to preview your generated project card and README badges instantly, then sign up free when you want to claim and publish it." },
      { question: "What do Foundry's GitHub README badges show?", answer: "Dynamic SVG badges reflect your project's live milestone progress and open collaborator roles directly inside your GitHub README." }
    ]
  },
  "/try/resume": {
    title: "Free Developer & Game Dev Resume Builder (PDF & Word)",
    description: "Build a clean, watermark-free developer or game dev resume locally in your browser and export to PDF or Word (.docx) with zero login and zero server uploads.",
    eyebrow: "Free Local Tool",
    category: "BusinessApplication",
    bullets: [
      "100% browser-local editing and export: your resume data stays on your device.",
      "Export ATS-friendly PDF and editable Word (.docx) files with zero watermarks.",
      "Optionally link a free Foundry profile to attach cryptographically signed Contribution Receipts and Proofline milestones."
    ],
    links: [
      { label: "Try Free 3D Business Card", href: "/business-card" },
      { label: "Browse Open Project Roles", href: "/projects" },
      { label: "Create Free Account", href: "/register" }
    ],
    faq: [
      { question: "Is my resume uploaded to Foundry's servers?", answer: "No. The public resume builder at joinfoundry.xyz/try/resume runs completely locally in your browser and exports PDF and Word (.docx) files directly on your device." },
      { question: "Are there watermarks or paywalls on PDF and Word exports?", answer: "No. Both PDF and Word (.docx) exports are completely free and unbranded." }
    ]
  },
  "/mcp": {
    title: "Foundry MCP Server: 13 Zero-Auth Tools & 50+ Free Agent Tools",
    description: "Connect Claude Code, Cursor, Codex, Claude.ai, or ChatGPT to Foundry's remote MCP server. Start instantly with 13 zero-auth tools at /mcp/public or connect via OAuth for 50+ free project, Kanban, Marketplace, and Glint SDK tools.",
    eyebrow: "Remote MCP Quickstart",
    category: "DeveloperApplication",
    bullets: [
      "Zero-auth public endpoint (https://api.joinfoundry.xyz/mcp/public): 13 live tools covering Foundry projects, Marketplace listings, Glint SDK rules, TypeScript APIs, engine guides, and error diagnostics.",
      "Authenticated member endpoint (https://api.joinfoundry.xyz/mcp): 50+ free tools including Hive context, Kanban file-scope locks, Session Capsules, Glint Studio setup, and Marketplace releases.",
      "Granular read/write scopes, daily write caps, full audit logs, and a 1-click emergency agent freeze switch."
    ],
    links: [
      { label: "Full MCP Developer Reference", href: "/help/developers/mcp" },
      { label: "Glint SDK Quickstart", href: "/help/developers/glint-sdk" },
      { label: "Scan an MCP Package with X-Ray", href: "/try/package-xray" }
    ],
    faq: [
      { question: "How do I connect Claude Code to Foundry MCP?", answer: "Run `claude mcp add --transport http foundry https://api.joinfoundry.xyz/mcp/public` for instant zero-auth access to 13 public tools, or use `https://api.joinfoundry.xyz/mcp` with OAuth for 50+ free member tools." },
      { question: "Are Foundry MCP tools free?", answer: "Yes. All 13 tools on /mcp/public and 50+ member tools on /mcp (including Kanban card creation, Agent Context, file-scope locks, Glint Studio, and Marketplace release workflows) are included on Foundry Free. Alloy Suite and Foundry Complete add Studio Memory and release-note drafting." }
    ]
  }
};

const COMPARE_PAGES: Record<string, {
  title: string;
  description: string;
  competitor: string;
  summary: string;
  points: string[];
  ctaLabel: string;
  ctaHref: string;
  faq: StructuredFaqItem[];
}> = {
  "itch-io": {
    title: "Foundry & Glint vs itch.io for Indie Browser Games & Dev Tools",
    description: "Compare Foundry and Glint against itch.io on HTML5/WebGL browser hosting, built-in multiplayer rooms, Package X-Ray security inspection, direct Stripe Connect payouts, and transparent 3% to 10% platform fees.",
    competitor: "itch.io",
    summary: "Foundry pairs Glint (an instant-play HTML5 and WebGL arcade with multiplayer rooms, cloud saves, leaderboards, and Game Jams) with a Package X-Ray inspected Marketplace and Alloy team Hubs under one free account.",
    points: [
      "Browser-first arcade (Glint): built-in multiplayer rooms with text and voice chat, cloud saves, achievements, leaderboards, controller remapping, and automatic 15-minute demos on paid games.",
      "Automated Package X-Ray security scanning and SHA-256 checksums on every Marketplace release and Glint build.",
      "Transparent fees: flat 10% on Free (no $0.50 surcharge), 5% with Creator Suite ($15/mo), and 3% with Foundry Complete ($39/mo), paid directly to your unified Stripe Connect account as seller of record.",
      "Unlimited free and paid listings within your shared storage allowance (5 GB Free, +100 GB with Creator or Alloy Suite, 250 GB Foundry Complete)."
    ],
    ctaLabel: "Explore Glint Browser Games",
    ctaHref: "/glint",
    faq: [
      { question: "Can I publish Godot, Unity WebGL, and Phaser games on Glint?", answer: "Yes. Export a self-contained HTML5/WebGL ZIP from Godot 4.3+, Unity WebGL, Phaser, Three.js, KAPLAY, or vanilla TypeScript using @foundry-ykims/foundry (@foundry-ykims/foundry/glint) and publish free in Glint Studio." },
      { question: "How do fees compare between Foundry and itch.io?", answer: "Foundry charges a flat 10% fee on Free (5% Creator Suite, 3% Foundry Complete) with unified Stripe Connect payouts, Package X-Ray inspection, License Key APIs (Creator Suite+), free Glint Game Jams, and Alloy team Hubs. itch.io lets sellers pick open revenue share without bundled multiplayer SDK hosting or automated security X-Ray reports." }
    ]
  },
  "gumroad": {
    title: "Foundry Marketplace vs Gumroad: Lower Fees & Package X-Ray Security",
    description: "Compare Foundry Marketplace against Gumroad: flat 10% fee on Free with zero $0.50 per-sale surcharge, 5% Creator Suite and 3% Foundry Complete rates, unified Stripe Connect payouts, and Package X-Ray file inspection.",
    competitor: "Gumroad",
    summary: "Foundry Marketplace gives indie software, coding-agent tool, and game asset sellers a flat 10% free tier without Gumroad's $0.50 per-sale surcharge, dropping to 5% (Creator Suite, $15/mo) or 3% (Foundry Complete, $39/mo), with unified Stripe payouts and automated Package X-Ray security reports.",
    points: [
      "No $0.50 per-transaction surcharge: Foundry Free is a flat 10% platform fee (plus standard Stripe processing), compared to Gumroad's 10% + $0.50 on direct sales and 30% on Discover sales.",
      "Scale down to 5% with Creator Suite ($15/mo) or 3% with Foundry Complete ($39/mo) with unlimited paid products within storage.",
      "Unified Stripe Connect payouts where you remain seller of record with zero platform payout holds.",
      "Built-in Package X-Ray scanning, auto-issued License Key API and signed outbound webhooks (Creator Suite / Foundry Complete), and integrated team Hubs in Alloy."
    ],
    ctaLabel: "Try Free Package X-Ray Scanner",
    ctaHref: "/try/package-xray",
    faq: [
      { question: "Does Foundry take 30% on marketplace discovery sales like Gumroad Discover?", answer: "No. Foundry charges the same flat tier fee (10% Free, 5% Creator Suite, or 3% Foundry Complete) whether a buyer arrives via your direct link or Foundry Marketplace search." },
      { question: "Is there a limit on how many paid products I can sell on Foundry Free?", answer: "No. Every Foundry plan, including Free, supports unlimited free and paid products within your shared storage allowance." }
    ]
  },
  "linktree-for-developers": {
    title: "Foundry vs Linktree for Developers & Indie Game Creators",
    description: "Compare Foundry against Linktree for developers: free basic Link-in-Bio, free 3D digital business cards, PDF/Word resume builder, earned Proofline, plus Creator Suite click analytics and white-label portfolios.",
    competitor: "Linktree",
    summary: "Instead of a generic list of outbound links, Foundry gives developers a free unified profile with basic Link-in-Bio, 3D Business Card Studio, local PDF/Word resume exporter, and earned Proofline, with click analytics and custom-domain NDA portfolios in Creator Suite ($15/mo).",
    points: [
      "Free today: basic Link-in-Bio on your unified /people/:handle profile, 3D Digital Business Card Studio (/business-card) with QR sharing and vCard export, earned Proofline, and local PDF/Word resume export.",
      "Creator Suite ($15/mo) adds privacy-safe Link-in-Bio click analytics, custom-domain white-label portfolio with SSL, Hire Me lead capture, and passcode-gated NDA vaults.",
      "Automatically showcases your live Foundry projects, Marketplace storefront, and browser-playable Glint games in one connected profile."
    ],
    ctaLabel: "Try Free 3D Business Card Studio",
    ctaHref: "/business-card",
    faq: [
      { question: "What is free on Foundry vs paid in Creator Suite for developer links?", answer: "Basic Link-in-Bio links, your public Foundry profile, free Proofline, 3D Business Card Studio (/business-card), and local PDF/Word resume builder (/try/resume) are free. Click analytics, custom-domain white-label portfolio hosting, NDA vaults, and Hire Me leads are included in Creator Suite ($15/mo) and Foundry Complete ($39/mo)." },
      { question: "Can people save my contact info from a Foundry Business Card?", answer: "Yes. Every published Foundry Business Card includes a QR code and a one-tap vCard (.vcf) contact download." }
    ]
  },
  "dopresskit-press-kitty": {
    title: "Foundry Live Presskit vs presskit() & press kitty for Indie Games",
    description: "Compare Foundry's free auto-compiled live project presskit against presskit() and press kitty: zero PHP/XML maintenance, verified team credits, Built With asset stack, and Markdown fact sheets.",
    competitor: "presskit() / press kitty",
    summary: "Foundry compiles a free live public presskit page and downloadable Markdown fact sheet directly from your project overview, milestones, devlogs, verified team credits, and Built With stack with zero manual XML or PHP hosting.",
    points: [
      "Always up to date: pulls live facts, release stage, platforms, milestones, recent updates, and verified team credits straight from your Foundry project.",
      "One-click Markdown fact sheet export alongside a clean public URL at /projects/:id/presskit.",
      "Free on every Foundry plan, alongside public project showcases, GitHub imports, and live README SVG badges."
    ],
    ctaLabel: "Preview Your Project from GitHub",
    ctaHref: "/try/github-import",
    faq: [
      { question: "How is Foundry's project presskit different from dopresskit?", answer: "Instead of editing XML files and hosting PHP pages by hand, Foundry automatically compiles your live presskit from your project profile, milestones, devlogs, verified contributor credits, and Marketplace Built With stack." },
      { question: "Which Foundry plan includes live project presskits?", answer: "Live public project presskits (/projects/:id/presskit), public project pages, and GitHub imports are free on every Foundry plan." }
    ]
  },
  "discord-for-game-teams": {
    title: "Foundry Alloy vs Discord for Indie Game & Software Teams",
    description: "Compare Foundry Alloy against Discord for indie dev teams: $0/seat Hubs with Rooms, Kanban task boards, visual Workbench build reviews, Pinned Decisions, and MCP coding-agent locks.",
    competitor: "Discord",
    summary: "Discord is built for general community chat where design decisions and build feedback vanish in scrollback. Alloy is Foundry's $0/seat team workspace with Hubs, Rooms, Kanban boards, visual Workbench build reviews, Pinned Decisions, and MCP coding-agent integration.",
    points: [
      "Included free on every Foundry account at $0 per collaborator seat: Hubs with Rooms, Threads, Kanban task boards, Workbench visual reviews, and 10 MB attachments.",
      "Pin feedback directly onto exact spots in images, spritesheets, audio waveforms, 3D models, code diffs, and playable browser builds.",
      "Keep key decisions and handoffs pinned so teammates and coding agents connected via Foundry MCP never lose context.",
      "Live Suite ($15/mo) adds Scheduled Pulse Posts, and Alloy Suite ($15/mo) or Foundry Complete ($39/mo) adds Client & Publisher Review Portals."
    ],
    ctaLabel: "Connect Your Coding Agent via MCP",
    ctaHref: "/mcp",
    faq: [
      { question: "Is Alloy free for indie game and software teams?", answer: "Yes. Full Alloy workspace access including Hubs, Rooms, Threads, Kanban boards, Workbench build reviews, Direct Messages, Pulse, and 10 MB attachments is free at $0 per collaborator seat." },
      { question: "Can AI coding agents read Alloy Hubs and Kanban boards?", answer: "Yes. Connect Claude Code, Cursor, or Codex to Foundry MCP (/mcp) to read Agent Context, create Kanban cards, claim file-scope locks, and post handoffs automatically." }
    ]
  },
  "playtesting-platforms": {
    title: "Foundry UX Testing vs testfi.app and getplaytests.dev for Indie Games & Apps",
    description: "Compare Foundry UX Testing against testfi.app and getplaytests.dev: free tests or direct Stripe payouts, Glint draft builds with verified playtime, Package X-Ray APK/ZIP scans, and 1-click Alloy Kanban export.",
    competitor: "testfi.app / getplaytests.dev",
    summary: "Foundry UX Testing lets creators run free tests or direct human bounties ($3 to $500 per tester), backed by a 3-tier merit ladder, inline Glint draft playtests, Package X-Ray inspection for APKs and ZIPs, and 1-click Alloy Kanban bug export.",
    points: [
      "Direct Stripe payouts on paid bounties (standard Stripe card processing applies); free tests require zero payout setup.",
      "3-tier Bayesian merit ladder (Probation, Trusted, Verified) with mandatory Proof-of-Work checks and duplicate-report similarity filtering.",
      "Inline claim-scoped Glint draft launches with server-verified active playtime and automatic crash capture.",
      "Package X-Ray static inspection on uploaded APK and ZIP builds plus 1-click bug export to Alloy Hub Kanban boards."
    ],
    ctaLabel: "Open UX Testing",
    ctaHref: "/testing",
    faq: [
      { question: "How do paid playtest payouts work?", answer: "Creators pay approved testers directly via Stripe Hosted Checkout when unlocking each report." },
      { question: "What build types does Foundry UX Testing support?", answer: "Foundry UX Testing supports unpublished draft or published Glint HTML5/WebGL builds, web app URLs, TestFlight links, and Package X-Ray inspected Android APKs and Desktop ZIP archives." }
    ]
  },
  "playtestcloud-usertesting": {
    title: "Foundry UX Testing vs PlaytestCloud & UserTesting for Indie Creators",
    description: "Compare Foundry UX Testing against PlaytestCloud and UserTesting: free tests or $3-$500 direct Stripe payouts, chaptered 30-minute screen+mic recordings, annotated screenshots, and zero annual contracts.",
    competitor: "PlaytestCloud / UserTesting",
    summary: "PlaytestCloud and UserTesting center on managed panels sold via annual contracts or token subscriptions. Foundry UX Testing is built right into Foundry's creator platform: run free tests anytime or pay Trusted testers directly ($3 to $500 per report) via Stripe only when unlocking each report.",
    points: [
      "Direct payouts and no annual contract: post free tests anytime, or pay Trusted testers directly ($3 to $500/report) via Stripe Hosted Checkout when you unlock each report.",
      "Built-in browser full-session screen+mic recording (up to 30 minutes / 150 MB, auto-chaptered per task, 30-day retention), silent-mic checks, floating pop-out checklist, and in-browser screenshot annotator.",
      "Up to 5 custom screener questions, enforced Desktop/Mobile/Either checks on Web URLs, per-slot private build credentials or keys, saved tester bench, and Package X-Ray static inspection on APKs and ZIPs.",
      "3-tier Bayesian merit ladder (Probation, Trusted, Verified; paid tests require Trusted), randomized ~50% preview before payment, One-Strike ban for non-paying creators, and 1-click bug export to $0/seat Alloy Hub Kanban boards."
    ],
    ctaLabel: "Browse Open Tests",
    ctaHref: "/testing",
    faq: [
      { question: "Does Foundry UX Testing require an annual contract or minimum spend?", answer: "No. Free tests cost nothing and require zero Stripe setup. Paid tests need no upfront deposit: you only pay a tester directly via Stripe Checkout ($3 to $500) when you unlock their report." },
      { question: "Does Foundry record full playtest sessions like PlaytestCloud and UserTesting?", answer: "Yes. Testers can record full screen+mic sessions up to 30 minutes (150 MB) right in the browser with automatic task chapters, silent-mic detection, a floating pop-out checklist, and an in-browser screenshot annotator (arrows, boxes, highlighter, blur)." },
      { question: "How does Foundry keep tester quality high without a paid agency panel?", answer: "Paid tests require Trusted rank on Foundry's 3-tier Bayesian merit ladder (earned on free tests first). Every submission enforces creator-set character floors, duration gates, screener answers, prompt-echo checks, and duplicate screenshot detection, and creators inspect a randomized 50% preview before paying." }
    ]
  }
};

function wedgePageContent(path: string): PageContent | undefined {
  const wedge = WEDGE_PAGES[path];
  if (wedge) {
    const bulletHtml = `<ul>${wedge.bullets.map(item => `<li>${escape(item)}</li>`).join("")}</ul>`;
    const faqHtml = `<section><h2>Frequently Asked Questions</h2>${wedge.faq.map(item => `<h3>${escape(item.question)}</h3><p>${escape(item.answer)}</p>`).join("")}</section>`;
    const linksHtml = `<p>${wedge.links.map(link => `<a class="text-link" href="${escape(link.href)}">${escape(link.label)}</a>`).join(" · ")}</p>`;
    const markdown = [
      `# ${wedge.title}`,
      "",
      wedge.description,
      "",
      "## Key Capabilities",
      ...wedge.bullets.map(item => `- ${item}`),
      "",
      "## Frequently Asked Questions",
      ...wedge.faq.flatMap(item => [`### ${item.question}`, "", item.answer, ""]),
    ].join("\n");
    return {
      path,
      title: wedge.title,
      description: wedge.description,
      html: `<section class="container narrow section content-stack"><p class="eyebrow">${escape(wedge.eyebrow)}</p><h1>${escape(wedge.title)}</h1><p>${escape(wedge.description)}</p>${bulletHtml}${faqHtml}${linksHtml}</section>`,
      markdown,
      breadcrumbs: [{ name: wedge.title, path }],
      webApp: {
        name: wedge.title,
        description: wedge.description,
        applicationCategory: wedge.category,
        featureList: wedge.bullets,
        price: "0.00"
      },
      faq: wedge.faq
    };
  }
  const compareMatch = /^\/compare\/([a-z0-9-]+)$/.exec(path);
  const compare = compareMatch ? COMPARE_PAGES[compareMatch[1]] : undefined;
  if (compare) {
    const pointsHtml = `<ul>${compare.points.map(item => `<li>${escape(item)}</li>`).join("")}</ul>`;
    const faqHtml = `<section><h2>Frequently Asked Questions</h2>${compare.faq.map(item => `<h3>${escape(item.question)}</h3><p>${escape(item.answer)}</p>`).join("")}</section>`;
    const markdown = [
      `# ${compare.title}`,
      "",
      compare.summary,
      "",
      "## Key Differences",
      ...compare.points.map(item => `- ${item}`),
      "",
      "## Frequently Asked Questions",
      ...compare.faq.flatMap(item => [`### ${item.question}`, "", item.answer, ""]),
    ].join("\n");
    return {
      path,
      title: compare.title,
      description: compare.description,
      html: `<section class="container narrow section content-stack"><p class="eyebrow">Foundry vs ${escape(compare.competitor)}</p><h1>${escape(compare.title)}</h1><p>${escape(compare.summary)}</p>${pointsHtml}${faqHtml}<p><a class="button" href="${escape(compare.ctaHref)}">${escape(compare.ctaLabel)}</a> · <a class="text-link" href="/pricing">View Full Pricing</a></p></section>`,
      markdown,
      breadcrumbs: [{ name: "Pricing", path: "/pricing" }, { name: compare.title, path }],
      faq: compare.faq
    };
  }
  return undefined;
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
  if (path === "/pricing") {
    const [value, glintPass] = await Promise.all([api(env, "/discovery/pricing"), glintPassPrices(env)]);
    const pricing = isObject(value) && value.pricing;
    if (!isObject(pricing) || ["freeIntroductions", "plusIntroductions", "plusMonthly", "plusAnnual"].some(key => !Number.isSafeInteger(pricing[key]) || Number(pricing[key]) < 0)) throw new DiscoveryFailure(503);
    const page: PageContent = { path, title: "Plans & Pricing", description: "Three transparent plans (Free $0, Pro $19/mo, Studio $39/mo), free Glint game hosting, Creator Channel video storage, $0 collaborator seats, free playtesting options, and stackable +250 GB R2 storage.", html: "", plans: readMembershipPlans(pricing), glintPass };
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
  const wedge = wedgePageContent(path);
  if (wedge) return wedge;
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
        let image = typeof proj.cover === "string" && proj.cover ? href(proj.cover) : undefined;
        if (!image && typeof proj.coverMediaId === "string" && proj.coverMediaId) {
          try {
            const projMeta = await api(env, `/discovery/page?${new URLSearchParams({ path: `/projects/${presskitMatch[1]}` })}`, 2000);
            if (isObject(projMeta) && typeof projMeta.image === "string") image = href(projMeta.image);
          } catch {
            /* Fall back to default social card if project cover lookup fails. */
          }
        }
        const title = `${name} Presskit`;
        const description = (tagline || overview.slice(0, 220) || `Official project presskit, fact sheet, verified team credits, and public work samples for ${name} on Foundry.`);
        return {
          path,
          title,
          description,
          ...(image ? { image } : {}),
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
  const cardMatch = /^\/card\/([a-zA-Z0-9_-]{4,80})$/.exec(path);
  if (cardMatch) {
    try {
      const value = await api(env, `/public/cards/${encodeURIComponent(cardMatch[1])}`, 2500);
      if (isObject(value) && typeof value.name === "string" && value.name.trim()) {
        const ownerName = value.name.trim().slice(0, 80);
        const ownerTitle = typeof value.title === "string" ? value.title.trim().slice(0, 80) : "";
        const ownerCompany = typeof value.company === "string" ? value.company.trim().slice(0, 80) : "";
        const rolePart = ownerTitle && ownerCompany ? `${ownerTitle} at ${ownerCompany}` : ownerTitle || (ownerCompany ? `at ${ownerCompany}` : "");
        const title = `${ownerName} · Digital Business Card`;
        const description = rolePart
          ? `${ownerName}, ${rolePart}. View digital business card, links, and save contact details on Foundry.`
          : `${ownerName}'s digital business card on Foundry. View links and save contact details.`;
        return {
          path,
          title,
          description,
          html: "",
          shellOnly: true,
        };
      }
    } catch {
      /* Graceful fallback keeps private cards usable even if the preview read fails. */
    }
    return {
      path,
      title: "Digital Business Card",
      description: "View contact details, portfolio links, and save contact card on Foundry.",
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
  const livePlay = await livePlayPageContent(env, path);
  if (livePlay) return livePlay;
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
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept || !/text\/markdown/i.test(accept)) return false;
  let mdQ = -1;
  let htmlQ = -1;
  for (const part of accept.split(",")) {
    const [rawType, ...params] = part.trim().split(";");
    const type = rawType?.trim().toLowerCase();
    if (type !== "text/markdown" && type !== "text/html") continue;
    let q = 1;
    for (const param of params) {
      const match = /^q=([0-9.]+)$/i.exec(param.trim());
      if (match) {
        const parsed = Number(match[1]);
        if (Number.isFinite(parsed)) q = parsed;
      }
    }
    if (type === "text/markdown") mdQ = Math.max(mdQ, q);
    else htmlQ = Math.max(htmlQ, q);
  }
  return mdQ > 0 && mdQ >= htmlQ;
}
export async function discoveryResource(request: Request, env: Env): Promise<Response | undefined> {
  env = { ...env, publicRequest: request };
  const url = new URL(request.url), path = url.pathname, production = url.hostname === "joinfoundry.xyz";
  if (!["GET", "HEAD"].includes(request.method)) return;
  try {
    let response: Response | undefined;
    if (path === "/robots.txt") response = textResponse(robots(production), "text/plain");
    else if (path === "/llms.txt") response = textResponse(llms(), "text/plain");
    else if (path === "/llms-full.txt" && env.ASSETS) {
      const asset = await env.ASSETS.fetch(new Request(new URL("/llms-full.txt", url.origin), { method: "GET" }));
      if (asset.ok && !asset.headers.get("Content-Type")?.includes("text/html")) {
        response = textResponse(await asset.text(), "text/plain");
      }
    }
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
    } else if (path.endsWith(".md") || prefersMarkdown(request.headers.get("Accept"))) {
      const negotiated = !path.endsWith(".md");
      const source = negotiated ? path : path.slice(0, -3);
      const helpSource = source === "/help" || /^\/help\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(source);
      const blogSource = BLOG_PATH.test(source);
      const entitySource = publicDynamicPath(source) || /^\/portfolio\/[a-zA-Z0-9_-]+$/.test(source);
      if ((!STATIC_PATHS.includes(source) && !ADDITIONAL_PUBLIC_PATHS.includes(source) && !helpSource && !blogSource && !entitySource) || source === "/") return;
      const page = await content(env, source, url.searchParams.get("version"), url.search.slice(1));
      if (page?.redirect) return publicRedirectResponse(page.redirect, request.url);
      if (!page?.markdown) {
        if (negotiated) return;
        throw new DiscoveryFailure(404);
      }
      response = textResponse(page.markdown, "text/markdown", 200, policies[source] || negotiated ? "no-store" : "public, max-age=300");
      response.headers.set(
        "Link",
        `<${CANONICAL_ORIGIN}${source}>; rel="canonical", <${CANONICAL_ORIGIN}${source}.md>; rel="alternate"; type="text/markdown", <${CANONICAL_ORIGIN}/llms.txt>; rel="describedby"`
      );
      if (negotiated) {
        response.headers.set("Vary", "Accept");
        response.headers.set("X-Foundry-Representation", "markdown");
      } else {
        response.headers.set("X-Robots-Tag", "noindex");
      }
    } else if (path.endsWith(".json") && !path.startsWith("/blog/") && !path.startsWith("/help/")) {
      const source = path.slice(0, -5);
      if (!publicDynamicPath(source) && !STATIC_PATHS.includes(source) && !ADDITIONAL_PUBLIC_PATHS.includes(source)) return;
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
const LIVE_PLAY_INDEX_META: Record<string, { title: string; description: string }> = {
  "/creator": {
    title: "Watch",
    description: "Watch indie game livestreams, devlogs, showdowns, and creator channels on Foundry.",
  },
  "/watch": {
    title: "Watch",
    description: "Watch indie game livestreams, devlogs, showdowns, and creator channels on Foundry.",
  },
  "/live": {
    title: "Code with Me",
    description: "Watch indie developers build games live and vote on what gets coded next.",
  },
  "/showdowns": {
    title: "Showdowns",
    description: "Timed multi-builder live game dev showdowns with audience twists and live voting.",
  },
  "/build-together": {
    title: "Build Together",
    description: "Collaborative live game rooms where viewers shape playable builds turn by turn.",
  },
  "/series": {
    title: "Weekly Episodes",
    description: "Episodic browser games and serialized creator releases with carry-over saves.",
  },
  "/sprints": {
    title: "Micro-Sprints",
    description: "Short creator build sprints with daily logs, backer votes, and finished deliverables.",
  },
};

async function livePlayPageContent(env: Env, path: string): Promise<PageContent | undefined> {
  const indexMeta = LIVE_PLAY_INDEX_META[path];
  if (indexMeta) {
    return {
      path,
      title: indexMeta.title,
      description: indexMeta.description,
      html: "",
      shellOnly: true,
    };
  }
  const watchMatch = /^\/watch\/([a-zA-Z0-9_-]{3,80})$/.exec(path);
  if (watchMatch) {
    try {
      const value = await api(env, `/video/videos/${encodeURIComponent(watchMatch[1])}`, 1800);
      if (isObject(value) && isObject(value.video) && typeof value.video.title === "string") {
        const title = value.video.title.trim() || "Watch Video";
        const desc =
          (typeof value.video.description === "string" && value.video.description.trim().slice(0, 220)) ||
          `Watch ${title} on Foundry.`;
        const image = typeof value.video.thumbnailUrl === "string" ? href(value.video.thumbnailUrl) : undefined;
        return { path, title, description: desc, ...(image ? { image } : {}), html: "", shellOnly: true };
      }
    } catch {
      /* Fall back cleanly to SPA shell so unlisted/private videos or slow lookups never 404. */
    }
    return { path, title: "Watch Video", description: "Watch creator videos and stream replays on Foundry.", html: "", shellOnly: true };
  }
  const channelMatch = /^\/channel\/([a-zA-Z0-9_.-]{1,80})$/.exec(path);
  if (channelMatch) {
    const handle = channelMatch[1];
    try {
      const value = await api(env, `/video/channels/${encodeURIComponent(handle)}`, 1800);
      if (isObject(value) && isObject(value.channel) && typeof value.channel.title === "string") {
        const title = value.channel.title.trim() || `@${handle}`;
        const desc =
          (typeof value.channel.description === "string" && value.channel.description.trim().slice(0, 220)) ||
          `Videos, livestreams, and games from ${title} on Foundry.`;
        const image = typeof value.channel.avatar === "string" ? href(value.channel.avatar) : undefined;
        return { path, title, description: desc, ...(image ? { image } : {}), html: "", shellOnly: true };
      }
    } catch {
      /* Fall back cleanly to SPA shell. */
    }
    return { path, title: `@${handle} · Channel`, description: `Creator channel for @${handle} on Foundry.`, html: "", shellOnly: true };
  }
  const slugMatch = /^\/(live|showdowns|build-together|series|sprints)\/([a-zA-Z0-9_-]{1,100})$/.exec(path);
  if (slugMatch) {
    const [, kind, slug] = slugMatch;
    const apiSegment = kind === "live" ? "streams" : kind;
    const fallbackTitles: Record<string, string> = {
      live: "Code with Me",
      showdowns: "Live Build Showdown",
      "build-together": "Build Together",
      series: "Episodic Series",
      sprints: "Micro-Sprint",
    };
    const fallbackTitle = fallbackTitles[kind] || "Live";
    try {
      const value = await api(env, `/creator-platform/${apiSegment}/${encodeURIComponent(slug)}`, 1800);
      if (isObject(value)) {
        const entity =
          (isObject(value.stream) && value.stream) ||
          (isObject(value.showdown) && value.showdown) ||
          (isObject(value.room) && value.room) ||
          (isObject(value.series) && value.series) ||
          (isObject(value.sprint) && value.sprint);
        if (entity) {
          const rawTitle =
            (typeof entity.title === "string" && entity.title.trim()) ||
            (typeof entity.theme === "string" && entity.theme.trim()) ||
            fallbackTitle;
          const rawDesc =
            (typeof entity.description === "string" && entity.description.trim()) ||
            (typeof entity.tagline === "string" && entity.tagline.trim()) ||
            (typeof entity.subtitle === "string" && entity.subtitle.trim()) ||
            LIVE_PLAY_INDEX_META[`/${kind}`]?.description ||
            "Live on Foundry.";
          return { path, title: rawTitle, description: rawDesc.slice(0, 220), html: "", shellOnly: true };
        }
      }
    } catch {
      /* Fall back cleanly to SPA shell. */
    }
    return {
      path,
      title: fallbackTitle,
      description: LIVE_PLAY_INDEX_META[`/${kind}`]?.description || "Live on Foundry.",
      html: "",
      shellOnly: true,
    };
  }
  return undefined;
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
  const knownApplication =
    privatePath(url.pathname) ||
    /^\/community(\/|$)/.test(url.pathname) ||
    [
      "/discover",
      "/compare",
      "/learning",
      "/news",
      "/creator",
      "/watch",
      "/live",
      "/showdowns",
      "/build-together",
      "/series",
      "/sprints",
      "/jams",
      "/marketplace/sell",
      "/marketplace/seller-agreement",
      "/testing/new",
      "/testing/me",
    ].includes(url.pathname) ||
    /^\/(?:watch|channel|live|showdowns|build-together|series|sprints|jams)\/[a-zA-Z0-9_.-]+$/.test(url.pathname) ||
    /^\/playtest\/(?:[a-zA-Z0-9_-]+|compare\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+)$/.test(url.pathname) ||
    /^\/testing\/[a-zA-Z0-9_-]+$/.test(url.pathname) ||
    /^\/testing\/(?:manage|claims)\/[a-zA-Z0-9_-]+$/.test(url.pathname) ||
    /^\/projects\/[^/]+\/roles\/[^/]+$/.test(url.pathname) ||
    /^\/receipts\/[^/]+$/.test(url.pathname) ||
    /^\/learning\/submissions\/[^/]+$/.test(url.pathname) ||
    /^\/glint(?:\/|$)/.test(url.pathname);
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
export const publicCanonical = (url: URL, page: PageContent | undefined) => {
  if (page?.canonicalUrl) return page.canonicalUrl;
  const resolvedPath = canonicalPathFor(page?.path || url.pathname, url.search);
  if (resolvedPath === "/jams" || /^\/jams\/[^/]+$/.test(resolvedPath)) return `${CANONICAL_ORIGIN}/glint${resolvedPath}`;
  return CANONICAL_ORIGIN + resolvedPath;
};

function imageMimeType(imageUrl: string): string {
  const pathname = new URL(imageUrl, CANONICAL_ORIGIN).pathname.toLowerCase();
  if (pathname.endsWith(".webp")) return "image/webp";
  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
  if (pathname.endsWith(".gif")) return "image/gif";
  return "image/png";
}

function feedAlternateLinks(pathname: string): string {
  const links: string[] = [];
  const addPair = (topic: "roles" | "devlogs" | "marketplace" | "glint" | "courses", label: string) => {
    links.push(`<link rel="alternate" type="application/rss+xml" title="${escape(label)} (RSS)" href="${CANONICAL_ORIGIN}/feeds/${topic}.rss">`);
    links.push(`<link rel="alternate" type="application/feed+json" title="${escape(label)} (JSON Feed)" href="${CANONICAL_ORIGIN}/feeds/${topic}.json">`);
  };
  if (BLOG_PATH.test(pathname) || pathname === "/") {
    links.push(`<link rel="alternate" type="application/rss+xml" title="Foundry Blog" href="${CANONICAL_ORIGIN}${BLOG_FEED_PATH}">`);
  }
  if (pathname === "/") {
    addPair("roles", "Foundry Open Roles");
    addPair("devlogs", "Foundry Project Devlogs");
    addPair("marketplace", "Foundry Marketplace");
    addPair("glint", "Glint Browser Games");
    addPair("courses", "Foundry Courses");
  } else if (pathname === "/projects" || pathname.startsWith("/projects/")) {
    addPair("roles", "Foundry Open Roles");
    addPair("devlogs", "Foundry Project Devlogs");
  } else if (pathname === "/marketplace" || pathname.startsWith("/marketplace/") || pathname.startsWith("/stores/")) {
    addPair("marketplace", "Foundry Marketplace");
  } else if (pathname === "/learning/courses" || pathname.startsWith("/learning/courses/")) {
    addPair("courses", "Foundry Courses");
  }
  return links.join("");
}
/** Only a listing page that loaded carries its page number; an error page is titled by what it is. */
export const publicTitle = (url: URL, page: PageContent, status: number) =>
  brandedTitle(page.title + (status === 200 ? paginationSuffix(url.pathname, url.search) : ""));
/** Structured data only describes indexable, non-demo pages. */
export const publicStructuredData = (url: URL, page: PageContent | undefined, robots: RobotsDirective) =>
  page && indexes(robots) ? pageStructuredData(url.pathname, page) : undefined;
export async function discoveryDocument(request: Request, env: Env, response: Response): Promise<Response> {
  const url = new URL(request.url);
  if (!["GET", "HEAD"].includes(request.method) || !response.headers.get("Content-Type")?.includes("text/html")) return response;
  // Returning signed-in members loading `/` go straight into Discover; serve the app shell
  // without flashing the anonymous cold marketing homepage HTML ahead of session bootstrap.
  const memberHomeShell =
    url.pathname === "/" &&
    url.searchParams.get("preview") !== "landing" &&
    hasMemberHintCookie(request.headers.get("Cookie"));
  const resolved = memberHomeShell
    ? {
        page: {
          path: "/",
          title: informationMetadata["/"].title,
          description: informationMetadata["/"].description,
          html: "",
          shellOnly: true,
        },
        status: 200,
      }
    : await resolvePublicPage(request, env);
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
  const isArticleOg = Boolean(article) || page?.ogType === "article";
  const articleTags = article ? `<meta property="article:published_time" content="${escape(article.datePublished)}">${article.dateModified ? `<meta property="article:modified_time" content="${escape(article.dateModified)}">` : ""}${article.keywords.map(tag => `<meta property="article:tag" content="${escape(tag)}">`).join("")}` : "";
  // Advertise blog and topic RSS + JSON Feeds for readers and browsers on key discovery pages.
  const feed = feedAlternateLinks(url.pathname);
  const ogImage = page?.image || SOCIAL_IMAGE;
  const ogImageType = imageMimeType(ogImage);
  const tags = `<meta name="robots" content="${robotsDirective}"><link rel="canonical" href="${escape(canonical)}">${page ? `<meta name="description" data-foundry-path="${escape(page.path)}" data-foundry-public="${status === 200 && publicIndexCandidate(url.pathname)}" data-foundry-robots="${robotsDirective}" content="${escape(page.description)}"><meta property="og:site_name" content="Foundry"><meta property="og:title" content="${shareTitle}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:type" content="${isArticleOg ? "article" : "website"}">${articleTags}<meta property="og:image" content="${escape(ogImage)}"><meta property="og:image:type" content="${ogImageType}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escape(page.title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${escape(ogImage)}"><meta name="twitter:image:alt" content="${escape(page.title)}"><meta name="twitter:title" content="${shareTitle}"><meta name="twitter:description" content="${escape(page.description)}">` : ""}${feed}<link rel="describedby" href="/llms.txt">${page?.markdown ? `<link rel="alternate" type="text/markdown" href="${escape(page.path)}.md">` : ""}`;
  const rewritten = new HTMLRewriter()
    .on("title", { element: element => { if (page) { element.setInnerContent(publicTitle(url, page, status)); element.setAttribute("data-foundry-path", url.pathname); } } })
    .on('link[data-foundry-serif-font]', { element: element => { if (!page || url.pathname === "/" || DIRECTORY_PATHS.includes(url.pathname) || /^\/alloy(?:\/|$)/.test(url.pathname)) element.remove(); } })
    .on('meta[name="robots"], link[rel="canonical"], meta[name="description"], meta[property^="og:"], meta[property^="article:"], meta[name^="twitter:"], link[rel="describedby"], link[rel="alternate"][type="text/markdown"], link[rel="alternate"][type="application/rss+xml"], link[rel="alternate"][type="application/feed+json"], #foundry-structured-data', { element: element => { element.remove(); } })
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
