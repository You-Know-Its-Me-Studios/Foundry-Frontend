export const CANONICAL_ORIGIN = "https://joinfoundry.xyz";
export const DIRECTORY_PATHS = [
  "/people",
  "/projects",
  "/learning",
  "/learning/courses",
  "/learning/resources",
  "/learning/sessions",
  "/learning/challenges",
  "/marketplace",
  "/crews"
];
export const INFORMATION_PATHS = ["/about", "/how-it-works", "/guidelines", "/help"];
export const POLICY_PATHS: Record<string, string> = {
  "/terms": "terms",
  "/privacy": "privacy",
  "/commercial-access-agreement": "commercial-access"
};
export const STATIC_PATHS = [
  "/",
  ...INFORMATION_PATHS,
  ...Object.keys(POLICY_PATHS),
  "/learning/start/join",
  "/learning/start/project",
  "/learning/start/work"
];
export const ADDITIONAL_PUBLIC_PATHS = ["/news", "/pricing"];
export function publicDynamicPath(path: string) {
  return (
    DIRECTORY_PATHS.includes(path) ||
    (/^\/(people|projects|portfolio|stores|crews)\/[a-zA-Z0-9_-]+$/.test(path) &&
      path !== "/projects/new") ||
    (/^\/learning\/(?!start\/|courses\/|sessions\/)[a-zA-Z0-9_-]+$/.test(path) &&
      path !== "/learning/tools") ||
    /^\/learning\/(courses|sessions)\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/learning\/courses\/[a-zA-Z0-9_-]+\/lessons\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/projects\/[a-zA-Z0-9_-]{1,100}\/roles\/[a-zA-Z0-9_-]{1,100}$/.test(path) ||
    /^\/marketplace\/products\/[a-zA-Z0-9_-]+$/.test(path)
  );
}
export function publicIndexCandidate(path: string) {
  return (
    (STATIC_PATHS.includes(path) ||
      ADDITIONAL_PUBLIC_PATHS.includes(path) ||
      publicDynamicPath(path)) &&
    !/\/learning\/courses\/[^/]+\/lessons\//.test(path)
  );
}
