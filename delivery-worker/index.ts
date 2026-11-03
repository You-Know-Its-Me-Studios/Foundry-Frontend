interface DeliveryEnv {
  UPLOADS: R2Bucket;
  DELIVERY_SECRET: string;
  API_URL: string;
  LIVE_ORIGIN: string;
  DEMO_ORIGIN: string;
}
interface Grant {
  v: 1;
  id: string;
  fileId: string;
  productId: string;
  buyerId: string | null;
  entitlementId: string | null;
  prefix: string;
  key: string;
  kind: "download" | "play" | "demo";
  name: string;
  exp: number;
  origin: string;
  demo?: boolean;
}
const encoder = new TextEncoder();
function decode(value: string) {
  return Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
}
async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
async function verify(token: string, secret: string): Promise<Grant> {
  const [body, mac, ...extra] = token.split(".");
  if (!body || !mac || extra.length || !secret)
    throw Error("Invalid access link.");
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      await key(secret),
      decode(mac),
      encoder.encode(body),
    ))
  )
    throw Error("Invalid access link.");
  const grant = JSON.parse(new TextDecoder().decode(decode(body))) as Grant;
  if (
    grant.v !== 1 ||
    !grant.id ||
    !grant.key ||
    !Number.isSafeInteger(grant.exp) ||
    grant.exp < Date.now() / 1000
  )
    throw Error("Access expired. Request a fresh link from your library.");
  return grant;
}
function safePath(value: string) {
  const decoded = decodeURIComponent(value);
  if (
    !decoded ||
    decoded.startsWith("/") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded) ||
    decoded.split("/").some((p) => p === ".." || p === ".")
  )
    throw Error("Invalid asset path.");
  return decoded;
}
async function backend(
  env: DeliveryEnv,
  payload: Record<string, unknown>,
  path: string,
  demo: boolean,
) {
  const body = JSON.stringify({
    ...payload,
    timestamp: Math.floor(Date.now() / 1000),
  });
  const signature = Array.from(
    new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        await key(env.DELIVERY_SECRET),
        encoder.encode(body),
      ),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const response = await fetch(
    `${env.API_URL.replace(/\/$/, "")}/api/webhooks/marketplace${demo ? "-demo" : ""}/${path}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Foundry-Delivery-Signature": signature,
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok)
    throw Error("Product access could not be confirmed. Retry from Foundry.");
  return response;
}
async function acknowledge(
  env: DeliveryEnv,
  token: string,
  event: "started" | "response-complete" | "interrupted",
  demo: boolean,
) {
  await backend(env, { token, event }, "delivery", demo);
}
export default {
  async fetch(
    request: Request,
    env: DeliveryEnv,
    context: ExecutionContext,
  ): Promise<Response> {
    const baseHeaders = {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Origin-Agent-Cluster": "?1",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    };
    if (!["GET", "HEAD"].includes(request.method))
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { ...baseHeaders, Allow: "GET, HEAD" },
      });
    try {
      const url = new URL(request.url);
      if (url.pathname === "/health")
        return Response.json(
          { status: "ok", service: "foundry-delivery" },
          { headers: baseHeaders },
        );
      const match = /^\/(play|download)\/([^/]+)\/(.+)$/.exec(url.pathname);
      if (!match)
        return new Response("Not Found", { status: 404, headers: baseHeaders });
      const [, placement, token, path] = match,
        grant = await verify(token, env.DELIVERY_SECRET);
      if (![env.LIVE_ORIGIN, env.DEMO_ORIGIN].includes(grant.origin))
        throw Error("Invalid Foundry origin.");
      const play = placement === "play";
      if (play && (!grant.prefix || !["play", "demo"].includes(grant.kind)))
        throw Error("This grant does not permit browser play.");
      if (!play && grant.kind === "play")
        throw Error("This grant does not permit a file download.");
      const objectKey = play ? grant.prefix + safePath(path) : grant.key;
      if (
        play &&
        (!grant.prefix.startsWith("marketplace/browser/") ||
          !objectKey.startsWith(grant.prefix))
      )
        throw Error("Invalid browser-build scope.");
      if (
        !grant.key.startsWith("marketplace/") ||
        grant.key.startsWith("private-agreements/")
      )
        throw Error("Invalid product-file scope.");
      if (request.method === "HEAD")
        await backend(env, { token }, "authorize", !!grant.demo);
      const demoResponse = grant.demo
        ? await backend(
            env,
            { token, path: play ? safePath(path) : grant.name },
            "content",
            true,
          )
        : null;
      const object = demoResponse
        ? {
            body: demoResponse.body!,
            size: Number(demoResponse.headers.get("Content-Length")),
            httpEtag: '"demo"',
            range: undefined,
            writeHttpMetadata: (headers: Headers) =>
              headers.set(
                "Content-Type",
                demoResponse.headers.get("Content-Type") ||
                  "application/octet-stream",
              ),
          }
        : await env.UPLOADS.get(objectKey, { range: request.headers });
      if (!object)
        return new Response(
          "File Unavailable. Contact the Seller Through Foundry.",
          { status: 404, headers: baseHeaders },
        );
      const headers = new Headers(baseHeaders);
      object.writeHttpMetadata(headers);
      headers.set("Cache-Control", "private, no-store, max-age=0");
      headers.set("ETag", object.httpEtag);
      headers.set("Accept-Ranges", "bytes");
      if (object.range && "offset" in object.range) {
        const range = object.range as { offset: number; length: number };
        headers.set(
          "Content-Range",
          `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`,
        );
        headers.set("Content-Length", String(range.length));
      } else headers.set("Content-Length", String(object.size));
      if (play) {
        headers.set(
          "Content-Security-Policy",
          `default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors ${env.LIVE_ORIGIN} ${env.DEMO_ORIGIN}`,
        );
      } else {
        headers.set("Content-Type", "application/octet-stream");
        const name = grant.name.replace(/[\r\n"\\]/g, "_");
        headers.set(
          "Content-Disposition",
          `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(grant.name)}`,
        );
        headers.set(
          "Content-Security-Policy",
          "default-src 'none'; frame-ancestors 'none'; sandbox",
        );
      }
      if (request.method === "HEAD")
        return new Response(null, {
          status: object.range ? 206 : 200,
          headers,
        });
      const reader = object.body.getReader();
      const first = await reader.read();
      if (first.done) {
        await acknowledge(env, token, "started", !!grant.demo);
        context.waitUntil(
          acknowledge(env, token, "response-complete", !!grant.demo).catch(
            () => {},
          ),
        );
        return new Response(new Uint8Array(), {
          status: object.range ? 206 : 200,
          headers,
        });
      }
      await acknowledge(env, token, "started", !!grant.demo);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(first.value);
        },
        async pull(controller) {
          try {
            const next = await reader.read();
            if (next.done) {
              controller.close();
              context.waitUntil(
                acknowledge(
                  env,
                  token,
                  "response-complete",
                  !!grant.demo,
                ).catch(() => {}),
              );
            } else controller.enqueue(next.value);
          } catch (error) {
            controller.error(error);
            context.waitUntil(
              acknowledge(env, token, "interrupted", !!grant.demo).catch(
                () => {},
              ),
            );
          }
        },
        async cancel() {
          await reader.cancel();
          context.waitUntil(
            acknowledge(env, token, "interrupted", !!grant.demo).catch(
              () => {},
            ),
          );
        },
      });
      return new Response(stream, {
        status: object.range ? 206 : 200,
        headers,
      });
    } catch (error) {
      return new Response(
        error instanceof Error
          ? error.message
          : "Product Delivery Is Temporarily Unavailable",
        {
          status: 403,
          headers: {
            ...baseHeaders,
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    }
  },
} satisfies ExportedHandler<DeliveryEnv>;
