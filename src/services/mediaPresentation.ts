import { API_ROOT } from "./connection";

/** Protected API images use the same credentialed CORS contract as file reads. The answer is the
 * same in server rendering and in the browser, so a server-rendered image (and the preload React
 * emits for it) asks for the file the same way the browser does, instead of fetching it twice. */
export function mediaCrossOrigin(source: string): "use-credentials" | undefined {
  if (!source) return undefined;
  try {
    const base = typeof window === "undefined" ? API_ROOT : window.location.origin;
    const url = new URL(source, base),
      api = new URL(API_ROOT, base);
    const prefix = api.pathname.replace(/\/$/, "");
    return url.origin === api.origin &&
      url.pathname.startsWith(`${prefix}/`) &&
      /^(?:\/(?:alloy\/media|media|files\/(?:media|course|market)|courses\/[^/]+\/files)\/[^/]+\/content|\/media\/[^/]+\/image\/(?:\d+|original))$/.test(
        url.pathname.slice(prefix.length)
      )
      ? "use-credentials"
      : undefined;
  } catch {
    return undefined;
  }
}
