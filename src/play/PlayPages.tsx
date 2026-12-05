import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, CaretLeft, CaretRight, Check, Heart, Play, Star } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/avatar";
import { MediaImage } from "../components/ui/media";
import { ServiceError } from "../domain/models";
import { foundryUrl, playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  playSdkApi,
  priceLabel,
  type PlayActiveSale,
  type PlayCard,
  type PlayFreeMeter,
  type PlayGenre,
  type PlayLibraryItem,
  type PlayNotification,
  type PlaySort,
} from "./api";
import { usePlayMobileScreen, usePlayTouchDevice } from "./surface";
import { useGenres, useSignIn, usePlayMe } from "./PlayApp";
import { PlayEmpty, PlayLoader, SectionHead, SignalIcon } from "./brand";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { RatingBadge } from "../components/RatingBadge";
import { supportContactEmail } from "../content/legal-contact";

/** Loads a Play resource, retaining status and code for access handling and retry. */
export function usePlayResource<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{
    value?: T;
    error?: string;
    code?: string;
    loading: boolean;
  }>({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState(current => ({ ...current, loading: true, error: undefined, code: undefined }));
    load().then(
      value => live && setState({ value, loading: false }),
      error =>
        live &&
        setState(current => ({
          ...current,
          error: error instanceof Error ? error.message : "This couldn't load.",
          code: error instanceof ServiceError ? error.code : undefined,
          loading: false,
        })),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const set = useCallback((value: T) => setState({ value, loading: false }), []);
  return useMemo(() => ({ ...state, retry, set }), [state, retry, set]);
}

export function PlayError({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <PlayEmpty
      role="alert"
      title="Could not load"
      action={retry && <button type="button" className="play-button" onClick={retry}>Try again</button>}
    >
      <p>{message}</p>
    </PlayEmpty>
  );
}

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
            <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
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
function GameRow({ title, items, more, genres, className }: ShelfProps) {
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

function GenreChips({ genres, active }: { genres: PlayGenre[]; active?: string }) {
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

function PassBand() {
  const pass = usePlayResource(() => playApi.pass(), []);
  if (!pass.value || pass.value.status.active) return null;
  const { offer } = pass.value;
  return (
    <section className="play-band" aria-label="Glint Pass">
      <div className="play-band-copy">
        <h2>Unlimited time on free games</h2>
        <p>
          Glint Pass is <span className="play-num">{dollars(offer.monthly)}/month</span>. Paid games are separate purchases.
        </p>
      </div>
      <Link className="play-button" to={playPath("/play-pass")}>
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
          {game.mobileOptimized && (
            <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
          )}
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
function EmptyArcade() {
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
      <PassBand />
    </div>
  );
}

export function PlayHome() {
  const mobileScreen = usePlayMobileScreen();
  const home = usePlayResource(() => playApi.home(mobileScreen), [mobileScreen]);
  if (home.loading && !home.value) return <PlayLoader label="Loading games…" />;
  if (home.error || !home.value) return <PlayError message={home.error || "Games couldn't load."} retry={home.retry} />;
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
  } = home.value;
  if (!featured && !newest.length) return <EmptyArcade />;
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
      <PassBand />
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

/** Search results and genre catalog pages with price, multiplayer, controls, startup speed and sorting. */
export function PlayBrowse() {
  const { genre } = useParams();
  const [params, setParams] = useSearchParams();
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
  const screen = usePlayMobileScreen() ? ("mobile" as const) : undefined;
  const rawAi = params.get("aiFilter");
  const aiFilter =
    rawAi === "no-ai" || rawAi === "no-shipped-generated" || rawAi === "includes-ai" ? rawAi : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const cursor = params.get("cursor") || undefined;
  const genres = useGenres();
  const results = usePlayResource(
    () => playApi.list({ q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen }),
    [q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen],
  );
  const hasFilters = !!(price || multiplayer || control || loadsFast || mobileOptimized || aiFilter);
  const isTouchDevice = usePlayTouchDevice();
  const label = genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "Browse games";
  const pages = results.value ? Math.max(1, Math.ceil(results.value.total / results.value.pageSize)) : 1;
  const total = results.value?.total;

  const set = (key: string, value: string, nextCursor?: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") {
      next.delete("page");
      next.delete("cursor");
    } else if (nextCursor) {
      next.set("cursor", nextCursor);
    } else {
      next.delete("cursor");
    }
    setParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams(params);
    for (const key of ["price", "multiplayer", "control", "loadsFast", "mobileOptimized", "aiFilter", "page", "cursor"]) next.delete(key);
    setParams(next);
  };

  return (
    <div className="play-page play-browse">
      <header className="play-page-head">
        {(q || genre) && (
          <Link className="play-back-link" to={playPath("/search")}>
            All games
          </Link>
        )}
        <h1>{label}</h1>
        <p className="play-page-count play-num" role="status">
          {total === undefined ? "" : `${total.toLocaleString("en-US")} ${total === 1 ? "game" : "games"}`}
        </p>
      </header>
      {genres && <GenreChips genres={genres} active={genre} />}
      <div className="play-filters" role="region" aria-label="Filter games">
        <label className="play-select">
          <span>Price</span>
          <select value={price || ""} onChange={event => set("price", event.target.value)}>
            <option value="">All prices</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="demo">Has demo</option>
            <option value="sale">On sale</option>
          </select>
        </label>
        <button
          type="button"
          className={`play-chip${multiplayer ? " is-active" : ""}`}
          aria-pressed={!!multiplayer}
          onClick={() => set("multiplayer", multiplayer ? "" : "1")}
        >
          Multiplayer
        </button>
        <button
          type="button"
          className={`play-chip${loadsFast ? " is-active" : ""}`}
          aria-pressed={!!loadsFast}
          onClick={() => set("loadsFast", loadsFast ? "" : "1")}
        >
          Loads Fast
        </button>
        {!screen && (
          <button
            type="button"
            className={`play-chip${mobileOptimized ? " is-active" : ""}`}
            aria-pressed={!!mobileOptimized}
            onClick={() => set("mobileOptimized", mobileOptimized ? "" : "1")}
          >
            Optimized for Mobile
          </button>
        )}
        <button
          type="button"
          className={`play-chip${control === "touch" ? " is-active" : ""}`}
          aria-pressed={control === "touch"}
          onClick={() => set("control", control === "touch" ? "" : "touch")}
        >
          Touch-friendly
        </button>
        <button
          type="button"
          className={`play-chip${control === "gamepad" ? " is-active" : ""}`}
          aria-pressed={control === "gamepad"}
          onClick={() => set("control", control === "gamepad" ? "" : "gamepad")}
        >
          Controller
        </button>
        <label className="play-select">
          <span>AI disclosure</span>
          <select value={aiFilter || ""} onChange={event => set("aiFilter", event.target.value)}>
            <option value="">All games</option>
            <option value="no-ai">No AI declared</option>
            <option value="no-shipped-generated">No shipped AI assets</option>
            <option value="includes-ai">Includes AI</option>
          </select>
        </label>
        {hasFilters && (
          <button type="button" className="play-link-button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
        <label className="play-select">
          <span>Sort</span>
          <select value={sort} onChange={event => set("sort", event.target.value)}>
            <option value="new">Newest</option>
            <option value="playing">Playing now</option>
            <option value="trending">Trending this week</option>
            <option value="rating">Top rated</option>
            <option value="title">Title</option>
          </select>
        </label>
      </div>
      {!screen && isTouchDevice && !mobileOptimized && (
        <p className="play-note" role="status">
          Browsing on mobile?{" "}
          <button type="button" className="play-link-button" onClick={() => set("mobileOptimized", "1")}>
            Show games optimized for mobile
          </button>
        </p>
      )}
      {results.loading && !results.value ? (
        <PlayLoader label="Finding games…" />
      ) : results.error ? (
        <PlayError message={results.error} retry={results.retry} />
      ) : results.value && !results.value.items.length ? (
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
          {results.value?.items.map(game => (
            <GameTile key={game.id} game={game} genres={genres} />
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav className="play-pages" aria-label="Pages">
          <button type="button" className="play-button" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>
            Previous
          </button>
          <span className="play-num">
            {page} / {pages}
          </span>
          <button
            type="button"
            className="play-button"
            disabled={page >= pages}
            onClick={() => set("page", String(page + 1), results.value?.nextCursor)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}

/** One online game and the public rooms in it that have a seat open. */
function RoomBoard({ game, genres }: { game: PlayCard; genres?: PlayGenre[] }) {
  const rooms = usePlayResource(() => playSdkApi.listRooms(game.slug), [game.slug]);
  const open = rooms.value?.rooms || [];
  const gamePath = playPath(`/games/${game.slug}`);
  return (
    <article className="play-room-board">
      <Link className="play-room-board-game" to={gamePath}>
        <span className="play-room-board-art">
          <Cover game={game} sizes="(max-width: 639px) 92vw, 300px" />
        </span>
        <span className="play-room-board-copy">
          <strong>{game.title}</strong>
          <span className="play-num">{gameMeta(game, genres)}</span>
        </span>
      </Link>
      <div className="play-room-board-rooms">
        <PresenceBadge
          playingNow={game.playingNow}
          waitingPlayers={rooms.value?.waitingPlayers ?? game.waitingPlayers}
          openRooms={rooms.value ? open.length : game.openRooms}
        />
        {rooms.loading && !rooms.value ? (
          <p className="play-muted" role="status">
            Checking rooms…
          </p>
        ) : open.length ? (
          <ul className="play-room-seats">
            {open.slice(0, 6).map(room => (
              <li key={room.code}>
                <span className="play-room-seat-count play-num">
                  {room.playerCount}/{room.maxPlayers}
                </span>
                <span className="play-room-seat-copy">
                  <strong>Room {room.code}</strong>
                  <span>
                    {room.maxPlayers - room.playerCount === 1
                      ? "1 seat open"
                      : `${Math.max(0, room.maxPlayers - room.playerCount)} seats open`}
                    {room.mode && room.mode !== "default" ? ` · ${room.mode}` : ""}
                  </span>
                </span>
                <Link
                  className="play-button play-button-small"
                  to={`${gamePath}?room=${encodeURIComponent(room.code)}`}
                  aria-label={`Join room ${room.code} in ${game.title}`}
                >
                  Join
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="play-muted">
            {rooms.error
              ? "This game's rooms couldn't load. Open the game to join or start one."
              : "No public room has a seat open right now. Open the game to start one."}
          </p>
        )}
      </div>
    </article>
  );
}

/** Rooms: online games with seats open right now, then every other game you can play with people. */
export function PlayRooms() {
  const genres = useGenres();
  const screen = usePlayMobileScreen() ? ("mobile" as const) : undefined;
  const online = usePlayResource(() => playApi.list({ multiplayer: "online", sort: "playing", screen }), [screen]);
  const local = usePlayResource(() => playApi.list({ multiplayer: "local", sort: "playing", screen }), [screen]);

  if (online.loading && !online.value) return <PlayLoader label="Finding rooms…" />;
  if (online.error || !online.value)
    return <PlayError message={online.error || "Rooms couldn't load."} retry={online.retry} />;

  const games = online.value.items;
  const live = games
    .filter(game => (game.openRooms || 0) > 0 || (game.waitingPlayers || 0) > 0)
    .slice(0, 8);
  const quiet = games.filter(game => !live.includes(game));
  const onlineIds = new Set(games.map(game => game.id));
  const sameScreen = (local.value?.items || []).filter(game => !onlineIds.has(game.id));

  return (
    <div className="play-page play-rooms">
      <header className="play-page-head">
        <h1>Rooms</h1>
        <p className="play-lede">
          Public rooms with a seat open right now. Join one, or open a game and start a room of your own.
        </p>
      </header>

      <section className="play-rooms-live" aria-label="Open rooms">
        <SectionHead title="Open now" />
        {live.length ? (
          <div className="play-room-boards">
            {live.map(game => (
              <RoomBoard key={game.id} game={game} genres={genres} />
            ))}
          </div>
        ) : (
          <PlayEmpty title="No open rooms right now">
            <p>
              {games.length
                ? "Nobody is waiting for players at the moment. Pick an online game below and start a room."
                : "No online multiplayer games have been published yet."}
            </p>
          </PlayEmpty>
        )}
      </section>

      {quiet.length > 0 && (
        <section className="play-rooms-start" aria-label="Start a room">
          <SectionHead
            title="Start a room"
            action={{ to: `${playPath("/search")}?multiplayer=online`, label: "View all", ariaLabel: "View all online multiplayer games" }}
          />
          <div className="play-grid" data-single={quiet.length === 1 ? "true" : undefined}>
            {quiet.slice(0, 12).map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      )}

      {sameScreen.length > 0 && (
        <section className="play-rooms-local" aria-label="Same-screen multiplayer">
          <SectionHead
            title="On one screen"
            action={{ to: `${playPath("/search")}?multiplayer=local`, label: "View all", ariaLabel: "View all same-screen multiplayer games" }}
          />
          <div className="play-grid" data-single={sameScreen.length === 1 ? "true" : undefined}>
            {sameScreen.slice(0, 8).map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      )}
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

export function PlayCreator() {
  const { handle = "" } = useParams();
  const mobileScreen = usePlayMobileScreen();
  const channel = usePlayResource(() => playApi.creator(handle, mobileScreen), [handle, mobileScreen]);
  const genres = useGenres();
  if (channel.loading && !channel.value) return <PlayLoader label="Loading creator…" />;
  if (channel.error || !channel.value)
    return <PlayError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const { creator, games, mobileOnlyGames, desktopOnlyGames = 0 } = channel.value;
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
          onChange={on =>
            channel.set({
              ...channel.value!,
              creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) },
            })
          }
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

const LIBRARY_VIEWS = [
  { value: "all", label: "All" },
  { value: "owned", label: "Owned" },
  { value: "recent", label: "Recently Played" },
  { value: "wishlist", label: "Wishlist" },
] as const;

function libraryTags(item: PlayLibraryItem) {
  const tags: string[] = [];
  if (item.owned) tags.push("Owned");
  if (!item.owned && item.demoRemaining) tags.push(`Demo · ${clockLabel(item.demoRemaining)} left`);
  return tags;
}

/** Free-game time left this month and localized reset date, or Glint Pass unlimited status. */
function FreeMeter({ meter, onSignIn }: { meter: PlayFreeMeter; onSignIn: () => void }) {
  if (meter.pass) {
    return (
      <section className="play-meter" aria-label="Free play">
        <p className="play-eyebrow">Glint Pass</p>
        <h2 className="play-meter-time">Unlimited free games</h2>
        <p className="play-muted">Included with your Pass. Paid games are separate purchases.</p>
      </section>
    );
  }
  const { remaining, limit, resetsAt } = meter.free;
  const lowThreshold = meter.guest || meter.needsVerification ? 600 : 1800;
  return (
    <section className="play-meter" aria-label="Free play">
      <p className="play-eyebrow">{meter.guest ? "Guest play" : "Free play"} this month</p>
      <h2 className="play-meter-time">
        <span className="play-num">{durationLabel(remaining)}</span> left
      </h2>
      <div
        className={`play-meter-bar${remaining <= lowThreshold ? " is-low" : ""}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={remaining}
        aria-label="Free time left"
      >
        <span style={{ width: `${Math.round((remaining / Math.max(1, limit)) * 100)}%` }} />
      </div>
      {meter.guest ? (
        <p className="play-muted">
          {durationLabel(limit)} of guest play each month.{" "}
          <button type="button" className="play-link-button" onClick={onSignIn}>
            Sign in for free
          </button>{" "}
          to get 5 hours every month, cloud saves, achievements, and leaderboards, or{" "}
          <Link to={playPath("/play-pass")}>see Glint Pass</Link>.
        </p>
      ) : meter.needsVerification ? (
        <p className="play-muted">
          {durationLabel(limit)} each month until your email is verified.{" "}
          <Link to={playPath("/verify-email")}>Verify your email</Link> to get 5 hours every month on free games.
        </p>
      ) : (
        <p className="play-muted">
          {durationLabel(limit)} each month on free games. Resets{" "}
          {new Date(resetsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}.{" "}
          <Link to={playPath("/play-pass")}>Get Glint Pass for unlimited free games</Link>
        </p>
      )}
    </section>
  );
}

export function PlayLibrary() {
  const { account } = useApp(), signIn = useSignIn();
  const mobileScreen = usePlayMobileScreen();
  const [view, setView] = useState<(typeof LIBRARY_VIEWS)[number]["value"]>("all");
  const library = usePlayResource(() => playApi.library(mobileScreen), [account?.email, mobileScreen]);
  const genres = useGenres();
  const all = library.value?.items;
  const items = useMemo(() => {
    const list = all || [];
    if (view === "owned") return list.filter(item => item.owned);
    if (view === "recent")
      return list
        .filter(item => item.lastPlayedAt)
        .sort((a, b) => String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)));
    if (view === "wishlist") return list.filter(item => item.wishlisted);
    return list;
  }, [all, view]);

  return (
    <div className="play-page play-library">
      <h1>Library</h1>
      <div className="play-library-layout">
        <div className="play-library-main">
          <div className="play-tabs" role="tablist" aria-label="Library">
            {LIBRARY_VIEWS.map(tab => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={view === tab.value}
                className={view === tab.value ? "is-active" : ""}
                onClick={() => setView(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {library.loading && !library.value ? (
            <PlayLoader label="Loading your library…" />
          ) : library.error ? (
            <PlayError message={library.error} retry={library.retry} />
          ) : items.length ? (
            <div className="play-grid" data-single={items.length === 1 ? "true" : undefined}>
              {items.map(item => (
                <GameTile
                  key={item.game.id}
                  game={item.game}
                  genres={genres}
                  wishlisted={item.wishlisted}
                  tag={libraryTags(item).join(" · ") || undefined}
                />
              ))}
            </div>
          ) : (
            <PlayEmpty
              title={
                view === "wishlist"
                  ? "Your wishlist is empty"
                  : view === "owned"
                    ? "You don't own any games yet"
                    : "Nothing here yet"
              }
              action={
                account ? (
                  <Link className="play-button play-button-accent" to={playPath("/")}>
                    Browse Glint
                  </Link>
                ) : (
                  <div className="play-actions">
                    <button type="button" className="play-button play-button-accent" onClick={signIn}>
                      Sign In
                    </button>
                    <Link className="play-button" to={playPath("/")}>
                      Browse Glint
                    </Link>
                  </div>
                )
              }
            >
              <p>
                {account
                  ? "Games you play, buy or wishlist show up here."
                  : "Sign in to keep the games you buy and wishlist."}
              </p>
            </PlayEmpty>
          )}
        </div>
        {library.value?.meter && <FreeMeter meter={library.value.meter} onSignIn={signIn} />}
      </div>
    </div>
  );
}

export function PlayNotifications() {
  const { account } = useApp(), signIn = useSignIn(), { reload } = usePlayMe();
  const list = usePlayResource(
    () => (account ? playApi.notifications() : Promise.resolve({ items: [] as PlayNotification[] })),
    [account?.email],
  );
  const unread = list.value?.items.some(item => !item.read);
  const readAll = async () => {
    await playApi.readNotifications();
    list.set({ items: (list.value?.items || []).map(item => ({ ...item, read: true })) });
    reload();
  };
  if (!account) {
    return (
      <div className="play-page">
        <PlayEmpty
          heading="h1"
          title="Notifications"
          action={
            <button type="button" className="play-button play-button-accent" onClick={signIn}>
              Sign In
            </button>
          }
        >
          <p>Sign in to hear when creators you follow release games and when games you own are updated.</p>
        </PlayEmpty>
      </div>
    );
  }
  return (
    <div className="play-page play-notifications">
      <header className="play-page-head">
        <h1>Notifications</h1>
        <div className="play-page-head-actions">
          {unread && (
            <button type="button" className="play-button play-button-small" onClick={readAll}>
              <Check size={16} aria-hidden="true" /> Mark all read
            </button>
          )}
          <Link className="play-head-link" to={`${playPath("/account")}#notifications`}>
            Email settings
          </Link>
        </div>
      </header>
      {list.loading && !list.value ? (
        <PlayLoader label="Loading notifications…" />
      ) : list.error ? (
        <PlayError message={list.error} retry={list.retry} />
      ) : list.value?.items.length ? (
        <ul className="play-notices">
          {list.value.items.map(item => (
            <li key={item.id} className={item.read ? "" : "is-unread"}>
              <Link
                to={playPath(item.path)}
                onClick={() => !item.read && playApi.readNotifications(item.id).then(reload, () => {})}
              >
                <time className="play-num" dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </time>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <PlayEmpty title="All quiet">
          <p>No notifications yet. Follow creators to hear about their new games.</p>
        </PlayEmpty>
      )}
    </div>
  );
}

const HELP: { slug: string; title: string; body: string[]; guide?: string }[] = [
  {
    slug: "free-hours",
    title: "Free hours",
    guide: "/help/play/playing-games",
    body: [
      "Play any free game without an account for 15 minutes each month. Sign in with a free verified Foundry account for 5 hours every month, cloud saves, achievements, leaderboards, and a custom Glint display name. Hours reset on the 1st of the month (UTC).",
      "Only active play counts. The game's tab has to be open and focused, and you must have used the keyboard, mouse, touch or a controller in the last minute.",
      "Glint Pass removes the limit on every free game. Games you bought before they became free don't use free hours either.",
    ],
  },
  {
    slug: "demos",
    title: "Demos",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "Paid games can include a 15-minute demo you can try right away without signing in (Mature and Adult games still require a verified account). Demos don't use your free hours, and Glint Pass doesn't extend them.",
      "When the demo's time is up, buy the full game to keep playing.",
    ],
  },
  {
    slug: "buying",
    title: "Buying games",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
      "Paid games are separate purchases and aren't part of Glint Pass.",
    ],
  },
  {
    slug: "play-pass",
    title: "Glint Pass",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "Glint Pass gives you unlimited time on every free game. It's separate from Foundry Plus and Pro, and you can have it alongside either.",
    ],
  },
  {
    slug: "trouble",
    title: "If a game won't play",
    guide: "/help/play/troubleshooting",
    body: [
      "Games run in your browser. Use a current version of Chrome, Edge, Firefox or Safari, and allow the page to use full screen.",
      "If a game is broken, click Report a problem on its page.",
    ],
  },
];

export function PlayHelp() {
  return (
    <div className="play-page play-help">
      <header className="play-page-head">
        <h1>Help</h1>
      </header>
      <div className="play-index-layout">
        <nav className="play-index-nav" aria-label="Help topics">
          {HELP.map(topic => (
            <a key={topic.slug} href={`#${topic.slug}`}>
              {topic.title}
            </a>
          ))}
          <a href="#make-games">Make games for Glint</a>
        </nav>
        <div className="play-help-topics">
          {HELP.map(topic => (
            <section key={topic.slug} id={topic.slug} className="play-help-topic">
              <h2>{topic.title}</h2>
              {topic.body.map(line => (
                <p key={line}>{line}</p>
              ))}
              {topic.guide && (
                <p>
                  <a href={foundryUrl(topic.guide)}>
                    Read the full guide <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </p>
              )}
            </section>
          ))}
          <section id="make-games" className="play-help-topic">
            <h2>Make games for Glint</h2>
            <p>Publish your browser game with Glint Studio. The Help Center covers everything from uploading your first build to payouts.</p>
            <ul>
              <li><a href={foundryUrl("/help/play/create-a-game")}>Create a game in Glint Studio</a></li>
              <li><a href={foundryUrl("/help/play/upload-a-build")}>Upload a build</a></li>
              <li><a href={foundryUrl("/help/developers/play-sdk")}>Glint SDK quickstart</a></li>
              <li><a href={foundryUrl("/help/developers/play-sdk-api")}>JavaScript API reference</a></li>
            </ul>
          </section>
          <p className="play-muted">
            Still stuck? Email <a href={`mailto:${supportContactEmail}?subject=Glint%20Help`}>{supportContactEmail}</a>.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Glint Pass: what it includes, exact billing toggle, price disclosure, and deliberate review before checkout. */
export function PlayPassPage() {
  const { account, toast } = useApp(), signIn = useSignIn(), { reload } = usePlayMe();
  const [params] = useSearchParams();
  const [annual, setAnnual] = useState(false), [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const confirmation = usePurchaseConfirmationState();
  const pass = usePlayResource(() => playApi.pass(), [account?.email]);
  const subscribed = params.get("subscribed") === "1";
  const [waited, setWaited] = useState(0);
  const passActive = !!pass.value?.status.active;
  const retryPass = pass.retry;

  useEffect(() => {
    if (!subscribed || passActive || waited >= 20) return;
    const timer = window.setTimeout(() => {
      retryPass();
      setWaited(value => value + 1);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [subscribed, passActive, retryPass, waited]);

  useEffect(() => {
    if (pass.value?.status.active) reload();
  }, [pass.value?.status.active, reload]);

  if (pass.loading && !pass.value) return <PlayLoader label="Loading Glint Pass…" />;
  if (pass.error || !pass.value)
    return <PlayError message={pass.error || "Glint Pass couldn't load."} retry={pass.retry} />;

  const { offer, status } = pass.value;
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  const annualSavings = Math.max(0, offer.monthly * 12 - offer.annual);

  const openReview = () => {
    if (!account) return signIn();
    requestId.current = crypto.randomUUID();
    confirmation.reset();
    setReviewing(true);
  };

  const subscribe = async () => {
    if (!account) return signIn();
    if (!confirmation.isReady({ recurring: true })) return;
    setBusy(true);
    try {
      const payload = confirmation.buildPayload({ recurring: true });
      const { url } = await playApi.subscribe(annual ? "annual" : "monthly", requestId.current, {
        intentAccepted: true,
        renewalAccepted: true,
        ...(payload.deviceFingerprint ? { deviceFingerprint: payload.deviceFingerprint } : {})
      });
      window.location.assign(url);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Checkout couldn't open. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="play-page play-pass">
      <header className="play-pass-head">
        <h1>Glint Pass</h1>
        <p className="play-lede">Unlimited time on free games. Paid games are separate purchases.</p>
      </header>
      <div className="play-pass-layout">
        {status.active ? (
          <section className="play-pass-ticket" role="status">
            <p className="play-eyebrow">Active</p>
            <h2>You have Glint Pass</h2>
            <p>Every free game is unlimited for you.</p>
            <Link className="play-button" to={`${playPath("/account")}#play-pass`}>
              Manage Glint Pass
            </Link>
          </section>
        ) : (
          <section className="play-pass-ticket play-pass-offer" aria-label="Choose Glint Pass billing">
            {subscribed && (
              <p className="play-note" role="status">
                {waited >= 20
                  ? "Your payment is still being confirmed. This page updates when it's done."
                  : "Finishing your subscription…"}
              </p>
            )}
            {params.get("cancelled") === "1" && (
              <p className="play-note" role="status">Checkout was cancelled. You weren't charged.</p>
            )}
            <div className="play-switch" role="radiogroup" aria-label="Billing">
              <button
                type="button"
                role="radio"
                aria-checked={!annual}
                className={!annual ? "is-active" : ""}
                onClick={() => {
                  setAnnual(false);
                  setReviewing(false);
                  confirmation.reset();
                }}
              >
                Monthly
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={annual}
                className={annual ? "is-active" : ""}
                onClick={() => {
                  setAnnual(true);
                  setReviewing(false);
                  confirmation.reset();
                }}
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
            {!reviewing ? (
              <button
                type="button"
                className="play-button play-button-accent play-button-large"
                disabled={busy || !offer.available}
                onClick={openReview}
              >
                {offer.available
                  ? `Review Glint Pass · ${dollars(amount)}/${interval}`
                  : "Glint Pass isn't available right now"}
              </button>
            ) : (
              <div className="play-pass-confirm" role="region" aria-label="Confirm Glint Pass subscription">
                <p className="play-muted">
                  Unlimited free-game access starts as soon as your payment is confirmed. Paid games
                  are separate purchases. Applicable tax is calculated at Stripe checkout. Review the{" "}
                  <a href={foundryUrl("/terms")} target="_blank" rel="noopener noreferrer">Terms of Service</a>{" "}
                  and{" "}
                  <a href={foundryUrl("/privacy")} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
                </p>
                <PurchaseConfirmationBox
                  state={confirmation}
                  variant="play"
                  itemTitle={`Glint Pass (${annual ? "Annual" : "Monthly"})`}
                  priceLabel={`${dollars(amount)}/${interval} plus tax`}
                  accountEmail={account?.email}
                  recurring
                  renewalLabel={`I agree that Glint Pass renews automatically at ${dollars(amount)} plus applicable tax every ${interval} until I cancel anytime in Glint > Account > Cancel Glint Pass.`}
                />
                <div className="play-actions">
                  <button
                    type="button"
                    className="play-button play-button-accent play-button-large"
                    disabled={busy || !offer.available || !confirmation.isReady({ recurring: true })}
                    onClick={subscribe}
                  >
                    Subscribe · {dollars(amount)}/{interval}
                  </button>
                  <button
                    type="button"
                    className="play-button"
                    disabled={busy}
                    onClick={() => {
                      setReviewing(false);
                      confirmation.reset();
                    }}
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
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
      </div>
      <PassDetails />
    </div>
  );
}

/** What Glint Pass means for a creator's free game, said the same way wherever it appears. */
export const PLAY_PASS_CREATOR_NOTE =
  "Free games don't earn money from Glint Pass. Glint Pass pays for hosting free games and the tools behind Glint. To earn from a game, sell it.";

/** How Glint Pass compares with playing as a guest or on a free account, and what it means for creators. */
function PassDetails() {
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
