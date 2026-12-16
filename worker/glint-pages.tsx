import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server.browser";
import { Link, StaticRouter } from "react-router-dom";
import { AppContext, type AppState } from "../src/app/state";
import { PageResourceCache } from "../src/app/resources";
import { PublicApiBase } from "../src/app/publicApiBase";
import { emptyPublicView } from "../src/app/publicSnapshot";
import { services } from "../src/services";
import { glintPath, renderingOnHost } from "../src/domain/origins";
import type { RobotsDirective } from "../src/domain/seo";
import {
  glintBrowseParams,
  type GlintBrowseResults,
  type GlintGamePage,
  type GlintGenre,
  type GlintHome,
  type GlintLeaderboardEntry,
  type GlintPublicAchievement,
  type GlintReview,
} from "../src/glint/api";
import {
  AccessActionView,
  AchievementsView,
  BrowseHeader,
  BrowseResults,
  GameCreator,
  GameDetailSections,
  GameFactsPanel,
  GameHeadCopy,
  GameScreenshots,
  GenreChips,
  LeaderboardsView,
  MoreFromCreator,
  PassBandView,
  PassDetails,
  PassHeader,
  PassIncluded,
  PassOfferView,
  PassReviewButton,
  GlintCreatorView,
  GlintHomeView,
  Proofline,
  RatingsView,
  StageCover,
  XRayCard,
  browseLabel,
  hasBrowseFilters,
  readBrowseQuery,
  type GlintCreatorChannel,
  type GlintPassState,
} from "../src/glint/public-view";
import { GLINT_SITE_LINKS, GlintFooter } from "../src/glint/footer";
import { projectContent, renderAgentDocument, type AgentSite } from "./agent-document";
import { identifyAgent } from "./agent-identity";
import { recordAgentRequest } from "./agent-metrics";
import { publicReadHeaders } from "./edge-identity";

/*
 * Glint's public pages for search and AI crawlers (dynamic rendering: isPrerenderCrawler in
 * crawler-policy.ts). The page is rendered from the same public endpoints the app reads and with
 * the app's own components (src/glint/public-view.tsx), at the same URL, so it says what a
 * signed-out visitor on a desktop computer sees, less controls that only work with scripts.
 * People get the application shell. Any failed read leaves a crawler the short summary from
 * /glint/public/meta.
 */

type GlintEnv = { API_BASE_URL?: string; PAYMENT_JOB_SECRET?: string };
export type GlintRoute =
  | { kind: "home" }
  | { kind: "browse"; genre?: string }
  | { kind: "game"; slug: string }
  | { kind: "creator"; handle: string }
  | { kind: "pass" }
  | { kind: "jams" }
  | { kind: "jam"; slug: string };

/** The public Glint page an address shows, if the edge renders it. The game player is not one. */
export function glintRoute(pathname: string): GlintRoute | undefined {
  if (pathname === "/") return { kind: "home" };
  if (pathname === "/search") return { kind: "browse" };
  if (pathname === "/glint-pass") return { kind: "pass" };
  if (pathname === "/jams") return { kind: "jams" };
  const jam = /^\/jams\/([a-z0-9_-]{1,80})$/i.exec(pathname);
  if (jam) return { kind: "jam", slug: jam[1] };
  const genre = /^\/genres\/([a-z0-9-]+)$/.exec(pathname);
  if (genre) return { kind: "browse", genre: genre[1] };
  const game = /^\/games\/([a-z0-9-]{3,48})$/.exec(pathname);
  if (game) return { kind: "game", slug: game[1] };
  const creator = /^\/creators\/([a-zA-Z0-9_.-]{1,60})$/.exec(pathname);
  if (creator) return { kind: "creator", handle: creator[1] };
}

/** One page's reads share this budget, so the page waits no longer than the reads allow. */
const READ_BUDGET_MS = 3000;
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const id = (value: string) => encodeURIComponent(value);

