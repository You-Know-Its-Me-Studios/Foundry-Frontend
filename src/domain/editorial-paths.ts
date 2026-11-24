/** The public editorial guide paths. Route tables and the sitemap need only these, not the
 * guide bodies in content/editorial-guides.ts, which are keyed by exactly this list. */
const PATHS = [
  "/learning/screening-game",
  "/learning/joining-project",
  "/learning/starting-project",
  "/learning/indie-game-revenue-sharing",
  "/learning/vetting-ai-development-collaborators",
  "/learning/remote-development-feedback",
  "/learning/hive-coding"
] as const;
export type EditorialPath = (typeof PATHS)[number];
export const EDITORIAL_PATHS: readonly string[] = PATHS;
