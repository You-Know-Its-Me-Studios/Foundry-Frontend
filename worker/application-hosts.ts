import { ALLOY_ORIGIN, PLAY_ORIGIN, isAlloyHostname, isPlayHostname } from "../src/domain/origins";
import { publicReadHeaders } from "./edge-identity";
import { glintAgentPresentation, glintPublicPage, glintRoute } from "./glint-pages";
import { alloyPage, alloyRobots, renderAlloyPage } from "./alloy-public";
import { isPrerenderCrawler } from "./crawler-policy";

export interface ApplicationShellEnv {
  API_BASE_URL?: string;
  PAYMENT_JOB_SECRET?: string;
}

interface PlayPublicMeta {
  kind?: "game" | "creator" | "genre" | "page";
  gameTitle?: string;
  title?: string;
  description?: string;
  canonicalPath?: string;
  imagePath?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  imageType?: string | null;
  imageAlt?: string | null;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
  ssrHtml?: string | null;
}

const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|sign-up|verify-email|forgot-password|reset-password)\/?$/;
const playStaticAsset = /^\/play\/(?:fonts\/|.*\.(?:woff2?|svg|png|jpe?g|webp|ico|css|js|json|webmanifest)$)/i;
export function applicationHostRedirect(request: Request): Response | undefined {
  const url = new URL(request.url), foundry = ["joinfoundry.xyz", "www.joinfoundry.xyz"].includes(url.hostname);
  if (foundry && (/^\/alloy(?:\/|$)/.test(url.pathname) || accountPath.test(url.pathname) && url.searchParams.get("app") === "alloy")) {
    const target = new URL(ALLOY_ORIGIN); target.pathname = url.pathname.replace(/^\/alloy(?=\/|$)/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  if (foundry && /^\/play(?:\/|$)/.test(url.pathname) && !playStaticAsset.test(url.pathname)) {
    const target = new URL(PLAY_ORIGIN); target.pathname = url.pathname.replace(/^\/play(?=\/|$)/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  const prefix = isAlloyHostname(url.hostname) ? "/alloy" : isPlayHostname(url.hostname) ? "/play" : undefined;
  if (prefix && (url.pathname === prefix || url.pathname.startsWith(prefix + "/")) && !(prefix === "/play" && playStaticAsset.test(url.pathname))) {
    url.pathname = url.pathname.slice(prefix.length) || "/";
    return new Response(null, { status: 308, headers: { Location: url.href, "Cache-Control": "no-store" } });
  }
}
const PLAY_DESCRIPTION = "Free and paid indie games that play in your browser, plus Glint Pass.";
const PLAY_META_PATH = /^\/(?:$|search$|glint-pass$|help$|games\/[a-z0-9-]{3,48}(?:\/play)?$|creators\/[a-zA-Z0-9_.-]{1,60}$|genres\/[a-z0-9-]+$)/;
const SAFE_IMAGE_PATH = /^\/presentation-images\/[a-zA-Z0-9_-]{1,160}\/[a-f0-9]{32}\/\d{1,4}\.webp$/;
const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The meta read's answer for a game or creator page whose game or creator doesn't exist. */
const PLAY_PAGE_MISSING = "missing";
const PLAY_RECORD_PATH = /^\/(?:games\/[a-z0-9-]{3,48}|creators\/[a-zA-Z0-9_.-]{1,60})$/;

async function fetchPlayMeta(request: Request, url: URL, env?: ApplicationShellEnv): Promise<PlayPublicMeta | typeof PLAY_PAGE_MISSING | null> {
  if (!env?.API_BASE_URL || !PLAY_META_PATH.test(url.pathname)) return null;
  try {
    const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/play/public/meta`);
    endpoint.searchParams.set("path", url.pathname);
    if (url.pathname === "/search" && [...url.searchParams.keys()].length > 0) {
      endpoint.searchParams.set("hasFilters", "1");
    }
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
    const res = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (res.status === 404 && PLAY_RECORD_PATH.test(url.pathname)) {
      const body = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
      return body?.error?.code === "NOT_FOUND" ? PLAY_PAGE_MISSING : null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as PlayPublicMeta;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

/** Play's own head: name, icons, theme color, per-game share card, JSON-LD, and above-the-fold fonts. */
function playHead(
  resolved: {
    title: string;
    description: string;
    canonical: string;
    image: string;
    imageWidth: number;
    imageHeight: number;
    imageType: string;
    imageAlt: string;
    noindex: boolean;
    jsonLd: Record<string, unknown> | null;
  },
) {
  const title = escapeAttribute(resolved.title);
  const description = escapeAttribute(resolved.description);
  const page = escapeAttribute(resolved.canonical);
  const card = escapeAttribute(resolved.image);
  const imageType = escapeAttribute(resolved.imageType);
  const imageAlt = escapeAttribute(resolved.imageAlt);
  const parts = [
    `<link rel="icon" type="image/svg+xml" href="/play/favicon.svg?v=glint" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/play/icon-32.png?v=glint" />`,
    `<link rel="apple-touch-icon" href="/play/apple-touch-icon.png?v=glint" />`,
    // Every Glint page (the arcade, Studio and Kids) uses the platform's grounds and follows the
    // device until application-branding.js applies the member's own choice.
    `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5efe3" />`,
    `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#15120e" />`,
    `<meta name="description" content="${description}" />`,
    ...(resolved.noindex ? [`<meta name="robots" content="noindex, follow" />`] : []),
    `<meta property="og:site_name" content="Glint" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${page}" />`,
    `<meta property="og:image" content="${card}" />`,
    `<meta property="og:image:type" content="${imageType}" />`,
    `<meta property="og:image:alt" content="${imageAlt}" />`,
    `<meta property="og:image:width" content="${resolved.imageWidth}" />`,
    `<meta property="og:image:height" content="${resolved.imageHeight}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${card}" />`,
  ];
  if (resolved.jsonLd && !resolved.noindex) {
    const serialized = JSON.stringify(resolved.jsonLd).replace(/</g, "\\u003c");
    parts.push(`<script type="application/ld+json">${serialized}</script>`);
  }
  return parts.join("");
}

const PLAY_LLMS_TXT = `# Glint SDK (llms.txt)

Glint (https://glint.joinfoundry.xyz) hosts self-contained browser games on https://games.joinfoundry.xyz inside a strict zero-network sandbox.

## Live Documentation & Studio Tools via Foundry MCP (Recommended for AI Agents)
Connect to Foundry's public MCP endpoint (no sign-in required) to pull complete rules, CLI usage, publishing requirements, full TypeScript API signatures, engine guides, and error diagnostics:
- Public MCP URL: https://api.joinfoundry.xyz/mcp/public
- Public tools: play_sdk_rules (sections: all, limits, sandbox, manifest, multiplayer, cli, publishing), play_sdk_api (topic: all, overview, lifecycle, meter, demo, system, player, saves, achievements, leaderboards, multiplayer, input), play_sdk_engine_guide, play_sdk_diagnose
- Authenticated Studio tools (https://api.joinfoundry.xyz/mcp, marketplace:read / marketplace:write): play_list_my_games, play_studio_game_config, play_create_game, play_update_game, play_upsert_achievement, play_upsert_leaderboard

## Always Use the Latest @foundry-play/sdk Package First
Before scaffolding, validating, or publishing, verify you have the newest @foundry-play/sdk release (Node.js 20+):
- Check latest version: npm view @foundry-play/sdk version
- Always-latest one-off CLI (works in any folder and bypasses stale npx caches): npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play <command>
- Update project dependency: npm install @foundry-play/sdk@latest
- Update global install: npm install -g @foundry-play/sdk@latest
- Note: @foundry-play/sdk is a scoped package; bare "npx foundry-play ..." only works inside a project that already installed @foundry-play/sdk.

## Core Constraints
1. Bundle everything locally with relative paths (./assets/...). Zero external URLs, CDN scripts, Google Fonts, raw WebSockets, or WebRTC.
2. Put index.html and foundry-play.json (schema: https://glint.joinfoundry.xyz/schemas/play-manifest-v1.json) at the ZIP root.
3. Budgets: <= 2.0 MB compressed initial boot ("Loads Fast" badge; warning at 1.6 MB; excludes lazy-loaded 3D models/audio/textures), <= 30 MB hard initial boot cap, <= 500 MB total, <= 30 MB per file, <= 10,000 files, ready within 15s.
4. Export uncompressed by default; Glint repackages uploads (<= 128 MB) with Brotli automatically (quality 11 for text/code <= 2 MB, quality 6 for larger text, quality 9 for binary <= 256 KB, quality 5 for binary > 256 KB).
5. Package X-Ray inspects every build: normal minified web-game JS bundles are allowed (not flagged as obfuscation), and URLs inside source code comments and Foundry's $schema are ignored.
6. Call await FoundryPlay.init(), report sdk.lifecycle.loadingProgress(0..1), call sdk.lifecycle.ready(), halt rendering/audio on onPause, clamp DPR with Math.min(window.devicePixelRatio || 1, sdk.system.getHints().maxDpr), and obey sdk.system.isMuted() / onMuteChange().
7. Use sdk.saves (4 slots, 1 MB total) instead of localStorage for isolated cloud saves.
8. Use sdk.multiplayer (2-16 players + up to 32 spectators, 20 msg/s, 4 KB/msg, host-authoritative with onHostChange) for online multiplayer. Glint automatically renders a collapsible Room, Text Chat, and Voice Chat sidebar beside the game iframe when multiplayer.online.enabled=true; do not build duplicate chat/voice UI, just handle live iframe resize smoothly.
9. Keep capabilities.threads: false unless SharedArrayBuffer / multithreaded WASM is strictly required.
10. Controller support & remapping: declare inputs.gamepad.actions in foundry-play.json (or call sdk.input.defineActions) and read remapped inputs with sdk.input.poll(0). Glint provides an in-game Controller button and Glint Account controller hub where players can use any USB/Bluetooth controller, remap physical buttons and sticks, rebind game actions, choose Xbox/PlayStation/Nintendo glyphs, and sync mappings across devices.
11. Where It Plays (Desktop Only / Desktop and Mobile / Mobile Only): Desktop Only games are strictly hidden and blocked on mobile web and the mobile app. If your game supports mobile screens and touch controls, set inputs.mobileOptimized: true (or --mobile-optimized true / Desktop and Mobile under Where It Plays in Glint Studio) so it appears on desktop, mobile web, and the mobile app with the Optimized for Mobile badge.

## CLI Workflow (Build, Validate, and Agent-Assisted Publish)
- Scaffold: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play init [vanilla-ts|phaser|threejs|kaplay|multiplayer-ts|godot|unity] [dir]
- Local Emulator & Multi-Player Room Lab: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play preview [dir] [--players 2]
- Certify build before upload: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate [dir|zip] --json
- Inspect project & candidate cover images before asking the developer: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish [dir] --inspect --json
- List Studio games: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play games --json
- Create/update a game, upload 16:10 (>= 640x400) cover & screenshots (or --skip-cover), and push a build: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish [dir] --create --title "..." --version "1.0.0" --description "..." --genres "..." --cover ./cover.png --json
- Upload a build to an existing game: npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play upload [dir|zip] --game <id-or-slug> [--notes "..."] [--content-changed false]
- Create a personal token (marketplace:write): https://joinfoundry.xyz/workspace/agents
- Draft & waiting-to-publish games live in Glint Studio at https://glint.joinfoundry.xyz/studio (direct game page: https://glint.joinfoundry.xyz/studio/games/<gameId>). Content rating, rights confirmation, paid seller setup, and final Publish are completed in Glint Studio.
`;

/** Play's host serves only its own app, open to search engines, under Play's own name, icons,
 * sitemap, and per-game share cards. <html data-play> keeps Foundry's theme out from the first paint. */
async function playShell(request: Request, assets: Fetcher, url: URL, env?: ApplicationShellEnv): Promise<Response | undefined> {
  if (url.pathname === "/robots.txt") {
    return new Response(
      request.method === "HEAD" ? null : `User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n`,
      { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
    );
  }
  const sitemapShard = /^\/sitemap(?:-([1-9]\d*))?\.xml$/.exec(url.pathname);
  if (sitemapShard) {
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    if (!env?.API_BASE_URL) {
      return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
    }
    try {
      const shardSuffix = sitemapShard[1] ? `-${sitemapShard[1]}` : "";
      const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/play/public/sitemap${shardSuffix}.xml`);
      const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
      headers.set("Accept", "application/xml");
      const upstream = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (upstream.status === 404) return new Response("Not Found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      if (!upstream.ok) {
        return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
      }
      const xml = request.method === "HEAD" ? null : await upstream.text();
      return new Response(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
    }
  }
  if (url.pathname === "/llms.txt") return new Response(request.method === "HEAD" ? null : PLAY_LLMS_TXT, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (/^\/(?:assets|media|presentation-images|play|schemas|sdk)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // Glint Pass moved from /play-pass with the rename; old links and checkout returns keep working.
  if (url.pathname === "/play-pass") return Response.redirect(`${url.origin}/glint-pass${url.search}`, 301);
  // Search and AI crawlers get a public page itself in #root (glint-pages.tsx); everyone else
  // gets the shell with its short summary and no further reads.
  const crawlerPage = !!glintRoute(url.pathname);
  const [asset, metaRead, rendered] = await Promise.all([
    assets.fetch(new Request(new URL("/glint.html", url.origin), { headers: { Accept: "text/html" } })),
    fetchPlayMeta(request, url, env),
    crawlerPage && isPrerenderCrawler(request) ? glintPublicPage(request, url, env) : undefined,
  ]);
  // A game or creator that doesn't exist answers 404 for everyone; the app shows its own not-found page.
  const missing = metaRead === PLAY_PAGE_MISSING;
  const meta = missing ? null : metaRead;
  const page = missing ? undefined : rendered;
  const response = new Response(asset.body, missing ? { status: 404, statusText: "Not Found", headers: asset.headers } : asset);
  if (crawlerPage) response.headers.append("Vary", "User-Agent");
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  const isPlayLaunchPage = /^\/(?:games\/[a-z0-9-]{3,48}\/play|kids\/play\/[a-z0-9-]{3,48})$/.test(url.pathname);
  if (isPlayLaunchPage) {
    response.headers.set(
      "Permissions-Policy",
      'cross-origin-isolated=(self "https://games.joinfoundry.xyz"), fullscreen=(self "https://games.joinfoundry.xyz"), gamepad=(self "https://games.joinfoundry.xyz"), autoplay=(self "https://games.joinfoundry.xyz")',
    );
    if (url.searchParams.get("isolated") !== "0") {
      response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
      response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    }
  }

  const roomCode = (url.searchParams.get("room") || "").trim().toUpperCase();
  const hasRoomInvite = /^[A-Z0-9]{4,8}$/.test(roomCode);
  let title = meta?.title || "Glint";
  let description = meta?.description || PLAY_DESCRIPTION;
  if (hasRoomInvite && meta?.kind === "game" && meta.gameTitle) {
    title = `Join ${meta.gameTitle} · Glint`;
    // Keep private room invite codes out of link-preview crawlers and social cards.
    description = `You're invited to play ${meta.gameTitle} together in your browser.`;
  }
  const canonicalPath = meta?.canonicalPath || url.pathname;
  const canonical = `${url.origin}${canonicalPath}`;
  const validCover = typeof meta?.imagePath === "string" && SAFE_IMAGE_PATH.test(meta.imagePath) ? meta.imagePath : null;
  const image = validCover ? `${url.origin}${validCover}` : `${url.origin}/play/share-card.png?v=glint`;
  const imageWidth = validCover && meta?.imageWidth ? meta.imageWidth : 1200;
  const imageHeight = validCover && meta?.imageHeight ? meta.imageHeight : 630;
  const imageType = meta?.imageType || (validCover ? "image/webp" : "image/png");
  const imageAlt = meta?.imageAlt || title;
  const filteredSearch = url.pathname === "/search" && [...url.searchParams.keys()].length > 0;
  const noindex = !!meta?.noindex || hasRoomInvite || isPlayLaunchPage || filteredSearch;
  if (hasRoomInvite) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  } else if (noindex) {
    response.headers.set("X-Robots-Tag", "noindex, follow");
  }
  const agentPage = page && (await glintAgentPresentation(request, url, { html: page, title, description, canonical, noindex, jsonLd: meta?.jsonLd || null }));
  if (agentPage) {
    await response.body?.cancel();
    return agentPage;
  }

  const drop = { element: (element: Element) => { element.remove(); } };
  const result = new HTMLRewriter()
    .on("html", { element: element => { element.setAttribute("data-play", ""); } })
    .on("title", { element: element => { element.setInnerContent(title); element.setAttribute("data-foundry-path", url.pathname); } })
    .on('link[rel="icon"]', drop)
    .on('link[rel="apple-touch-icon"]', drop)
    .on('meta[name="theme-color"]', drop)
    .on('meta[name="description"]', drop)
    .on('meta[name="robots"]', drop)
    .on('meta[property^="og:"]', drop)
    .on('meta[name^="twitter:"]', drop)
    .on('link[rel="canonical"]', { element: element => { element.setAttribute("href", canonical); } })
    .on("head", {
      element: element => {
        element.append(
          playHead({ title, description, canonical, image, imageWidth, imageHeight, imageType, imageAlt, noindex, jsonLd: meta?.jsonLd || null }),
          { html: true },
        );
      },
    })
    // The game player fills the screen with no family bar, so its first paint has none either.
    .on("#family-bar-static", { element: element => { if (isPlayLaunchPage) element.remove(); } })
    .on("#root", {
      element: element => {
        // A plain copy of the page for crawlers that run no scripts: the page itself for search and
        // AI crawlers (glint-pages.tsx), otherwise or when it can't be read its short summary.
        // glint.html hides this class for every browser that runs scripts, before first paint;
        // the app replaces it once it starts.
        const crawlerCopy = page ?? meta?.ssrHtml;
        if (crawlerCopy && !isPlayLaunchPage) {
          element.setInnerContent(`<div class="glint-crawler-fallback">${crawlerCopy}</div>`, { html: true });
        }
      },
    })
    .transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
export async function applicationShell(request: Request, assets: Fetcher, env?: ApplicationShellEnv): Promise<Response | undefined> {
  const url = new URL(request.url), alloy = isAlloyHostname(url.hostname);
  if (isPlayHostname(url.hostname)) return playShell(request, assets, url, env);
  if (!alloy) return;
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : alloyRobots(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:assets|media|presentation-images|evidence|licenses)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // Search and AI crawlers get the page read from the public API as plain HTML (dynamic rendering,
  // worker/alloy-public.ts). People get the shell as before, with no API read.
  const crawler = isPrerenderCrawler(request);
  const [asset, page] = await Promise.all([assets.fetch(new Request(new URL("/alloy.html", url.origin), { headers: { Accept: "text/html" } })), crawler ? alloyPage(request, url, env) : undefined]);
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex, nofollow"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  response.headers.append("Vary", "User-Agent");
  const result = page ? renderAlloyPage(response, page) : new HTMLRewriter().on("title", { element: element => { element.setInnerContent("Alloy"); } }).on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", "/media/alloy-mark.svg?v=bond"); } }).on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } }).transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
