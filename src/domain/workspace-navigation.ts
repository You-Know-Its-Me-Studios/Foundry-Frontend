export function workspaceContext(path: string): string | undefined {
  if (/^\/workspace\/courses(?:\/|$)/.test(path)) return "/workspace/courses";
  if (/^\/workspace\/learning\/courses(?:\/|$)/.test(path)) return "/workspace/learning";
  if (
    path === "/projects/new" ||
    /^\/projects\/[^/]+\/edit\/?$/.test(path) ||
    path.startsWith("/manage/")
  )
    return "/workspace/projects";
  if (
    [
      "/workspace/learning",
      "/workspace/creator",
      "/workspace/teams",
      "/workspace/projects",
      "/workspace/recruitment",
      "/workspace/library",
      "/workspace/storefront",
    ].includes(path)
  )
    return path;
  if (/^\/workspace\/(applications|invitations|offers)\//.test(path))
    return "/workspace/recruitment";
  if (path.startsWith("/workspace/marketplace/products/"))
    return "/workspace/storefront";
  if (path.startsWith("/workspace/portfolio/")) return "/workspace/settings";
  if (path === "/workspace/following" || path === "/workspace/searches")
    return "/workspace/saved";
  const kind = path.match(/^\/workspace\/editor\/([^/]+)\//)?.[1];
  if (!kind) return undefined;
  if (["sessions", "submissions"].includes(kind))
    return "/workspace/learning";
  if (["resources", "campaigns", "sponsorships"].includes(kind))
    return "/workspace/creator";
  if (kind === "crews") return "/workspace/teams";
  if (kind === "portfolios") return "/workspace/settings";
  if (kind === "alerts") return "/workspace";
  if (
    [
      "contributions",
      "references",
      "rolePlans",
      "wrapUps",
      "support",
      "engagements",
    ].includes(kind)
  )
    return "/workspace/projects";
  return undefined;
}
export function publicDestination(path: string) {
  if (path === "/" || path.startsWith("/workspace")) return "/";
  if (/^\/(projects|manage)(\/|$)/.test(path)) return "/projects";
  if (/^\/(people|portfolio|crews)(\/|$)/.test(path)) return "/people";
  if (/^\/(marketplace|products|stores)(\/|$)/.test(path))
    return "/marketplace";
  if (
    /^\/learning(\/|$)/.test(path) ||
    /^\/community\/(resources|sessions|submissions)\//.test(path)
  )
    return "/learning";
  if (path === "/news") return "/news";
  return undefined;
}
