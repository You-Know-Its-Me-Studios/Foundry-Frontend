import { BLOG_PATH } from "./blog.ts";
import { HELP_PATH } from "./help.ts";

export const CANONICAL_ORIGIN = "https://joinfoundry.xyz";
export const DIRECTORY_PATHS = [
  "/people",
  "/projects",
  "/learning/courses",
  "/marketplace"
];
export const INFORMATION_PATHS = ["/about", "/biometric-data-policy"];
export const POLICY_PATHS: Record<string, string> = {
  "/terms": "terms",
  "/privacy": "privacy",
  "/guidelines": "guidelines",
  "/commercial-access-agreement": "commercial-access"
};
export const STATIC_PATHS = [
  "/",
  "/marketplace/seller-agreement",
  ...INFORMATION_PATHS,
  ...Object.keys(POLICY_PATHS),
  "/learning/start/join",
  "/learning/start/project",
  "/learning/start/work",
  "/roadmap"
];
export const COMPARE_SLUGS = [
  "itch-io",
  "gumroad",
  "linktree-for-developers",
  "dopresskit-press-kitty",
  "discord-for-game-teams",
  "playtesting-platforms",
  "playtestcloud-usertesting"
] as const;
export type CompareSlug = (typeof COMPARE_SLUGS)[number];
export const COMPARE_PATHS = COMPARE_SLUGS.map(slug => `/compare/${slug}`);
export const TRY_PATHS = [
  "/try/package-xray",
  "/try/github-import",
  "/try/resume"
];
/** Hidden from public sitemaps until the Build Together game-generation model is ready. */
export const BUILD_TOGETHER_PUBLIC = false;
export const ADDITIONAL_PUBLIC_PATHS = [
  "/testing",
  "/creator",
  "/watch",
  "/live",
  "/showdowns",
  ...(BUILD_TOGETHER_PUBLIC ? ["/build-together"] : []),
  "/series",
  "/sprints",
  "/pricing",
  "/mcp",
  "/business-card",
  ...TRY_PATHS,
  ...COMPARE_PATHS
];
export function publicEdgePath(path: string) {
  return (
    /^\/links\/[a-zA-Z0-9_-]{1,80}$/.test(path) ||
    /^\/projects\/[a-zA-Z0-9_-]{1,100}\/presskit$/.test(path) ||
    /^\/watch\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/channel\/[a-zA-Z0-9_.-]+$/.test(path) ||
    /^\/(?:live|showdowns|series|sprints)\/[a-zA-Z0-9_-]+$/.test(path) ||
    (BUILD_TOGETHER_PUBLIC && /^\/build-together\/[a-zA-Z0-9_-]+$/.test(path))
  );
}
export function publicDynamicPath(path: string) {
  return (
    DIRECTORY_PATHS.includes(path) ||
    (/^\/(people|projects|portfolio|stores)\/[a-zA-Z0-9_-]+$/.test(path) &&
      path !== "/projects/new") ||
    /^\/learning\/(courses|resources)\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/learning\/courses\/[a-zA-Z0-9_-]+\/lessons\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/projects\/[a-zA-Z0-9_-]{1,100}\/roles\/[a-zA-Z0-9_-]{1,100}$/.test(path) ||
    /^\/marketplace\/products\/[a-zA-Z0-9_-]+$/.test(path)
  );
}
export function publicMetadataPath(path: string) {
  return (
    publicDynamicPath(path) &&
    !/^\/learning\/courses\/[a-zA-Z0-9_-]+\/lessons\/[a-zA-Z0-9_-]+$/.test(path)
  );
}
export function publicIndexCandidate(path: string) {
  return (
    (STATIC_PATHS.includes(path) ||
      ADDITIONAL_PUBLIC_PATHS.includes(path) ||
      BLOG_PATH.test(path) ||
      HELP_PATH.test(path) ||
      publicDynamicPath(path) ||
      publicEdgePath(path)) &&
    !/\/learning\/courses\/[^/]+\/lessons\//.test(path)
  );
}
