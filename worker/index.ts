import { popoverScript } from "./status-view";
import { monitorStatus, statusResponse } from "./status";
import { isStatusHostname } from "../src/domain/origins";
import { applicationHostRedirect, applicationShell } from "./application-hosts";
import { sitemapResource } from "./sitemaps";
import { isFoundryHost } from "../src/domain/site-hosts";
import { runPaymentJobs } from "./payment-jobs";
import { discoveryDocument, discoveryResource } from "./discovery";
import { brandedTitle, foundryPageLabel } from "../src/domain/page-title";
import { publicRedirectResponse } from "./public-redirect";
import { initialHeaderFitScript } from "../src/app/headerFit";
import { publicReadHeaders } from "./edge-identity";
import { presentationImage } from "./presentation-images";
import { portfolioMedia } from "./portfolio-media";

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

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": 'camera=(self "https://verify.didit.me"), microphone=(self "https://verify.didit.me"), geolocation=(self "https://verify.didit.me")',
  "Content-Security-Policy": "script-src 'self' https://static.cloudflareinsights.com; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "Content-Security-Policy-Report-Only": "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self'; connect-src 'self' https://cloudflareinsights.com https://api.joinfoundry.xyz wss://api.joinfoundry.xyz https://*.r2.cloudflarestorage.com; media-src 'self' https: blob:; frame-src 'self' https://verify.didit.me https://api.joinfoundry.xyz https://foundry-delivery.youknowitsmestudios.workers.dev; worker-src 'self' blob:; object-src 'none'; base-uri 'none'",
};

let headerScriptHash: Promise<string> | undefined;
let statusScriptHash: Promise<string> | undefined;
async function withSecurityHeaders(response: Response): Promise<Response> {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(securityHeaders)) {
    if (name === "Referrer-Policy" && ["no-referrer", "strict-origin", "same-origin"].includes(copy.headers.get(name) || "")) continue;
    copy.headers.set(name, value);
  }
  // Hash the exact emitted script after bundling, so formatting changes cannot
  // invalidate the policy or add a round trip before the first header layout.
  headerScriptHash ??= crypto.subtle.digest("SHA-256", new TextEncoder().encode(initialHeaderFitScript())).then(bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))));
  statusScriptHash ??= crypto.subtle.digest("SHA-256", new TextEncoder().encode(popoverScript)).then(bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))));
  const scriptPolicy = `script-src 'self' 'sha256-${await headerScriptHash}' 'sha256-${await statusScriptHash}'`;
  for (const header of ["Content-Security-Policy", "Content-Security-Policy-Report-Only"])
    copy.headers.set(header, copy.headers.get(header)!.replace("script-src 'self'", scriptPolicy));
  return copy.headers.get("Content-Type")?.includes("text/html")
    ? new HTMLRewriter().on("form,input,textarea,select", { element(element) { element.setAttribute("autocomplete", "off"); } }).transform(copy)
    : copy;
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
    title = `${profile.name} — ${portfolio.title}`;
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

