import { informationMetadata } from "../content/information-metadata";
import { pageStructuredData, serializeStructuredData, type StructuredPage } from "../content/structured-data";
import { readBreadcrumbs, readPublicFacts } from "../domain/public-facts";
import { canonicalPathFor, indexes, robotsFor } from "../domain/seo";
import { brandedTitle } from "../domain/page-title";
import {
  ADDITIONAL_PUBLIC_PATHS,
  CANONICAL_ORIGIN,
  STATIC_PATHS,
  publicDynamicPath,
  publicIndexCandidate
} from "../domain/public-routes";
import { API_ROOT } from "../services/connection";

function meta(attribute: "name" | "property", key: string, value: string) {
  let node = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attribute, key);
    document.head.append(node);
  }
  node.content = value;
  return node;
}
/** A page's own share image, only as an https address. */
function shareImage(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    return new URL(value).protocol === "https:" ? value : undefined;
  } catch {
    return undefined;
  }
}
const aliasKinds = /^\/(stores|people|portfolio)\/[a-zA-Z0-9_-]+$/;
/** A store handle or a profile's old id or slug resolves to the record's current path. */
const recordAlias = (from: string, to: unknown): to is string =>
  typeof to === "string" &&
  aliasKinds.test(from) &&
  aliasKinds.test(to) &&
  from.split("/")[1] === to.split("/")[1];
/** Only an indexable page gets structured data. */
function replaceStructuredData(path: string, page: StructuredPage | undefined, allowed: boolean) {
  // A client-side navigation must not retain the previous page's structured data.
  document.head.querySelectorAll("#foundry-structured-data").forEach(node => node.remove());
  const structured = allowed ? pageStructuredData(path, page) : undefined;
  if (!structured) return;
  const script = document.createElement("script");
  script.id = "foundry-structured-data";
  script.type = "application/ld+json";
  script.textContent = serializeStructuredData(structured);
  document.head.append(script);
}
/** Public metadata stays separate from the shell's authorized page-title/branding authority. */
export function updatePublicMetadata(pathname: string, search: string) {
  const canonicalPath = canonicalPathFor(pathname, search);
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = CANONICAL_ORIGIN + canonicalPath;
  const production = window.location.hostname === "joinfoundry.xyz";
  const description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
  const initial = description?.dataset.foundryPath === pathname;
  // The server already answered robots and structured data for the first page; keep them.
  if (initial && description?.dataset.foundryPublic === "true") {
    if (recordAlias(pathname, description.dataset.foundryCanonical))
      canonical.href = CANONICAL_ORIGIN + canonicalPathFor(description.dataset.foundryCanonical, search);
    return () => undefined;
  }
  const staticRobots = robotsFor({
    path: pathname,
    search,
    eligible:
      production &&
      (STATIC_PATHS.includes(pathname) || ADDITIONAL_PUBLIC_PATHS.includes(pathname)) &&
      publicIndexCandidate(pathname)
  });
  replaceStructuredData(pathname, undefined, indexes(staticRobots));
  document.head.querySelector('meta[property="og:image"]')?.remove();
  document.head.querySelector('meta[name="twitter:image"]')?.remove();
  document.head.querySelector('link[rel="alternate"][type="text/markdown"]')?.remove();
  const info = informationMetadata[pathname];
  const summary =
    info?.description ||
    "Collaborate on indie software, games, and developer tools, build together in Alloy workspaces, and sell directly through Foundry Marketplace.";
  const summaryNode = meta("name", "description", summary);
  summaryNode.removeAttribute("data-foundry-path");
  summaryNode.removeAttribute("data-foundry-public");
  meta("property", "og:title", info ? brandedTitle(info.title) : "Foundry");
  meta("property", "og:description", summary);
  meta("property", "og:url", CANONICAL_ORIGIN + canonicalPath);
  meta("property", "og:site_name", "Foundry");
  meta("name", "twitter:title", info ? brandedTitle(info.title) : "Foundry");
  meta("name", "twitter:description", summary);
  meta("name", "robots", staticRobots);
  if (!publicDynamicPath(pathname)) return () => undefined;
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const apply = (page: unknown) => {
      if (controller.signal.aborted || !page || typeof page !== "object") return;
      const value = page as Record<string, unknown>;
      if (
        (value.path !== pathname && !recordAlias(pathname, value.path)) ||
        typeof value.title !== "string" ||
        typeof value.description !== "string"
      )
        return;
      const destination = recordAlias(pathname, value.path)
        ? canonicalPathFor(value.path, search)
        : canonicalPath;
      let structured: StructuredPage | undefined;
      try {
        structured = {
          title: value.title,
          description: value.description,
          facts: readPublicFacts(value.facts),
          breadcrumbs: readBreadcrumbs(value.breadcrumbs)
        };
      } catch {
        structured = undefined;
      }
      const robots = robotsFor({
        path: pathname,
        search,
        eligible: production && publicIndexCandidate(pathname) && !!structured,
        demo: value.demo === true
      });
      canonical.href = CANONICAL_ORIGIN + destination;
      meta("property", "og:url", CANONICAL_ORIGIN + destination);
      const summaryNode = meta("name", "description", value.description);
      summaryNode.dataset.foundryPath = pathname;
      summaryNode.dataset.foundryPublic = "true";
      summaryNode.dataset.foundryCanonical = destination;
      meta("property", "og:title", value.title);
      meta("property", "og:description", value.description);
      meta("name", "twitter:title", value.title);
      meta("name", "twitter:description", value.description);
      const image = shareImage(value.image);
      if (image) {
        meta("property", "og:image", image);
        meta("name", "twitter:image", image);
      }
      meta("name", "robots", robots);
      replaceStructuredData(pathname, structured, indexes(robots));
  };
  const cached = pageDetails.get(pathname);
  if (cached && cached.expires > Date.now()) {
    apply(cached.page);
    return () => controller.abort();
  }
  // Page details never compete with the page's own data: they are read once the browser is idle.
  const cancelIdle = whenIdle(() => {
    timeout = setTimeout(() => controller.abort(), 10000);
    void fetch(`${API_ROOT}/discovery/page?path=${encodeURIComponent(pathname)}`, {
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    })
      .then(async response => {
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json"))
          return;
        const page: unknown = await response.json();
        if (controller.signal.aborted) return;
        pageDetails.set(pathname, { page, expires: Date.now() + PAGE_DETAILS_MS });
        apply(page);
      })
      .catch(() => {
        /* Metadata stays non-indexable when its anonymous authorization cannot be established. Application recovery is separate. */
      })
      .finally(() => clearTimeout(timeout));
  });
  return () => {
    cancelIdle();
    controller.abort();
    clearTimeout(timeout);
  };
}
/** Public page details already read in this tab, kept briefly for returning to a page. */
const PAGE_DETAILS_MS = 60_000;
const pageDetails = new Map<string, { page: unknown; expires: number }>();
function whenIdle(run: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1);
  return () => window.clearTimeout(id);
}
