import { applicationHostRedirect, applicationShell } from "./application-hosts";
import { sitemapResource } from "./sitemaps";
import { DEV_PREVIEW_HOST, isFoundryHost } from "../src/domain/site-hosts";
import { isAlloyHostname, isGlintHostname } from "../src/domain/origins";
import { alloyRecentPosts } from "./alloy-public";
import { runPaymentJobs } from "./payment-jobs";
import { discoveryDocument, discoveryResource, siteOrigin } from "./discovery";
import { brandedTitle, foundryPageLabel } from "../src/domain/page-title";
import { publicRedirectResponse } from "./public-redirect";
import { publicPermanentRedirect } from "./permanent-redirects";
import { RAIL_STATE_SCRIPT } from "../src/components/shell/railState";
import { publicReadHeaders } from "./edge-identity";
import { presentationImage } from "./presentation-images";
import { portfolioMedia } from "./portfolio-media";
import { agentPresentation } from "./agent-presentation";
import { INDEXNOW_CRON, indexNowKeyFile, submitRecentChanges } from "./indexnow";

interface Env {
  ASSETS: Fetcher;
  SITEMAPS?: R2Bucket;
  API_BASE_URL: string;
  PAYMENT_JOB_SECRET?: string;
}

interface PortfolioMetadata {
  title: string;
  description: string;
  image?: string;
}

const DEV_DELIVERY_FRAME_ORIGIN = "https://foundry-delivery-dev.youknowitsmestudios.workers.dev";
function buildContentSecurityPolicy(allowDevDelivery: boolean) {
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' lets the Workbench 3D viewer compile its meshopt decoder (WebAssembly only;
    // JavaScript eval stays blocked).
    "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com https://www.clarity.ms https://*.clarity.ms https://challenges.cloudflare.com https://js.stripe.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com https://www.clarity.ms https://*.clarity.ms https://api.joinfoundry.xyz wss://api.joinfoundry.xyz https://*.r2.cloudflarestorage.com https://*.mux.com https://storage.googleapis.com https://api.stripe.com https://js.stripe.com",
    "media-src 'self' https: blob:",
    // games.joinfoundry.xyz serves Glint games; foundry-delivery-dev plays Workbench builds on dev preview only.
    `frame-src 'self' https://verify.didit.me https://api.joinfoundry.xyz https://downloads.joinfoundry.xyz https://games.joinfoundry.xyz${allowDevDelivery ? ` ${DEV_DELIVERY_FRAME_ORIGIN}` : ""} https://challenges.cloudflare.com https://js.stripe.com https://hooks.stripe.com`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
}

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": 'camera=(self "https://verify.didit.me" "https://games.joinfoundry.xyz"), microphone=(self "https://verify.didit.me" "https://games.joinfoundry.xyz"), accelerometer=("https://games.joinfoundry.xyz"), gyroscope=("https://games.joinfoundry.xyz"), geolocation=(self "https://verify.didit.me"), cross-origin-isolated=(self "https://games.joinfoundry.xyz"), fullscreen=(self "https://games.joinfoundry.xyz"), gamepad=(self "https://games.joinfoundry.xyz"), autoplay=(self "https://games.joinfoundry.xyz")',
  "Content-Security-Policy": buildContentSecurityPolicy(false),
};

function withXmlTransportHeaders(response: Response): Response {
  const copy = new Response(response.status === 304 ? null : response.body, response);
  copy.headers.set("X-Content-Type-Options", "nosniff");
  copy.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return copy;
}

let railScriptHash: Promise<string> | undefined;
async function withSecurityHeaders(response: Response, allowDevDelivery = false): Promise<Response> {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(securityHeaders)) {
    if (name === "Referrer-Policy" && ["no-referrer", "strict-origin", "same-origin"].includes(copy.headers.get(name) || "")) continue;
    if (name === "Permissions-Policy" && copy.headers.has(name)) continue;
    copy.headers.set(name, name === "Content-Security-Policy" ? buildContentSecurityPolicy(allowDevDelivery) : value);
  }
  // index.html marks a collapsed rail before first paint with this inline script, allowed by its
  // hash alone, so edge-rendered pages draw the rail at the member's width.
  railScriptHash ??= crypto.subtle.digest("SHA-256", new TextEncoder().encode(RAIL_STATE_SCRIPT)).then(bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))));
  const scriptPolicy = `script-src 'self' 'sha256-${await railScriptHash}'`;
  copy.headers.set(
    "Content-Security-Policy",
    copy.headers.get("Content-Security-Policy")!.replace("script-src 'self'", scriptPolicy),
  );
  // The browser installs the control policy after hydration. Rewriting React's
  // server-rendered attributes here would invalidate its initial DOM contract.
  return copy;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );
}

