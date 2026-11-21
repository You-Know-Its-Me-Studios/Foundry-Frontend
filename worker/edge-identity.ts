/** Attribute public server reads without trusting browser-supplied forwarding headers. */
export async function publicReadHeaders(endpoint: URL, request: Request, secret?: string, method = "GET") {
  const headers = new Headers({ Accept: "application/json" });
  const ip = request.headers.get("CF-Connecting-IP");
  if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret) || !ip || ip.length > 45 || !/^[0-9a-fA-F:.]+$/.test(ip)) return headers;
  const at = String(Date.now());
  const key = await crypto.subtle.importKey("raw", Uint8Array.from(secret.match(/../g)!, byte => parseInt(byte, 16)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`public-read-v1\n${method}\n${endpoint.pathname}${endpoint.search}\n${at}\n${ip}`));
  headers.set("X-Foundry-Client-IP", ip);
  headers.set("X-Foundry-Client-Time", at);
  headers.set("X-Foundry-Client-Signature", Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join(""));
  return headers;
}

/** Cloudflare's own bot-management cookies, which the network in front of the API adds to every response. */
const EDGE_COOKIES = /^(?:__cf_bm|_cfuvid|cf_clearance)=/;
/** Whether the application itself set a cookie. A credential-free public read must never carry one,
 * but Cloudflare's bot-management cookies come from the network, not the application. */
export function applicationSetCookie(headers: Headers) {
  return headers.getSetCookie().some(cookie => !EDGE_COOKIES.test(cookie.trim()));
}
