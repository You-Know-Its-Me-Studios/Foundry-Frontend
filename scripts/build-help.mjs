// Builds the Help Center from content/help when the site is built (never in the browser).
// content/help/sections.json orders the sections, groups and articles; each article is
// content/help/<section>/<slug>.md, rendered by markdown-content.mjs. Every listed article must
// exist, every article must be listed, and every /help link must reach a real article (and heading).
// It writes public/help/index.json (navigation), public/help/search.json (headings, error codes and
// keywords for search) and public/help/data/<section>/<slug>.json (each article's HTML and markdown).
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { ContentError, SLUG, checkImage, exists, frontmatter, renderMarkdown } from "./markdown-content.mjs";

const ROOT = new URL("../", import.meta.url);
const SOURCE = new URL("content/help/", ROOT);
const PUBLIC = new URL("public/", ROOT);
const OUTPUT = new URL("public/help/", ROOT);
const ORIGIN = "https://joinfoundry.xyz";
const FIELDS = new Set(["title", "description", "keywords"]);
// Ids the Help page itself uses; an article heading with the same id is renamed.
const PAGE_IDS = ["help-search", "help-nav", "on-this-page"];

const fail = (file, message) => {
  throw new ContentError(`content/help/${file}: ${message}`);
};

function readSections(value) {
  const file = "sections.json";
  if (!value || !Array.isArray(value.sections) || !value.sections.length) fail(file, "needs a sections list.");
  const ids = new Set();
  return value.sections.map(section => {
    if (!section || typeof section.id !== "string" || !SLUG.test(section.id) || ids.has(section.id)) fail(file, `every section needs a unique id made of lowercase letters, numbers and hyphens (got "${section?.id}").`);
    ids.add(section.id);
    if (typeof section.title !== "string" || !section.title.trim() || typeof section.description !== "string" || !section.description.trim()) fail(file, `section "${section.id}" needs a title and a description.`);
    if (!Array.isArray(section.groups) || !section.groups.length) fail(file, `section "${section.id}" needs groups.`);
    const slugs = new Set();
    const groups = section.groups.map(group => {
      if (!group || typeof group.title !== "string" || !group.title.trim() || !Array.isArray(group.articles) || !group.articles.length) fail(file, `every group in "${section.id}" needs a title and articles.`);
      for (const slug of group.articles) {
        if (typeof slug !== "string" || !SLUG.test(slug) || slugs.has(slug)) fail(file, `"${section.id}" lists "${slug}" more than once, or it isn't a valid slug.`);
        slugs.add(slug);
      }
      return { title: group.title.trim(), articles: [...group.articles] };
    });
    return { id: section.id, title: section.title.trim(), description: section.description.trim(), groups };
  });
}

function validate(data, body, file) {
  const { title, description } = data;
  if (typeof title !== "string" || !title.trim() || title.length > 120) fail(file, "title is required (up to 120 characters).");
  if (typeof description !== "string" || !description.trim() || description.length > 300 || /\n/.test(description))
    fail(file, "description is required: one line, up to 300 characters.");
  const keywords = data.keywords === undefined ? [] : data.keywords;
  if (!Array.isArray(keywords) || keywords.length > 30 || keywords.some(keyword => typeof keyword !== "string" || !keyword.trim() || keyword.length > 40))
    fail(file, "keywords must be a list of up to 30 short words or phrases.");
  if (!body.trim()) fail(file, "has no content after the frontmatter.");
  return { title: title.trim(), description: description.trim(), keywords: [...new Set(keywords.map(keyword => keyword.trim()))] };
}