function reader(request: Request, env: GlintEnv & { API_BASE_URL: string }) {
  const base = env.API_BASE_URL.replace(/\/+$/, "");
  const signal = AbortSignal.timeout(READ_BUDGET_MS);
  return async function read<T>(path: string, valid: (value: unknown) => boolean): Promise<T> {
    const endpoint = new URL(`${base}${path}`);
    const headers = await publicReadHeaders(endpoint, request, env.PAYMENT_JOB_SECRET);
    const response = await fetch(endpoint, { headers, redirect: "manual", cache: "no-store", signal });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
      await response.body?.cancel();
      throw new Error(`${endpoint.pathname} answered ${response.status}`);
    }
    const text = await response.text();
    if (text.length > 2_000_000) throw new Error(`${endpoint.pathname} is too large`);
    const value: unknown = JSON.parse(text);
    if (!valid(value)) throw new Error(`${endpoint.pathname} has an unexpected shape`);
    return value as T;
  };
}

const isCard = (value: unknown) =>
  isObject(value) &&
  typeof value.slug === "string" &&
  typeof value.title === "string" &&
  typeof value.description === "string" &&
  typeof value.price === "number" &&
  Array.isArray(value.genres) &&
  Array.isArray(value.screenshots) &&
  Array.isArray(value.controls) &&
  isObject(value.creator) &&
  isObject(value.rating);
const isCards = (value: unknown) => Array.isArray(value) && value.every(isCard);
const isGenres = (value: unknown) =>
  isObject(value) && Array.isArray(value.items) && value.items.every(item => isObject(item) && typeof item.value === "string" && typeof item.label === "string");
const isHome = (value: unknown) =>
  isObject(value) &&
  (value.featured === null || isCard(value.featured)) &&
  (value.personalized === undefined || typeof value.personalized === "boolean") &&
  (value.catalogTotal === undefined || typeof value.catalogTotal === "number") &&
  ["continuing", "trending", "newest"].every(key => isCards(value[key])) &&
  ["recommended", "activeNow", "multiplayer", "onSale", "rising", "topRated"].every(
    key => value[key] === undefined || isCards(value[key]),
  ) &&
  Array.isArray(value.genres) &&
  Array.isArray(value.rows) &&
  value.rows.every(row => isObject(row) && typeof row.genre === "string" && isCards(row.items));
const isPass = (value: unknown) =>
  isObject(value) && isObject(value.offer) && typeof value.offer.monthly === "number" && typeof value.offer.annual === "number" && isObject(value.status);
const isResults = (value: unknown) => isObject(value) && isCards(value.items) && typeof value.total === "number";
const isGamePage = (value: unknown) =>
  isObject(value) &&
  isCard(value.game) &&
  isObject(value.creator) &&
  isObject(value.creator.proofline) &&
  isObject(value.viewer) &&
  isObject(value.meter) &&
  typeof value.plays === "number" &&
  typeof value.updatedAt === "string" &&
  isCards(value.more);
const isChannel = (value: unknown) =>
  isObject(value) && isObject(value.creator) && isObject(value.creator.proofline) && typeof value.creator.name === "string" && isCards(value.games);
const isReviews = (value: unknown) => isObject(value) && Array.isArray(value.items);
const isAchievements = (value: unknown) => isObject(value) && Array.isArray(value.items) && typeof value.total === "number";
const isScores = (value: unknown) => isObject(value) && Array.isArray(value.entries);
type GlintJamSummary = {
  id: string;
  slug: string;
  title: string;
  theme: string;
  description: string;
  badgeTitle?: string;
  submissionCount?: number;
};
type GlintJamDetail = {
  jam: GlintJamSummary;
  host: { name: string; handle: string } | null;
  submissions: { id: string; gameTitle: string; gameSlug: string; authorName: string; pitch: string; voteCount: number; averageScore: number }[];
};
const isJamSummary = (value: unknown) =>
  isObject(value) && typeof value.slug === "string" && typeof value.title === "string" && typeof value.theme === "string" && typeof value.description === "string";
