import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CaretLeft, CaretRight, Check, GameController, Heart, LockSimple, Play, Star, Trophy } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/avatar";
import { MediaImage } from "../components/ui/media";
import { AiDisclosureSummary } from "../components/AiDisclosure";
import { IdentityGate } from "../components/IdentityGate";
import { ContentRatingSummary, RatingBadge } from "../components/RatingBadge";
import { isRestrictedRating } from "../domain/content-rating";
import { playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  playDocumentUrl,
  priceLabel,
  sizeLabel,
  type PlayActiveSale,
  type PlayBrowseQuery,
  type PlayCard,
  type PlayGamePage as GamePageData,
  type PlayGenre,
  type PlayHome as PlayHomeData,
  type PlayLeaderboardEntry,
  type PlayMe,
  type PlayPassOffer,
  type PlayPassStatus,
  type PlayPublicAchievement,
  type PlayPublicLeaderboardDef,
  type PlayReview,
  type PlaySort,
  type PlayXRay,
} from "./api";
import { PlayEmpty, PlayLoader, SectionHead, SignalIcon } from "./brand";
import { formatBindingLabel, type PlayGamepadActionDef } from "./controller";
import { useSignIn } from "./sign-in";

/*
 * Glint's public page presentation: everything a signed-out visitor sees on the arcade home, game,
 * creator, Glint Pass, Browse and genre pages, rendered from the pages' loaded data. The app renders
 * these components after it loads that data in the browser; the edge (worker/glint-pages.tsx)
 * renders the same components from the same public endpoints for crawlers. Nothing here reads
 * browser state while rendering.
 */

export const genreLabel = (genres: PlayGenre[] | undefined, value: string) =>
  genres?.find(genre => genre.value === value)?.label || value;

/** Plain-text access line: Free, $6.00, or $6.00 · 15-min demo. */
export function gameMeta(game: PlayCard, genres?: PlayGenre[]) {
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
 * Live activity label for Play cards and detail panels.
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
    <span className={`play-live-badge${waiting ? " is-waiting" : ""}`}>
      <span className="play-live-dot" aria-hidden="true" />
      <span className="play-num">{label}</span>
    </span>
  );
}

export function SaleBadge({ sale }: { sale?: PlayActiveSale | null }) {
  if (!sale) return null;
  return <span className="play-sale-badge play-num">-{sale.percent}%</span>;
}

