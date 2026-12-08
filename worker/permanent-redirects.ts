import { RESOURCE_TYPES } from "../src/domain/learning";
import { isListingPath, listingQuery } from "../src/domain/seo";
import { HELP_ARTICLE_MOVES, HELP_MOVES, HELP_SECTION_MOVES } from "../src/domain/help";

/** Fixed public URL moves, answered before any page is loaded. Returns the destination path and query. */
export function publicPermanentRedirect(url: URL): string | undefined {
  if (url.pathname === "/learning") {
    const resources = RESOURCE_TYPES.some(({ value }) => value === url.searchParams.get("kind"));
    return `${resources ? "/learning/resources" : "/learning/courses"}${url.search}`;
  }
  if (url.pathname === "/try/business-card" || url.pathname === "/try/business-card.md") {
    return `${url.pathname.endsWith(".md") ? "/business-card.md" : "/business-card"}${url.search}`;
  }
  if (url.pathname === "/workspace/business-card") {
    return `/business-card${url.search}`;
  }
  // How It Works, Security & Trust and AI Agents & MCP now live in the Help Center.
  // Their markdown versions for agents (/security.md) move with them.
  const markdown = url.pathname.endsWith(".md");
  const moved = HELP_MOVES[markdown ? url.pathname.slice(0, -3) : url.pathname];
  if (moved) return moved + (markdown ? ".md" : "") + url.search;
  const section = /^\/help\/([a-z0-9-]+)(\/[a-z0-9-]+)?$/.exec(markdown ? url.pathname.slice(0, -3) : url.pathname);
  const renamed = section && Object.hasOwn(HELP_SECTION_MOVES, section[1]) ? HELP_SECTION_MOVES[section[1]] : undefined;
  // An article in a renamed section may also have moved; answer with its final address in one hop.
  const article = section?.[2] ? `${renamed || section[1]}${section[2]}` : undefined;
  if (article && Object.hasOwn(HELP_ARTICLE_MOVES, article)) return `/help/${HELP_ARTICLE_MOVES[article]}${markdown ? ".md" : ""}${url.search}`;
  if (renamed) return `/help/${renamed}${section![2] || ""}${markdown ? ".md" : ""}${url.search}`;
  // ?page=1 is the bare listing.
  if (isListingPath(url.pathname) && listingQuery(url.search).kind === "first-page") return url.pathname;
  return undefined;
}