const isJamList = (value: unknown) => isObject(value) && Array.isArray(value.items) && value.items.every(isJamSummary);
const isJamDetail = (value: unknown) => isObject(value) && isJamSummary(value.jam) && Array.isArray(value.submissions);

const noAction = async (): Promise<never> => {
  throw new Error("Glint's crawler pages do not perform account actions.");
};
const ignore = () => {};

/** The arcade's frame around a page, as ArcadeShell draws it without the signed-in navigation. */
function GlintDocument({ location, apiBase, children }: { location: string; apiBase: string; children: ReactNode }) {
  const app: AppState = {
    application: "foundry",
    data: emptyPublicView(),
    resources: new PageResourceCache(),
    providers: [],
    account: null,
    appLoading: false,
    publicPresentation: true,
    services,
    refresh: noAction,
    refreshAccount: noAction,
    refreshNotifications: noAction,
    act: noAction,
    toast: ignore,
  };
  return (
    <StaticRouter location={location}>
      <PublicApiBase.Provider value={apiBase}>
        <AppContext.Provider value={app}>
          <div className="glint-site glint-arcade-site" data-surface="glint" data-density="comfortable">
            <div className="glint-arcade-body">
              <div className="glint-arcade-column">
                <main className="glint-main" id="main">
                  {children}
                </main>
                <GlintFooter />
              </div>
            </div>
          </div>
        </AppContext.Provider>
      </PublicApiBase.Provider>
    </StaticRouter>
  );
}

