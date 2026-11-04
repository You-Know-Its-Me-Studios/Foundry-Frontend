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
