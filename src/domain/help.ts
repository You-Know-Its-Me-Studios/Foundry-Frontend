/** The Help Center: articles written as content/help/<section>/<slug>.md, built by
 * scripts/build-help.mjs into public/help (index.json, search.json, data/<section>/<slug>.json).
 * The edge renders /help, /help/<section> and /help/<section>/<slug> from those files, and the
 * browser reads the same files when it navigates. */
export const HELP_TITLE = "Help Center";
export const HELP_DESCRIPTION = "Guides and developer docs for Foundry, Alloy and Glint: accounts, projects, the Marketplace, Glint Studio, Foundry MCP and the Glint SDK.";
export const HELP_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** /help, /help/<section> or /help/<section>/<slug>. */
export const HELP_PATH = /^\/help(?:\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?)?$/;
export const helpSectionPath = (section: string) => `/help/${section}`;
export const helpArticlePath = (section: string, slug: string) => `/help/${section}/${slug}`;
export const STATUS_URL = "https://status.joinfoundry.xyz";

/** Pages that moved into the Help Center. Their old addresses redirect here. */
export const HELP_MOVES: Record<string, string> = {
  "/how-it-works": "/help/foundry/how-it-works",
  "/security": "/help/foundry/security-and-trust",
  "/developers/mcp": "/help/developers/mcp",
  "/learning/screening-game": "/help/foundry/screening-game",
  "/learning/joining-project": "/help/foundry/joining-project",
  "/learning/starting-project": "/help/foundry/starting-project",
  "/learning/indie-game-revenue-sharing": "/help/foundry/indie-game-revenue-sharing",
  "/learning/vetting-ai-development-collaborators": "/help/foundry/vetting-ai-development-collaborators",
  "/learning/remote-development-feedback": "/help/foundry/remote-development-feedback",
  "/learning/hive-coding": "/help/foundry/hive-coding"
};
/** Help sections that were renamed. The old section address, its articles and their markdown
 * versions redirect to the same place in the new section. */
export const HELP_SECTION_MOVES: Record<string, string> = {};
/** Help articles that were renamed, as "<section>/<slug>". The old address and its markdown
 * version redirect to the new article. */
export const HELP_ARTICLE_MOVES: Record<string, string> = {
  "foundry/sessions-and-challenges": "foundry/courses"
};

export interface HelpGroup {
  title: string;
  articles: string[];
}
export interface HelpSection {
  id: string;
  title: string;
  description: string;
  groups: HelpGroup[];
}
export interface HelpArticleSummary {
  section: string;
  slug: string;
  title: string;
  description: string;
  group: string;
  readingMinutes: number;
}
export interface HelpIndex {
  version: 1;
  sections: HelpSection[];
  articles: HelpArticleSummary[];
}
export interface HelpHeading {
  id: string;
  text: string;
  depth: number;
}
export interface HelpArticle extends HelpArticleSummary {
  /** Rendered, highlighted and sanitized when the site was built. */
  html: string;
  headings: HelpHeading[];
  /** Search and structured-data keywords from frontmatter. */
  keywords?: string[];
  /** The article as markdown, for agents (served at <path>.md). */
  markdown: string;
}
export interface HelpSearchEntry {
  section: string;
  slug: string;
  keywords: string[];
  headings: { id: string; text: string }[];
  codes: { code: string; id: string; summary: string }[];
}
export interface HelpSearchData {
  version: 1;
  entries: HelpSearchEntry[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= max;
const slug = (value: unknown): value is string => typeof value === "string" && HELP_SLUG.test(value);

function readSummary(value: unknown): HelpArticleSummary {
  if (
    !isObject(value) ||
    !slug(value.section) ||
    !slug(value.slug) ||
    !text(value.title, 120) ||
    !text(value.description, 300) ||
    !text(value.group, 120) ||
    !Number.isSafeInteger(value.readingMinutes) ||
    Number(value.readingMinutes) < 1
  )
    throw new Error("Invalid help article");
  return {
    section: value.section,
    slug: value.slug,
    title: value.title,
    description: value.description,
    group: value.group,
    readingMinutes: Number(value.readingMinutes)
  };
}
function readSection(value: unknown): HelpSection {
  if (
    !isObject(value) ||
    !slug(value.id) ||
    !text(value.title, 120) ||
    !text(value.description, 300) ||
    !Array.isArray(value.groups) ||
    value.groups.some(
      group => !isObject(group) || !text(group.title, 120) || !Array.isArray(group.articles) || group.articles.some(article => !slug(article))
    )
  )
    throw new Error("Invalid help section");
  return {
    id: value.id,
    title: value.title,
    description: value.description,
    groups: (value.groups as Record<string, unknown>[]).map(group => ({ title: String(group.title), articles: group.articles as string[] }))
  };
}
export function readHelpIndex(value: unknown): HelpIndex {
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.sections) || !Array.isArray(value.articles) || value.articles.length > 2000)
    throw new Error("Invalid help index");
  return { version: 1, sections: value.sections.map(readSection), articles: value.articles.map(readSummary) };
}
export function readHelpArticle(value: unknown, section: string, articleSlug: string): HelpArticle {
  const summary = readSummary(value);
  const record = value as Record<string, unknown>;
  if (
    summary.section !== section ||
    summary.slug !== articleSlug ||
    typeof record.html !== "string" ||
    record.html.length > 2_000_000 ||
    typeof record.markdown !== "string" ||
    !Array.isArray(record.headings) ||
    record.headings.some(
      heading => !isObject(heading) || typeof heading.id !== "string" || typeof heading.text !== "string" || !Number.isSafeInteger(heading.depth)
    )
  )
    throw new Error("Invalid help article");
  const keywords =
    Array.isArray(record.keywords) && record.keywords.every(item => typeof item === "string")
      ? (record.keywords as string[])
      : undefined;
  return { ...summary, html: record.html, headings: record.headings as HelpHeading[], ...(keywords?.length ? { keywords } : {}), markdown: record.markdown };
}
export function readHelpSearch(value: unknown): HelpSearchData {
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.entries)) throw new Error("Invalid help search");
  const entries = value.entries.map(entry => {
    if (
      !isObject(entry) ||
      !slug(entry.section) ||
      !slug(entry.slug) ||
      !Array.isArray(entry.keywords) ||
      !Array.isArray(entry.headings) ||
      !Array.isArray(entry.codes) ||
      entry.keywords.some(keyword => typeof keyword !== "string") ||
      entry.headings.some(heading => !isObject(heading) || typeof heading.id !== "string" || typeof heading.text !== "string") ||
      entry.codes.some(code => !isObject(code) || typeof code.code !== "string" || typeof code.id !== "string" || typeof code.summary !== "string")
    )
      throw new Error("Invalid help search");
    return entry as unknown as HelpSearchEntry;
  });
  return { version: 1, entries };
}