export function Rating({ rating }: { rating: PlayCard["rating"] }) {
  if (!rating.count || rating.average === null) return <span className="play-muted">No ratings yet</span>;
  return (
    <span className="play-rating" aria-label={`Rated ${rating.average.toFixed(1)} out of 5 from ${rating.count} ratings`}>
      <Star size={14} weight="fill" aria-hidden="true" />
      <span className="play-num">{rating.average.toFixed(1)}</span>
      <span className="play-muted">({rating.count})</span>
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
  game: PlayCard;
  priority?: boolean;
  sizes?: string;
}) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="play-cover-image" priority={priority} sizes={sizes} />
  ) : (
    <span className="play-cover-blank" aria-hidden="true">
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
function priceText(game: PlayCard) {
  return game.sale ? dollars(game.sale.price) : game.price > 0 ? priceLabel(game.price) : "Free";
}

/** "Mobile Only" or "Optimized for Mobile", for a game that plays on phones. */
const mobileLabel = (game: PlayCard) => (game.mobileOnly ? "Mobile Only" : "Optimized for Mobile");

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
  game: PlayCard;
  tag?: ReactNode;
  genres?: PlayGenre[];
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
      const result = await playApi.wishlist(game.slug, !saved);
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
    <article className={`play-tile${lead ? " play-tile-lead" : ""}`}>
      <Link
        className="play-tile-cover"
        to={playPath(`/games/${game.slug}`)}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Cover
          game={game}
          priority={lead}
          sizes={lead ? "(max-width: 1099px) 92vw, 680px" : undefined}
        />
      </Link>
      <div className="play-tile-body">
        <div className="play-tile-head">
          <Link className="play-tile-link" to={playPath(`/games/${game.slug}`)}>
            <span className="play-tile-title">{game.title}</span>
            {summary && <span className="play-tile-summary">{summary}</span>}
            <span className="play-tile-meta play-num">
              {game.sale ? (
                <>
                  <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                  <strong className="play-price-sale">{dollars(game.sale.price)}</strong>{" "}
                  <span className="play-price-sale">(-{game.sale.percent}%)</span>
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
            className={`play-tile-save${saved ? " is-saved" : ""}`}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${game.title} from wishlist` : `Save ${game.title} to wishlist`}
            disabled={saving}
            onClick={() => void toggleSave()}
          >
            <Heart size={16} weight={saved ? "fill" : "regular"} aria-hidden="true" />
          </button>
        </div>
        <div className="play-tile-indicators">
          {ratingLabel ? (
            <RatingBadge rating={ratingLabel} tags={game.contentRating?.tags} size="small" />
          ) : (
            <span className="play-rating-unrated">Unrated</span>
          )}
          {hasPresence ? (
            <PresenceBadge
              playingNow={game.playingNow}
              waitingPlayers={game.waitingPlayers}
              openRooms={game.openRooms}
              compact
            />
          ) : game.mobileOptimized ? (
            <span className="play-mobile-badge">{mobileLabel(game)}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

type ShelfProps = { title: string; items: PlayCard[]; more?: string; genres?: PlayGenre[]; className?: string };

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
      className={`play-row${className ? ` ${className}` : ""}`}
      aria-label={title}
      data-scrolls={scrolls || undefined}
    >
      <div className="play-shelf-header">
        <SectionHead title={title} action={shelfAction(title, more)} />
        <div className="play-shelf-arrows" aria-label={`${title} shelf controls`}>
          <button
            type="button"
            className="play-shelf-arrow"
            aria-label={`Previous ${title}`}
            onClick={() => scrollGroup(-1)}
          >
            <CaretLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="play-shelf-arrow"
            aria-label={`Next ${title}`}
            onClick={() => scrollGroup(1)}
          >
            <CaretRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div ref={trackRef} className="play-shelf-track" data-single={count === 1 ? "true" : undefined}>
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
    <section className="play-wall" aria-label={title}>
      <SectionHead title={title} action={shelfAction(title, more)} />
      <div className="play-wall-grid">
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
    <section className="play-chart" aria-label={title}>
      <SectionHead title={title} action={shelfAction(title, more)} />
      <ol
        className="play-chart-list"
        style={{ "--play-chart-rows": Math.ceil(ranked.length / 2) } as CSSProperties}
      >
        {ranked.map((game, index) => (
          <li key={game.id}>
            <Link className="play-chart-row" to={playPath(`/games/${game.slug}`)}>
              <span className="play-chart-rank play-num" aria-hidden="true">
                {index + 1}
              </span>
              <span className="play-chart-art">
                <Cover game={game} sizes="150px" />
              </span>
              <span className="play-chart-copy">
                <strong>{game.title}</strong>
                <span>{game.creator.name}</span>
              </span>
              <span className="play-chart-price play-num">{priceText(game)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Games the player has already started, as a strip of short tickets back into each one. */
function ContinueStrip({ items, genres }: { items: PlayCard[]; genres?: PlayGenre[] }) {
  if (!items.length) return null;
  return (
    <section className="play-continue" aria-label="Continue Playing">
      <SectionHead
        title="Continue Playing"
        action={{ to: playPath("/library"), label: "Library", ariaLabel: "Open your Library" }}
      />
      <ul className="play-continue-list">
        {items.slice(0, 6).map(game => (
          <li key={game.id}>
            <Link className="play-continue-item" to={playPath(`/games/${game.slug}`)}>
              <span className="play-continue-art">
                <Cover game={game} sizes="150px" />
              </span>
              <span className="play-continue-copy">
                <strong>{game.title}</strong>
                <span className="play-num">{gameMeta(game, genres)}</span>
              </span>
              <Play size={16} weight="fill" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GenreChips({ genres, active }: { genres: PlayGenre[]; active?: string }) {
  return (
    <nav className="play-chips" aria-label="Genres">
      {genres.map(genre => (
        <Link
          key={genre.value}
          className={`play-chip${active === genre.value ? " is-active" : ""}`}
          to={playPath(`/genres/${genre.value}`)}
          aria-current={active === genre.value ? "page" : undefined}
        >
          {genre.label}
        </Link>
      ))}
    </nav>
  );
}

/** Glint Pass's offer and the viewer's subscription, as /play/pass returns them. */
export type PlayPassState = { offer: PlayPassOffer; status: PlayPassStatus };

/** The Glint Pass band on the home page, for anyone without an active Pass. */
export function PassBandView({ pass }: { pass?: PlayPassState }) {
  if (!pass || pass.status.active) return null;
  const { offer } = pass;
  return (
    <section className="play-band" aria-label="Glint Pass">
      <div className="play-band-copy">
        <h2>Unlimited time on free games</h2>
        <p>
          Glint Pass is <span className="play-num">{dollars(offer.monthly)}/month</span>. Paid games are separate purchases.
        </p>
      </div>
      <Link className="play-button" to={playPath("/glint-pass")}>
        See Glint Pass
      </Link>
    </section>
  );
}

/** The marquee: the featured game's cover across the full width of its card, then the copy beside
 * the Play button. */
function Marquee({ game, genres }: { game: PlayCard; genres?: PlayGenre[] }) {
  const summary = oneLine(game.description);
  const ctaLabel =
    game.price === 0
      ? "Play game"
      : game.demo
        ? "Try 15-minute demo"
        : `View game · ${priceLabel(game.sale ? game.sale.price : game.price)}`;

  return (
    <section className="play-marquee" aria-label={`Featured game: ${game.title}`}>
      <Link className="play-marquee-art" to={playPath(`/games/${game.slug}`)} tabIndex={-1} aria-hidden="true">
        <Cover game={game} priority sizes="(max-width: 1099px) 100vw, 900px" />
      </Link>
      <div className="play-marquee-plate">
        <p className="play-eyebrow">Featured</p>
        <h1 className="play-marquee-title">
          <Link to={playPath(`/games/${game.slug}`)}>{game.title}</Link>
        </h1>
        <p className="play-marquee-by">
          by {game.creator.name} · <span className="play-num">{gameMeta(game, genres)}</span>
        </p>
        {summary && <p className="play-marquee-summary">{summary}</p>}
        <div className="play-marquee-flags">
          {game.contentRating?.rating && (
            <RatingBadge rating={game.contentRating.rating} tags={game.contentRating.tags} size="small" />
          )}
          {game.mobileOptimized && <span className="play-mobile-badge">{mobileLabel(game)}</span>}
          <PresenceBadge
            playingNow={game.playingNow}
            waitingPlayers={game.waitingPlayers}
            openRooms={game.openRooms}
          />
          <SaleBadge sale={game.sale} />
          {game.rating.count > 0 && <Rating rating={game.rating} />}
        </div>
      </div>
      <Link
        className="play-button play-button-accent play-button-play play-marquee-play"
        to={playPath(`/games/${game.slug}`)}
      >
        <Play size={22} weight="fill" aria-hidden="true" />
        {ctaLabel}
      </Link>
    </section>
  );
}

const PLAY_TERMS = [
  ["As a guest", "15 minutes of play each month on any free game, without an account."],
  ["With a free account", "5 hours every month, with cloud saves, achievements and leaderboards."],
  ["With Glint Pass", "No limit on free games. Paid games are separate purchases."],
] as const;

/** The arcade before its first game: what Play is, how play time works, and where a game comes from. */
function EmptyArcade({ passBand }: { passBand: ReactNode }) {
  return (
    <div className="play-page play-home">
      <section className="play-opening" aria-labelledby="play-opening-title">
        <div className="play-opening-copy">
          <h1 id="play-opening-title">No games published yet</h1>
          <p className="play-lede">
            Nobody has published a game on Glint yet. Check back soon, or publish the first one from Glint Studio.
          </p>
          <div className="play-actions">
            <Link className="play-button play-button-accent play-button-large" to={playPath("/studio")}>
              Open Glint Studio
            </Link>
            <Link className="play-button" to={playPath("/help")}>
              How Glint works
            </Link>
          </div>
        </div>
        <div className="play-terms">
          <h2>How play time works</h2>
          <dl className="play-terms-list">
            {PLAY_TERMS.map(([who, what]) => (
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

/** The arcade home from /play/home. `passBand` is the Glint Pass band (PassBandView). */
export function PlayHomeView({ home, passBand }: { home: PlayHomeData; passBand: ReactNode }) {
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
  } = home;
  if (!featured && !newest.length) return <EmptyArcade passBand={passBand} />;
  return (
    <div className="play-page play-home">
      {featured && <Marquee game={featured} genres={genres} />}
      <ContinueStrip items={continuing} genres={genres} />
      <GameRow title="Live Right Now" items={activeNow} more={`${playPath("/search")}?sort=playing`} genres={genres} />
      <GameChart
        title={trendingStale ? "Popular" : "Trending Now"}
        items={trending}
        more={`${playPath("/search")}?sort=trending`}
      />
      <GameRow title="Rising Indie Releases" items={rising} more={`${playPath("/search")}?sort=new`} genres={genres} />
      <GameRow title="Top Rated" items={topRated} more={`${playPath("/search")}?sort=rating`} genres={genres} />
      <GameWall title="New on Glint" items={newest} more={playPath("/search")} genres={genres} />
      <GameRow title="Multiplayer" items={multiplayer} more={playPath("/rooms")} genres={genres} />
      <GameRow title="On Sale" items={onSale} more={`${playPath("/search")}?price=sale`} genres={genres} />
      {passBand}
      {genres.length > 0 && (
        <section className="play-genre-index" aria-label="Genres">
          <SectionHead title="Pick a genre" />
          <GenreChips genres={genres} />
        </section>
      )}
      {rows.map(row => (
        <GameRow
          key={row.genre}
          title={genreLabel(genres, row.genre)}
          items={row.items}
          more={playPath(`/genres/${row.genre}`)}
          genres={genres}
          className="play-genre-row"
        />
      ))}
    </div>
  );
}

/** Browse and genre pages' query, read from the address the same way everywhere. */
export function readBrowseQuery(params: URLSearchParams) {
  const q = params.get("q") || "";
  const rawSort = params.get("sort");
  const sort: PlaySort =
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
  return { q, sort, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, page, cursor } satisfies PlayBrowseQuery;
}

/** Whether a Browse query narrows the games by anything but the search, genre, sort or page. */
export const hasBrowseFilters = (query: PlayBrowseQuery) =>
  !!(query.price || query.multiplayer || query.control || query.loadsFast || query.mobileOptimized || query.aiFilter);

/** The Browse page's heading: the genre, the search, or Browse games. */
export const browseLabel = (genres: PlayGenre[] | undefined, genre: string | undefined, q: string) =>
  genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "Browse games";

export function BrowseHeader({ back, label, total }: { back: boolean; label: string; total?: number }) {
  return (
    <header className="play-page-head">
      {back && (
        <Link className="play-back-link" to={playPath("/search")}>
          All games
        </Link>
      )}
      <h1>{label}</h1>
      <p className="play-page-count play-num" role="status">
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
  items?: PlayCard[];
  genres?: PlayGenre[];
  hasFilters: boolean;
  q: string;
}) {
  return items && !items.length ? (
    <PlayEmpty title="No matching games">
      <p>
        {hasFilters
          ? "No games match those filters yet. Try clearing one."
          : q
            ? "Try another search term, or browse a genre."
            : "No games here yet."}
      </p>
    </PlayEmpty>
  ) : (
    <div className="play-grid">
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
      const result = await playApi.follow(creatorId, !following);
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
      className={`play-button${following ? " is-active" : ""}`}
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
    <section className="play-card" aria-label="Proofline">
      <h2>Proofline</h2>
      <p>
        {proofline.earned
          ? "This creator has earned Proofline. Their identity is verified, they have published work and an active community, and their account is in good standing."
          : "This creator hasn't earned Proofline yet."}
      </p>
      <p className="play-muted">{proofline.identityVerified ? "Identity verified" : "Identity not verified"}</p>
    </section>
  );
}

/** A creator's channel as /play/creators/:handle returns it. */
export type PlayCreatorChannel = Awaited<ReturnType<typeof playApi.creator>>;

/** A creator's page from /play/creators/:handle. */
export function PlayCreatorView({
  channel,
  genres,
  onFollowChange,
}: {
  channel: PlayCreatorChannel;
  genres?: PlayGenre[];
  onFollowChange: (on: boolean) => void;
}) {
  const { creator, games, mobileOnlyGames, desktopOnlyGames = 0 } = channel;
  return (
    <div className="play-page play-creator-page">
      <header className="play-channel">
        <Avatar person={creator} size="large" />
        <div className="play-channel-copy">
          <h1>{creator.name}</h1>
          {creator.headline && <p className="play-lede">{creator.headline}</p>}
          <dl className="play-channel-counts">
            <div>
              <dt>Followers</dt>
              <dd className="play-num">{creator.followers.toLocaleString("en-US")}</dd>
            </div>
            <div>
              <dt>Games</dt>
              <dd className="play-num">{games.length}</dd>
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
          <div className="play-grid">
            {games.map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      ) : mobileOnlyGames || desktopOnlyGames ? null : (
        <PlayEmpty title="No games on Glint yet" />
      )}
      {mobileOnlyGames > 0 && (
        <p className="play-note" role="status">
          {mobileOnlyGames === 1
            ? `${creator.name} has 1 Mobile Only game. Open Glint on a phone or tablet to see it.`
            : `${creator.name} has ${mobileOnlyGames} Mobile Only games. Open Glint on a phone or tablet to see them.`}
        </p>
      )}
      {desktopOnlyGames > 0 && (
        <p className="play-note" role="status">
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
    <header className="play-pass-head">
      <h1>Glint Pass</h1>
      <p className="play-lede">Unlimited time on free games. Paid games are separate purchases.</p>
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
  offer: PlayPassOffer;
  annual: boolean;
  onAnnualChange?: (annual: boolean) => void;
  notices?: ReactNode;
  action: ReactNode;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  const annualSavings = Math.max(0, offer.monthly * 12 - offer.annual);
  return (
    <section className="play-pass-ticket play-pass-offer" aria-label="Choose Glint Pass billing">
      {notices}
      <div className="play-switch" role="radiogroup" aria-label="Billing">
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
      <p className="play-price">
        <span className="play-num">{dollars(amount)}</span>{" "}
        <span className="play-muted">/ {interval}</span>
      </p>
      {annual && (
        <p className="play-muted play-num">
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
  offer: PlayPassOffer;
  annual: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  return (
    <button
      type="button"
      className="play-button play-button-accent play-button-large"
      disabled={disabled || !offer.available}
      onClick={onClick}
    >
      {offer.available ? `Review Glint Pass · ${dollars(amount)}/${interval}` : "Glint Pass isn't available right now"}
    </button>
  );
}

export function PassIncluded() {
  return (
    <section className="play-pass-included" aria-labelledby="play-pass-included">
      <h2 id="play-pass-included">What's included</h2>
      <ul className="play-check-list">
        <li>
          <Check size={18} aria-hidden="true" />
          Unlimited time on every free game
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          No monthly 5-hour limit
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          Works alongside Foundry Plus or Pro
        </li>
      </ul>
    </section>
  );
}

/** What Glint Pass means for a creator's free game, said the same way wherever it appears. */
export const PLAY_PASS_CREATOR_NOTE =
  "Free games don't earn money from Glint Pass. Glint Pass pays for hosting free games and the tools behind Glint. To earn from a game, sell it.";

/** How Glint Pass compares with playing as a guest or on a free account, and what it means for creators. */
export function PassDetails() {
  return (
    <>
      <div className="play-table-wrap">
        <table className="play-table">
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
      <section className="play-card">
        <h2>For game creators</h2>
        <p>{PLAY_PASS_CREATOR_NOTE}</p>
      </section>
      <section className="play-fine-print">
        <p>Unlimited time on free games. Paid games are separate purchases. Taxes are calculated at checkout.</p>
      </section>
    </>
  );
}

/* ---------- Game page ---------- */

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;

/** The game page's heading: its genres, title and live badges. */
export function GameHeadCopy({ data, genres }: { data: GamePageData; genres?: PlayGenre[] }) {
  const { game } = data;
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;
  return (
    <div className="play-game-head-copy">
      {game.genres.length > 0 && (
        <p className="play-genres">
          {game.genres.map(value => (
            <Link key={value} className="play-chip" to={playPath(`/genres/${value}`)}>
              {genreLabel(genres, value)}
            </Link>
          ))}
        </p>
      )}
      <h1>{game.title}</h1>
      {(playingNow > 0 || waitingPlayers > 0 || openRooms > 0 || game.sale || game.mobileOptimized) && (
        <div className="play-side-badges">
          {game.mobileOptimized && <span className="play-mobile-badge">{mobileLabel(game)}</span>}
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
  return (
    <div className="play-creator">
      <Link to={playPath(`/creators/${creator.handle}`)} className="play-creator-link">
        <Avatar person={creator} size="small" />
        <span>{creator.name}</span>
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
export function StageCover({ game }: { game: PlayCard }) {
  return (
    <div className="play-stage-idle">
      <Cover game={game} priority sizes="(max-width: 960px) 100vw, 68vw" />
    </div>
  );
}

export function GameScreenshots({
  game,
  onOpen,
}: {
  game: PlayCard;
  onOpen?: (index: number, button: HTMLButtonElement) => void;
}) {
  if (!game.screenshots.length) return null;
  return (
    <div className="play-shots" aria-label="Screenshots">
      {game.screenshots.map((shot, idx) => (
        <button
          key={shot.id}
          type="button"
          className="play-shot-button"
          aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
          onClick={event => onOpen?.(idx, event.currentTarget)}
        >
          <MediaImage
            mediaId={shot.id}
            media={shot}
            alt={`${game.title} screenshot ${idx + 1}`}
            className="play-shot"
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
  me: PlayMe | null;
  mobileScreen: boolean;
  passOffer: PlayPassOffer | null;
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
    return <IdentityGate rating={game.contentRating!} action="play" onSignIn={onSignIn} className="identity-gate play-gate" />;
  }

  // Desktop Only: strictly blocked on mobile screens and the app (including for creators/managers).
  const desktopOnly = !game.mobileOptimized && !game.mobileOnly;
  if (desktopOnly && mobileScreen) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Desktop Only</strong>
        </p>
        <p className="play-note">
          This game is built for desktop computers. Open this page on a desktop computer to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  // Mobile Only: nothing to play or buy from a desktop-size screen. The creator's team can still test it anywhere.
  if (game.mobileOnly && !mobileScreen && !viewer.manager) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Mobile Only</strong>
        </p>
        <p className="play-note">
          This game is built for phones and tablets. Open this page on a phone or tablet to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  if (!owned && !paid && me === null) {
    return (
      <div className="play-access-box" role="status" aria-live="polite">
        <span className="play-access-skeleton">Checking access…</span>
      </div>
    );
  }

  const openRooms = data.openRooms || 0;
  const hasJoinableRoom = Boolean(inviteCode) || openRooms > 0;

  // 1. Owned paid game or Studio manager preview
  if (owned) {
    return (
      <div className="play-access-box">
        {roomFullNotice && (
          <p className="play-note" role="status">
            That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
          </p>
        )}
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-play"
            disabled={busy || !game.build}
            onClick={() => onLaunch?.("game", hasJoinableRoom)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {!game.build ? "No build yet" : isPreview ? "Play preview" : hasJoinableRoom ? "Join room" : "Play game"}
          </button>
          {!game.advanced && game.build && (
            <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
              Play on this page
            </button>
          )}
        </div>
        {viewer.owned && <p className="play-access-status">Owned · Online-only browser game in your Library</p>}
        {isPreview && <p className="play-muted">Preview plays without using free hours or counting toward analytics.</p>}
      </div>
    );
  }

  // 2. Paid game with available demo
  if (paid && game.demo && data.meter.demoRemaining !== 0) {
    const remaining = data.meter.demoRemaining;
    const hasStartedDemo = remaining !== null && remaining > 0 && remaining < 900;
    return (
      <div className="play-access-box">
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-play"
            disabled={busy}
            onClick={() => onLaunch?.("demo", false)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {hasStartedDemo ? `Resume demo · ${clockLabel(remaining)} left` : "Play 15-minute demo"}
          </button>
          {purchasePending ? (
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          ) : !isPreview && !buying ? (
            <button type="button" className="play-button" onClick={onBuy}>
              Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
            </button>
          ) : null}
          {isPreview && (
            <button type="button" className="play-button" disabled>
              Purchases disabled in preview
            </button>
          )}
        </div>
        {!game.advanced && (
          <button type="button" className="play-link-button" disabled={busy} onClick={() => onInlineLaunch?.("demo")}>
            Play demo on this page
          </button>
        )}
        <p className="play-muted">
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
      <div className="play-access-box">
        {purchasePending ? (
          <div className="play-access-primary">
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          </div>
        ) : !buying ? (
          <div className="play-access-primary">
            {isPreview ? (
              <button type="button" className="play-button" disabled>
                Purchases disabled in preview
              </button>
            ) : (
              <button
                type="button"
                className="play-button play-button-accent play-button-large"
                onClick={onBuy}
              >
                Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
              </button>
            )}
          </div>
        ) : (
          buyPanel
        )}
        <p className="play-muted">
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
    });
    const monthlyLabel = passOffer ? `${dollars(passOffer.monthly)}/month` : null;
    return (
      <div className="play-access-box">
        <p className="play-note" role="status">
          {freeMeter.guest
            ? "You've used your 15 minutes of guest play for this month."
            : freeMeter.needsVerification
              ? "You've used this month's play time for unverified accounts."
              : "You've used your free play hours for this month."}{" "}
          Resets {resetDate}.
        </p>
        <div className="play-access-primary">
          {freeMeter.guest ? (
            <>
              <button type="button" className="play-button play-button-accent play-button-large" onClick={onSignIn}>
                Sign in for 5 free hours/month
              </button>
              <Link className="play-button" to={playPath("/glint-pass")}>
                {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
              </Link>
            </>
          ) : freeMeter.needsVerification ? (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/verify-email")}>
              Verify email for 5 free hours/month
            </Link>
          ) : (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/glint-pass")}>
              {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
            </Link>
          )}
        </div>
        <p className="play-muted">Unlimited time on free games. Paid games are separate purchases.</p>
      </div>
    );
  }

  // 5. Free game with allowance remaining or active Glint Pass
  return (
    <div className="play-access-box">
      {roomFullNotice && (
        <p className="play-note" role="status">
          That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
        </p>
      )}
      <div className="play-access-primary">
        <button
          type="button"
          className="play-button play-button-accent play-button-play"
          disabled={busy || !game.build}
          onClick={() => onLaunch?.("game", hasJoinableRoom)}
        >
          <Play size={18} weight="fill" aria-hidden="true" />
          {!game.build ? "No build yet" : hasJoinableRoom ? "Join room" : "Play game"}
        </button>
        {!game.advanced && game.build && (
          <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
            Play on this page
          </button>
        )}
      </div>
      <p className="play-muted">
        {freeMeter?.pass ? (
          "Included with your Pass"
        ) : freeMeter ? (
          <>
            <span className="play-num">{durationLabel(freeMeter.free.remaining)}</span> of free play left this month
          </>
        ) : (
          "Free to play"
        )}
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
    <div className="play-game-panel">
      <ul className="play-facts">
        <li>
          <span>Rating</span>
          <Rating rating={game.rating} />
        </li>
        {playingNow > 0 && (
          <li>
            <span>Playing now</span>
            <span className="play-num">{playingNow.toLocaleString("en-US")}</span>
          </li>
        )}
        {waitingPlayers > 0 && (
          <li>
            <span>Looking for a match</span>
            <span className="play-num">{waitingPlayers.toLocaleString("en-US")}</span>
          </li>
        )}
        {openRooms > 0 && (
          <li>
            <span>Open rooms</span>
            <span className="play-num">{openRooms.toLocaleString("en-US")}</span>
          </li>
        )}
        <li>
          <span>Plays</span>
          <span className="play-num">{data.plays.toLocaleString("en-US")}</span>
        </li>
        <li>
          <span>Updated</span>
          <time dateTime={data.updatedAt}>
            {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </time>
        </li>
        <li>
          <span>Price</span>
          <span className="play-num">
            {viewer.owned ? (
              "Owned"
            ) : game.sale ? (
              <>
                <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                <strong className="play-price-sale">{dollars(game.sale.price)}</strong>
              </>
            ) : (
              priceLabel(game.price)
            )}
          </span>
        </li>
        {game.build?.loadsFast && (
          <li>
            <span>Startup</span>
            <span className="play-fast-badge">Loads Fast</span>
          </li>
        )}
        {game.mobileOptimized && (
          <li>
            <span>Mobile</span>
            <span className="play-mobile-badge">{mobileLabel(game)}</span>
          </li>
        )}
      </ul>

      {game.sale && !viewer.owned && (
        <p className="play-note">
          Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
        </p>
      )}
      <ContentRatingSummary value={game.contentRating} />
    </div>
  );
}

/** About, AI disclosure, what's new, documents and controls. */
export function GameDetailSections({ game }: { game: PlayCard }) {
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  return (
    <>
      <section className="play-section">
        <h2>About</h2>
        <p className="play-about">{game.description || "The creator hasn't written about this game yet."}</p>
      </section>

      <AiDisclosureSummary variant="play" value={game.aiDisclosure} />

      {latestNote && (
        <section className="play-section play-changelog" aria-label="What's new">
          <h2>What's new</h2>
          <p className="play-about">{latestNote}</p>
          {changelog.length > 1 && (
            <details className="play-policy">
              <summary>Previous updates ({changelog.length - 1})</summary>
              <ul className="play-changelog-list">
                {changelog.slice(1).map((entry, idx) => (
                  <li key={`${entry.at}-${idx}`}>
                    <p className="play-muted play-num">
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
        <section className="play-section play-documents" aria-labelledby="play-documents-heading">
          <h2 id="play-documents-heading">Documents</h2>
          <ul className="play-documents-list">
            {game.documents.map(item => (
              <li key={item.id}>
                <a href={playDocumentUrl(game.id, item.id)} rel="noopener">
                  {item.title}
                </a>
                <span className="play-muted play-num">PDF · {sizeLabel(item.size)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="play-section play-controls" aria-label="Controls">
        <h2>Controls</h2>
        <p>
          <GameController size={18} aria-hidden="true" />{" "}
          {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
          {game.mobileOnly ? " · Mobile Only" : game.mobileOptimized ? " · Optimized for Mobile" : " · Desktop Only"}
          {game.multiplayer ? " · Multiplayer" : ""}
          {game.advanced ? " · Opens full screen" : ""}
        </p>
        <p className="play-muted">
          {game.mobileOnly
            ? "Built for phones and tablets. Not playable on desktop."
            : game.mobileOptimized
              ? "Playable on desktop browsers and optimized for mobile screens."
              : "Built for desktop computers. Not playable on mobile."}
        </p>
        {(() => {
          const manifestInputs = (game.manifest as { inputs?: { gamepad?: { actions?: PlayGamepadActionDef[] } } } | undefined)
            ?.inputs;
          const actions = Array.isArray(manifestInputs?.gamepad?.actions) ? manifestInputs!.gamepad!.actions : [];
          if (!game.controls.includes("gamepad") && !actions.length) return null;
          return (
            <div className="play-controls-gamepad">
              {actions.length > 0 && (
                <ul className="play-controls-actions" aria-label="Default controller bindings">
                  {actions.map(act => (
                    <li key={act.id}>
                      <span>{act.label}</span>
                      <span className="play-ctrl-badge">{formatBindingLabel(act.default, "xbox")}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="play-muted">
                Use any USB or Bluetooth controller and remap buttons in-game or in{" "}
                <Link to={playPath("/account#controller")}>Account controller settings</Link>.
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
  boards: PlayPublicLeaderboardDef[];
  activeKey: string;
  scope: "all" | "weekly" | "daily";
  loading: boolean;
  entries: PlayLeaderboardEntry[];
  me: PlayLeaderboardEntry | null;
  onScope?: (scope: "all" | "weekly" | "daily") => void;
  onBoard?: (key: string) => void;
}) {
  if (!boards.length) return null;
  const meInTop = !!me && entries.some(entry => entry.playerId === me.playerId);
  return (
    <section className="play-section play-leaderboards" aria-label="Leaderboards">
      <div className="play-section-inline">
        <h2>Leaderboards</h2>
        <div className="play-switch" role="radiogroup" aria-label="Leaderboard timeframe">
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
        <div className="play-tabs" role="tablist" aria-label="Leaderboard">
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
        <PlayLoader label="Loading leaderboard…" />
      ) : entries.length > 0 ? (
        <>
          <div className="play-table-wrap">
            <table className="play-table play-lb-table">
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
                    <td className="play-num">{entry.rank}</td>
                    <td>
                      <strong>{entry.displayName}</strong>
                    </td>
                    <td className="play-num">{entry.score.toLocaleString("en-US")}</td>
                    <td className="play-muted">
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
            <p className="play-note play-num">
              Your best: <strong>#{me.rank}</strong> · {me.score.toLocaleString("en-US")}
            </p>
          )}
        </>
      ) : (
        <p className="play-muted">No scores recorded for this period yet. Play to claim the top spot.</p>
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
  value?: { total: number; unlockedCount: number; items: PlayPublicAchievement[] };
}) {
  if (count <= 0) return null;
  const items = value?.items || [];
  const unlockedCount = value?.unlockedCount || 0;
  const total = value?.total || count;
  return (
    <section className="play-section play-achievements" aria-label="Achievements">
      <div className="play-section-inline">
        <h2>Achievements</h2>
        <span className="play-muted play-num">
          {unlockedCount} / {total} unlocked
        </span>
      </div>
      {total > 0 && (
        <div
          className="play-meter-bar"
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
        <PlayLoader label="Loading achievements…" />
      ) : items.length > 0 ? (
        <ul className="play-ach-grid">
          {items.map(ach => (
            <li key={ach.key} className={`play-ach-item${ach.unlocked ? " is-unlocked" : ""}`}>
              <span className="play-ach-icon" aria-hidden="true">
                {ach.unlocked ? <Trophy size={18} /> : <LockSimple size={18} />}
              </span>
              <div className="play-ach-info">
                <strong>{ach.name}</strong>
                {ach.description && <p className="play-muted">{ach.description}</p>}
                <span className="play-ach-meta play-muted play-num">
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
export function RatingsView({ form, loading, items }: { form?: ReactNode; loading: boolean; items?: PlayReview[] }) {
  return (
    <section className="play-section" aria-label="Ratings">
      <h2>Ratings</h2>
      {form}
      {loading ? (
        <PlayLoader label="Loading ratings…" />
      ) : items?.length ? (
        <ul className="play-reviews">
          {items.map(review => (
            <li key={review.id}>
              <p>
                <span className="play-stars" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>{" "}
                <strong>{review.authorName}</strong> <span className="play-muted">· {review.acquisition}</span>
              </p>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No ratings yet.</p>
      )}
    </section>
  );
}

export function XRayCard({ xray }: { xray: PlayXRay | null }) {
  return (
    <section className="play-card" aria-label="Package X-Ray">
      <h2>Package X-Ray</h2>
      {xray ? (
        <ul className="play-facts">
          <li>
            <span>Files</span>
            <span className="play-num">{xray.totalFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Readable source</span>
            <span className="play-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Binary files</span>
            <span className="play-num">{xray.binaryFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Obfuscation</span>
            <span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span>
          </li>
          <li>
            <span>External hosts</span>
            <span className="play-num">{xray.outboundHostCount}</span>
          </li>
        </ul>
      ) : (
        <p className="play-muted">No X-Ray summary yet.</p>
      )}
      <p className="play-muted">Every build passes Foundry's file inspection before it can be played.</p>
    </section>
  );
}

export function MoreFromCreator({ data }: { data: GamePageData }) {
  if (!data.more.length) return null;
  return (
    <section className="play-row play-game-more" aria-label={`More from ${data.creator.name}`}>
      <SectionHead title={`More from ${data.creator.name}`} />
      <div className="play-grid">
        {data.more.map((other: PlayCard) => (
          <GameTile key={other.id} game={other} />
        ))}
      </div>
    </section>
  );
}
