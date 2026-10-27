export function workspaceContext(path: string): string | undefined {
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
    return "/workspace";
  const kind = path.match(/^\/workspace\/editor\/([^/]+)\//)?.[1];
  if (!kind) return;
  if (["sessions", "reviews", "submissions"].includes(kind))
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
}
