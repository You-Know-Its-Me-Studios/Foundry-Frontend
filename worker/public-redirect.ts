import { publicRedirect } from "../src/domain/public-redirect";
export { publicRedirect };
export function publicRedirectResponse(
  destination: unknown,
  current: string,
): Response {
  const target = publicRedirect(destination, current);
  return target
    ? new Response(null, {
        status: 302,
        headers: {
          Location: target,
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex",
        },
      })
    : new Response("This portfolio destination is unavailable.\n", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex",
        },
      });
}
