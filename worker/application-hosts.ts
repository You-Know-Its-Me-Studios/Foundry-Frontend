import { ALLOY_ORIGIN, isAlloyHostname, isPlayHostname } from "../src/domain/origins";
const accountPath = /^\/(?:sign-in(?:\/mfa)?|register|verify-email|forgot-password|reset-password|onboarding)\/?$/;
export function applicationHostRedirect(request: Request): Response | undefined {
  const url = new URL(request.url), foundry = ["joinfoundry.xyz", "www.joinfoundry.xyz"].includes(url.hostname);
  if (foundry && (/^\/alloy\//.test(url.pathname) || accountPath.test(url.pathname) && url.searchParams.get("app") === "alloy")) {
    const target = new URL(ALLOY_ORIGIN); target.pathname = url.pathname.replace(/^\/alloy(?=\/|$)/, "") || "/"; target.search = url.search;
    return new Response(null, { status: 308, headers: { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  const prefix = isAlloyHostname(url.hostname) ? "/alloy" : undefined;
  if (prefix && (url.pathname === prefix || url.pathname.startsWith(prefix + "/"))) {
    url.pathname = url.pathname.slice(prefix.length) || "/";
    return new Response(null, { status: 308, headers: { Location: url.href, "Cache-Control": "no-store" } });
  }
}
const PLAY_DESCRIPTION = "Indie games you play right in your browser. Free games, paid games and Play Pass.";
const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** Play's own head: name, icons, theme color, share card and the two fonts used above the fold. */
function playHead(url: URL) {
  const page = escapeAttribute(url.origin + url.pathname), card = escapeAttribute(`${url.origin}/play/share-card.png`);
  return [
    `<link rel="icon" type="image/svg+xml" href="/play/favicon.svg" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/play/icon-32.png" />`,
    `<link rel="apple-touch-icon" href="/play/apple-touch-icon.png" />`,
    `<link rel="preload" href="/play/fonts/kanit-latin-800-italic.woff2" as="font" type="font/woff2" crossorigin />`,
    `<link rel="preload" href="/play/fonts/nunito-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin />`,
    `<meta name="theme-color" content="#0b0a1a" />`,
    `<meta name="description" content="${PLAY_DESCRIPTION}" />`,
    `<meta property="og:site_name" content="Play" />`,
    `<meta property="og:title" content="Play" />`,
    `<meta property="og:description" content="${PLAY_DESCRIPTION}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${page}" />`,
    `<meta property="og:image" content="${card}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="Play" />`,
    `<meta name="twitter:description" content="${PLAY_DESCRIPTION}" />`,
    `<meta name="twitter:image" content="${card}" />`,
  ].join("");
}
const PLAY_LLMS_TXT = `# Foundry Play SDK (llms.txt)

Foundry Play (https://play.joinfoundry.xyz) hosts self-contained browser games on https://games.joinfoundry.xyz inside a strict zero-network sandbox.

## Live Documentation via Foundry MCP (Recommended for AI Agents)
Connect to Foundry's public MCP endpoint (no sign-in required) to pull exact rules, API signatures, engine guides, and error diagnostics on demand:
- Public MCP URL: https://api.joinfoundry.xyz/mcp/public
- Public tools: play_sdk_rules, play_sdk_api, play_sdk_engine_guide, play_sdk_diagnose
- Authenticated Studio config (https://api.joinfoundry.xyz/mcp, marketplace:read): play_studio_game_config

## Core Constraints
1. Bundle everything locally with relative paths (./assets/...). Zero external URLs, CDN scripts, Google Fonts, raw WebSockets, or WebRTC.
2. Put index.html and foundry-play.json (schema: https://play.joinfoundry.xyz/schemas/play-manifest-v1.json) at the ZIP root.
3. Budgets: <= 5 MB initial boot ("Loads Fast" badge), <= 15 MB recommended, <= 30 MB hard initial boot cap, <= 250 MB total, <= 1,500 files, ready within 15s.
4. Export uncompressed by default; Play repackages uploads with Brotli-11 automatically.
5. Call await FoundryPlay.init(), report sdk.lifecycle.loadingProgress(0..1), call sdk.lifecycle.ready(), halt rendering/audio on onPause, and obey sdk.system.isMuted() / onMuteChange().
6. Use sdk.saves (4 slots, 1 MB total) instead of localStorage for isolated cloud saves.
7. Use sdk.multiplayer (2-16 players + spectators, 20 msg/s, 4 KB/msg, host-authoritative with onHostChange) for online multiplayer.
8. Keep capabilities.threads: false unless SharedArrayBuffer / multithreaded WASM is strictly required.

## CLI Workflow
- Scaffold: npx foundry-play init [vanilla-ts|phaser|threejs|kaplay|multiplayer-ts|godot|unity]
- Local Emulator & Multi-Player Room Lab: npx foundry-play preview [--players 2]
- Certify build before upload: npx foundry-play validate --json
- Upload to Play Studio: npx foundry-play upload --game <id-or-slug>
`;

/** Play's host serves only its own app, open to search engines, under Play's own name, icons and
 * share card. <html data-play> keeps Foundry's theme out from the first paint. The full-screen
 * player page is cross-origin isolated, for games that need advanced browser features. */
async function playShell(request: Request, assets: Fetcher, url: URL): Promise<Response | undefined> {
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : "User-agent: *\nAllow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (url.pathname === "/llms.txt") return new Response(request.method === "HEAD" ? null : PLAY_LLMS_TXT, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (/^\/(?:assets|media|presentation-images|play|schemas|sdk)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = await assets.fetch(new Request(new URL("/index.html", url.origin), { headers: { Accept: "text/html" } }));
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  if (/^\/games\/[a-z0-9-]{3,48}\/play$/.test(url.pathname) && url.searchParams.get("isolated") !== "0") {
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  }
  const drop = { element: (element: Element) => { element.remove(); } };
  const result = new HTMLRewriter()
    .on("html", { element: element => { element.setAttribute("data-play", ""); } })
    .on("title", { element: element => { element.setInnerContent("Play"); element.setAttribute("data-foundry-path", url.pathname); } })
    .on('link[rel="icon"]', drop)
    .on('link[rel="apple-touch-icon"]', drop)
    .on('link[rel="preload"][as="font"]', drop)
    .on('meta[name="theme-color"]', drop)
    .on('meta[name="description"]', drop)
    .on('meta[property^="og:"]', drop)
    .on('meta[name^="twitter:"]', drop)
    .on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } })
    .on("head", { element: element => { element.append(playHead(url), { html: true }); } })
    .transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
export async function applicationShell(request: Request, assets: Fetcher): Promise<Response | undefined> {
  const url = new URL(request.url), alloy = isAlloyHostname(url.hostname);
  if (isPlayHostname(url.hostname)) return playShell(request, assets, url);
  if (!alloy) return;
  if (url.pathname === "/robots.txt") return new Response(request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  if (/^\/(?:assets|media|presentation-images|evidence|licenses)\/|^\/(?:application-branding\.js|favicon\.ico|manifest\.webmanifest)$/.test(url.pathname)) return;
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = await assets.fetch(new Request(new URL("/index.html", url.origin), { headers: { Accept: "text/html" } }));
  const response = new Response(asset.body, asset);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("X-Robots-Tag", "noindex, nofollow"); response.headers.set("Referrer-Policy", "no-referrer"); response.headers.delete("ETag");
  const result = new HTMLRewriter().on("title", { element: element => { element.setInnerContent("Alloy"); } }).on('link[rel="icon"]', { element: element => { element.setAttribute("type", "image/svg+xml"); element.setAttribute("href", "/media/alloy-mark.svg?v=copper"); } }).on('link[rel="canonical"]', { element: element => { element.setAttribute("href", url.origin + url.pathname); } }).transform(response);
  return request.method === "HEAD" ? new Response(null, result) : result;
}
