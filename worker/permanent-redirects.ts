import { RESOURCE_TYPES } from "../src/domain/learning";
import { isListingPath, listingQuery } from "../src/domain/seo";

/** Fixed public URL moves, answered before any page is loaded. Returns the destination path and query. */
export function publicPermanentRedirect(url: URL): string | undefined {
  if (url.pathname === "/learning") {
    const resources = RESOURCE_TYPES.some(({ value }) => value === url.searchParams.get("kind"));
    return `${resources ? "/learning/resources" : "/learning/courses"}${url.search}`;
  }
  // ?page=1 is the bare listing.
  if (isListingPath(url.pathname) && listingQuery(url.search).kind === "first-page") return url.pathname;
  return undefined;
}
