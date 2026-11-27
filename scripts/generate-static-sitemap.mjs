// This build artifact is supplied to the separately run sitemap publisher.
// It never collects application data or executes during an HTTP request.
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { CANONICAL_ORIGIN, STATIC_PATHS, DIRECTORY_PATHS, ADDITIONAL_PUBLIC_PATHS, POLICY_PATHS, publicIndexCandidate } from "../src/domain/public-routes.ts";
import policies from "../src/content/policies.json" with { type: "json" };
import { editorialGuide } from "../src/content/editorial-guides.ts";
// Published blog posts, built first by scripts/build-blog.mjs (drafts are never in it).
let blog;
try { blog = JSON.parse(await readFile(new URL("../public/blog/posts.json", import.meta.url), "utf8")); }
catch (error) { throw new Error(error.code === "ENOENT" ? "Build the blog first: node scripts/build-blog.mjs" : "public/blog/posts.json is unreadable"); }
// Help Center pages, built first by scripts/build-help.mjs.
let help;
try { help = JSON.parse(await readFile(new URL("../public/help/index.json", import.meta.url), "utf8")); }
catch (error) { throw new Error(error.code === "ENOENT" ? "Build the Help Center first: node scripts/build-help.mjs" : "public/help/index.json is unreadable"); }
const helpPaths = ["/help", ...help.sections.map(section => "/help/" + section.id), ...help.articles.map(article => "/help/" + article.section + "/" + article.slug)];
const blogDates = new Map(blog.posts.map(post => ["/blog/" + post.slug, post.updatedAt || post.publishedAt]));
const newestPost = blog.posts.reduce((max, post) => ((post.updatedAt || post.publishedAt) > max ? post.updatedAt || post.publishedAt : max), "");
const escape = value => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const paths = [...STATIC_PATHS, ...DIRECTORY_PATHS, ...ADDITIONAL_PUBLIC_PATHS, "/blog", ...blogDates.keys(), ...helpPaths];
if (paths.length > 50000 || new Set(paths).size !== paths.length || paths.some(path => !publicIndexCandidate(path) || new URL(path, CANONICAL_ORIGIN).pathname !== path || /[?#]/.test(path))) throw new Error("Invalid public sitemap route inventory");
// Real modification times only: a guide's own date, a policy's effective date, otherwise the
// commit this build was made from. Never the time the build happens to run.
const stamp = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined;
let commitDate;
try { commitDate = stamp(execFileSync("git", ["log", "-1", "--format=%cI"], { encoding: "utf8" }).trim()); } catch { commitDate = undefined; }
const policyDates = Object.fromEntries(policies.map(policy => [policy.kind, stamp(policy.effectiveAt)]));
const lastmod = path => {
  const guide = editorialGuide(path);
  if (path === "/blog") return stamp(newestPost) || commitDate;
  if (blogDates.has(path)) return stamp(blogDates.get(path));
  return stamp(guide?.updatedAt || guide?.publishedAt) || policyDates[POLICY_PATHS[path]] || commitDate;
};
const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${escape(CANONICAL_ORIGIN + path)}</loc>${lastmod(path) ? `<lastmod>${escape(lastmod(path))}</lastmod>` : ""}</url>`).join("")}</urlset>`;
const output = new URL("../public/sitemaps/", import.meta.url);
await mkdir(output, { recursive: true });
const final = new URL("pages.xml", output);
let previous;
try { previous = await readFile(final, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
if (previous !== xml) {
  const temporary = new URL(`pages.${process.pid}.tmp`, output);
  try { await writeFile(temporary, xml, "utf8"); await rename(temporary, final); }
  finally { await rm(temporary, { force: true }); }
}
// The producer reads this build-produced artifact directly, rather
// than its own current snapshot alias at /sitemaps/pages.xml.
const sourceArtifact = new URL("../public/sitemap-pages.xml", import.meta.url);
let sourcePrevious;
try { sourcePrevious = await readFile(sourceArtifact, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
if (sourcePrevious !== xml) {
  const temporary = new URL(`../public/sitemap-pages.${process.pid}.tmp`, import.meta.url);
  try { await writeFile(temporary, xml, "utf8"); await rename(temporary, sourceArtifact); }
  finally { await rm(temporary, { force: true }); }
}
