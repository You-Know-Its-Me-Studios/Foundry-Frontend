import { LISTING_PATHS } from "../content/listing-metadata.ts";

export type ListingQuery =
  | { kind: "bare" }
  | { kind: "page"; page: number }
  | { kind: "first-page" }
  | { kind: "filtered" };

export const isListingPath = (path: string) => LISTING_PATHS.includes(path);

/** A listing URL is either the bare path, a plain ?page=N, or a filtered view. */
export function listingQuery(search: string): ListingQuery {
  const params = new URLSearchParams(search);
  const keys = [...params.keys()];
  if (!keys.length) return { kind: "bare" };
  const raw = params.get("page") || "";
  if (keys.length === 1 && keys[0] === "page" && /^[1-9]\d{0,5}$/.test(raw))
    return raw === "1" ? { kind: "first-page" } : { kind: "page", page: Number(raw) };
  return { kind: "filtered" };
}

export function paginationSuffix(path: string, search: string) {
  if (!isListingPath(path)) return "";
  const query = listingQuery(search);
  return query.kind === "page" ? ` – Page ${query.page}` : "";
}

/** The canonical path for a public URL: listings keep a plain ?page=N, everything else drops its query. */
export function canonicalPathFor(path: string, search: string) {
  const query = isListingPath(path) ? listingQuery(search) : undefined;
  return query?.kind === "page" ? `${path}?page=${query.page}` : path;
}

export type RobotsDirective = "index, follow" | "noindex, follow" | "noindex, nofollow";

/**
 * One answer for every presentation of a page. `eligible` means the page is a
 * public, successfully loaded page on the production host. Demo records and
 * filtered listings stay crawlable for their links but are never indexed.
 */
export function robotsFor(input: { path: string; search: string; eligible: boolean; demo?: boolean }): RobotsDirective {
  if (!input.eligible) return "noindex, nofollow";
  if (input.demo) return "noindex, follow";
  if (isListingPath(input.path)) {
    const query = listingQuery(input.search);
    return query.kind === "bare" || query.kind === "page" ? "index, follow" : "noindex, follow";
  }
  return input.search ? "noindex, nofollow" : "index, follow";
}
export const indexes = (directive: RobotsDirective) => directive === "index, follow";
