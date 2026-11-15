import { informationMetadata } from "../content/information-metadata";
import { pageStructuredData, serializeStructuredData } from "../content/structured-data";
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
const storeAlias = (from: string, to: unknown): to is string =>
  /^\/stores\/[a-zA-Z0-9_-]+$/.test(from) &&
  typeof to === "string" &&
  /^\/stores\/[a-zA-Z0-9_-]+$/.test(to);
/** Public metadata stays separate from the shell's authorized page-title/branding authority. */
export function updatePublicMetadata(pathname: string, search: string) {
  const canonicalPath = pathname === "/learning" && !search ? "/learning/courses" : pathname;
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = CANONICAL_ORIGIN + canonicalPath;
  const mayIndex =
    window.location.hostname === "joinfoundry.xyz" && !search && publicIndexCandidate(pathname);
  // A client-side navigation must not retain the previous page's Article,
  // homepage identity graph, or product schema on a different destination.
  document.head.querySelectorAll("#foundry-structured-data").forEach(node => node.remove());
  const structured = mayIndex ? pageStructuredData(pathname) : undefined;
  if (structured) {
    const script = document.createElement("script");
    script.id = "foundry-structured-data";
    script.type = "application/ld+json";
    script.textContent = serializeStructuredData(structured);
    document.head.append(script);
  }
  const description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
  const initial = description?.dataset.foundryPath === pathname;
  // Preserve the authorized initial document metadata rather than replacing it with generic copy.
  if (initial && description?.dataset.foundryPublic === "true") {
    if (storeAlias(pathname, description.dataset.foundryCanonical))
      canonical.href = CANONICAL_ORIGIN + description.dataset.foundryCanonical;
    meta("name", "robots", mayIndex ? "index, follow" : "noindex, nofollow");
    return () => undefined;
  }
  document.head.querySelector('meta[property="og:image"]')?.remove();
  document.head.querySelector('link[rel="alternate"][type="text/markdown"]')?.remove();
  const info = informationMetadata[pathname];
  const summary =
    info?.description || "A place to make games, build software, and find your people.";
  const summaryNode = meta("name", "description", summary);
  summaryNode.removeAttribute("data-foundry-path");
  summaryNode.removeAttribute("data-foundry-public");
  meta("property", "og:title", info ? brandedTitle(info.title) : "Foundry");
  meta("property", "og:description", summary);
  meta("property", "og:url", CANONICAL_ORIGIN + canonicalPath);
  meta(
    "name",
    "robots",
    mayIndex && (STATIC_PATHS.includes(pathname) || ADDITIONAL_PUBLIC_PATHS.includes(pathname))
      ? "index, follow"
      : "noindex, nofollow"
  );
  if (!publicDynamicPath(pathname)) return () => undefined;
  const controller = new AbortController(),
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
      if (controller.signal.aborted || !page || typeof page !== "object") return;
      const value = page as Record<string, unknown>;
      if (
        (value.path !== pathname && !storeAlias(pathname, value.path)) ||
        typeof value.title !== "string" ||
        typeof value.description !== "string"
      )
        return;
      const destination = storeAlias(pathname, value.path) ? value.path : canonicalPath;
      canonical.href = CANONICAL_ORIGIN + destination;
      meta("property", "og:url", CANONICAL_ORIGIN + destination);
      const summaryNode = meta("name", "description", value.description);
      summaryNode.dataset.foundryPath = pathname;
      summaryNode.dataset.foundryPublic = "true";
      summaryNode.dataset.foundryCanonical = destination;
      meta("property", "og:title", value.title);
      meta("property", "og:description", value.description);
      meta("name", "robots", mayIndex ? "index, follow" : "noindex, nofollow");
    })
    .catch(() => {
      /* Metadata stays non-indexable when its anonymous authorization cannot be established. Application recovery is separate. */
    })
    .finally(() => clearTimeout(timeout));
  return () => {
    controller.abort();
    clearTimeout(timeout);
  };
}
