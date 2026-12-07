import type { PageResourceCache, ResourceOptions } from "./resources";
import type { FoundryServices } from "../services/contracts";
import type { MarketCategory, MarketSearch } from "../domain/marketplace";
import type { CourseData } from "../domain/courses";
import type { Page, Profile, Project } from "../domain/models";
import type { OpennessKind, Proficiency, ProjectCategory } from "../domain/labels";
import { marketplaceServices as market } from "../services/marketplace";
import { courseServices } from "../services/courses";
import { newsService } from "../services/news";
import { newsQuery } from "../domain/news";
import { courseVersion } from "../courses/coursePaths";

/** The cache key and loader of a page that reads through `useExpansion`. Each page and link
 * warming (`warmRouteData`) build them here, so a warmed entry is the one the page reads. */
export type PageResource<T> = { key: string; load: () => Promise<T>; options?: ResourceOptions };

export const DIRECTORY_PAGE_SIZE = 15;

export function marketSearchFilters(params: URLSearchParams): MarketSearch {
  const get = (key: string) => params.get(key)?.split(",").filter(Boolean) || [];
  return {
    q: params.get("q") || undefined,
    categories: get("categories") as MarketCategory[],
    pricing: get("pricing") as MarketSearch["pricing"],
    minimumPrice: params.get("min") ? Math.round(Number(params.get("min")) * 100) : undefined,
    maximumPrice: params.get("max") ? Math.round(Number(params.get("max")) * 100) : undefined,
    platforms: get("platforms"),
    releases: get("releases") as MarketSearch["releases"],
    minimumRating: [1, 2, 3, 4, 5].find(stars => String(stars) === params.get("rating")),
    agents: get("agents") as MarketSearch["agents"],
    windows: get("windows") as MarketSearch["windows"],
    aiFilter: (["no-ai", "no-shipped-generated", "includes-ai", "ai-disclosed"].find(v => v === params.get("aiFilter")) as MarketSearch["aiFilter"]) || undefined,
    xrayClean: params.get("xrayClean") === "1" ? true : undefined,
    hideSpotlights: params.get("hideSpotlights") === "1" ? true : undefined,
    sort: (params.get("sort") || "recent") as MarketSearch["sort"],
    page: Number(params.get("page") || 1),
    pageSize: DIRECTORY_PAGE_SIZE
  };
}
export const marketSearchResource = (params: URLSearchParams, profileId: string | undefined) => ({
  key: `market-search:${profileId ? profileId + ":" : ""}${params}`,
  load: () => market.search(marketSearchFilters(params)),
  options: { searchOnly: true }
});
export const marketProductResource = (id: string, profileId: string | undefined, preview: boolean, collection: string | undefined, page: number) => ({
  key: `market-product:${id}:${profileId}:${preview}:${collection}:${page}`,
  load: () => market.product(id, preview, { collection, page, pageSize: 20 })
});

/** Projects and People search. `key` is the page's search parameters. */
export const catalogResource = (people: boolean, key: string, services: FoundryServices): PageResource<Page<Project | Profile>> => ({
  key: `catalog:${people}:${key}`,
  load: async () => {
    const filters = Object.fromEntries(new URLSearchParams(key));
    const query = {
      ...filters,
      disciplines: (filters.disciplines || filters.discipline)?.split(",").filter(Boolean),
      commitments: filters.commitments?.split(",").filter(Boolean),
      recruitments: filters.recruitments?.split(",").filter(Boolean),
      stages: filters.stages?.split(",").filter(Boolean),
      categories: filters.categories?.split(",").filter(Boolean) as ProjectCategory[] | undefined,
      openness: filters.openness?.split(",").filter(Boolean) as OpennessKind[] | undefined,
      proficiency: filters.proficiency as Proficiency | undefined,
      page: Math.max(1, Number(filters.page) || 1),
      pageSize: DIRECTORY_PAGE_SIZE
    };
    return people ? services.catalog.people(query) : services.catalog.projects(query);
  },
  options: { searchOnly: true }
});

export function courseListQuery(params: URLSearchParams) {
  const difficulty = (
    ["beginner", "intermediate", "advanced"].includes(params.get("difficulty") || "") ? params.get("difficulty") : undefined
  ) as CourseData["difficulty"];
  return { page: Math.max(1, Number(params.get("page")) || 1), q: params.get("q")?.trim() || "", difficulty };
}
export const courseListResource = (mine: boolean, { page, q, difficulty }: ReturnType<typeof courseListQuery>) => ({
  key: `courses:${mine}:${page}${q || difficulty ? `:${q}:${difficulty || ""}` : ""}`,
  load: () => courseServices.list(page, mine, { q, difficulty })
});
export const courseOverviewResource = (courseId: string, version: number | undefined, preview: boolean) => ({
  key: `course-overview:${courseId}:${version}:${preview}`,
  load: () => courseServices.overview(courseId, version, preview)
});

export function newsResource(params: URLSearchParams) {
  const { topics, page, invalidTopic } = newsQuery(params);
  return {
    key: `news:${topics.join(",")}:${page}:${invalidTopic}`,
    load: () => (invalidTopic ? Promise.reject(new Error("Choose a supported news category.")) : newsService.list(topics, page)),
    invalidTopic
  };
}

/** The page resource a link to `url` will read, for the pages that read through `useExpansion`. */
function pageResourceFor(url: URL, profileId: string | undefined, services: FoundryServices): { key: string; load: () => Promise<unknown> } | undefined {
  const path = url.pathname, params = url.searchParams;
  if (path === "/projects" || path === "/people") return catalogResource(path === "/people", params.toString(), services);
  if (path === "/marketplace") return marketSearchResource(params, profileId);
  const product = /^\/marketplace\/products\/([^/]+)$/.exec(path);
  if (product) {
    const page = Math.max(1, Number(params.get("page")) || 1);
    return marketProductResource(decodeURIComponent(product[1]), profileId, false, params.get("collection") || undefined, page);
  }
  if (path === "/learning/courses") return courseListResource(false, courseListQuery(params));
  const course = /^\/learning\/courses\/([^/]+)$/.exec(path);
  if (course) return courseOverviewResource(decodeURIComponent(course[1]), courseVersion(params), false);
  if (path === "/news") {
    const news = newsResource(params);
    return news.invalidTopic ? undefined : news;
  }
  return undefined;
}
/** Loads the page resource behind a link before it is followed, unless it is still fresh. */
export function warmPageResource(resources: PageResourceCache, url: URL, profileId: string | undefined, services: FoundryServices) {
  const resource = pageResourceFor(url, profileId, services);
  if (!resource) return Promise.resolve();
  const entry = resources.get(resource.key);
  return entry.stale() ? entry.refresh(() => resource.load()) : Promise.resolve();
}
