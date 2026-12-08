// Builds public/llms-full.txt when the site is built: the full text of every Help Center article
// (from scripts/build-help.mjs's output, so run that first) and every public guide, plus the
// owner-approved sections in src/content/llms-sections.ts. The worker serves it as a static file at
// https://joinfoundry.xyz/llms-full.txt; llms.txt links to it.
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { CANONICAL_ORIGIN } from "../src/domain/public-routes.ts";
import { EDITORIAL_PATHS } from "../src/domain/editorial-paths.ts";
import { editorialGuide, editorialGuideMarkdown } from "../src/content/editorial-guides.ts";
import { paths as startingGuides, startingGuideMarkdown } from "../src/content/learning-start.ts";
import { llmsSections } from "../src/content/llms-sections.ts";

const PUBLIC = new URL("../public/", import.meta.url);
const read = async path => {
  try {
    return JSON.parse(await readFile(new URL(path, PUBLIC), "utf8"));
  } catch (error) {
    throw new Error(error.code === "ENOENT" ? `public/${path} is missing. Build the Help Center first: node scripts/build-help.mjs` : `public/${path} is unreadable`);
  }
};

const help = await read("help/index.json");
const blog = await read("blog/posts.json").catch(() => ({ posts: [] }));
const documents = [];
for (const section of help.sections)
  for (const group of section.groups)
    for (const slug of group.articles) {
      const article = await read(`help/data/${section.id}/${slug}.json`);
      if (typeof article.markdown !== "string" || !article.markdown.trim()) throw new Error(`public/help/data/${section.id}/${slug}.json has no markdown`);
      documents.push({ path: `/help/${section.id}/${slug}`, markdown: article.markdown });
    }
for (const path of EDITORIAL_PATHS) documents.push({ path, markdown: editorialGuideMarkdown(editorialGuide(path)) });
for (const [key, guide] of Object.entries(startingGuides)) documents.push({ path: `/learning/start/${key}`, markdown: startingGuideMarkdown(guide) });

const blogList = Array.isArray(blog.posts) && blog.posts.length
  ? `\n## Foundry Blog\n\n${blog.posts.map(post => `- [${post.title}](${CANONICAL_ORIGIN}/blog/${post.slug}) (${post.publishedAt.slice(0, 10)}): ${post.description}`).join("\n")}\n`
  : "";

const text = `# Foundry Help Center and Guides

> The full text of every public Help Center article and public guide on Foundry, Alloy and Glint, plus summaries of published Foundry Blog posts. The index of Foundry's public pages is ${CANONICAL_ORIGIN}/llms.txt.
${llmsSections()}${blogList}
${documents.map(({ path, markdown }) => `---\n\nSource: ${CANONICAL_ORIGIN}${path}\n\n${markdown.trim()}\n`).join("\n")}`;

const final = new URL("llms-full.txt", PUBLIC), temporary = new URL(`llms-full.${process.pid}.tmp`, PUBLIC);
try {
  await writeFile(temporary, text, "utf8");
  await rename(temporary, final);
} finally {
  await rm(temporary, { force: true });
}
console.log(`llms-full.txt: ${documents.length} documents.`);