/** A section page's heading and title: "Foundry Help", "Glint Help", "Developer Docs". */
export const helpSectionHeading = (section: Pick<HelpSection, "id" | "title">) =>
  section.id === "developers" ? "Developer Docs" : `${section.title} Help`;

/** The section's articles in sidebar order. */
export function sectionArticles(index: HelpIndex, sectionId: string): HelpArticleSummary[] {
  const section = index.sections.find(entry => entry.id === sectionId);
  if (!section) return [];
  const bySlug = new Map(index.articles.filter(article => article.section === sectionId).map(article => [article.slug, article]));
  return section.groups.flatMap(group => group.articles.map(articleSlug => bySlug.get(articleSlug)).filter((article): article is HelpArticleSummary => !!article));
}

export type HelpResult = {
  kind: "article" | "heading" | "code";
  path: string;
  title: string;
  /** Where the result lives: "Foundry · Marketplace" or the article's title. */
  context: string;
  detail?: string;
  score: number;
};

/** Finds articles, headings and error codes matching every word of the query, best first. */
export function searchHelp(index: HelpIndex, search: HelpSearchData | undefined, query: string, limit = 20): HelpResult[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const phrase = words.join(" ");
  const sectionTitle = new Map(index.sections.map(section => [section.id, section.title]));
  const extra = new Map((search?.entries || []).map(entry => [`${entry.section}/${entry.slug}`, entry]));
  const matches = (haystack: string) => words.every(word => haystack.includes(word));
  const results: HelpResult[] = [];
  for (const article of index.articles) {
    const path = helpArticlePath(article.section, article.slug);
    const entry = extra.get(`${article.section}/${article.slug}`);
    const title = article.title.toLowerCase();
    const haystack = [title, article.description, article.group, sectionTitle.get(article.section) || "", ...(entry?.keywords || [])].join(" ").toLowerCase();
    if (matches(haystack))
      results.push({
        kind: "article",
        path,
        title: article.title,
        context: `${sectionTitle.get(article.section)} · ${article.group}`,
        detail: article.description,
        score: (title === phrase ? 100 : title.startsWith(phrase) ? 80 : title.includes(phrase) ? 60 : matches(title) ? 45 : 20)
      });
    for (const heading of entry?.headings || []) {
      const label = heading.text.toLowerCase();
      if (matches(`${label} ${title}`) && words.some(word => label.includes(word)))
        results.push({
          kind: "heading",
          path: `${path}#${heading.id}`,
          title: heading.text,
          context: article.title,
          score: label === phrase ? 70 : label.startsWith(phrase) ? 55 : label.includes(phrase) ? 40 : 25
        });
    }
    for (const code of entry?.codes || []) {
      const name = code.code.toLowerCase();
      if (matches(`${name} ${code.summary.toLowerCase()}`))
        results.push({
          kind: "code",
          path: `${path}#${code.id}`,
          title: code.code,
          context: article.title,
          detail: code.summary,
          score: name === phrase ? 120 : name.startsWith(phrase) ? 90 : 30
        });
    }
  }
  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
