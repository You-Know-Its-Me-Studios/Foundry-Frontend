/** Temporary rollout flag keeping Build Together hidden on the live site until its backing
 * game-generation model is ready. All Build Together routes, pages, APIs, and tests remain intact.
 * Flip to `true` (or set `VITE_ENABLE_BUILD_TOGETHER=true`) to re-enable everywhere. */
export const BUILD_TOGETHER_ENABLED =
  typeof import.meta !== "undefined" &&
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ENABLE_BUILD_TOGETHER ===
    "true";
