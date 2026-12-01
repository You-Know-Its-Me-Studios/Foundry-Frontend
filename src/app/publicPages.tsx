import type { ComponentType } from "react";
import { matchRoutes } from "react-router-dom";
import { EDITORIAL_PATHS } from "../domain/editorial-paths";

// A page entry accepts its own props; the table only records them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PageComponent = ComponentType<any>;
type PublicPage = { path: string; load: () => Promise<PageComponent>; props?: Record<string, unknown> };

const INFORMATION_PAGES = ["about", "biometric-data-policy", "guidelines", "terms", "privacy", "commercial-access-agreement"];

/** Every page the edge renders for anonymous visitors. The worker renders the matched page into
 * the initial HTML; the browser loads only that page's code before hydrating it. */
export const PUBLIC_PAGES: PublicPage[] = [
  { path: "/", load: () => import("../pages/Home").then(module => module.Home) },
  { path: "/projects", load: () => import("../pages/Discovery").then(module => module.Discovery) },
  { path: "/people", load: () => import("../pages/Discovery").then(module => module.Discovery), props: { people: true } },
  { path: "/projects/:projectId", load: () => import("../pages/ProjectDetail").then(module => module.ProjectDetail) },
  { path: "/projects/:projectId/presskit", load: () => import("../pages/ProjectPresskit").then(module => module.ProjectPresskit) },
  { path: "/projects/:projectId/roles/:roleId", load: () => import("../pages/RoleDetail").then(module => module.RoleDetail) },
  { path: "/people/:personId", load: () => import("../pages/PersonDetail").then(module => module.PersonDetail) },
  { path: "/learning", load: () => import("../courses/CourseCatalog").then(module => module.LearningHome) },
  { path: "/learning/courses", load: () => import("../courses/CourseCatalog").then(module => module.CourseCatalog) },
  { path: "/learning/courses/:courseId", load: () => import("../courses/CourseOverview").then(module => module.CourseOverview) },
  { path: "/learning/courses/:courseId/lessons/:lessonId", load: () => import("../courses/CourseReader").then(module => module.CourseReader) },
  { path: "/learning/resources", load: () => import("../pages/Learning").then(module => module.Learning) },
  { path: "/learning/sessions", load: () => import("../pages/Learning").then(module => module.Learning), props: { kind: "sessions" } },
  { path: "/learning/challenges", load: () => import("../pages/Learning").then(module => module.Learning), props: { kind: "sessions", challenges: true } },
  { path: "/learning/resources/:id", load: () => import("../pages/RecordDetail").then(module => module.RecordDetail), props: { kind: "resources" } },
  { path: "/learning/sessions/:id", load: () => import("../pages/RecordDetail").then(module => module.RecordDetail), props: { kind: "sessions" } },
  { path: "/learning/challenges/:id", load: () => import("../pages/RecordDetail").then(module => module.RecordDetail), props: { kind: "sessions" } },
  { path: "/learning/start/:path", load: () => import("../pages/BeginLearning").then(module => module.LearningStart) },
  ...EDITORIAL_PATHS.map(path => ({ path, load: () => import("../pages/EditorialGuide").then(module => module.EditorialGuide), props: { path } })),
  { path: "/marketplace", load: () => import("../pages/Marketplace").then(module => module.Marketplace) },
  { path: "/marketplace/seller-agreement", load: () => import("../pages/SellerAgreement").then(module => module.SellerAgreement) },
  { path: "/marketplace/products/:id", load: () => import("../pages/MarketplaceProduct").then(module => module.MarketplaceProduct) },
  { path: "/stores/:id", load: () => import("../pages/MarketplaceStoreCart").then(module => module.MarketplaceStore) },
  { path: "/portfolio/:personId", load: () => import("../pages/Portfolio").then(module => module.PublicPortfolio) },
  { path: "/news", load: () => import("../pages/News").then(module => module.News) },
  { path: "/blog", load: () => import("../pages/BlogIndex").then(module => module.BlogIndex) },
  { path: "/blog/:slug", load: () => import("../pages/BlogPost").then(module => module.BlogPost) },
  { path: "/pricing", load: () => import("../pages/Pricing").then(module => module.Pricing) },
  { path: "/help", load: () => import("../pages/HelpCenter").then(module => module.HelpHome) },
  { path: "/help/:section", load: () => import("../pages/HelpCenter").then(module => module.HelpSectionPage) },
  { path: "/help/:section/:slug", load: () => import("../pages/HelpCenter").then(module => module.HelpArticlePage) },
  { path: "/roadmap", load: () => import("../pages/Roadmap").then(module => module.Roadmap) },
  ...INFORMATION_PAGES.map(page => ({ path: `/${page}`, load: () => import("../pages/LiveInformation").then(module => module.LiveInformation), props: { page } }))
];

/** Components loaded so far, by table position. A page renders only once its code is here. */
const loaded = new Map<number, PageComponent>();
export type ResolvedPublicPage = { path: string; Component: PageComponent; props?: Record<string, unknown> };

/** The table entry a location renders, chosen with the router's own ranking. */
function matchIndex(location: string) {
  const match = matchRoutes(PUBLIC_PAGES.map((page, index) => ({ path: page.path, id: String(index) })), location.split("?")[0])?.at(-1);
  return match ? Number(match.route.id) : undefined;
}
async function load(index: number) {
  if (!loaded.has(index)) loaded.set(index, await PUBLIC_PAGES[index].load());
}
/** Loads the code of the one page this location renders (the browser, before hydration). */
export async function loadPublicPage(location: string) {
  const index = matchIndex(location);
  if (index !== undefined) await load(index);
}
let all: Promise<void> | undefined;
/** Loads every public page once (the edge renderer, before its first render). */
export function loadAllPublicPages() {
  return (all ??= Promise.all(PUBLIC_PAGES.map((_, index) => load(index))).then(() => undefined).catch(error => {
    all = undefined;
    throw error;
  }));
}
/** The loaded page a location renders, or undefined when it renders none or is not loaded. */
export function resolvedPublicPage(location: string): ResolvedPublicPage | undefined {
  const index = matchIndex(location), Component = index === undefined ? undefined : loaded.get(index);
  return index === undefined || !Component ? undefined : { path: PUBLIC_PAGES[index].path, Component, props: PUBLIC_PAGES[index].props };
}
