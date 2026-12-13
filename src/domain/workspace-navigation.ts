export function workspaceProjectSection(path: string): "list" | "recruitment" | undefined {
  if (/^\/workspace\/projects\/?$/.test(path)) return "list";
  if (
    /^\/workspace\/(?:recruitment|applications|invitations|offers|collaboration-history)(?:\/|$)/.test(path)
  )
    return "recruitment";
  return undefined;
}

export function workspaceContext(path: string): string | undefined {
  if (/^\/workspace\/testing(?:\/|$)/.test(path) || path === "/testing/me") return "/workspace/testing";
  // Managing and editing courses happens from My Store, so those pages highlight it.
  if (/^\/workspace\/(?:store|storefront|marketplace\/products|courses)(?:\/|$)/.test(path))
    return "/workspace/store";
  if (workspaceProjectSection(path)) return "/workspace/projects";
  if (/^\/workspace\/learning\/courses(?:\/|$)/.test(path)) return "/workspace/learning";
  if (
    path === "/projects/new" ||
    /^\/projects\/[^/]+\/edit\/?$/.test(path) ||
    path.startsWith("/manage/")
  )
    return "/workspace/projects";
  if (
    [
      "/workspace/channel",
      "/workspace/learning",
      "/workspace/creator",
      "/workspace/library"
    ].includes(path)
  )
    return path;
  if (path.startsWith("/workspace/portfolio/")) return "/workspace/settings";
  if (path === "/workspace/following" || path === "/workspace/searches") return "/workspace/saved";
  const kind = path.match(/^\/workspace\/editor\/([^/]+)\//)?.[1];
  if (!kind) return undefined;
  if (["sessions", "submissions"].includes(kind)) return "/workspace/learning";
  if (["resources", "campaigns", "sponsorships"].includes(kind)) return "/workspace/creator";
  if (kind === "portfolios") return "/workspace/settings";
  if (kind === "alerts") return "/workspace";
  if (
    ["contributions", "references", "rolePlans", "wrapUps", "support", "engagements"].includes(kind)
  )
    return "/workspace/projects";
  return undefined;
}
/** A signed-in member's own work, highlighted as Workspace in the main navigation. */
const workspacePath = (path: string) =>
  /^\/(?:workspace|manage|account)(?:\/|$)/.test(path) || ["/my-files", "/bookmarks", "/notifications"].includes(path);
export function publicDestination(path: string, signedIn = false) {
  if (signedIn && workspacePath(path)) return "/workspace";
  if (path === "/pricing") return "/pricing";
  if (path === "/help/foundry/how-it-works") return "/help/foundry/how-it-works";
  if (/^\/(projects|manage)(\/|$)/.test(path)) return "/projects";
  if (/^\/testing(\/|$)/.test(path)) return "/testing";
  if (/^\/(people|portfolio)(\/|$)/.test(path)) return "/people";
  if (/^\/(marketplace|products|stores)(\/|$)/.test(path)) return "/marketplace";
  if (
    /^\/learning(\/|$)/.test(path) ||
    /^\/community\/(resources|sessions|submissions)\//.test(path)
  )
    return "/learning/courses";
  return undefined;
}
