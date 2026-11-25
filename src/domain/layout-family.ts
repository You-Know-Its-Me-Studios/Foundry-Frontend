export type LayoutFamily =
  "public" | "discovery" | "reading" | "detail" | "operational" | "editor" | "conversation";
export function layoutFamily(path: string, search = ""): LayoutFamily {
  const route = path.replace(/^\/alloy(?=\/|$)/, "") || "/";
  if (/^\/stores\/[^/]+$/.test(route)) return "discovery";
  if (["/marketplace/cart", "/marketplace/sell", "/founding-creators"].includes(route)) return "detail";
  if (/^\/workspace\/marketplace\/products\/[^/]+\/preview$/.test(route)) return "detail";
  if (
    /\/lessons\/|\/(?:terms|privacy|commercial-access-agreement|seller-agreement|guidelines|about)(?:\/|$)/.test(
      route
    )
  )
    return "reading";
  // Help keeps a section rail beside its answers, so it uses the wider detail frame.
  if (/^\/portfolio\/|\/help(?:\/|$)/.test(route)) return "detail";
  if (/^\/workspace\/courses\/[^/]+\/preview$/.test(route)) return "detail";
  if (
    /\/(?:edit|editor)(?:\/|$)|^\/projects\/new$|^\/workspace\/(?:settings|portfolio\/|marketplace\/products\/[^/]+$)/.test(
      route
    )
  )
    return "editor";
  if (
    /\/(?:messages|conversations)\/[^/]+/.test(route) ||
    route === "/workspace/collaboration-history" ||
    (route === "/workspace/marketplace-support" && !!new URLSearchParams(search).get("case"))
  )
    return "conversation";
  if (
    /^\/(?:workspace|manage)(?:\/|$)|^\/(?:settings|analytics|amity|files)(?:\/|$)/.test(
      route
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
      "/learning/sprints",
      "/crews",
      "/news",
      "/communities",
      "/search",
      // Every top navigation destination shares the same left edge.
      "/how-it-works",
      "/pricing"
    ].includes(route)
  )
    return "discovery";
  if (
    /^\/(?:people|projects|marketplace\/products|learning|crews|community|communities)\/[^/]+/.test(
      route
    )
  )
    return "detail";
  return "public";
}
