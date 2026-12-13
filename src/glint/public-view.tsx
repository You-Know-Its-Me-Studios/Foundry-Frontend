import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CaretLeft, CaretRight, Check, GameController, Heart, LockSimple, Play, Star, Trophy } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/avatar";
import { MediaImage } from "../components/ui/media";
import { AiDisclosureSummary } from "../components/AiDisclosure";
import { ProoflineBadge } from "../components/BrandMarks";
import { IdentityGate } from "../components/IdentityGate";
import { ContentRatingSummary, RatingBadge } from "../components/RatingBadge";
import { isRestrictedRating } from "../domain/content-rating";
import { authenticationPath } from "../domain/application";
import { foundryUrl, glintPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  glintApi,
  glintDocumentUrl,
  priceLabel,
  sizeLabel,
  type GlintActiveSale,
  type GlintBrowseQuery,
  type GlintCard,
  type GlintGamePage as GamePageData,
  type GlintGenre,
  type GlintHome as GlintHomeData,
  type GlintLeaderboardEntry,
  type GlintMe,
  type GlintPassOffer,
  type GlintPassStatus,
  type GlintPublicAchievement,
  type GlintPublicLeaderboardDef,
  type GlintReview,
  type GlintSort,
  type GlintXRay,
} from "./api";
import { GlintEmpty, GlintLoader, SectionHead, SignalIcon } from "./brand";
import { formatBindingLabel, type GlintGamepadActionDef } from "./controller";
import { useSignIn } from "./sign-in";

/*
 * Glint's public page presentation: everything a signed-out visitor sees on the arcade home, game,
 * creator, Glint Pass, Browse and genre pages, rendered from the pages' loaded data. The app renders
 * these components after it loads that data in the browser; the edge (worker/glint-pages.tsx)
 * renders the same components from the same public endpoints for crawlers. Nothing here reads
 * browser state while rendering.
 */

export const genreLabel = (genres: GlintGenre[] | undefined, value: string) =>
  genres?.find(genre => genre.value === value)?.label || value;

/** Plain-text access line: Free, $6.00, or $6.00 · 15-min demo. */
export function gameMeta(game: GlintCard, genres?: GlintGenre[]) {
  const first = game.genres[0];
  const access = game.sale
    ? dollars(game.sale.price)
    : game.price > 0
      ? game.demo
        ? `${priceLabel(game.price)} · 15-min demo`
        : priceLabel(game.price)
      : "Free";
  const parts = [access];
  if (first) parts.push(genreLabel(genres, first));
  else if (game.creator?.name) parts.push(game.creator.name);
  return parts.join(" · ");
}

/**
 * Live activity label for Glint cards and detail panels.
 * Prefers open rooms / waiting players, else playing now. Never sums playing + waiting.
 * Uses a calm static live signal dot with zero pulsing animations.
 */
export function PresenceBadge({
  playingNow = 0,
  waitingPlayers = 0,
  openRooms = 0,
  compact = false,
}: {
  playingNow?: number;
  waitingPlayers?: number;
  openRooms?: number;
  compact?: boolean;
}) {
  if (!playingNow && !waitingPlayers && !openRooms) return null;
  const waiting = openRooms > 0 || waitingPlayers > 0;
  const label =
    waitingPlayers > 0
      ? `${waitingPlayers.toLocaleString("en-US")} looking for a match`
      : openRooms > 0
        ? compact
          ? `${openRooms} ${openRooms === 1 ? "room" : "rooms"} open`
          : `${openRooms.toLocaleString("en-US")} ${openRooms === 1 ? "room with seats open" : "rooms with seats open"}`
        : `${playingNow.toLocaleString("en-US")} playing now`;
  return (
    <span className={`glint-live-badge${waiting ? " is-waiting" : ""}`}>
      <span className="glint-live-dot" aria-hidden="true" />
      <span className="glint-num">{label}</span>
    </span>
  );
}

export function SaleBadge({ sale }: { sale?: GlintActiveSale | null }) {
  if (!sale) return null;
  return <span className="glint-sale-badge glint-num">-{sale.percent}%</span>;
}

export function Rating({ rating }: { rating: GlintCard["rating"] }) {
  if (!rating.count || rating.average === null) return <span className="glint-muted">No ratings yet</span>;
  return (
    <span className="glint-rating" aria-label={`Rated ${rating.average.toFixed(1)} out of 5 from ${rating.count} ratings`}>
      <Star size={14} weight="fill" aria-hidden="true" />
      <span className="glint-num">{rating.average.toFixed(1)}</span>
      <span className="glint-muted">({rating.count})</span>
    </span>
  );
}

/** A game's cover. Creators upload 16:10 art; frames show it centred in fixed ratios (16:9 tiles and
 * the 920 by 430 featured header), cropping its edges. */
export function Cover({
  game,
  priority = false,
  sizes = "(max-width: 639px) 80vw, (max-width: 1099px) 45vw, 340px",
}: {
  game: GlintCard;
  priority?: boolean;
  sizes?: string;
}) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="glint-cover-image" priority={priority} sizes={sizes} />
  ) : (
    <span className="glint-cover-blank" aria-hidden="true">
      {game.title.slice(0, 1).toUpperCase()}
      <SignalIcon />
    </span>
  );
}

/** First sentence or line of a game's About text. */
function oneLine(text: string) {
  const first = text.trim().split(/\n|(?<=[.!?])\s/)[0]?.trim() || "";
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}

/** What it costs to start playing, in the fewest words. */
function priceText(game: GlintCard) {
  return game.sale ? dollars(game.sale.price) : game.price > 0 ? priceLabel(game.price) : "Free";
}

/** "Mobile Only" or "Optimized for Mobile", for a game that plays on phones. */
const mobileLabel = (game: GlintCard) => (game.mobileOnly ? "Mobile Only" : "Optimized for Mobile");

/**
 * A game card: the 16:9 cover, then the title row with the wishlist control flush-right,
 * followed by the availability line and rating/presence badges. Nothing sits on the artwork. `lead`
 * is the large card that opens a wall and adds the game's first sentence.
 */
