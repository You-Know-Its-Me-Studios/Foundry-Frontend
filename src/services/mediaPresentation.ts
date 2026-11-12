import { API_ROOT } from "./connection";

/** Protected API images use the same credentialed CORS contract as file reads. */
export function mediaCrossOrigin(source: string): "use-credentials" | undefined {
  if (!source || typeof window === "undefined") return undefined;
  try {
    const url = new URL(source, window.location.origin),
      api = new URL(API_ROOT, window.location.origin);
    const prefix = api.pathname.replace(/\/$/, "");
    return url.origin === api.origin &&
      url.pathname.startsWith(`${prefix}/`) &&
      /^(?:\/(?:alloy\/media|files\/(?:media|course|market)|courses\/[^/]+\/files)\/[^/]+\/content|\/media\/[^/]+\/image\/(?:\d+|original))$/.test(
        url.pathname.slice(prefix.length)
      )
      ? "use-credentials"
      : undefined;
  } catch {
    return undefined;
  }
}
