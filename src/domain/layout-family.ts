export type LayoutFamily =
  | "public"
  | "discovery"
  | "reading"
  | "detail"
  | "operational"
  | "editor"
  | "conversation";
export function layoutFamily(path: string, search = ""): LayoutFamily {
  const route = path.replace(/^\/alloy(?=\/|$)/, "") || "/";
  if (/^\/stores\/[^/]+$/.test(route)) return "discovery";
  if (["/marketplace/cart", "/marketplace/sell"].includes(route))
    return "detail";
  if (/^\/workspace\/marketplace\/products\/[^/]+\/preview$/.test(route))
    return "detail";
  if (
    /\/lessons\/|\/(?:terms|privacy|commercial-access-agreement|seller-agreement|guidelines|about|help)(?:\/|$)|^\/portfolio\//.test(
      route,
    )
  )
    return "reading";
  if (/^\/workspace\/courses\/[^/]+\/preview$/.test(route)) return "detail";
  if (
    /\/(?:edit|editor)(?:\/|$)|^\/projects\/new$|^\/workspace\/(?:settings|portfolio\/|marketplace\/products\/[^/]+$)/.test(
      route,
    )
  )
    return "editor";
  if (
    /\/(?:messages|conversations)\/[^/]+/.test(route) ||
    route === "/workspace/collaboration-history" ||
    route === "/workspace/marketplace-support" && !!new URLSearchParams(search).get("case")
  ) return "conversation";
  if (
    /^\/(?:workspace|administration|manage|moderation)(?:\/|$)|^\/(?:settings|analytics|templates|flux|files)(?:\/|$)/.test(
      route,
    )
  )
    return "operational";
  if (
    [
      "/projects",
      "/people",
      "/marketplace",
      "/learning",
      "/learning/courses",
      "/learning/resources",
      "/learning/sessions",
      "/learning/challenges",
      "/learning/reviews",
      "/crews",
      "/news",
      "/communities",
      "/search",
    ].includes(route)
  )
    return "discovery";
  if (
    /^\/(?:people|projects|marketplace\/products|learning|crews|community|communities)\/[^/]+/.test(
      route,
    )
  )
    return "detail";
  return "public";
}
