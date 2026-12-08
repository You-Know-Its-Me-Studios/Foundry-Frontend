/** The Foundry blog: posts written as content/blog/<slug>.md, built by scripts/build-blog.mjs into
 * public/blog (posts.json, data/<slug>.json and rss.xml). The edge renders /blog and /blog/<slug>
 * from those files, and the browser reads the same files when it navigates. */
export const BLOG_TITLE = "Blog";
/** Search results, link previews and the RSS feed need a description; the page itself shows none. */
export const BLOG_DESCRIPTION =
  "Practical guides for indie game developers and software builders: AI coding agents, MCP workflows, local LLMs, consistent game assets, and shipping with Foundry, Alloy, and Glint.";
export const BLOG_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** /blog, or /blog/<slug>. */
export const BLOG_PATH = /^\/blog(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/;
export const blogPostPath = (slug: string) => `/blog/${slug}`;

/** Names spelt their own way inside a tag; every other word is lowercase. */
const TAG_WORDS: Record<string, string> = {
  ai: "AI",
  api: "API",
  apis: "APIs",
  cli: "CLI",
  gpu: "GPU",
  llm: "LLM",
  llms: "LLMs",
  mcp: "MCP",
  mcps: "MCPs",
  ui: "UI",
  ux: "UX",
  vram: "VRAM",
  "2d": "2D",
  "3d": "3D",
  claude: "Claude",
  godot: "Godot",
  unity: "Unity",
  unreal: "Unreal",
  blender: "Blender",
  github: "GitHub",
  stable: "Stable",
  diffusion: "Diffusion"
};
/** Proper names whose every word is capitalised. */
const TAG_NAMES: Record<string, string> = {
  "claude-code": "Claude Code",
  "stable-diffusion": "Stable Diffusion"
};
/** A tag's slug as people read it, in sentence case: "ai-agents" is "AI agents", "claude-code" is
 * "Claude Code". The slug stays the address (/blog?tag=ai-agents). */
export function blogTagLabel(tag: string): string {
  if (TAG_NAMES[tag]) return TAG_NAMES[tag];
  const words = tag.split("-").filter(Boolean).map(word => TAG_WORDS[word] ?? word);
  if (!words.length) return tag;
  words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
  return words.join(" ");
}
export const BLOG_FEED_PATH = "/blog/rss.xml";

export interface BlogPostSummary {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  /** A site path (/media/...) or an https address. */
  cover?: string;
  /** How the post names its author: a Foundry profile handle. */
  author: string;
  /** The author's Foundry profile id, which is what approves and identifies them. */
  authorId: string;
  readingMinutes: number;
}
export interface BlogIndex {
  version: 1;
  /** Approved authors' profile ids (content/blog/authors.json). */
  authors: string[];
  /** Newest first. Drafts are never included. */
  posts: BlogPostSummary[];
}
export interface BlogHeading {
  id: string;
  text: string;
  depth: number;
}
export interface BlogPost extends BlogPostSummary {
  /** Rendered, highlighted and sanitized when the site was built. */
  html: string;
  headings: BlogHeading[];
}
/** An approved author's public Foundry profile. */
export interface BlogAuthor {
  id: string;
  name: string;
  path: string;
  avatar?: string;
  avatarMediaId?: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= max;

function readSummary(value: unknown): BlogPostSummary {
  if (
    !isObject(value) ||
    typeof value.slug !== "string" ||
    !BLOG_SLUG.test(value.slug) ||
    !text(value.title, 200) ||
    !text(value.description, 400) ||
    !isDate(value.publishedAt) ||
    (value.updatedAt !== undefined && !isDate(value.updatedAt)) ||
    !Array.isArray(value.tags) ||
    value.tags.length > 12 ||
    value.tags.some(tag => typeof tag !== "string" || !BLOG_SLUG.test(tag)) ||
    (value.cover !== undefined && (typeof value.cover !== "string" || !/^(?:\/(?!\/)|https:\/\/)/.test(value.cover))) ||
    typeof value.author !== "string" ||
    typeof value.authorId !== "string" ||
    !Number.isSafeInteger(value.readingMinutes) ||
    Number(value.readingMinutes) < 1
  )
    throw new Error("Invalid blog post");
  return {
    slug: value.slug,
    title: value.title,
    description: value.description,
    publishedAt: value.publishedAt,
    ...(value.updatedAt ? { updatedAt: String(value.updatedAt) } : {}),
    tags: value.tags as string[],
    ...(value.cover ? { cover: String(value.cover) } : {}),
    author: value.author,
    authorId: value.authorId,
    readingMinutes: Number(value.readingMinutes)
  };
}
export function readBlogIndex(value: unknown): BlogIndex {
  if (
    !isObject(value) ||
    value.version !== 1 ||
    !Array.isArray(value.authors) ||
    value.authors.some(author => typeof author !== "string") ||
    !Array.isArray(value.posts) ||
    value.posts.length > 5000
  )
    throw new Error("Invalid blog index");
  return { version: 1, authors: value.authors as string[], posts: value.posts.map(readSummary) };
}
export function readBlogPost(value: unknown, slug: string): BlogPost {
  const summary = readSummary(value);
  const record = value as Record<string, unknown>;
  if (
    summary.slug !== slug ||
    typeof record.html !== "string" ||
    record.html.length > 2_000_000 ||
    !Array.isArray(record.headings) ||
    record.headings.some(
      heading => !isObject(heading) || typeof heading.id !== "string" || typeof heading.text !== "string" || !Number.isSafeInteger(heading.depth)
    )
  )
    throw new Error("Invalid blog post");
  return { ...summary, html: record.html, headings: record.headings as BlogHeading[] };
}
export function readBlogAuthor(value: unknown): BlogAuthor | null {
  if (!isObject(value) || typeof value.id !== "string" || typeof value.name !== "string" || typeof value.path !== "string" || !value.path.startsWith("/people/"))
    return null;
  return {
    id: value.id,
    name: value.name,
    path: value.path,
    ...(typeof value.avatar === "string" ? { avatar: value.avatar } : {}),
    ...(typeof value.avatarMediaId === "string" ? { avatarMediaId: value.avatarMediaId } : {})
  };
}

/** "Nov 27, 2026". */
export const blogDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** A cover as an absolute address, for share cards and structured data. */
export const absoluteCover = (cover: string | undefined, origin: string) =>
  cover ? (cover.startsWith("/") ? origin + cover : cover) : undefined;