function publicImage(value: unknown): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const url = new URL(value, "https://joinfoundry.xyz");
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function unavailablePortfolio(request: Request, status: 404 | 503): Promise<Response> {
  return withSecurityHeaders(new Response(request.method === "HEAD" ? null : status === 404 ? "Portfolio not found.\n" : "Portfolio temporarily unavailable. Please try again shortly.\n", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", ...(status === 503 ? { "Retry-After": "60" } : {}) },
  }));
}

function readMetadata(
  data: unknown,
  customHost: boolean,
): PortfolioMetadata | undefined {
  if (!data || typeof data !== "object") return undefined;
  const record = data as Record<string, unknown>;
  let title: unknown = record.title;
  let description: unknown = record.description;
  let image: unknown = record.image;
  if (customHost) {
    const profile = record.profile as Record<string, unknown> | undefined;
    const portfolio = record.portfolio as Record<string, unknown> | undefined;
    if (
      !profile ||
      !portfolio ||
      typeof profile.name !== "string" ||
      typeof portfolio.title !== "string"
    )
      return undefined;
    title = `${profile.name} · ${portfolio.title}`;
    description = portfolio.description || profile.bio;
    image = profile.avatar;
  }
  if (typeof title !== "string" || !title.trim()) return undefined;
  return {
    title: title.slice(0, 300),
    description:
      typeof description === "string" ? description.slice(0, 260) : "",
    image: publicImage(image),
  };
}