/** The article as markdown for agents: its title and description, with explicit {#id} markers removed and site links made absolute. */
const agentMarkdown = (title, description, body) =>
  `# ${title}\n\n${description}\n\n${body
    .trim()
    .replace(/^(#{1,6}[^\n]*?)\s*\{#[a-z0-9-]+\}[ \t]*$/gm, "$1")
    .replace(/\]\(\/(?!\/)/g, `](${ORIGIN}/`)}\n`;

async function build() {
  const sections = readSections(JSON.parse(await readFile(new URL("sections.json", SOURCE), "utf8")));
  const articles = [];
  for (const section of sections) {
    const folder = new URL(`${section.id}/`, SOURCE);
    if (!(await exists(folder))) fail(`${section.id}/`, "is listed in sections.json but has no folder.");
    const listed = section.groups.flatMap(group => group.articles.map(slug => ({ slug, group: group.title })));
    const files = (await readdir(folder)).filter(file => file.endsWith(".md") && !file.startsWith("_"));
    for (const file of files) if (!listed.some(entry => `${entry.slug}.md` === file)) fail(`${section.id}/${file}`, `isn't listed in sections.json under "${section.id}".`);
    for (const { slug, group } of listed) {
      const file = `${section.id}/${slug}.md`;
      if (!files.includes(`${slug}.md`)) fail(file, "is listed in sections.json but the file doesn't exist.");
      const { data, body } = frontmatter(await readFile(new URL(`${slug}.md`, folder), "utf8"), FIELDS, message => fail(file, message));
      const meta = validate(data, body, file);
      const rendered = await renderMarkdown(body, {
        fail: message => fail(file, message),
        checkImageSource: src => checkImage(src, "The image", PUBLIC, message => fail(file, message)),
        reservedIds: PAGE_IDS,
      });
      articles.push({ section: section.id, slug, group, ...meta, file, ...rendered, markdown: agentMarkdown(meta.title, meta.description, body) });
    }
  }

  // Every /help link must reach a section or an article, and a #heading on it must exist.
  const byPath = new Map(articles.map(article => [`/help/${article.section}/${article.slug}`, article]));
  for (const article of articles) {
    for (const href of article.links) {
      const own = href.startsWith("#");
      if (!own && !/^\/help(?:[/#?]|$)/.test(href)) continue;
      const [path, hash] = own ? [`/help/${article.section}/${article.slug}`, href.slice(1)] : href.split("#");
      const bare = path.split("?")[0].replace(/\/$/, "") || "/help";
      if (bare === "/help" || sections.some(section => bare === `/help/${section.id}`)) continue;
      const target = byPath.get(bare);
      if (!target) fail(article.file, `the link ${href} doesn't go to a Help article.`);
      if (hash && !target.headings.some(heading => heading.id === hash) && !target.codes.some(code => code.id === hash) && !target.html.includes(`id="${hash}"`))
        fail(article.file, `the link ${href} points at #${hash}, which isn't a heading in ${target.file}.`);
    }
  }

  await rm(OUTPUT, { recursive: true, force: true });
  for (const section of sections) await mkdir(new URL(`data/${section.id}/`, OUTPUT), { recursive: true });
  const index = {
    version: 1,
    sections,
    articles: articles.map(({ section, slug, title, description, group, readingMinutes }) => ({ section, slug, title, description, group, readingMinutes })),
  };
  const search = {
    version: 1,
    entries: articles.map(({ section, slug, keywords, headings, codes }) => ({ section, slug, keywords, headings: headings.map(({ id, text }) => ({ id, text })), codes })),
  };
  await writeFile(new URL("index.json", OUTPUT), JSON.stringify(index) + "\n");
  await writeFile(new URL("search.json", OUTPUT), JSON.stringify(search) + "\n");
  for (const article of articles) {
    const { section, slug, title, description, group, keywords, html, headings, readingMinutes, markdown } = article;
    await writeFile(new URL(`data/${section}/${slug}.json`, OUTPUT), JSON.stringify({ version: 1, section, slug, title, description, group, keywords, readingMinutes, html, headings, markdown }) + "\n");
  }
  console.log(`Help: ${articles.length} article${articles.length === 1 ? "" : "s"} in ${sections.length} sections.`);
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