export default {
  async scheduled(controller: ScheduledController, env: Env) {
    if (controller.cron === "*/5 * * * *") await monitorStatus(env, controller.scheduledTime);
    else if (controller.cron === "*/15 * * * *") await runPaymentJobs(controller, env);
    else throw new Error("Unexpected scheduled operation.");
  },
  async fetch(request: Request, env: Env, context: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      url.protocol = "https:";
      url.port = "";
      if (url.hostname === "www.joinfoundry.xyz") url.hostname = "joinfoundry.xyz";
      return withSecurityHeaders(new Response(null, { status: 308, headers: { Location: url.href } }));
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

    if (isStatusHostname(url.hostname)) return withSecurityHeaders(await statusResponse(request, env));
    const redirect = applicationHostRedirect(request);
    if (redirect) return withSecurityHeaders(redirect);
    if (/\.workers\.dev$/.test(url.hostname)) return withSecurityHeaders(new Response("This application is available on joinfoundry.xyz.\n", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } }));
    if (/^\/(?:\.git|\.env|backups?|logs?)(?:[/.]|$)/i.test(url.pathname) || /\.(?:map|bak|sql|log|toml|env)$/i.test(url.pathname)) return withSecurityHeaders(new Response("Not Found\n", { status: 404 }));
    const shell = await applicationShell(request, env.ASSETS);
    if (shell) return withSecurityHeaders(shell);
    const platform = isFoundryHost(url.hostname);
    if (!platform) {
      const preview = await portfolioMedia(request, env);
      if (preview) {
        const restrictivePolicy = preview.headers.get("Content-Security-Policy");
        const secured = await withSecurityHeaders(preview);
        // Attachment sandbox restrictions apply in addition to the application policy.
        if (restrictivePolicy) secured.headers.append("Content-Security-Policy", restrictivePolicy);
        return secured;
      }
    }
    const image = await presentationImage(request, env, context);
    if (image) return withSecurityHeaders(image);
    if (platform && ["GET", "HEAD"].includes(request.method)) {
      const legacyProduct = /^\/(?:products|community\/products)\/([a-zA-Z0-9_-]+)\/?$/.exec(url.pathname);
      if (legacyProduct || url.pathname === "/learning/tools") {
        const destination = legacyProduct ? `/marketplace/products/${legacyProduct[1]}${url.search}` : "/marketplace?categories=tools-utilities";
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: `https://joinfoundry.xyz${destination}` } }));
      }
      if (url.pathname.length > 1 && url.pathname.endsWith("/") && !/^\/(assets|media|evidence|licenses)\//.test(url.pathname)) {
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: `${url.origin}${url.pathname.replace(/\/+$/, "")}${url.search}` } }));
      }
    }
    if (platform) {
      const sitemap = await sitemapResource(request, env);
      if (sitemap) return withSecurityHeaders(sitemap);
      const discovery = await discoveryResource(request, env);
      if (discovery) return withSecurityHeaders(discovery);
    }
    const assetRequest = request.method === "HEAD" ? new Request(request, { method: "GET" }) : request;
    let response = await withSecurityHeaders(await env.ASSETS.fetch(assetRequest));
    // Authored, self-contained project evidence is an asset, not an SPA route.
    // An exact inventory avoids treating the SPA fallback as an existing document.
    if (platform && ["/evidence/curated/waymark.html", "/evidence/curated/mothlight.html"].includes(url.pathname) &&
        ["GET", "HEAD"].includes(request.method) && response.ok) {
      response.headers.set("X-Robots-Tag", "noindex, follow");
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
    const assetTag = response.headers.get("ETag");
    if (["GET", "HEAD"].includes(request.method) && response.headers.get("Content-Type")?.includes("text/html")) {
      const alloy = /^\/alloy(?:\/|$)/.test(url.pathname) || (/^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/.test(url.pathname) && url.searchParams.get("app") === "alloy");
      response.headers.delete("Content-Length");
      response.headers.delete("ETag");
      response = new HTMLRewriter()
        .on("title", { element: element => { element.setInnerContent(alloy ? "Alloy" : brandedTitle(foundryPageLabel(url.pathname, url.search))); element.setAttribute("data-foundry-path", url.pathname); } })
        .on('link[rel="icon"]', { element: element => {
          element.setAttribute("type", "image/svg+xml");
          element.setAttribute("href", alloy ? "/media/alloy-mark.svg?v=copper" : "/media/foundry-mark.svg?v=copper");
        } })
        .transform(response);
    }
    if (platform) {
      // Only authored home HTML is shared. The asset ETag changes on release,
      // preventing this short cache from serving a previous application's shell.
      const tag = assetTag;
      const homeKey = url.pathname === "/" && !url.search && request.method === "GET" && tag
        ? new Request(`${url.origin}/__home-cache/${encodeURIComponent(tag)}`) : undefined;
      const homeCache = homeKey ? await caches.open("authored-home-v1") : undefined;
      if (homeKey && homeCache) { const cached = await homeCache.match(homeKey); if (cached) return withSecurityHeaders(cached); }
      const document = await withSecurityHeaders(await discoveryDocument(request, env, response));
      if (homeKey && homeCache && document.status === 200 && !document.headers.has("Set-Cookie")) {
        const shared = new Response(document.clone().body, document);
        shared.headers.set("Cache-Control", "public, max-age=0, s-maxage=300");
        context.waitUntil(homeCache.put(homeKey, shared));
      }
      return document;
    }
    if (platform) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    const match = url.pathname.match(/^\/portfolio\/([a-zA-Z0-9_-]+)\/?$/);
    if (
      !["GET", "HEAD"].includes(request.method) ||
      (platform && !match) ||
      !response.ok ||
      !response.headers.get("Content-Type")?.includes("text/html")
    )
      return request.method === "HEAD" ? new Response(null, response) : response;

    try {
      // Public endpoints only. Never forward a visitor's cookies or authorization.
      const base = env.API_BASE_URL.replace(/\/+$/, "");
      const endpoint = platform
        ? `${base}/portfolio-metadata/${match![1]}`
        : `${base}/portfolio-host/${encodeURIComponent(url.hostname)}`;
      const remote = await fetch(endpoint, {
        headers: await publicReadHeaders(new URL(endpoint), request, env.PAYMENT_JOB_SECRET),
        signal: AbortSignal.timeout(8000),
      });
      if (!remote.ok) return response;
      const payload: unknown = await remote.json();
      if (!platform && payload && typeof payload === "object" && "destination" in payload && (!('portfolio' in payload) || !payload.portfolio)) {
        const destination = payload.destination;
        if (!destination || typeof destination !== "object" || !("url" in destination) || !("mode" in destination) || !["foundry", "external", "profile"].includes(String(destination.mode))) return withSecurityHeaders(publicRedirectResponse(undefined, request.url));
        return withSecurityHeaders(publicRedirectResponse(destination.url, request.url));
      }
      const metadata = readMetadata(payload, !platform);
      if (!metadata) return response;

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
      return new HTMLRewriter()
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
    } catch {
      // A missing, private or temporarily unavailable portfolio keeps the SPA usable.
      return response;
    }
  },
} satisfies ExportedHandler<Env>;