export function GameTile({
  game,
  tag,
  genres,
  wishlisted: initialWishlisted = false,
  lead = false,
}: {
  game: GlintCard;
  tag?: ReactNode;
  genres?: GlintGenre[];
  wishlisted?: boolean;
  lead?: boolean;
}) {
  const { account, toast } = useApp(), signIn = useSignIn();
  const [saved, setSaved] = useState(initialWishlisted);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSaved(initialWishlisted);
  }, [initialWishlisted]);

  const toggleSave = async () => {
    if (!account) {
      signIn();
      return;
    }
    setSaving(true);
    try {
      const result = await glintApi.wishlist(game.slug, !saved);
      setSaved(result.active);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update wishlist.");
    } finally {
      setSaving(false);
    }
  };

  const hasPresence = (game.playingNow || 0) > 0 || (game.waitingPlayers || 0) > 0 || (game.openRooms || 0) > 0;
  const ratingLabel = game.contentRating?.rating;
  const summary = lead ? oneLine(game.description) : "";

  return (
    <article className={`glint-tile${lead ? " glint-tile-lead" : ""}`}>
      <Link
        className="glint-tile-cover"
        to={glintPath(`/games/${game.slug}`)}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Cover
          game={game}
          priority={lead}
          sizes={lead ? "(max-width: 1099px) 92vw, 680px" : undefined}
        />
      </Link>
      <div className="glint-tile-body">
        <div className="glint-tile-head">
          <Link className="glint-tile-link" to={glintPath(`/games/${game.slug}`)}>
            <span className="glint-tile-title">{game.title}</span>
            {summary && <span className="glint-tile-summary">{summary}</span>}
            <span className="glint-tile-meta glint-num">
              {game.sale ? (
                <>
                  <s className="glint-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                  <strong className="glint-price-sale">{dollars(game.sale.price)}</strong>{" "}
                  <span className="glint-price-sale">(-{game.sale.percent}%)</span>
                  {game.demo ? " · 15-min demo" : ""}
                </>
              ) : (
                <>
                  {gameMeta(game, genres)}
                  {tag && typeof tag === "string" ? ` · ${tag}` : null}
                </>
              )}
            </span>
          </Link>
          <button
            type="button"
            className={`glint-tile-save${saved ? " is-saved" : ""}`}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${game.title} from wishlist` : `Save ${game.title} to wishlist`}
            disabled={saving}
            onClick={() => void toggleSave()}
          >
            <Heart size={16} weight={saved ? "fill" : "regular"} aria-hidden="true" />
          </button>
        </div>
        <div className="glint-tile-indicators">
          {ratingLabel ? (
            <RatingBadge rating={ratingLabel} tags={game.contentRating?.tags} size="small" />
          ) : (
            <span className="glint-rating-unrated">Unrated</span>
          )}
          {hasPresence ? (
            <PresenceBadge
              playingNow={game.playingNow}
              waitingPlayers={game.waitingPlayers}
              openRooms={game.openRooms}
              compact
            />
          ) : game.mobileOptimized ? (
            <span className="glint-mobile-badge">{mobileLabel(game)}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

type ShelfProps = { title: string; items: GlintCard[]; more?: string; genres?: GlintGenre[]; className?: string };

const shelfAction = (title: string, more?: string) =>
  more ? { to: more, label: "View all", ariaLabel: `View all ${title}` } : undefined;

/** A shelf: one row of game cards that scrolls sideways, with buttons to move a group at a time. */
export function GameRow({ title, items, more, genres, className }: ShelfProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const count = Math.min(items.length, 12);

  // The group buttons only appear while the shelf holds more than fits.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count]);

  if (!items.length) return null;
  const scrollGroup = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const delta = Math.max(240, Math.round(el.clientWidth * 0.85)) * dir;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };
  return (
    <section
      className={`glint-row${className ? ` ${className}` : ""}`}
      aria-label={title}
      data-scrolls={scrolls || undefined}
    >
      <div className="glint-shelf-header">
        <SectionHead title={title} action={shelfAction(title, more)} />
        <div className="glint-shelf-arrows" aria-label={`${title} shelf controls`}>
          <button
            type="button"
            className="glint-shelf-arrow"
            aria-label={`Previous ${title}`}
            onClick={() => scrollGroup(-1)}
          >
            <CaretLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="glint-shelf-arrow"
            aria-label={`Next ${title}`}
            onClick={() => scrollGroup(1)}
          >
            <CaretRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div ref={trackRef} className="glint-shelf-track" data-single={count === 1 ? "true" : undefined}>
        {items.slice(0, 12).map(game => (
          <GameTile key={game.id} game={game} genres={genres} />
        ))}
      </div>
    </section>
  );
}

/** A wall: one large card and the next eight around it. Short lists fall back to a shelf. */
function GameWall({ title, items, more, genres }: ShelfProps) {
  if (items.length < 5) return <GameRow title={title} items={items} more={more} genres={genres} />;
  const [lead, ...rest] = items;
  return (
    <section className="glint-wall" aria-label={title}>
      <SectionHead title={title} action={shelfAction(title, more)} />
      <div className="glint-wall-grid">
        <GameTile game={lead} genres={genres} lead />
        {rest.slice(0, 8).map(game => (
          <GameTile key={game.id} game={game} genres={genres} />
        ))}
      </div>
    </section>
  );
}

/** A high-score table: games in ranked order, ten at most, each row opening its game. */
function GameChart({ title, items, more }: ShelfProps) {
  if (!items.length) return null;
  const ranked = items.slice(0, 10);
  return (
    <section className="glint-chart" aria-label={title}>
      <SectionHead title={title} action={shelfAction(title, more)} />
      <ol
        className="glint-chart-list"
        style={{ "--glint-chart-rows": Math.ceil(ranked.length / 2) } as CSSProperties}
      >
        {ranked.map((game, index) => (
          <li key={game.id}>
            <Link className="glint-chart-row" to={glintPath(`/games/${game.slug}`)}>
              <span className="glint-chart-rank glint-num" aria-hidden="true">
                {index + 1}
              </span>
              <span className="glint-chart-art">
                <Cover game={game} sizes="150px" />
              </span>
              <span className="glint-chart-copy">
                <strong>{game.title}</strong>
                <span>{game.creator.name}</span>
              </span>
              <span className="glint-chart-price glint-num">{priceText(game)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Games the player has already started, as a strip of short tickets back into each one. */
function ContinueStrip({ items, genres }: { items: GlintCard[]; genres?: GlintGenre[] }) {
  if (!items.length) return null;
  return (
    <section className="glint-continue" aria-label="Continue Playing">
      <SectionHead
        title="Continue Playing"
        action={{ to: glintPath("/library"), label: "Library", ariaLabel: "Open your Library" }}
      />
      <ul className="glint-continue-list">
        {items.slice(0, 6).map(game => (
          <li key={game.id}>
            <Link className="glint-continue-item" to={glintPath(`/games/${game.slug}`)}>
              <span className="glint-continue-art">
                <Cover game={game} sizes="150px" />
              </span>
              <span className="glint-continue-copy">
                <strong>{game.title}</strong>
                <span className="glint-num">{gameMeta(game, genres)}</span>
              </span>
              <Play size={16} weight="fill" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GenreChips({ genres, active }: { genres: GlintGenre[]; active?: string }) {
  return (
    <nav className="glint-chips" aria-label="Genres">
      {genres.map(genre => (
        <Link
          key={genre.value}
          className={`glint-chip${active === genre.value ? " is-active" : ""}`}
          to={glintPath(`/genres/${genre.value}`)}
          aria-current={active === genre.value ? "page" : undefined}
        >
          {genre.label}
        </Link>
      ))}
    </nav>
  );
}

/** Glint Pass's offer and the viewer's subscription, as /glint/pass returns them. */
export type GlintPassState = { offer: GlintPassOffer; status: GlintPassStatus };

/** The Glint Pass band on the home page, for anyone without an active Pass. */
export function PassBandView({ pass }: { pass?: GlintPassState }) {
  if (!pass || pass.status.active) return null;
  const { offer } = pass;
  return (
    <section className="glint-band" aria-label="Glint Pass">
      <div className="glint-band-copy">
        <h2>Unmetered play on free games</h2>
        <p>
          Hosting browser builds and multiplayer relays costs money. Glint Pass is{" "}
          <span className="glint-num">{dollars(offer.monthly)}/month</span> (included with Pro and Studio) for unmetered free-game play.
          Paid games are bought once directly from their creators.
        </p>
      </div>
      <Link className="glint-button" to={glintPath("/glint-pass")}>
        See Glint Pass
      </Link>
    </section>
  );
}

/** The marquee: compact 2-column arcade cabinet stage with art left and play specs/launch right. */
function Marquee({ game, genres }: { game: GlintCard; genres?: GlintGenre[] }) {
  const summary = oneLine(game.description);
  const ctaLabel =
    game.price === 0
      ? "Play now"
      : game.demo
        ? "Try 15-minute demo"
        : `View game · ${priceLabel(game.sale ? game.sale.price : game.price)}`;

  return (
    <section className="glint-marquee glint-cabinet-stage" aria-label={`Featured game: ${game.title}`}>
      <Link className="glint-marquee-art" to={glintPath(`/games/${game.slug}`)} tabIndex={-1} aria-hidden="true">
        <Cover game={game} priority sizes="(max-width: 1099px) 100vw, 720px" />
      </Link>
      <div className="glint-cabinet-panel">
        <div className="glint-marquee-plate">
          <div className="glint-cabinet-eyebrow-row">
            <p className="glint-eyebrow">Featured</p>
            <PresenceBadge
              playingNow={game.playingNow}
              waitingPlayers={game.waitingPlayers}
              openRooms={game.openRooms}
            />
          </div>
          <h1 className="glint-marquee-title">
            <Link to={glintPath(`/games/${game.slug}`)}>{game.title}</Link>
          </h1>
          <p className="glint-marquee-by">
            by {game.creator.name} · <span className="glint-num">{gameMeta(game, genres)}</span>
          </p>
          {summary && <p className="glint-marquee-summary">{summary}</p>}
          <div className="glint-marquee-flags">
            {game.contentRating?.rating && (
              <RatingBadge rating={game.contentRating.rating} tags={game.contentRating.tags} size="small" />
            )}
            {game.build?.loadsFast && <span className="glint-spec-tag">Loads Fast</span>}
            {game.onlineMultiplayer && <span className="glint-spec-tag">Online Rooms</span>}
            {!game.onlineMultiplayer && game.multiplayer && <span className="glint-spec-tag">Multiplayer</span>}
            {game.controls?.includes("gamepad") && <span className="glint-spec-tag">Controller</span>}
            {game.controls?.includes("touch") && <span className="glint-spec-tag">Touch</span>}
            {game.mobileOptimized && <span className="glint-mobile-badge">{mobileLabel(game)}</span>}
            <SaleBadge sale={game.sale} />
            {game.rating.count > 0 && <Rating rating={game.rating} />}
          </div>
        </div>
        <div className="glint-cabinet-actions">
          <Link
            className="glint-button glint-button-accent glint-button-play glint-marquee-play"
            to={glintPath(`/games/${game.slug}`)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {ctaLabel}
          </Link>
          {game.onlineMultiplayer && (
            <Link className="glint-button" to={`${glintPath("/rooms")}?host=${encodeURIComponent(game.slug)}`}>
              Open Room
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

const GLINT_TERMS = [
  ["As a guest", "15 minutes of play each month on any free game, without an account."],
  ["With a free account", "5 hours every month, with cloud saves, achievements and leaderboards."],
  ["With Glint Pass", "No limit on free games. Paid games are separate purchases."],
] as const;

/** The arcade before its first game (or on mobile when only desktop games are published). */
function EmptyArcade({ passBand, desktopOnlyCount = 0 }: { passBand: ReactNode; desktopOnlyCount?: number }) {
  const desktopGamesLive = desktopOnlyCount > 0;
  return (
    <div className="glint-page glint-home">
      <section className="glint-opening" aria-labelledby="glint-opening-title">
        <div className="glint-opening-copy">
          <svg
            className="glint-opening-ribbon"
            viewBox="0 0 960 280"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient id="glint-hero-arc" x1="0%" y1="80%" x2="100%" y2="15%">
                <stop offset="0%" stopColor="var(--glow-2)" stopOpacity="0" />
                <stop offset="45%" stopColor="var(--accent)" stopOpacity="0.52" />
                <stop offset="80%" stopColor="var(--glow-2)" stopOpacity="0.48" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
              <filter id="glint-hero-blur" x="-10%" y="-30%" width="120%" height="160%">
                <feGaussianBlur stdDeviation="14" />
              </filter>
            </defs>
            <path
              d="M 180 265 C 430 165, 620 225, 980 35"
              fill="none"
              stroke="url(#glint-hero-arc)"
              strokeWidth="20"
              filter="url(#glint-hero-blur)"
            />
            <path
              d="M 180 265 C 430 165, 620 225, 980 35"
              fill="none"
              stroke="url(#glint-hero-arc)"
              strokeWidth="1.5"
            />
          </svg>
          <h1 id="glint-opening-title">
            {desktopGamesLive ? "No mobile-playable games yet." : "The arcade floor is open."}
          </h1>
          <p className="glint-lede">
            {desktopGamesLive
              ? `${desktopOnlyCount} ${desktopOnlyCount === 1 ? "desktop browser game is" : "desktop browser games are"} live on Glint right now. Open joinfoundry.xyz/glint on a desktop browser to play with keyboard, mouse, or controller.`
              : "Upload an HTML5 or WebGL ZIP in Glint Studio to ship the first playable build with Brotli-11 delivery, cloud saves, and multiplayer rooms."}
          </p>
          <div className="glint-actions">
            {desktopGamesLive ? (
              <>
                <a className="glint-button glint-button-accent glint-button-large" href={foundryUrl("/testing?target=glint")}>
                  Test Unreleased Games
                </a>
                <Link className="glint-button" to={glintPath("/studio")}>
                  Open Glint Studio
                </Link>
                <Link className="glint-button" to={glintPath("/help")}>
                  How Glint works
                </Link>
              </>
            ) : (
              <>
                <Link className="glint-button glint-button-accent glint-button-large" to={glintPath("/studio")}>
                  Open Glint Studio
                </Link>
                <a className="glint-button" href={foundryUrl("/testing?target=glint")}>
                  Test Unreleased Games
                </a>
                <Link className="glint-button" to={glintPath("/help")}>
                  How Glint works
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="glint-terms">
          <h2>How play time works</h2>
          <dl className="glint-terms-list">
            {GLINT_TERMS.map(([who, what]) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      {passBand}
    </div>
  );
}

/** The arcade home from /glint/home. `passBand` is the Glint Pass band; `arcadeBoard` carries
 * live leaderboards/medals for the featured game when configured. */
export function GlintHomeView({
  home,
  passBand,
  arcadeBoard,
}: {
  home: GlintHomeData;
  passBand: ReactNode;
  arcadeBoard?: ReactNode;
}) {
  const {
    featured,
    activeNow = [],
    continuing,
    multiplayer = [],
    onSale = [],
    trending,
    trendingStale = false,
    rising = [],
    topRated = [],
    newest,
    genres,
    rows,
    desktopOnlyCount = 0,
  } = home;
  if (!featured && !newest.length) return <EmptyArcade passBand={passBand} desktopOnlyCount={desktopOnlyCount} />;
  return (
    <div className="glint-page glint-home">
      <nav className="glint-arcade-bar" aria-label="Arcade filters and genres">
        <Link className="glint-chip is-active" to={glintPath("/search")}>
          All Games
        </Link>
        <Link className="glint-chip" to={`${glintPath("/search")}?multiplayer=1`}>
          Multiplayer
        </Link>
        <Link className="glint-chip" to={`${glintPath("/search")}?loadsFast=1`}>
          Loads Fast
        </Link>
        <Link className="glint-chip" to={`${glintPath("/search")}?control=gamepad`}>
          Controller
        </Link>
        <Link className="glint-chip" to={`${glintPath("/search")}?control=touch`}>
          Touch
        </Link>
        <Link className="glint-chip" to={`${glintPath("/search")}?price=free`}>
          Free
        </Link>
        {genres.slice(0, 8).map(genre => (
          <Link key={genre.value} className="glint-chip" to={glintPath(`/genres/${genre.value}`)}>
            {genre.label}
          </Link>
        ))}
      </nav>
      {featured && <Marquee game={featured} genres={genres} />}
      {arcadeBoard}
      <ContinueStrip items={continuing} genres={genres} />
      <GameRow title="Live Right Now" items={activeNow} more={`${glintPath("/search")}?sort=playing`} genres={genres} />
      <GameChart
        title={trendingStale ? "Popular" : "Trending Now"}
        items={trending}
        more={`${glintPath("/search")}?sort=trending`}
      />
      <GameRow title="Rising Indie Releases" items={rising} more={`${glintPath("/search")}?sort=new`} genres={genres} />
      <GameRow title="Top Rated" items={topRated} more={`${glintPath("/search")}?sort=rating`} genres={genres} />
      <GameWall title="New on Glint" items={newest} more={glintPath("/search")} genres={genres} />
      <GameRow title="Multiplayer" items={multiplayer} more={glintPath("/rooms")} genres={genres} />
      <GameRow title="On Sale" items={onSale} more={`${glintPath("/search")}?price=sale`} genres={genres} />
      <section className="glint-arcade-strip" aria-label="Arcade activities">
        <Link className="glint-arcade-strip-cell" to={glintPath("/rooms")}>
          <span className="glint-arcade-strip-kicker">MULTIPLAYER</span>
          <strong>Open Rooms</strong>
          <span>Join by room code or host a lobby.</span>
        </Link>
        <Link className="glint-arcade-strip-cell" to={glintPath("/jams")}>
          <span className="glint-arcade-strip-kicker">EVENTS</span>
          <strong>Game Jams</strong>
          <span>Timed browser build sprints and voting.</span>
        </Link>
        <a className="glint-arcade-strip-cell" href={foundryUrl("/testing?target=glint")}>
          <span className="glint-arcade-strip-kicker">PLAYTESTS</span>
          <strong>Test Unreleased Builds</strong>
          <span>Play draft builds and file bug reports.</span>
        </a>
        <Link className="glint-arcade-strip-cell" to={glintPath("/studio")}>
          <span className="glint-arcade-strip-kicker">DEVELOPERS</span>
          <strong>Studio &amp; SDK</strong>
          <span>Upload HTML5/WebGL builds, leaderboards, and rooms.</span>
        </Link>
      </section>
      {passBand}
      {rows.map(row => (
        <GameRow
          key={row.genre}
          title={genreLabel(genres, row.genre)}
          items={row.items}
          more={glintPath(`/genres/${row.genre}`)}
          genres={genres}
          className="glint-genre-row"
        />
      ))}
    </div>
  );
}

/** Browse and genre pages' query, read from the address the same way everywhere. */
export function readBrowseQuery(params: URLSearchParams) {
  const q = params.get("q") || "";
  const rawSort = params.get("sort");
  const sort: GlintSort =
    rawSort === "trending" || rawSort === "playing" || rawSort === "rating" || rawSort === "title" ? rawSort : "new";
  const rawPrice = params.get("price");
  const price =
    rawPrice === "free" || rawPrice === "paid" || rawPrice === "demo" || rawPrice === "sale" ? rawPrice : undefined;
  const rawMp = params.get("multiplayer");
  const multiplayer = rawMp === "1" || rawMp === "online" || rawMp === "local" ? rawMp : undefined;
  const rawControl = params.get("control");
  const control =
    rawControl === "keyboard" || rawControl === "gamepad" || rawControl === "touch" ? rawControl : undefined;
  const loadsFast = params.get("loadsFast") === "1" ? ("1" as const) : undefined;
  const mobileOptimized = params.get("mobileOptimized") === "1" ? ("1" as const) : undefined;
  const rawAi = params.get("aiFilter");
  const aiFilter =
    rawAi === "no-ai" || rawAi === "no-shipped-generated" || rawAi === "includes-ai" ? rawAi : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const cursor = params.get("cursor") || undefined;
  return { q, sort, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, page, cursor } satisfies GlintBrowseQuery;
}

/** Whether a Browse query narrows the games by anything but the search, genre, sort or page. */
export const hasBrowseFilters = (query: GlintBrowseQuery) =>
  !!(query.price || query.multiplayer || query.control || query.loadsFast || query.mobileOptimized || query.aiFilter);

/** The Browse page's heading: the genre, the search, or Browse games. */
export const browseLabel = (genres: GlintGenre[] | undefined, genre: string | undefined, q: string) =>
  genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "Browse games";

export function BrowseHeader({ back, label, total }: { back: boolean; label: string; total?: number }) {
  return (
    <header className="glint-page-head">
      {back && (
        <Link className="glint-back-link" to={glintPath("/search")}>
          All games
        </Link>
      )}
      <h1>{label}</h1>
      <p className="glint-page-count glint-num" role="status">
        {total === undefined ? "" : `${total.toLocaleString("en-US")} ${total === 1 ? "game" : "games"}`}
      </p>
    </header>
  );
}

/** Browse results once they have loaded: the grid, or why it is empty. */
export function BrowseResults({
  items,
  genres,
  hasFilters,
  q,
}: {
  items?: GlintCard[];
  genres?: GlintGenre[];
  hasFilters: boolean;
  q: string;
}) {
  return items && !items.length ? (
    <GlintEmpty title="No matching games">
      <p>
        {hasFilters
          ? "No games match those filters yet. Try clearing one."
          : q
            ? "Try another search term, or browse a genre."
            : "No games here yet."}
      </p>
    </GlintEmpty>
  ) : (
    <div className="glint-grid">
      {items?.map(game => (
        <GameTile key={game.id} game={game} genres={genres} />
      ))}
    </div>
  );
}

export function FollowButton({
  creatorId,
  following,
  self,
  onChange,
}: {
  creatorId: string;
  following: boolean;
  self: boolean;
  onChange: (on: boolean) => void;
}) {
  const { account, toast } = useApp(), signIn = useSignIn();
  const [busy, setBusy] = useState(false);
  if (self) return null;
  const toggle = async () => {
    if (!account) return signIn();
    setBusy(true);
    try {
      const result = await glintApi.follow(creatorId, !following);
      onChange(result.on);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Following didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      className={`glint-button${following ? " is-active" : ""}`}
      aria-pressed={following}
      disabled={busy}
      onClick={toggle}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}

export function Proofline({ proofline }: { proofline: { earned: boolean; identityVerified: boolean } }) {
  return (
    <section className="glint-card" aria-label="Proofline">
      <h2>Proofline</h2>
      <p>
        {proofline.earned
          ? "This creator has earned Proofline. Their identity is verified through Didit, they have published work and an active community, and their account is in good standing. Proofline cannot be bought."
          : proofline.identityVerified
            ? "This creator has verified their identity through Didit (free on Foundry). Full Proofline unlocks after shipping work with sustained community standing."
            : "This creator hasn't verified their identity or earned Proofline yet."}
      </p>
      <p className="glint-muted">
        {proofline.identityVerified ? "Didit identity verified" : "Identity not verified"}
      </p>
    </section>
  );
}

/** A creator's channel as /glint/creators/:handle returns it. */
export type GlintCreatorChannel = Awaited<ReturnType<typeof glintApi.creator>>;

/** A creator's page from /glint/creators/:handle. */
export function GlintCreatorView({
  channel,
  genres,
  onFollowChange,
}: {
  channel: GlintCreatorChannel;
  genres?: GlintGenre[];
  onFollowChange: (on: boolean) => void;
}) {
  const { creator, games, mobileOnlyGames, desktopOnlyGames = 0 } = channel;
  return (
    <div className="glint-page glint-creator-page">
      <header className="glint-channel">
        <Avatar person={creator} size="large" />
        <div className="glint-channel-copy">
          <h1>
            {creator.name}
            {creator.proofline.earned && (
              <>
                {" "}
                <ProoflineBadge size="small" earned label="Proofline Approved" />
              </>
            )}
          </h1>
          {creator.headline && <p className="glint-lede">{creator.headline}</p>}
          <dl className="glint-channel-counts">
            <div>
              <dt>Followers</dt>
              <dd className="glint-num">{creator.followers.toLocaleString("en-US")}</dd>
            </div>
            <div>
              <dt>Games</dt>
              <dd className="glint-num">{games.length}</dd>
            </div>
          </dl>
        </div>
        <FollowButton
          creatorId={creator.id}
          following={creator.viewerFollows}
          self={creator.self}
          onChange={onFollowChange}
        />
      </header>
      {games.length ? (
        <section aria-label={`Games by ${creator.name}`}>
          <SectionHead title="Games" />
          <div className="glint-grid">
            {games.map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      ) : mobileOnlyGames || desktopOnlyGames ? null : (
        <GlintEmpty title="No games on Glint yet" />
      )}
      {mobileOnlyGames > 0 && (
        <p className="glint-note" role="status">
          {mobileOnlyGames === 1
            ? `${creator.name} has 1 Mobile Only game. Open Glint on a phone or tablet to see it.`
            : `${creator.name} has ${mobileOnlyGames} Mobile Only games. Open Glint on a phone or tablet to see them.`}
        </p>
      )}
      {desktopOnlyGames > 0 && (
        <p className="glint-note" role="status">
          {desktopOnlyGames === 1
            ? `${creator.name} has 1 Desktop Only game. Open Glint on a desktop computer to see it.`
            : `${creator.name} has ${desktopOnlyGames} Desktop Only games. Open Glint on a desktop computer to see them.`}
        </p>
      )}
      <Proofline proofline={creator.proofline} />
    </div>
  );
}

export function PassHeader() {
  return (
    <header className="glint-pass-head">
      <h1>Glint Pass</h1>
      <p className="glint-lede">
        Unlimited browser play on free games. Included with Pro and Studio plans.
      </p>
    </header>
  );
}

/** The Glint Pass offer: the billing switch, the price and `action` (review or confirm). */
export function PassOfferView({
  offer,
  annual,
  onAnnualChange,
  notices,
  action,
}: {
  offer: GlintPassOffer;
  annual: boolean;
  onAnnualChange?: (annual: boolean) => void;
  notices?: ReactNode;
  action: ReactNode;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  const annualSavings = Math.max(0, offer.monthly * 12 - offer.annual);
  return (
    <section className="glint-pass-ticket glint-pass-offer" aria-label="Choose Glint Pass billing">
      {notices}
      <div className="glint-switch" role="radiogroup" aria-label="Billing">
        <button
          type="button"
          role="radio"
          aria-checked={!annual}
          className={!annual ? "is-active" : ""}
          onClick={() => onAnnualChange?.(false)}
        >
          Monthly
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={annual}
          className={annual ? "is-active" : ""}
          onClick={() => onAnnualChange?.(true)}
        >
          Annual{annualSavings > 0 ? ` (save ${dollars(annualSavings)})` : ""}
        </button>
      </div>
      <p className="glint-price">
        <span className="glint-num">{dollars(amount)}</span>{" "}
        <span className="glint-muted">/ {interval}</span>
      </p>
      {annual && (
        <p className="glint-muted glint-num">
          Equivalent to {dollars(Math.round(offer.annual / 12))}/month, billed annually.
        </p>
      )}
      {action}
    </section>
  );
}

/** Opens the review of a Glint Pass subscription, or says the Pass can't be bought now. */
export function PassReviewButton({
  offer,
  annual,
  disabled = false,
  onClick,
}: {
  offer: GlintPassOffer;
  annual: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  return (
    <button
      type="button"
      className="glint-button glint-button-accent glint-button-large"
      disabled={disabled || !offer.available}
      onClick={onClick}
    >
      {offer.available ? `Review Glint Pass · ${dollars(amount)}/${interval}` : "Glint Pass isn't available right now"}
    </button>
  );
}

export function PassIncluded() {
  return (
    <section className="glint-pass-included" aria-labelledby="glint-pass-included">
      <h2 id="glint-pass-included">What's included</h2>
      <ul className="glint-check-list">
        <li>
          <Check size={18} aria-hidden="true" />
          Unmetered play on every free game on Glint
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          Covers browser build hosting and multiplayer relays
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          <span>
            Included with <a href={foundryUrl("/pricing")}>Foundry Pro and Studio</a>, or standalone on Free
          </span>
        </li>
      </ul>
    </section>
  );
}

/** What Glint Pass means for a creator's free game, said the same way wherever it appears. */
export const GLINT_PASS_CREATOR_NOTE =
  "Free games don't earn money from Glint Pass. Glint Pass pays for hosting free games and the tools behind Glint. To earn from a game, sell it.";

/** How Glint Pass compares with playing as a guest or on a free account, and what it means for creators. */
export function PassDetails() {
  return (
    <>
      <div className="glint-table-wrap">
        <table className="glint-table">
          <caption className="sr-only">Guest, free account, and Glint Pass comparison</caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Guest</th>
              <th scope="col">Free account</th>
              <th scope="col">Glint Pass</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Free games</th><td>15 min / month</td><td>5 hours / month</td><td>Unlimited</td></tr>
            <tr><th scope="row">Cloud saves &amp; leaderboards</th><td>Migrates on sign-in</td><td>Included</td><td>Included</td></tr>
            <tr><th scope="row">Demos of paid games</th><td>15 minutes each</td><td>15 minutes each</td><td>15 minutes each</td></tr>
            <tr><th scope="row">Paid games</th><td>Sign in required</td><td>Separate purchase</td><td>Separate purchase</td></tr>
          </tbody>
        </table>
      </div>
      <section className="glint-card">
        <h2>For game creators</h2>
        <p>{GLINT_PASS_CREATOR_NOTE}</p>
      </section>
    </>
  );
}

/* ---------- Game page ---------- */

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;

/** The game page's heading: its genres, title and live badges. */
export function GameHeadCopy({ data, genres }: { data: GamePageData; genres?: GlintGenre[] }) {
  const { game } = data;
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;
  return (
    <div className="glint-game-head-copy">
      {game.genres.length > 0 && (
        <p className="glint-genres">
          {game.genres.map(value => (
            <Link key={value} className="glint-chip" to={glintPath(`/genres/${value}`)}>
              {genreLabel(genres, value)}
            </Link>
          ))}
        </p>
      )}
      <h1>{game.title}</h1>
      {(playingNow > 0 || waitingPlayers > 0 || openRooms > 0 || game.sale || game.mobileOptimized) && (
        <div className="glint-side-badges">
          {game.mobileOptimized && <span className="glint-mobile-badge">{mobileLabel(game)}</span>}
          {waitingPlayers > 0 && <PresenceBadge waitingPlayers={waitingPlayers} />}
          {openRooms > 0 && <PresenceBadge openRooms={openRooms} />}
          {playingNow > 0 && <PresenceBadge playingNow={playingNow} />}
          <SaleBadge sale={game.sale} />
        </div>
      )}
    </div>
  );
}

export function GameCreator({ creator, onFollowChange }: { creator: GamePageData["creator"]; onFollowChange: (on: boolean) => void }) {
  const prooflineEarned = Boolean(creator.proofline?.earned);
  const badgeLabel = "Proofline Approved";
  return (
    <div className="glint-creator">
      <Link to={glintPath(`/creators/${creator.handle}`)} className="glint-creator-link">
        <Avatar person={creator} size="small" />
        <span>{creator.name}</span>
        {prooflineEarned && (
          <span className="glint-creator-verified" title={badgeLabel}>
            <ProoflineBadge size="small" earned label={badgeLabel} />
            <span className="glint-verified-pill">Proofline</span>
          </span>
        )}
      </Link>
      <FollowButton
        creatorId={creator.id}
        following={creator.viewerFollows}
        self={creator.self}
        onChange={onFollowChange}
      />
    </div>
  );
}

/** The stage before anyone presses Play: the game's cover. */
export function StageCover({ game }: { game: GlintCard }) {
  return (
    <div className="glint-stage-idle">
      <Cover game={game} priority sizes="(max-width: 960px) 100vw, 68vw" />
    </div>
  );
}

export function GameScreenshots({
  game,
  onOpen,
}: {
  game: GlintCard;
  onOpen?: (index: number, button: HTMLButtonElement) => void;
}) {
  if (!game.screenshots.length) return null;
  return (
    <div className="glint-shots" aria-label="Screenshots">
      {game.screenshots.map((shot, idx) => (
        <button
          key={shot.id}
          type="button"
          className="glint-shot-button"
          aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
          onClick={event => onOpen?.(idx, event.currentTarget)}
        >
          <MediaImage
            mediaId={shot.id}
            media={shot}
            alt={`${game.title} screenshot ${idx + 1}`}
            className="glint-shot"
            sizes="(max-width: 700px) 80vw, 360px"
          />
        </button>
      ))}
    </div>
  );
}

/**
 * Ownership-first single primary CTA ladder for Game Detail.
 * Never flashes Buy while access is resolving; carries at most ONE filled lime button.
 */
export function AccessActionView({
  data,
  identityVerified,
  me,
  mobileScreen,
  passOffer,
  isPreview,
  inviteCode,
  roomFullNotice,
  purchasePending,
  buying,
  busy,
  buyPanel,
  onBuy,
  onSignIn,
  onLaunch,
  onInlineLaunch,
}: {
  data: GamePageData;
  identityVerified: boolean;
  me: GlintMe | null;
  mobileScreen: boolean;
  passOffer: GlintPassOffer | null;
  isPreview: boolean;
  inviteCode: string | null;
  roomFullNotice: boolean;
  purchasePending: boolean;
  buying: boolean;
  busy: boolean;
  /** The purchase panel, shown while `buying`. */
  buyPanel: ReactNode;
  onBuy?: () => void;
  onSignIn?: () => void;
  onLaunch?: (mode: "game" | "demo", withRoom?: boolean) => void;
  onInlineLaunch?: (mode: "game" | "demo") => void;
}) {
  const { game, viewer } = data;
  const paid = game.price > 0;
  const owned = viewer.owned || viewer.manager;
  const activePrice = game.sale ? game.sale.price : game.price;
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !identityVerified;
  const freeMeter = me?.meter;
  const freeExhausted = !paid && !owned && Boolean(freeMeter && !freeMeter.pass && freeMeter.free.remaining <= 0);

  if (gated) {
    return <IdentityGate rating={game.contentRating!} action="play" onSignIn={onSignIn} className="identity-gate glint-gate" />;
  }

  // Desktop Only: strictly blocked on mobile screens and the app (including for creators/managers).
  const desktopOnly = !game.mobileOptimized && !game.mobileOnly;
  if (desktopOnly && mobileScreen) {
    return (
      <div className="glint-access-box" role="status">
        <p>
          <strong>Desktop Only</strong>
        </p>
        <p className="glint-note">
          This game is built for desktop computers. Open this page on a desktop computer to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  // Mobile Only: nothing to play or buy from a desktop-size screen. The creator's team can still test it anywhere.
  if (game.mobileOnly && !mobileScreen && !viewer.manager) {
    return (
      <div className="glint-access-box" role="status">
        <p>
          <strong>Mobile Only</strong>
        </p>
        <p className="glint-note">
          This game is built for phones and tablets. Open this page on a phone or tablet to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  if (!owned && !paid && me === null) {
    return (
      <div className="glint-access-box" role="status" aria-live="polite">
        <span className="glint-access-skeleton">Checking access…</span>
      </div>
    );
  }

  const openRooms = data.openRooms || 0;
  const hasJoinableRoom = Boolean(inviteCode) || openRooms > 0;

  // 1. Owned paid game or Studio manager preview
  if (owned) {
    return (
      <div className="glint-access-box">
        {roomFullNotice && (
          <p className="glint-note" role="status">
            That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
          </p>
        )}
        <div className="glint-access-primary">
          <button
            type="button"
            className="glint-button glint-button-accent glint-button-play"
            disabled={busy || !game.build}
            onClick={() => onLaunch?.("game", hasJoinableRoom)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {!game.build ? "No build yet" : isPreview ? "Play preview" : hasJoinableRoom ? "Join room" : "Play game"}
          </button>
          {!game.advanced && game.build && (
            <button type="button" className="glint-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
              Play on this page
            </button>
          )}
        </div>
        {viewer.owned && <p className="glint-access-status">Owned · Online-only browser game in your Library</p>}
        {isPreview && <p className="glint-muted">Preview plays without using free hours or counting toward analytics.</p>}
      </div>
    );
  }

  // 2. Paid game with available demo
  if (paid && game.demo && data.meter.demoRemaining !== 0) {
    const remaining = data.meter.demoRemaining;
    const hasStartedDemo = remaining !== null && remaining > 0 && remaining < 900;
    return (
      <div className="glint-access-box">
        <div className="glint-access-primary">
          <button
            type="button"
            className="glint-button glint-button-accent glint-button-play"
            disabled={busy}
            onClick={() => onLaunch?.("demo", false)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {hasStartedDemo ? `Resume demo · ${clockLabel(remaining)} left` : "Play 15-minute demo"}
          </button>
          {purchasePending ? (
            <button type="button" className="glint-button" disabled>
              Checking your payment…
            </button>
          ) : !isPreview && !buying ? (
            <button type="button" className="glint-button" onClick={onBuy}>
              Buy game · <span className="glint-num">{priceLabel(activePrice)}</span> once
            </button>
          ) : null}
          {isPreview && (
            <button type="button" className="glint-button" disabled>
              Purchases disabled in preview
            </button>
          )}
        </div>
        {!game.advanced && (
          <button type="button" className="glint-link-button" disabled={busy} onClick={() => onInlineLaunch?.("demo")}>
            Play demo on this page
          </button>
        )}
        <p className="glint-muted">
          Play the 15-minute demo without signing in. Paid games are separate purchases for online-only browser play.
        </p>
        {buying && !isPreview && !purchasePending && buyPanel}
      </div>
    );
  }

  // 3. Paid game with exhausted demo or no demo
  if (paid) {
    const demoUsed = Boolean(game.demo && data.meter.demoRemaining === 0);
    return (
      <div className="glint-access-box">
        {purchasePending ? (
          <div className="glint-access-primary">
            <button type="button" className="glint-button" disabled>
              Checking your payment…
            </button>
          </div>
        ) : !buying ? (
          <div className="glint-access-primary">
            {isPreview ? (
              <button type="button" className="glint-button" disabled>
                Purchases disabled in preview
              </button>
            ) : (
              <button
                type="button"
                className="glint-button glint-button-accent glint-button-large"
                onClick={onBuy}
              >
                Buy game · <span className="glint-num">{priceLabel(activePrice)}</span> once
              </button>
            )}
          </div>
        ) : (
          buyPanel
        )}
        <p className="glint-muted">
          {demoUsed
            ? "You've used this game's 15-minute demo. Paid games are separate purchases for online-only browser play."
            : "One-time purchase for online-only browser play. Paid games are separate from Glint Pass."}
        </p>
      </div>
    );
  }

  // 4. Free game with exhausted monthly allowance
  if (freeExhausted && freeMeter) {
    const resetDate = new Date(freeMeter.free.resetsAt).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    const monthlyLabel = passOffer ? `${dollars(passOffer.monthly)}/month` : null;
    return (
      <div className="glint-access-box">
        <p className="glint-note" role="status">
          {freeMeter.guest
            ? "You've used your 15 minutes of guest play for this month."
            : freeMeter.needsVerification
              ? "You've used this month's play time for unverified accounts."
              : "You've used your free play hours for this month."}{" "}
          Resets {resetDate} (UTC).
        </p>
        <div className="glint-access-primary">
          {freeMeter.guest ? (
            <>
              <Link
                className="glint-button glint-button-accent glint-button-large"
                to={authenticationPath(glintPath("/register"), "foundry", glintPath(`/games/${game.slug}`))}
              >
                Create free account (5h/month)
              </Link>
              <Link className="glint-button" to={glintPath("/glint-pass")}>
                {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
              </Link>
            </>
          ) : freeMeter.needsVerification ? (
            <Link className="glint-button glint-button-accent glint-button-large" to={glintPath("/verify-email")}>
              Verify email for 5 free hours/month
            </Link>
          ) : (
            <Link className="glint-button glint-button-accent glint-button-large" to={glintPath("/glint-pass")}>
              {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
            </Link>
          )}
        </div>
        <p className="glint-muted">Unlimited time on free games. Paid games are separate purchases.</p>
      </div>
    );
  }

  // 5. Free game with allowance remaining or active Glint Pass
  return (
    <div className="glint-access-box">
      {roomFullNotice && (
        <p className="glint-note" role="status">
          That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
        </p>
      )}
      <div className="glint-access-primary">
        <button
          type="button"
          className="glint-button glint-button-accent glint-button-play"
          disabled={busy || !game.build}
          onClick={() => onLaunch?.("game", hasJoinableRoom)}
        >
          <Play size={18} weight="fill" aria-hidden="true" />
          {!game.build ? "No build yet" : hasJoinableRoom ? "Join room" : "Play game"}
        </button>
        {!game.advanced && game.build && (
          <button type="button" className="glint-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
            Play on this page
          </button>
        )}
      </div>
      <p className="glint-muted">
        {freeMeter?.pass ? "Included with Glint Pass" : "Free to play"}
      </p>
    </div>
  );
}

/** The game's numbers, price and content rating beside the stage. `owned` is the viewer's own copy. */
export function GameFactsPanel({ data }: { data: GamePageData }) {
  const { game, viewer } = data;
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;
  return (
    <div className="glint-game-panel">
      <ul className="glint-facts">
        <li>
          <span>Rating</span>
          <Rating rating={game.rating} />
        </li>
        {playingNow > 0 && (
          <li>
            <span>Playing now</span>
            <span className="glint-num">{playingNow.toLocaleString("en-US")}</span>
          </li>
        )}
        {waitingPlayers > 0 && (
          <li>
            <span>Looking for a match</span>
            <span className="glint-num">{waitingPlayers.toLocaleString("en-US")}</span>
          </li>
        )}
        {openRooms > 0 && (
          <li>
            <span>Open rooms</span>
            <span className="glint-num">{openRooms.toLocaleString("en-US")}</span>
          </li>
        )}
        <li>
          <span>Plays</span>
          <span className="glint-num">{data.plays.toLocaleString("en-US")}</span>
        </li>
        <li>
          <span>Updated</span>
          <time dateTime={data.updatedAt}>
            {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </time>
        </li>
        <li>
          <span>Price</span>
          <span className="glint-num">
            {viewer.owned ? (
              "Owned"
            ) : game.sale ? (
              <>
                <s className="glint-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                <strong className="glint-price-sale">{dollars(game.sale.price)}</strong>
              </>
            ) : (
              priceLabel(game.price)
            )}
          </span>
        </li>
        {game.build?.loadsFast && (
          <li>
            <span>Startup</span>
            <span className="glint-fast-badge">Loads Fast</span>
          </li>
        )}
        {game.mobileOptimized && (
          <li>
            <span>Mobile</span>
            <span className="glint-mobile-badge">{mobileLabel(game)}</span>
          </li>
        )}
      </ul>

      {game.sale && !viewer.owned && (
        <p className="glint-note">
          Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
        </p>
      )}
      <ContentRatingSummary value={game.contentRating} />
    </div>
  );
}

/** About, AI disclosure, what's new, documents and controls. */
export function GameDetailSections({ game }: { game: GlintCard }) {
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  return (
    <>
      <section className="glint-section">
        <h2>About</h2>
        <p className="glint-about">{game.description || "The creator hasn't written about this game yet."}</p>
      </section>

      <AiDisclosureSummary
        variant="glint"
        value={game.aiDisclosure}
        aiTagged={Boolean(
          game.contentRating?.tags?.includes("ai-generated") ||
            game.contentRating?.moderated?.tags?.includes("ai-generated")
        )}
      />

      {latestNote && (
        <section className="glint-section glint-changelog" aria-label="What's new">
          <h2>What's new</h2>
          <p className="glint-about">{latestNote}</p>
          {changelog.length > 1 && (
            <details className="glint-policy">
              <summary>Previous updates ({changelog.length - 1})</summary>
              <ul className="glint-changelog-list">
                {changelog.slice(1).map((entry, idx) => (
                  <li key={`${entry.at}-${idx}`}>
                    <p className="glint-muted glint-num">
                      {new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      {entry.version ? ` · v${entry.version}` : ""}
                    </p>
                    <p>{entry.notes}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {!!game.documents?.length && (
        <section className="glint-section glint-documents" aria-labelledby="glint-documents-heading">
          <h2 id="glint-documents-heading">Documents</h2>
          <ul className="glint-documents-list">
            {game.documents.map(item => (
              <li key={item.id}>
                <a href={glintDocumentUrl(game.id, item.id)} rel="noopener">
                  {item.title}
                </a>
                <span className="glint-muted glint-num">PDF · {sizeLabel(item.size)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glint-section glint-controls" aria-label="Controls">
        <h2>Controls</h2>
        <p>
          <GameController size={18} aria-hidden="true" />{" "}
          {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
          {game.mobileOnly ? " · Mobile Only" : game.mobileOptimized ? " · Optimized for Mobile" : " · Desktop Only"}
          {game.multiplayer ? " · Multiplayer" : ""}
          {game.advanced ? " · Opens full screen" : ""}
        </p>
        <p className="glint-muted">
          {game.mobileOnly
            ? "Built for phones and tablets. Not playable on desktop."
            : game.mobileOptimized
              ? "Playable on desktop browsers and optimized for mobile screens."
              : "Built for desktop computers. Not playable on mobile."}
        </p>
        {(() => {
          const manifestInputs = (game.manifest as { inputs?: { gamepad?: { actions?: GlintGamepadActionDef[] } } } | undefined)
            ?.inputs;
          const actions = Array.isArray(manifestInputs?.gamepad?.actions) ? manifestInputs!.gamepad!.actions : [];
          if (!game.controls.includes("gamepad") && !actions.length) return null;
          return (
            <div className="glint-controls-gamepad">
              {actions.length > 0 && (
                <ul className="glint-controls-actions" aria-label="Default controller bindings">
                  {actions.map(act => (
                    <li key={act.id}>
                      <span>{act.label}</span>
                      <span className="glint-ctrl-badge">{formatBindingLabel(act.default, "xbox")}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="glint-muted">
                Use any USB or Bluetooth controller and remap buttons in-game or in{" "}
                <Link to={glintPath("/account#controller")}>Account controller settings</Link>.
              </p>
            </div>
          );
        })()}
      </section>
    </>
  );
}

/** Public leaderboards table with All-time / Weekly / Daily scope switcher and personal rank. */
export function LeaderboardsView({
  boards,
  activeKey,
  scope,
  loading,
  entries,
  me,
  onScope,
  onBoard,
}: {
  boards: GlintPublicLeaderboardDef[];
  activeKey: string;
  scope: "all" | "weekly" | "daily";
  loading: boolean;
  entries: GlintLeaderboardEntry[];
  me: GlintLeaderboardEntry | null;
  onScope?: (scope: "all" | "weekly" | "daily") => void;
  onBoard?: (key: string) => void;
}) {
  if (!boards.length) return null;
  const meInTop = !!me && entries.some(entry => entry.playerId === me.playerId);
  return (
    <section className="glint-section glint-leaderboards" aria-label="Leaderboards">
      <div className="glint-section-inline">
        <h2>Leaderboards</h2>
        <div className="glint-switch" role="radiogroup" aria-label="Leaderboard timeframe">
          {([
            ["all", "All-time"],
            ["weekly", "Weekly"],
            ["daily", "Daily"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              className={scope === value ? "is-active" : ""}
              onClick={() => onScope?.(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {boards.length > 1 && (
        <div className="glint-tabs" role="tablist" aria-label="Leaderboard">
          {boards.map(board => (
            <button
              key={board.key}
              type="button"
              role="tab"
              aria-selected={activeKey === board.key}
              className={activeKey === board.key ? "is-active" : ""}
              onClick={() => onBoard?.(board.key)}
            >
              {board.name}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <GlintLoader label="Loading leaderboard…" />
      ) : entries.length > 0 ? (
        <>
          <div className="glint-table-wrap">
            <table className="glint-table glint-lb-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Player</th>
                  <th scope="col">Score</th>
                  <th scope="col">Date</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.entryId || `${entry.rank}-${entry.playerId}`} className={me && entry.playerId === me.playerId ? "is-me" : ""}>
                    <td className="glint-num">{entry.rank}</td>
                    <td>
                      <strong>{entry.displayName}</strong>
                    </td>
                    <td className="glint-num">{entry.score.toLocaleString("en-US")}</td>
                    <td className="glint-muted">
                      {entry.submittedAt
                        ? new Date(entry.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {me && !meInTop && (
            <p className="glint-note glint-num">
              Your best: <strong>#{me.rank}</strong> · {me.score.toLocaleString("en-US")}
            </p>
          )}
        </>
      ) : (
        <p className="glint-muted">No scores recorded for this period yet. Play to claim the top spot.</p>
      )}
    </section>
  );
}

/** Public achievements list with unlocked progress and global unlock percentages. */
export function AchievementsView({
  count,
  loading,
  value,
}: {
  count: number;
  loading: boolean;
  value?: { total: number; unlockedCount: number; items: GlintPublicAchievement[] };
}) {
  if (count <= 0) return null;
  const items = value?.items || [];
  const unlockedCount = value?.unlockedCount || 0;
  const total = value?.total || count;
  return (
    <section className="glint-section glint-achievements" aria-label="Achievements">
      <div className="glint-section-inline">
        <h2>Achievements</h2>
        <span className="glint-muted glint-num">
          {unlockedCount} / {total} unlocked
        </span>
      </div>
      {total > 0 && (
        <div
          className="glint-meter-bar"
          role="progressbar"
          aria-label="Achievements unlocked"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={unlockedCount}
        >
          <span style={{ width: `${Math.round((unlockedCount / total) * 100)}%` }} />
        </div>
      )}
      {loading ? (
        <GlintLoader label="Loading achievements…" />
      ) : items.length > 0 ? (
        <ul className="glint-ach-grid">
          {items.map(ach => (
            <li key={ach.key} className={`glint-ach-item${ach.unlocked ? " is-unlocked" : ""}`}>
              <span className="glint-ach-icon" aria-hidden="true">
                {ach.unlocked ? <Trophy size={18} /> : <LockSimple size={18} />}
              </span>
              <div className="glint-ach-info">
                <strong>{ach.name}</strong>
                {ach.description && <p className="glint-muted">{ach.description}</p>}
                <span className="glint-ach-meta glint-muted glint-num">
                  {ach.unlocked ? "Unlocked" : "Locked"}
                  {ach.unlockRate !== null ? ` · ${ach.unlockRate}% of players` : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Players' ratings and reviews; `form` is the viewer's own rating form when they may rate. */
export function RatingsView({ form, loading, items }: { form?: ReactNode; loading: boolean; items?: GlintReview[] }) {
  return (
    <section className="glint-section" aria-label="Ratings">
      <h2>Ratings</h2>
      {form}
      {loading ? (
        <GlintLoader label="Loading ratings…" />
      ) : items?.length ? (
        <ul className="glint-reviews">
          {items.map(review => (
            <li key={review.id}>
              <p>
                <span className="glint-stars" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>{" "}
                <strong>{review.authorName}</strong> <span className="glint-muted">· {review.acquisition}</span>
              </p>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">No ratings yet.</p>
      )}
    </section>
  );
}

export function XRayCard({ xray }: { xray: GlintXRay | null }) {
  return (
    <section className="glint-card" aria-label="Package X-Ray">
      <h2>Package X-Ray</h2>
      {xray ? (
        <ul className="glint-facts">
          <li>
            <span>Files</span>
            <span className="glint-num">{xray.totalFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Readable source</span>
            <span className="glint-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Binary files</span>
            <span className="glint-num">{xray.binaryFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Obfuscation</span>
            <span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span>
          </li>
          <li>
            <span>External hosts</span>
            <span className="glint-num">{xray.outboundHostCount}</span>
          </li>
        </ul>
      ) : (
        <p className="glint-muted">No X-Ray summary yet.</p>
      )}
      <p className="glint-muted">Every build passes Foundry's file inspection before it can be played.</p>
    </section>
  );
}

export function MoreFromCreator({ data }: { data: GamePageData }) {
  if (!data.more.length) return null;
  return (
    <section className="glint-row glint-game-more" aria-label={`More from ${data.creator.name}`}>
      <SectionHead title={`More from ${data.creator.name}`} />
      <div className="glint-grid">
        {data.more.map((other: GlintCard) => (
          <GameTile key={other.id} game={other} />
        ))}
      </div>
    </section>
  );
}
