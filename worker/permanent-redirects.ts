import { RESOURCE_TYPES } from "../src/domain/learning";
import { GLINT_ORIGIN, servesGlintUnderPath } from "../src/domain/origins";
import { isListingPath, listingQuery } from "../src/domain/seo";
import { HELP_ARTICLE_MOVES, HELP_MOVES, HELP_SECTION_MOVES } from "../src/domain/help";

/** Fixed public URL moves, answered before any page is loaded. Returns the destination path/query (or absolute URL for Glint host moves). */
export function publicPermanentRedirect(url: URL): string | undefined {
  const glintJams = (slug = "") => {
    const suffix = slug ? `/${encodeURIComponent(slug)}` : "";
    return servesGlintUnderPath(url.hostname)
      ? `/glint/jams${suffix}${url.search}`
      : `${GLINT_ORIGIN}/jams${suffix}${url.search}`;
  };
  if (
    url.pathname === "/glint/studio/playtests" ||
    url.pathname.startsWith("/glint/studio/playtests/")
  ) {
    return `/testing${url.search}`;
  }
  if (
    url.pathname === "/glint/library" &&
    (url.searchParams.get("tab") === "playtests" || url.searchParams.get("view") === "playtests")
  ) {
    return "/workspace/testing";
  }
  if (url.pathname === "/jams") return glintJams();
  const jamSlug = /^\/jams\/([a-zA-Z0-9_-]{1,80})$/.exec(url.pathname);
  if (jamSlug) return glintJams(jamSlug[1]);
  if (url.pathname === "/learning/sprints" || url.pathname.startsWith("/learning/sprints/")) {
    return glintJams();
  }
  if (url.pathname === "/learning") {
    const resources = RESOURCE_TYPES.some(({ value }) => value === url.searchParams.get("kind"));
    return `${resources ? "/marketplace" : "/learning/courses"}${url.search}`;
  }
  if (url.pathname === "/learning/resources") {
    return `/marketplace${url.search}`;
  }
  if (
    url.pathname === "/learning/sessions" ||
    url.pathname.startsWith("/learning/sessions/") ||
    url.pathname === "/learning/challenges" ||
    url.pathname.startsWith("/learning/challenges/") ||
    url.pathname.startsWith("/learning/solutions/") ||
    url.pathname === "/learning/tools"
  ) {
    return `/learning/courses${url.search}`;
  }
  if (url.pathname === "/news") {
    return `/blog${url.search}`;
  }
  if (url.pathname === "/workspace/shortlists" || url.pathname === "/workspace/compare") {
    return `/workspace/saved${url.search}`;
  }
  if (url.pathname === "/workspace/proposals") {
    return `/workspace/publishing${url.search}`;
  }
  if (url.pathname === "/try/business-card" || url.pathname === "/try/business-card.md") {
    return `${url.pathname.endsWith(".md") ? "/business-card.md" : "/business-card"}${url.search}`;
  }
  if (url.pathname === "/workspace/business-card") {
    return `/business-card${url.search}`;
  }
  // Moved guides and documentation now live in the Help Center (both HTML and .md agent views).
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
