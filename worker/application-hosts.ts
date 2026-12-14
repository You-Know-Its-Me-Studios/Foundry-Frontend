import { FOUNDRY_ORIGIN, isAlloyHostname, isGlintHostname } from "../src/domain/origins";
import { isFoundryHost } from "../src/domain/site-hosts";
import { publicReadHeaders } from "./edge-identity";
import { glintAgentPresentation, glintPublicPage, glintRoute } from "./glint-pages";
import { alloyLlms, alloyPage, alloyRobots, isSocialUnfurlBot, renderAlloyPage } from "./alloy-public";
import { isPrerenderCrawler } from "./crawler-policy";

export interface ApplicationShellEnv {
  API_BASE_URL?: string;
  PAYMENT_JOB_SECRET?: string;
}

interface GlintPublicMeta {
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
const glintStaticAsset = /^\/glint\/(?:fonts\/|.*\.(?:woff2?|svg|png|jpe?g|webp|ico|css|js|json|webmanifest)$)/i;
const alloyLegacyStaticAsset = /^\/(?:assets|media|presentation-images|evidence|licenses)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/;
const glintLegacyStaticAsset = /^\/(?:assets|media|presentation-images|schemas|sdk)\/|^\/(?:ads\.txt|application-branding\.js|favicon\.ico|manifest\.webmanifest|llms\.txt)$/;
const retiredGlintPlaytests = /^\/(?:glint\/)?studio\/playtests(?:\/.*)?$/;
const isRetiredGlintLibraryPlaytests = (url: URL) =>
  /^\/(?:glint\/)?library\/?$/.test(url.pathname) &&
  (url.searchParams.get("tab") === "playtests" || url.searchParams.get("view") === "playtests");
export function applicationHostRedirect(request: Request): Response | undefined {
  const url = new URL(request.url);
  if (isGlintHostname(url.hostname)) {
    if (retiredGlintPlaytests.test(url.pathname)) {
      return new Response(null, { status: 301, headers: { Location: `${FOUNDRY_ORIGIN}/testing${url.search}`, "Cache-Control": "no-store" } });
    }
    if (isRetiredGlintLibraryPlaytests(url)) {
      return new Response(null, { status: 301, headers: { Location: `${FOUNDRY_ORIGIN}/workspace/testing`, "Cache-Control": "no-store" } });
    }
    if (glintStaticAsset.test(url.pathname) || glintLegacyStaticAsset.test(url.pathname)) return;
    const stripped = url.pathname.replace(/^\/glint(?=\/|$)/, "") || "/";
    const target = new URL(FOUNDRY_ORIGIN);
    target.pathname = stripped === "/" ? "/glint" : `/glint${stripped}`;
    target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  if (isAlloyHostname(url.hostname)) {
    if (alloyLegacyStaticAsset.test(url.pathname)) return;
    const target = new URL(FOUNDRY_ORIGIN);
    if (accountPath.test(url.pathname)) {
      target.pathname = url.pathname;
    } else {
      const stripped = url.pathname.replace(/^\/alloy(?=\/|$)/, "") || "/";
      target.pathname = stripped === "/" ? "/alloy" : `/alloy${stripped}`;
    }
    target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
}
const GLINT_DESCRIPTION = "Free and paid indie games that play in your browser, plus Player Pass.";
const GLINT_META_PATH = /^\/(?:$|search$|glint-pass$|help$|jams(?:\/[a-z0-9_-]{1,80})?$|games\/[a-z0-9-]{3,48}(?:\/play)?$|creators\/[a-zA-Z0-9_.-]{1,60}$|genres\/[a-z0-9-]+$)/;
const SAFE_IMAGE_PATH = /^\/presentation-images\/[a-zA-Z0-9_-]{1,160}\/[a-f0-9]{32}\/\d{1,4}\.webp$/;
const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The meta read's answer for a game or creator page whose game or creator doesn't exist. */
const GLINT_PAGE_MISSING = "missing";
const GLINT_RECORD_PATH = /^\/(?:games\/[a-z0-9-]{3,48}|creators\/[a-zA-Z0-9_.-]{1,60})$/;

async function fetchGlintJamsMeta(request: Request, url: URL, env: ApplicationShellEnv, prefix = ""): Promise<GlintPublicMeta | typeof GLINT_PAGE_MISSING | null> {
  if (!env.API_BASE_URL) return null;
  const base = env.API_BASE_URL.replace(/\/+$/, "");
  if (url.pathname === "/jams") {
    const title = "Game Jams · Glint | Foundry";
    const description = "Branded community and studio game jams on Glint with browser-playable galleries, voting, and participant badges.";
    let listHtml = "";
    try {
      const endpoint = new URL(`${base}/glint/jams`);
      const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
      const res = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = (await res.json()) as { items?: { slug?: string; title?: string; theme?: string }[] };
        const items = Array.isArray(data?.items) ? data.items.filter(item => typeof item?.slug === "string" && typeof item?.title === "string") : [];
        if (items.length) {
          listHtml = `<ul>${items.slice(0, 30).map(item => `<li><a href="${prefix}/jams/${encodeURIComponent(item.slug!)}">${escapeHtml(item.title!)}</a>${item.theme ? ` · ${escapeHtml(item.theme)}` : ""}</li>`).join("")}</ul>`;
        }
      }
    } catch {
      /* Serve clean jam directory metadata even if the upstream list times out. */
    }
    return {
      kind: "page",
      title,
      description,
      canonicalPath: "/jams",
      noindex: false,
      jsonLd: null,
      ssrHtml: `<main data-ssr="glint-jams"><h1>Glint Game Jams</h1><p>${escapeHtml(description)}</p>${listHtml}</main>`,
    };
  }
  const jamMatch = /^\/jams\/([a-z0-9_-]{1,80})$/i.exec(url.pathname);
  if (!jamMatch) return null;
  const slug = jamMatch[1];
  try {
    const endpoint = new URL(`${base}/glint/jams/${encodeURIComponent(slug)}`);
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
    const res = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (res.status === 404) return GLINT_PAGE_MISSING;
    if (res.ok) {
      const data = (await res.json()) as {
        jam?: { slug?: string; title?: string; theme?: string; description?: string; startsAt?: string; votingClosesAt?: string };
        submissions?: { gameTitle?: string; gameSlug?: string; authorName?: string }[];
      };
      if (data?.jam && typeof data.jam.title === "string") {
        const jam = data.jam;
        const jamTitle = data.jam.title;
        const canonicalPath = `/jams/${jam.slug || slug}`;
        const theme = typeof jam.theme === "string" ? jam.theme.trim() : "";
        const descRaw = typeof jam.description === "string" ? jam.description.trim() : "";
        const description = (descRaw ? (theme ? `Theme: ${theme}. ${descRaw}` : descRaw) : `Play browser game entries and vote in ${jamTitle} on Glint.`).slice(0, 240);
        const subs = Array.isArray(data.submissions) ? data.submissions.filter(s => typeof s?.gameTitle === "string" && typeof s?.gameSlug === "string") : [];
        const subsHtml = subs.length
          ? `<ul>${subs.slice(0, 50).map(s => `<li><a href="${prefix}/games/${encodeURIComponent(s.gameSlug!)}">${escapeHtml(s.gameTitle!)}</a>${s.authorName ? ` by ${escapeHtml(s.authorName)}` : ""}</li>`).join("")}</ul>`
          : "";
        return {
          kind: "page",
          title: `${jamTitle} · Glint Game Jam | Foundry`,
          description,
          canonicalPath,
          noindex: false,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "Event",
            name: jamTitle,
            description,
            ...(jam.startsAt ? { startDate: jam.startsAt } : {}),
            ...(jam.votingClosesAt ? { endDate: jam.votingClosesAt } : {}),
            eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
            location: { "@type": "VirtualLocation", url: `${url.origin}${prefix}${canonicalPath}` },
          },
          ssrHtml: `<main data-ssr="glint-jam"><h1>${escapeHtml(jamTitle)}</h1>${theme ? `<p>Theme: ${escapeHtml(theme)}</p>` : ""}${descRaw ? `<p>${escapeHtml(descRaw)}</p>` : ""}${subsHtml}</main>`,
        };
      }
    }
  } catch {
    /* Fall back to generic jam metadata on transient upstream failures. */
  }
  return {
    kind: "page",
    title: "Game Jam · Glint | Foundry",
    description: "Play browser game entries and vote in Glint Game Jams.",
    canonicalPath: url.pathname,
    noindex: false,
    jsonLd: null,
    ssrHtml: null,
  };
}

async function fetchGlintMeta(request: Request, url: URL, env?: ApplicationShellEnv, prefix = ""): Promise<GlintPublicMeta | typeof GLINT_PAGE_MISSING | null> {
  if (!env?.API_BASE_URL || !GLINT_META_PATH.test(url.pathname)) return null;
  if (url.pathname === "/jams" || /^\/jams\/[a-z0-9_-]{1,80}$/i.test(url.pathname)) {
    return fetchGlintJamsMeta(request, url, env, prefix);
  }
  try {
    const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/glint/public/meta`);
    endpoint.searchParams.set("path", url.pathname);
    if (url.pathname === "/search" && [...url.searchParams.keys()].length > 0) {
      endpoint.searchParams.set("hasFilters", "1");
    }
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
    const res = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (res.status === 404 && GLINT_RECORD_PATH.test(url.pathname)) {
      const body = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
      return body?.error?.code === "NOT_FOUND" ? GLINT_PAGE_MISSING : null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as GlintPublicMeta;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

/** Glint's own head: name, icons, theme color, per-game share card, JSON-LD, and above-the-fold fonts. */
function glintHead(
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
    `<link rel="icon" type="image/svg+xml" href="/media/foundry-mark.svg?v=unified" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/glint/icon-32.png?v=unified" />`,
    `<link rel="apple-touch-icon" href="/glint/apple-touch-icon.png?v=unified" />`,
    // Every Glint page (the arcade, Studio and Kids) starts in Foundry's light ground unless
    // the foundry_theme=dark cookie is set and applied by application-branding.js before paint.
    `<meta name="theme-color" content="#f0f0ec" />`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${page}" />`,
    ...(resolved.noindex ? [`<meta name="robots" content="noindex, follow" />`] : []),
    `<meta property="og:site_name" content="Foundry" />`,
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

const GLINT_LLMS_TXT = `# Glint SDK (llms.txt)

Glint (https://joinfoundry.xyz/glint) hosts self-contained browser games on https://games.joinfoundry.xyz inside a strict zero-network sandbox.

## Live Documentation & Studio Tools via Foundry MCP (Recommended for AI Agents)
Connect to Foundry's public MCP endpoint (no sign-in required) to pull complete rules, CLI usage, publishing requirements, full TypeScript API signatures, engine guides, and error diagnostics:
- Public MCP URL: https://api.joinfoundry.xyz/mcp/public
- Public tools: glint_sdk_rules (sections: all, limits, sandbox, manifest, multiplayer, cli, publishing), glint_sdk_api (topic: all, overview, lifecycle, meter, demo, system, player, saves, achievements, leaderboards, multiplayer, input), glint_sdk_engine_guide, glint_sdk_diagnose
- Authenticated Studio tools (https://api.joinfoundry.xyz/mcp, marketplace:read / marketplace:write): glint_list_my_games, glint_studio_game_config, glint_create_game, glint_update_game, glint_upsert_achievement, glint_upsert_leaderboard

## Always Use the Latest @foundry-ykims/foundry Package First
The Glint SDK and CLI ship in the unified modular @foundry-ykims/foundry npm package (Node.js 20+):
- Interactive guided setup (Spacebar to pick modules, Enter to install locally or globally): npx @foundry-ykims/foundry
- Modular JS/TS import: import { Glint } from "@foundry-ykims/foundry/glint";
- Check latest version: npm view @foundry-ykims/foundry version
- Run Glint CLI directly from any folder: npx @foundry-ykims/foundry glint <command> (or npx --yes --prefer-online @foundry-ykims/foundry@latest glint <command> to bypass stale npx caches)
- Install/update project dependency: npm install @foundry-ykims/foundry@latest
- Install/update global CLI (installs both foundry and glint CLIs): npm install --global @foundry-ykims/foundry@latest

## Core Constraints
1. Bundle everything locally with relative paths (./assets/...). Zero external URLs, CDN scripts, Google Fonts, raw WebSockets, or WebRTC.
2. Put index.html and glint.json (schema: https://joinfoundry.xyz/schemas/glint-manifest-v1.json) at the ZIP root.
3. Budgets: <= 2.0 MB compressed initial boot ("Loads Fast" badge; warning at 1.6 MB; excludes lazy-loaded 3D models/audio/textures), <= 30 MB hard initial boot cap, <= 500 MB total, <= 30 MB per file, <= 10,000 files, ready within 15s.
4. Export uncompressed by default; Glint repackages uploads (<= 128 MB) with Brotli automatically (quality 11 for text/code <= 2 MB, quality 6 for larger text, quality 9 for binary <= 256 KB, quality 5 for binary > 256 KB).
5. Package X-Ray inspects every build: normal minified web-game JS bundles are allowed (not flagged as obfuscation), and URLs inside source code comments and Foundry's $schema are ignored.
6. Call await Glint.init(), report sdk.lifecycle.loadingProgress(0..1), call sdk.lifecycle.ready(), halt rendering/audio on onPause, clamp DPR with Math.min(window.devicePixelRatio || 1, sdk.system.getHints().maxDpr), and obey sdk.system.isMuted() / onMuteChange().
7. Use sdk.saves (4 slots, 1 MB total) instead of localStorage for isolated cloud saves.
8. Use sdk.multiplayer (2-16 players + up to 32 spectators, 20 msg/s, 4 KB/msg, host-authoritative with onHostChange) for online multiplayer. Glint automatically renders a collapsible Room, Text Chat, and Voice Chat sidebar beside the game iframe when multiplayer.online.enabled=true; do not build duplicate chat/voice UI, just handle live iframe resize smoothly.
9. Keep capabilities.threads: false unless SharedArrayBuffer / multithreaded WASM is strictly required.
10. Controller support & remapping: declare inputs.gamepad.actions in glint.json (or call sdk.input.defineActions) and read remapped inputs with sdk.input.poll(0). Glint provides an in-game Controller button and Foundry Account Settings controller hub where players can use any USB/Bluetooth controller, remap physical buttons and sticks, rebind game actions, choose Xbox/PlayStation/Nintendo glyphs, and sync mappings across devices.
11. Where It Plays (Desktop Only / Desktop and Mobile / Mobile Only): Desktop Only games are strictly hidden and blocked on mobile web and the mobile app. If your game supports mobile screens and touch controls, set inputs.mobileOptimized: true (or --mobile-optimized true / Desktop and Mobile under Where It Plays in Glint Studio) so it appears on desktop, mobile web, and the mobile app with the Optimized for Mobile badge.

## CLI Workflow (Build, Validate, and Agent-Assisted Publish)
- Interactive guided setup (Spacebar to pick modules, Enter to install locally or globally): npx @foundry-ykims/foundry
- Scaffold: npx @foundry-ykims/foundry glint init [vanilla-ts|phaser|threejs|kaplay|multiplayer-ts|godot|unity] [dir]
- Local Emulator & Multi-Player Room Lab: npx @foundry-ykims/foundry glint preview [dir] [--players 2]
- Certify build before upload: npx @foundry-ykims/foundry glint validate [dir|zip] --json
- Inspect project & candidate cover images before asking the developer: npx @foundry-ykims/foundry glint publish [dir] --inspect --json
- List Studio games: npx @foundry-ykims/foundry glint games --json
- Create/update a game, upload 16:10 (>= 640x400) cover & screenshots (or --skip-cover), and push a build: npx @foundry-ykims/foundry glint publish [dir] --create --title "..." --version "1.0.0" --description "..." --genres "..." --cover ./cover.png --json
- Upload a build to an existing game: npx @foundry-ykims/foundry glint upload [dir|zip] --game <id-or-slug> [--notes "..."] [--content-changed false]
- Create a personal token (marketplace:write): https://joinfoundry.xyz/workspace/agents
- Draft & waiting-to-publish games live in Glint Studio at https://joinfoundry.xyz/glint/studio (direct game page: https://joinfoundry.xyz/glint/studio/games/<gameId>). Content rating, rights confirmation, paid seller setup, and final Publish are completed in Glint Studio.
`;

/** Glint edge shell: serves the unified SPA (index.html on joinfoundry.xyz/glint/*, or glint.html
 * on legacy host), with per-game share cards, JSON-LD, COOP/COEP launch headers, and crawler HTML. */
async function glintShell(request: Request, assets: Fetcher, url: URL, env?: ApplicationShellEnv, underPath = false): Promise<Response | undefined> {
  const prefix = underPath ? "/glint" : "";
  const subPath = underPath
    ? (url.pathname.replace(/^\/glint(?=\/|$)/, "").replace(/\/+$/, "") || "/")
    : url.pathname;
  const subUrl = new URL(url.href);
  subUrl.pathname = subPath;
  if (!underPath && subPath === "/robots.txt") {
    return new Response(
      request.method === "HEAD" ? null : `User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n`,
      { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
    );
  }
  const sitemapShard = /^\/sitemap(?:-([1-9]\d*))?\.xml$/.exec(subPath);
  if (sitemapShard) {
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    if (!env?.API_BASE_URL) {
      return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
    }
    try {
      const shardSuffix = sitemapShard[1] ? `-${sitemapShard[1]}` : "";
      const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/glint/public/sitemap${shardSuffix}.xml`);
      const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
      headers.set("Accept", "application/xml");
      const upstream = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (upstream.status === 404) return new Response("Not Found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      if (!upstream.ok) {
        return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
      }
      const xmlBytes = new TextEncoder().encode(await upstream.text());
      return new Response(request.method === "HEAD" ? null : xmlBytes, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Length": String(xmlBytes.byteLength),
          "Cache-Control": "public, max-age=300, no-transform",
          "X-Content-Type-Options": "nosniff",
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
        },
      });
    } catch {
      return new Response("Sitemap temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "60" } });
    }
  }
  if (subPath === "/llms.txt") return new Response(request.method === "HEAD" ? null : GLINT_LLMS_TXT, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  const glintTwin = /^\/games\/([a-z0-9-]{3,48})\.(md|json)$/.exec(subPath);
  if (glintTwin && env?.API_BASE_URL && ["GET", "HEAD"].includes(request.method)) {
    const [, slug, ext] = glintTwin;
    const canonical = `${url.origin}${prefix}/games/${slug}`;
    try {
      const endpoint = new URL(`${env.API_BASE_URL.replace(/\/+$/, "")}/glint/games/${encodeURIComponent(slug)}`);
      const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
      const upstream = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(3000) });
      if (upstream.status === 404) {
        return new Response("Not Found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      }
      if (!upstream.ok) {
        return new Response("Glint game temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      }
      const data = (await upstream.json()) as {
        game?: {
          id?: string;
          slug?: string;
          title?: string;
          summary?: string;
          description?: string;
          price?: number;
          genres?: string[];
          controls?: string[];
          playCount?: number;
          rating?: { average?: number; count?: number };
          creator?: { name?: string; handle?: string };
        };
      };
      const g = data.game;
      if (!g) {
        return new Response("Not Found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      }
      const commonHeaders: Record<string, string> = {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        "X-Robots-Tag": "noindex",
        Link: `<${canonical}>; rel="canonical"`,
      };
      if (ext === "json") {
        const body = JSON.stringify({ url: canonical, playUrl: `${canonical}/play`, game: g }, null, 2);
        return new Response(request.method === "HEAD" ? null : body, {
          status: 200,
          headers: { ...commonHeaders, "Content-Type": "application/json; charset=utf-8" },
        });
      }
      const priceText = typeof g.price === "number" && g.price > 0 ? `$${(g.price / 100).toFixed(2)}` : "Free";
      const lines = [
        `# ${g.title || slug}`,
        "",
        `- URL: ${canonical}`,
        `- Play in Browser: ${canonical}/play`,
        `- Price: ${priceText}`,
        ...(g.creator?.name ? [`- Creator: ${g.creator.name}${g.creator.handle ? ` (@${g.creator.handle})` : ""}`] : []),
        ...(Array.isArray(g.genres) && g.genres.length ? [`- Genres: ${g.genres.join(", ")}`] : []),
        ...(Array.isArray(g.controls) && g.controls.length ? [`- Controls: ${g.controls.join(", ")}`] : []),
        ...(g.summary ? ["", g.summary] : []),
        ...(g.description ? ["", "## About", "", g.description] : []),
        "",
      ];
      return new Response(request.method === "HEAD" ? null : lines.join("\n"), {
        status: 200,
        headers: { ...commonHeaders, "Content-Type": "text/markdown; charset=utf-8" },
      });
    } catch {
      return new Response("Glint game temporarily unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    }
  }
  if (!underPath && /^\/(?:assets|media|presentation-images|glint|schemas|sdk)\/|^\/(?:ads\.txt|application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (underPath && (glintStaticAsset.test(url.pathname) || /^\/glint\/(?:schemas|sdk)\//.test(url.pathname))) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // Search and AI crawlers get a public page itself in #root (glint-pages.tsx); everyone else
  // gets the shell with its short summary and no further reads.
  const crawlerPage = !!glintRoute(subPath);
  const entryHtml = underPath ? "/index.html" : "/glint.html";
  const [asset, metaRead, rendered] = await Promise.all([
    assets.fetch(new Request(new URL(entryHtml, url.origin), { headers: { Accept: "text/html" } })),
    fetchGlintMeta(request, subUrl, env, prefix),
    crawlerPage && isPrerenderCrawler(request) ? glintPublicPage(request, subUrl, env) : undefined,
  ]);
  // A game or creator that doesn't exist answers 404 for everyone; the app shows its own not-found page.
  const missing = metaRead === GLINT_PAGE_MISSING;
  const meta = missing ? null : metaRead;
  const page = missing ? undefined : rendered;
  const response = new Response(asset.body, missing ? { status: 404, statusText: "Not Found", headers: asset.headers } : asset);
  if (crawlerPage) response.headers.append("Vary", "User-Agent");
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  const isGlintLaunchPage = /^\/(?:games\/[a-z0-9-]{3,48}\/play|kids\/play\/[a-z0-9-]{3,48})$/.test(subPath);
  if (isGlintLaunchPage) {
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
  let title = meta?.title || "Glint | Foundry";
  let description = meta?.description || GLINT_DESCRIPTION;
  if (hasRoomInvite && meta?.kind === "game" && meta.gameTitle) {
    title = `Join ${meta.gameTitle} · Glint | Foundry`;
    // Keep private room invite codes out of link-preview crawlers and social cards.
    description = `You're invited to play ${meta.gameTitle} together in your browser.`;
  }
  const rawCanonicalPath = meta?.canonicalPath || subPath;
  const canonicalPath = underPath
    ? rawCanonicalPath === "/"
      ? "/glint"
      : rawCanonicalPath.startsWith("/glint")
        ? rawCanonicalPath
        : `/glint${rawCanonicalPath}`
    : rawCanonicalPath;
  const canonical = `${url.origin}${canonicalPath}`;
  const validCover = typeof meta?.imagePath === "string" && SAFE_IMAGE_PATH.test(meta.imagePath) ? meta.imagePath : null;
  const image = validCover ? `${url.origin}${validCover}` : `${url.origin}/glint/share-card.png?v=unified`;
  const imageWidth = validCover && meta?.imageWidth ? meta.imageWidth : 1200;
  const imageHeight = validCover && meta?.imageHeight ? meta.imageHeight : 630;
  const imageType = meta?.imageType || (validCover ? "image/webp" : "image/png");
  const imageAlt = meta?.imageAlt || title;
  const filteredSearch = subPath === "/search" && [...url.searchParams.keys()].length > 0;
  const noindex = !!meta?.noindex || hasRoomInvite || isGlintLaunchPage || filteredSearch;
  if (hasRoomInvite) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  } else if (noindex) {
    response.headers.set("X-Robots-Tag", "noindex, follow");
  }
  const agentPage = page && (await glintAgentPresentation(request, subUrl, { html: page, title, description, canonical, noindex, jsonLd: meta?.jsonLd || null }));
  if (agentPage) {
    await response.body?.cancel();
    return agentPage;
  }

  const crawlerCopy = page ?? meta?.ssrHtml;
  const hideFallbackStyle = underPath && crawlerCopy && !isGlintLaunchPage
    ? `<style>html[data-theme] .glint-crawler-fallback{display:none}</style>`
    : "";
  const drop = { element: (element: Element) => { element.remove(); } };
  const result = new HTMLRewriter()
    .on("html", { element: element => { element.setAttribute("data-glint", ""); } })
    .on("title", { element: element => { element.setInnerContent(title); element.setAttribute("data-foundry-path", url.pathname); } })
    .on('link[rel="icon"]', drop)
    .on('link[rel="apple-touch-icon"]', drop)
    .on('meta[name="theme-color"]', drop)
    .on('meta[name="description"]', drop)
    .on('meta[name="robots"]', drop)
    .on('meta[property^="og:"]', drop)
    .on('meta[name^="twitter:"]', drop)
    .on('link[rel="canonical"]', drop)
    .on("head", {
      element: element => {
        element.append(
          glintHead({ title, description, canonical, image, imageWidth, imageHeight, imageType, imageAlt, noindex, jsonLd: meta?.jsonLd || null }) + hideFallbackStyle,
          { html: true },
        );
      },
    })
    // The game player fills the screen with no family bar, so its first paint has none either.
    .on("#family-bar-static", { element: element => { if (isGlintLaunchPage) element.remove(); } })
    .on("#root", {
      element: element => {
        // A plain copy of the page for crawlers that run no scripts: the page itself for search and
        // AI crawlers (glint-pages.tsx), otherwise or when it can't be read its short summary.
        // The hidden-on-data-theme rule hides this for browsers running scripts before first paint;
        // the app replaces it once it starts.
        if (crawlerCopy && !isGlintLaunchPage) {
          element.setInnerContent(`<div class="glint-crawler-fallback">${crawlerCopy}</div>`, { html: true });
        }
      },
    })
    .transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
export async function applicationShell(request: Request, assets: Fetcher, env?: ApplicationShellEnv): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (isGlintHostname(url.hostname)) return glintShell(request, assets, url, env, false);
  const platform = isFoundryHost(url.hostname) && !isAlloyHostname(url.hostname);
  if (
    platform &&
    /^\/glint(?:\/|$)/.test(url.pathname) &&
    !glintStaticAsset.test(url.pathname) &&
    !retiredGlintPlaytests.test(url.pathname) &&
    !isRetiredGlintLibraryPlaytests(url)
  ) {
    return glintShell(request, assets, url, env, true);
  }
  const alloyHost = isAlloyHostname(url.hostname);
  const alloyUnderPath = platform && /^\/alloy(?:\/|$)/.test(url.pathname);
  if (!alloyHost && !alloyUnderPath) return;
  const subPath = alloyUnderPath
    ? (url.pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/")
    : url.pathname;
  if (alloyHost && subPath === "/robots.txt") return new Response(request.method === "HEAD" ? null : alloyRobots(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (subPath === "/llms.txt") return new Response(request.method === "HEAD" ? null : alloyLlms(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (alloyHost && alloyLegacyStaticAsset.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // Search, AI, and social unfurl crawlers get the page read from the public API with full Open Graph
  // cards and plain HTML (worker/alloy-public.ts). People get the unified SPA shell with no API read.
  const crawler = isPrerenderCrawler(request) || isSocialUnfurlBot(request);
  const subUrl = new URL(url.href);
  subUrl.pathname = subPath;
  const entryHtml = alloyUnderPath ? "/index.html" : "/alloy.html";
  const alloyBase = alloyUnderPath ? { origin: url.origin, prefix: "/alloy" } : { origin: url.origin, prefix: "" };
  const [asset, page] = await Promise.all([
    assets.fetch(new Request(new URL(entryHtml, url.origin), { headers: { Accept: "text/html" } })),
    crawler ? alloyPage(request, subUrl, env, alloyBase) : undefined,
  ]);
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex, nofollow"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  response.headers.append("Vary", "User-Agent");
  const result = page
    ? renderAlloyPage(response, page)
    : new HTMLRewriter()
        .on("title", { element: element => { element.setInnerContent("Alloy | Foundry"); element.setAttribute("data-foundry-path", url.pathname); } })
        .on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", "/media/foundry-mark.svg?v=unified"); } })
        .on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } })
        .transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
