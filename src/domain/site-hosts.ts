/**
 * Cloudflare preview build of the dev branch. The production API's session cookies are
 * SameSite=Lax and are not sent from workers.dev, so on this host the browser calls /api on the
 * same host and the Worker forwards those requests to the production API.
 */
export const DEV_PREVIEW_HOST = "dev-foundry-frontend.youknowitsmestudios.workers.dev";

/** Platform hosts render Foundry; other attached hosts render a public portfolio. */
export function isFoundryHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return [
    "localhost",
    "127.0.0.1",
    "[::1]",
    "joinfoundry.xyz",
    "www.joinfoundry.xyz",
    "alloy.joinfoundry.xyz",
    "glint.joinfoundry.xyz",
    DEV_PREVIEW_HOST
  ].includes(host);
}

export const isPublicPortfolioPath = (pathname: string) =>
  /^\/portfolio\/[^/]+\/?$/.test(pathname);