const worker = {
  async scheduled(controller: ScheduledController, env: Env, context: ExecutionContext) {
    if (controller.cron === "*/15 * * * *") await runPaymentJobs(controller, env);
    // The job reads the sitemaps through this worker's own routes, exactly as crawlers get them.
    else if (controller.cron === INDEXNOW_CRON)
      await submitRecentChanges(
        controller.scheduledTime,
        (address: string): Promise<Response> => worker.fetch(new Request(address), env, context),
        fetch,
        site => (!site.sitemap ? alloyRecentPosts(env) : Promise.resolve([])),
      );
    else throw new Error("Unexpected scheduled operation.");
  },
  async fetch(request: Request, env: Env, context: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      url.protocol = "https:";
      url.port = "";
      if (url.hostname === "www.joinfoundry.xyz") url.hostname = "joinfoundry.xyz";
      const status = ["GET", "HEAD"].includes(request.method) ? 301 : 308;
      return withSecurityHeaders(new Response(null, { status, headers: { Location: url.href } }));
    }
    if (url.hostname === "www.joinfoundry.xyz") {
      url.hostname = "joinfoundry.xyz";
      url.protocol = "https:";
      url.port = "";
      return withSecurityHeaders(
        new Response(null, {
          status: 301,
          headers: { Location: url.href },
        }),
      );
    }

    if (url.hostname === DEV_PREVIEW_HOST && url.pathname.startsWith("/api/")) {
      const api = new URL(env.API_BASE_URL);
      const forwarded = new Request(`${api.origin}${url.pathname}${url.search}`, request);
      // The API sends Google and GitHub sign-in started here back to this host.
      forwarded.headers.set("X-Foundry-Return-Origin", url.origin);
      return fetch(forwarded, { redirect: "manual" });
    }
    const keyFile = indexNowKeyFile(request);
    if (keyFile) return withSecurityHeaders(keyFile);
    const redirect = applicationHostRedirect(request);
    if (redirect) return withSecurityHeaders(redirect);
    if (/\.workers\.dev$/.test(url.hostname) && !isFoundryHost(url.hostname)) return withSecurityHeaders(new Response("This application is available on joinfoundry.xyz.\n", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } }));
    if (/^\/(?:\.git|\.env|backups?|logs?)(?:[/.]|$)/i.test(url.pathname) || /\.(?:map|bak|sql|log|toml|env)$/i.test(url.pathname)) return withSecurityHeaders(new Response("Not Found\n", { status: 404 }));
    // Build output under /assets is named by its content hash, so an address never changes.
    // A missing hashed asset (e.g. after a new deploy) returns 404 instead of the SPA HTML fallback.
    if (/^\/assets\/[^/]+$/.test(url.pathname) && ["GET", "HEAD"].includes(request.method)) {
      const asset = await env.ASSETS.fetch(request.method === "HEAD" ? new Request(request, { method: "GET" }) : request);
      // 304 answers a browser revalidating its cached copy; it is the file, not a missing one.
      if ((asset.ok || asset.status === 304) && !asset.headers.get("Content-Type")?.includes("text/html")) {
        const response = await withSecurityHeaders(asset);
        response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return request.method === "HEAD" ? new Response(null, response) : response;
      }
      return withSecurityHeaders(
        new Response(request.method === "HEAD" ? null : "Asset not found.\n", {
          status: 404,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        }),
      );
    }
    const allowDevDelivery = url.hostname === DEV_PREVIEW_HOST || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    const shell = await applicationShell(request, env.ASSETS, env);
    if (shell) return shell.headers.get("Content-Type")?.includes("application/xml") ? shell : withSecurityHeaders(shell, allowDevDelivery);
    const platform = isFoundryHost(url.hostname);
    if (!platform) {
      const preview = await portfolioMedia(request, env);
      if (preview) {
        const restrictivePolicy = preview.headers.get("Content-Security-Policy");
        const secured = await withSecurityHeaders(preview, allowDevDelivery);
        // Attachment sandbox restrictions apply in addition to the application policy.
        if (restrictivePolicy) secured.headers.append("Content-Security-Policy", restrictivePolicy);
        return secured;
      }
    }
    const image = await presentationImage(request, env, context);
    if (image) return withSecurityHeaders(image, allowDevDelivery);
    // Dedicated Alloy and Glint hosts only fall past applicationShell for static assets; a missing file is a 404, not a Foundry HTML fallback.
    if (isGlintHostname(url.hostname) || isAlloyHostname(url.hostname)) {
      const assetRequest = request.method === "HEAD" ? new Request(request, { method: "GET" }) : request;
      const asset = await env.ASSETS.fetch(assetRequest);
      // A 304 revalidation of a cached file must not become a 404 (it did for repeat page loads), and
      // neither may a redirect: the asset server answers "@" in a file name (the @2x rating badges
      // phones load) with a redirect to its %40 spelling.
      if (
        (asset.ok || (asset.status >= 300 && asset.status < 400)) &&
        !asset.headers.get("Content-Type")?.includes("text/html")
      ) {
        const secured = await withSecurityHeaders(asset, allowDevDelivery);
        return request.method === "HEAD" ? new Response(null, secured) : secured;
      }
      return withSecurityHeaders(
        new Response(request.method === "HEAD" ? null : "Not Found\n", {
          status: 404,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        }),
        allowDevDelivery,
      );
    }
    if (platform && ["GET", "HEAD"].includes(request.method)) {
      const legacyProduct = /^\/(?:products|community\/products)\/([a-zA-Z0-9_-]+)\/?$/.exec(url.pathname);
      if (legacyProduct) {
        const destination = `/marketplace/products/${legacyProduct[1]}${url.search}`;
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: `${siteOrigin(url)}${destination}` } }));
      }
      if (url.pathname.length > 1 && url.pathname.endsWith("/") && !/^\/(assets|media|evidence|licenses)\//.test(url.pathname)) {
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: `${url.origin}${url.pathname.replace(/\/+$/, "")}${url.search}` } }));
      }
      const permanent = publicPermanentRedirect(url);
      if (permanent) {
        const location = /^https?:\/\//.test(permanent) ? permanent : `${siteOrigin(url)}${permanent}`;
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: location } }));
      }
    }
    if (platform) {
      if (url.pathname === "/ads.txt" && ["GET", "HEAD"].includes(request.method)) {
        const asset = await env.ASSETS.fetch(new Request(new URL("/ads.txt", url.origin), { method: "GET" }));
        if (asset.ok && !asset.headers.get("Content-Type")?.includes("text/html")) {
          const body = await asset.text();
          const bytes = new TextEncoder().encode(body);
          return withXmlTransportHeaders(
            new Response(request.method === "HEAD" ? null : bytes, {
              status: 200,
              headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Content-Length": String(bytes.byteLength),
                "Cache-Control": "public, max-age=300",
              },
            }),
          );
        }
      }
      const sitemap = await sitemapResource(request, env);
      if (sitemap) return sitemap.status === 304 || sitemap.headers.get("Content-Type")?.includes("application/xml") ? sitemap : withSecurityHeaders(sitemap);
      const discovery = await discoveryResource(request, env);
      if (discovery) return url.pathname === "/robots.txt" ? withXmlTransportHeaders(discovery) : withSecurityHeaders(discovery);
      // Verified AI retrieval agents receive the same page as a compact semantic document.
      const agent = await agentPresentation(request, env);
      if (agent) return withSecurityHeaders(agent);
    }
    const assetRequest = request.method === "HEAD" ? new Request(request, { method: "GET" }) : request;
    let response = await env.ASSETS.fetch(assetRequest);
    if (["GET", "HEAD"].includes(request.method) && response.headers.get("Content-Type")?.includes("text/html")) {
      const alloy = /^\/alloy(?:\/|$)/.test(url.pathname) || (/^\/(?:sign-in(?:\/mfa)?|register|sign-up|verify-email|forgot-password|reset-password)\/?$/.test(url.pathname) && url.searchParams.get("app") === "alloy");
      if (platform) {
        // Public records are re-authorized on every HTML request, including the
        // homepage, so privacy changes and unpublishing cannot survive a body cache.
        const copy = new Response(response.body, response);
        copy.headers.delete("Content-Length");
        copy.headers.delete("ETag");
        const titled = new HTMLRewriter()
          .on("title", { element: element => { element.setInnerContent(alloy ? "Alloy | Foundry" : brandedTitle(foundryPageLabel(url.pathname, url.search))); element.setAttribute("data-foundry-path", url.pathname); } })
          .on('link[rel="icon"]', { element: element => {
            element.setAttribute("type", "image/svg+xml");
            element.setAttribute("href", "/media/foundry-mark.svg?v=unified");
          } })
          .transform(copy);
        return withSecurityHeaders(await discoveryDocument(request, env, titled), allowDevDelivery);
      }
      response = await withSecurityHeaders(response, allowDevDelivery);
      response.headers.delete("Content-Length");
      response.headers.delete("ETag");
      response = new HTMLRewriter()
        .on("title", { element: element => { element.setInnerContent(alloy ? "Alloy | Foundry" : brandedTitle(foundryPageLabel(url.pathname, url.search))); element.setAttribute("data-foundry-path", url.pathname); } })
        .on('link[rel="icon"]', { element: element => {
          element.setAttribute("type", "image/svg+xml");
          element.setAttribute("href", "/media/foundry-mark.svg?v=unified");
        } })
        .transform(response);
    } else {
      response = await withSecurityHeaders(response, allowDevDelivery);
      if (platform) {
        return withSecurityHeaders(await discoveryDocument(request, env, response), allowDevDelivery);
      }
    }
    if (
      !["GET", "HEAD"].includes(request.method) ||
      !response.ok ||
      !response.headers.get("Content-Type")?.includes("text/html")
    )
      return request.method === "HEAD" ? new Response(null, response) : response;

    try {
      // Public endpoints only. Never forward a visitor's cookies or authorization.
      const base = env.API_BASE_URL.replace(/\/+$/, "");
      const endpoint = `${base}/portfolio-host/${encodeURIComponent(url.hostname)}`;
      const remote = await fetch(endpoint, {
        headers: await publicReadHeaders(new URL(endpoint), request, env.PAYMENT_JOB_SECRET),
        signal: AbortSignal.timeout(8000),
      });
      if (!remote.ok) return unavailablePortfolio(request, [403, 404].includes(remote.status) ? 404 : 503);
      const payload: unknown = await remote.json();
      if (!platform && payload && typeof payload === "object" && "destination" in payload && (!('portfolio' in payload) || !payload.portfolio)) {
        const destination = payload.destination;
        if (!destination || typeof destination !== "object" || !("url" in destination) || !("mode" in destination) || !["foundry", "external", "profile"].includes(String(destination.mode))) return unavailablePortfolio(request, 503);
        const redirect = publicRedirectResponse(destination.url, request.url);
        return redirect.status === 302 ? withSecurityHeaders(redirect) : unavailablePortfolio(request, 503);
      }
      const metadata = readMetadata(payload, !platform);
      if (!metadata) return unavailablePortfolio(request, 503);

      const title = escapeHtml(metadata.title);
      const description = escapeHtml(metadata.description);
      const canonical = escapeHtml(url.origin + url.pathname);
      const tags = [
        `<meta name="description" content="${description}">`,
        `<link rel="canonical" href="${canonical}">`,
        '<meta property="og:type" content="profile">',
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${description}">`,
        `<meta property="og:url" content="${canonical}">`,
        '<meta name="twitter:card" content="summary">',
        metadata.image
          ? `<meta property="og:image" content="${escapeHtml(metadata.image)}">`
          : "",
      ].join("");
      response.headers.set("Cache-Control", "no-store");
      response.headers.delete("Content-Length");
      response.headers.delete("ETag");
      const rendered = new HTMLRewriter()
        .on("title", { element: element => { element.setInnerContent(brandedTitle(metadata.title)); element.setAttribute("data-foundry-path", url.pathname); } })
        .on(
          'meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]',
          {
            element: (element) => {
              element.remove();
            },
          },
        )
        .on("head", {
          element: (element) => {
            element.append(tags, { html: true });
          },
        })
        .transform(response);
      return request.method === "HEAD" ? new Response(null, rendered) : rendered;
    } catch {
      return unavailablePortfolio(request, 503);
    }
  },
} satisfies ExportedHandler<Env>;
export default worker;