async function pageBody(route: GlintRoute, url: URL, read: ReturnType<typeof reader>): Promise<ReactNode> {
  const genresOf = () => read<{ items: GlintGenre[] }>("/glint/genres", isGenres).then(value => value.items);
  switch (route.kind) {
    case "home": {
      const [home, pass] = await Promise.all([
        read<GlintHome>("/glint/home", isHome),
        read<GlintPassState>("/glint/pass", isPass).catch(() => undefined),
      ]);
      // As in the app, the Glint Pass band is left out when its offer can't be read.
      return <GlintHomeView home={home} passBand={<PassBandView pass={pass} />} />;
    }
    case "browse": {
      const query = readBrowseQuery(url.searchParams);
      const [genres, results] = await Promise.all([
        genresOf(),
        read<GlintBrowseResults>(`/glint/games?${glintBrowseParams({ ...query, genre: route.genre })}`, isResults),
      ]);
      return (
        <div className="glint-page glint-browse">
          <BrowseHeader back={!!(query.q || route.genre)} label={browseLabel(genres, route.genre, query.q)} total={results.total} />
          <GenreChips genres={genres} active={route.genre} />
          <BrowseResults items={results.items} genres={genres} hasFilters={hasBrowseFilters(query)} q={query.q} />
        </div>
      );
    }
    case "creator": {
      const [channel, genres] = await Promise.all([read<GlintCreatorChannel>(`/glint/creators/${id(route.handle)}`, isChannel), genresOf()]);
      return <GlintCreatorView channel={channel} genres={genres} onFollowChange={ignore} />;
    }
    case "pass": {
      const { offer } = await read<GlintPassState>("/glint/pass", isPass);
      return (
        <div className="glint-page glint-pass">
          <PassHeader />
          <div className="glint-pass-layout">
            <PassOfferView offer={offer} annual={false} action={<PassReviewButton offer={offer} annual={false} />} />
            <PassIncluded />
          </div>
          <PassDetails />
        </div>
      );
    }
    case "jams": {
      const { items } = await read<{ items: GlintJamSummary[] }>("/glint/jams", isJamList);
      return (
        <div className="glint-page glint-jams">
          <header className="glint-page-head">
            <h1>Glint Game Jams</h1>
            <p className="glint-lede">
              Branded community and studio game jams with browser-playable galleries, voting, and participant profile badges.
            </p>
          </header>
          {items.length ? (
            <ul className="glint-reviews">
              {items.map(jam => (
                <li key={jam.id || jam.slug}>
                  <h2>
                    <Link to={glintPath(`/jams/${encodeURIComponent(jam.slug)}`)}>{jam.title}</Link>
                  </h2>
                  <p>
                    <strong>Theme:</strong> {jam.theme}
                    {typeof jam.submissionCount === "number" ? ` · ${jam.submissionCount} ${jam.submissionCount === 1 ? "entry" : "entries"}` : ""}
                  </p>
                  <p className="glint-muted">{jam.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="glint-muted">No active game jams yet.</p>
          )}
        </div>
      );
    }
    case "jam": {
      const detail = await read<GlintJamDetail>(`/glint/jams/${id(route.slug)}`, isJamDetail);
      const { jam, host, submissions } = detail;
      return (
        <div className="glint-page glint-jams">
          <header className="glint-page-head">
            <Link className="glint-back-link" to={glintPath("/jams")}>
              All Game Jams
            </Link>
            <h1>{jam.title}</h1>
            <p className="glint-lede">
              Theme: {jam.theme}
              {jam.badgeTitle ? ` · Participant Badge: ${jam.badgeTitle}` : ""}
              {host ? ` · Hosted by ${host.name}` : ""}
            </p>
          </header>
          <section className="glint-section">
            <p>{jam.description}</p>
          </section>
          <section className="glint-section">
            <h2>Submitted Browser Games ({submissions.length})</h2>
            {submissions.length ? (
              <ul className="glint-reviews">
                {submissions.map(sub => (
                  <li key={sub.id}>
                    <p>
                      <Link to={glintPath(`/games/${encodeURIComponent(sub.gameSlug)}`)}>
                        <strong>{sub.gameTitle}</strong>
                      </Link>{" "}
                      <span className="glint-muted">by {sub.authorName}</span>
                    </p>
                    {sub.pitch && <p>{sub.pitch}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="glint-muted">No games submitted yet.</p>
            )}
          </section>
        </div>
      );
    }
    case "game": {
      const slug = id(route.slug);
      const [data, genres, reviews] = await Promise.all([
        read<GlintGamePage>(`/glint/games/${slug}`, isGamePage),
        genresOf(),
        read<{ items: GlintReview[] }>(`/glint/games/${slug}/reviews?page=1`, isReviews),
      ]);
      const boards = Array.isArray(data.leaderboards) ? data.leaderboards : [];
      const achievementCount = data.achievementCount || 0;
      const [achievements, scores] = await Promise.all([
        achievementCount > 0
          ? read<{ total: number; unlockedCount: number; items: GlintPublicAchievement[] }>(`/glint/games/${slug}/achievements`, isAchievements)
          : undefined,
        boards[0]
          ? read<{ entries: GlintLeaderboardEntry[] }>(`/glint/games/${slug}/sdk/leaderboards/${id(boards[0].key)}?scope=all&limit=25`, isScores)
          : undefined,
      ]);
      const { game } = data;
      return (
        <div className="glint-page glint-game">
          <header className="glint-game-head">
            <GameHeadCopy data={data} genres={genres} />
            <GameCreator creator={data.creator} onFollowChange={ignore} />
          </header>
          <div className="glint-game-layout">
            <div className="glint-game-stage">
              <div className="glint-stage">
                <StageCover game={game} />
              </div>
              <GameScreenshots game={game} />
            </div>
            <aside className="glint-game-side" aria-label="Play this game">
              <div className="glint-game-panel">
                <AccessActionView
                  data={data}
                  identityVerified={false}
                  me={{ signedIn: false }}
                  mobileScreen={false}
                  passOffer={null}
                  isPreview={false}
                  inviteCode={url.searchParams.get("room")}
                  roomFullNotice={false}
                  purchasePending={false}
                  buying={false}
                  busy={false}
                  buyPanel={null}
                  onSignIn={ignore}
                />
              </div>
              <GameFactsPanel data={data} />
            </aside>
            <div className="glint-game-body">
              <GameDetailSections game={game} />
              <LeaderboardsView
                boards={boards}
                activeKey={boards[0]?.key || ""}
                scope="all"
                loading={false}
                entries={scores?.entries || []}
                me={null}
              />
              <AchievementsView count={achievementCount} loading={false} value={achievements} />
              <RatingsView loading={false} items={reviews.items} />
              <div className="glint-game-plates">
                <XRayCard xray={data.xray} />
                <Proofline proofline={data.creator.proofline} />
              </div>
            </div>
          </div>
          <MoreFromCreator data={data} />
        </div>
      );
    }
  }
}

/** The page's controls do nothing until the app starts, so a reader without scripts sees them off. */
const disableControls = (html: string) =>
  html.replace(/<(button|input|select|textarea)\b([^>]*?)(\/?)>/g, (tag, name: string, attributes: string, slash: string) =>
    /\sdisabled(?:=|\s|$)/.test(attributes) ? tag : `<${name}${attributes} disabled=""${slash}>`,
  );

/** The crawler copy of a public Glint page (its <main> inside the arcade frame), or undefined when
 * the address isn't one or a read fails. */
export async function glintPublicPage(request: Request, url: URL, env?: GlintEnv): Promise<string | undefined> {
  const route = glintRoute(url.pathname);
  if (!route || !env?.API_BASE_URL) return undefined;
  const apiBase = env.API_BASE_URL;
  try {
    const body = await pageBody(route, url, reader(request, { ...env, API_BASE_URL: apiBase }));
    const markup = renderingOnHost(url.hostname, () =>
      renderToStaticMarkup(
        <GlintDocument location={url.pathname + url.search} apiBase={apiBase}>
          {body}
        </GlintDocument>,
      ),
    );
    return disableControls(markup);
  } catch (error) {
    console.error("Glint crawler page unavailable", url.pathname, error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure");
    return undefined;
  }
}

/** Glint's name and its footer's destinations, for the agent presentation's header. */
const GLINT_SITE: AgentSite = { name: "Glint", links: GLINT_SITE_LINKS };

/** The agent presentation of a public Glint page for a verified AI agent, built from the same
 * crawler copy, title, description, canonical URL and robots directive everyone else receives.
 * Unverified agents, search engines and people get the standard page; so does any address with a
 * query string. */
export async function glintAgentPresentation(
  request: Request,
  url: URL,
  page: {
    html?: string;
    title: string;
    description: string;
    canonical: string;
    noindex: boolean;
    jsonLd: Record<string, unknown> | null;
  },
): Promise<Response | undefined> {
  if (!page.html || url.search || !glintRoute(url.pathname)) return undefined;
  const started = Date.now();
  const identity = await identifyAgent(request);
  if (!identity) return undefined;
  if (!identity.verified) {
    recordAgentRequest({ identity, representation: "standard", path: url.pathname, durationMs: Date.now() - started });
    return undefined;
  }
  const robots: RobotsDirective = page.noindex ? "noindex, follow" : "index, follow";
  const html = renderAgentDocument({
    title: page.title,
    description: page.description,
    canonical: page.canonical,
    robots,
    content: projectContent(page.html),
    structuredData: page.jsonLd && !page.noindex ? JSON.stringify(page.jsonLd).replace(/</g, "\\u003c") : undefined,
    site: GLINT_SITE,
  });
  const body = new TextEncoder().encode(html);
  recordAgentRequest({ identity, representation: "agent", path: url.pathname, status: 200, bytes: body.byteLength, durationMs: Date.now() - started });
  return new Response(request.method === "HEAD" ? null : body, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      Vary: "User-Agent",
      "X-Foundry-Representation": "agent",
      "Content-Type": "text/html; charset=utf-8",
      Link: `<${page.canonical}>; rel="canonical"`,
      ...(page.noindex ? { "X-Robots-Tag": robots } : {}),
    },
  });
}
