import { EDITORIAL_PATHS } from "./editorial-paths.ts";
import { BLOG_PATH } from "./blog.ts";
import { HELP_PATH } from "./help.ts";

export const CANONICAL_ORIGIN = "https://joinfoundry.xyz";
export const DIRECTORY_PATHS = [
  "/people",
  "/projects",
  "/learning/courses",
  "/learning/resources",
  "/learning/sessions",
  "/learning/challenges",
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
  "/roadmap",
  ...EDITORIAL_PATHS
];
export const COMPARE_SLUGS = [
  "itch-io",
  "gumroad",
  "linktree-for-developers",
  "dopresskit-press-kitty",
  "discord-for-game-teams"
] as const;
export type CompareSlug = (typeof COMPARE_SLUGS)[number];
export const COMPARE_PATHS = COMPARE_SLUGS.map(slug => `/compare/${slug}`);
export const TRY_PATHS = [
  "/try/package-xray",
  "/try/github-import",
  "/try/resume"
];
export const ADDITIONAL_PUBLIC_PATHS = [
  "/news",
  "/pricing",
  "/jams",
  "/mcp",
  "/business-card",
  ...TRY_PATHS,
  ...COMPARE_PATHS
];
export function publicEdgePath(path: string) {
  return (
    /^\/links\/[a-zA-Z0-9_-]{1,80}$/.test(path) ||
    /^\/projects\/[a-zA-Z0-9_-]{1,100}\/presskit$/.test(path) ||
    /^\/jams\/[a-zA-Z0-9_-]{1,80}$/.test(path)
  );
}
export function publicDynamicPath(path: string) {
  return (
    DIRECTORY_PATHS.includes(path) ||
    (/^\/(people|projects|portfolio|stores)\/[a-zA-Z0-9_-]+$/.test(path) &&
      path !== "/projects/new") ||
    (!EDITORIAL_PATHS.includes(path) &&
      /^\/learning\/(?!start\/|courses\/|sessions\/)[a-zA-Z0-9_-]+$/.test(path) &&
      path !== "/learning/tools" &&
      path !== "/learning/sprints") ||
    /^\/learning\/(courses|resources|sessions|challenges)\/[a-zA-Z0-9_-]+$/.test(path) ||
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
