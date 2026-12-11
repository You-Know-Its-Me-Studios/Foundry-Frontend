import { alloyPath, foundryUrl, glintUrl } from "../../domain/origins";
import { profilePath } from "../../domain/profile-path";
import type { MarketProduct } from "../../domain/marketplace";
import { request } from "../../services/api";
import type { FoundryServices } from "../../services/contracts";

/** What the platform search finds, in the order its scopes are listed. */
export type SearchGroup = "projects" | "testing" | "people" | "marketplace" | "courses" | "hubs" | "games";
export type SearchHit = {
  key: string;
  group: SearchGroup;
  title: string;
  meta: string;
  tag?: string;
  /** Where the result opens, in the same tab: a path on this host or another app's address. */
  to: string;
};
export type SearchContext = {
  catalog?: FoundryServices["catalog"];
  /** A phone or tablet, which Glint also shows its Mobile Only games. */
  mobile: boolean;
};
/** How many matches each group loads. */
export const GROUP_LIMIT = 8;

/** The Hubs a member may see: listed Hubs and their own (Backend GET /alloy/search/hubs). */
type HubResults = {
  items: { id: string; name: string; description: string; joined: boolean; path: string }[];
};

function productPrice(product: MarketProduct) {
  if (product.pricing === "free") return "Free";
  const amounts = (product.licenses || []).map(l => l.price || l.minimum).filter(n => n > 0);
  if (!amounts.length) return "Free";
  return `$${(Math.min(...amounts) / 100).toFixed(2)}`;
}

let genreNames: Promise<Map<string, string>> | undefined;
/** Glint's genre names, read once per visit, so results never show a genre's raw value. */
async function glintGenres() {
  const { glintApi } = await import("../../glint/api");
  genreNames ??= glintApi.genres().then(
    result => new Map(result.items.map(genre => [genre.value, genre.label])),
    error => {
      genreNames = undefined;
      throw error;
    }
  );
  return genreNames;
}

function requireCatalog(catalog: SearchContext["catalog"]) {
  if (!catalog) throw new Error("Search is unavailable here.");
  return catalog;
}

/** One search per group. Each runs on the current app's session (applicationApiBoundary in the
 * Backend allows exactly these reads from Alloy, and the Hub search from Foundry's session). */
export const SEARCH_SOURCES: Record<
  SearchGroup,
  (query: string, context: SearchContext) => Promise<SearchHit[]>
> = {
  async projects(query, { catalog }) {
    const [page, { enumLabel }] = await Promise.all([
      requireCatalog(catalog).projects({ search: query, page: 1, pageSize: GROUP_LIMIT }),
      import("../../domain/labels")
    ]);
    return (page.items || []).slice(0, GROUP_LIMIT).map(project => ({
      key: `project:${project.id}`,
      group: "projects",
      title: project.name,
      meta: project.tagline || project.overview || enumLabel(project.category) || "Project",
      tag: project.stage ? enumLabel(project.stage) : "Project",
      to: foundryUrl(`/projects/${encodeURIComponent(project.id)}`)
    }));
  },
  async testing(query) {
    const { testingApi, TARGET_KIND_LABELS } = await import("../../services/testing");
    const page = await testingApi.list({ q: query, limit: GROUP_LIMIT });
    return (page.items || []).slice(0, GROUP_LIMIT).map(item => {
      const bounty =
        item.bountyPerTesterCents > 0
          ? `$${(item.bountyPerTesterCents / 100).toFixed(item.bountyPerTesterCents % 100 === 0 ? 0 : 2)}`
          : "Free";
      const slots =
        item.openSlots > 0
          ? `${item.openSlots} ${item.openSlots === 1 ? "slot" : "slots"} open`
          : "Full";
      return {
        key: `testing:${item.id}`,
        group: "testing",
        title: item.title,
        meta: [
          TARGET_KIND_LABELS[item.targetKind] || item.targetKind,
          slots,
          item.creator?.name ? `by ${item.creator.name}` : ""
        ]
          .filter(Boolean)
          .join(" · "),
        tag: bounty,
        to: foundryUrl(`/testing/${encodeURIComponent(item.id)}`)
      };
    });
  },
  async people(query, { catalog }) {
    const page = await requireCatalog(catalog).people({
      search: query,
      page: 1,
      pageSize: GROUP_LIMIT
    });
    return (page.items || []).slice(0, GROUP_LIMIT).map(person => ({
      key: `person:${person.id}`,
      group: "people",
      title: person.name,
      meta: person.headline || (person.handle ? `@${person.handle}` : "Builder"),
      tag: person.handle ? `@${person.handle}` : undefined,
      to: foundryUrl(profilePath(person))
    }));
  },
  async marketplace(query) {
    const [{ marketplaceServices }, { MARKET_CATEGORIES }] = await Promise.all([
      import("../../services/marketplace"),
      import("../../domain/marketplace")
    ]);
    // The Marketplace accepts searches of up to 160 characters.
    const page = await marketplaceServices.search({
      q: query.slice(0, 160),
      page: 1,
      pageSize: GROUP_LIMIT
    });
    return (page.items || []).slice(0, GROUP_LIMIT).map(product => ({
      key: `market:${product.id}`,
      group: "marketplace",
      title: product.title,
      meta:
        product.summary ||
        MARKET_CATEGORIES.find(category => category.value === product.category)?.label ||
        "Marketplace listing",
      tag: productPrice(product),
      to: foundryUrl(`/marketplace/products/${encodeURIComponent(product.id)}`)
    }));
  },
  async courses(query) {
    const [{ courseServices }, { uiLabel }] = await Promise.all([
      import("../../services/courses"),
      import("../../domain/labels")
    ]);
    const page = await courseServices.list(1, false, { q: query });
    return (page.items || []).slice(0, GROUP_LIMIT).map(course => ({
      key: `course:${course.id}`,
      group: "courses",
      title: course.title,
      meta: course.summary || "Course",
      tag: course.difficulty ? uiLabel(course.difficulty) : "Course",
      to: foundryUrl(`/learning/courses/${encodeURIComponent(course.id)}`)
    }));
  },
  async hubs(query) {
    const result = await request<HubResults>(`/alloy/search/hubs?${new URLSearchParams({ q: query })}`);
    return result.items.map(hub => ({
      key: `hub:${hub.id}`,
      group: "hubs",
      title: hub.name,
      meta: hub.description || "Hub on Alloy",
      tag: hub.joined ? "Joined" : undefined,
      to: alloyPath(hub.path)
    }));
  },
  async games(query, { mobile }) {
    const { glintApi, priceLabel } = await import("../../glint/api");
    const [page, genres] = await Promise.all([
      glintApi.list({ q: query, page: 1, ...(mobile ? { screen: "mobile" as const } : {}) }),
      glintGenres()
    ]);
    return page.items.slice(0, GROUP_LIMIT).map(game => ({
      key: `game:${game.id}`,
      group: "games",
      title: game.title,
      meta: [
        game.genres.length
          ? game.genres.map(genre => genres.get(genre) || genre).join(" · ")
          : "Browser game on Glint",
        game.playingNow ? `${game.playingNow} playing now` : ""
      ]
        .filter(Boolean)
        .join(" · "),
      tag: priceLabel(game.sale ? game.sale.price : game.price),
      to: glintUrl(`/games/${encodeURIComponent(game.slug)}`)
    }));
  }
};
