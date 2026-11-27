import { RESOURCE_TYPES } from "../src/domain/learning";
import { isListingPath, listingQuery } from "../src/domain/seo";
import { HELP_MOVES } from "../src/domain/help";

/** Fixed public URL moves, answered before any page is loaded. Returns the destination path and query. */
export function publicPermanentRedirect(url: URL): string | undefined {
  if (url.pathname === "/learning") {
    const resources = RESOURCE_TYPES.some(({ value }) => value === url.searchParams.get("kind"));
    return `${resources ? "/learning/resources" : "/learning/courses"}${url.search}`;
  }
  // How It Works, Security & Trust and AI Agents & MCP now live in the Help Center.
  // Their markdown versions for agents (/security.md) move with them.
  const markdown = url.pathname.endsWith(".md");
  const moved = HELP_MOVES[markdown ? url.pathname.slice(0, -3) : url.pathname];
  if (moved) return moved + (markdown ? ".md" : "") + url.search;
  // ?page=1 is the bare listing.
  if (isListingPath(url.pathname) && listingQuery(url.search).kind === "first-page") return url.pathname;
  return undefined;
}
