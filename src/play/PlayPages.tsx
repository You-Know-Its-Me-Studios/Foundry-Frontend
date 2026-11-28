import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CaretLeft, CaretRight, Check, Heart, Play, Star } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import { ServiceError } from "../domain/models";
import { foundryUrl, playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  priceLabel,
  type PlayActiveSale,
  type PlayCard,
  type PlayFreeMeter,
  type PlayGenre,
  type PlayLibraryItem,
  type PlayNotification,
  type PlaySort,
} from "./api";
import { useSignIn, usePlayMe } from "./PlayApp";
import { PlayEmpty, PlayLoader, SectionHead, SignalIcon } from "./brand";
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

let genreCache: Promise<PlayGenre[]> | undefined;
/** Genre names, fetched once per visit. */
export function useGenres() {
  const [genres, setGenres] = useState<PlayGenre[]>();
  useEffect(() => {
    let live = true;
    (genreCache ??= playApi.genres().then(
      result => result.items,
      error => {
        genreCache = undefined;
        throw error;
      },
    )).then(items => live && setGenres(items), () => {});
    return () => {
      live = false;
    };
  }, []);
  return genres;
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

export function Cover({
  game,
  priority = false,
  sizes = "(max-width: 767px) 50vw, (max-width: 1439px) 25vw, 280px",
}: {
  game: PlayCard;
  priority?: boolean;
  sizes?: string;
}) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="play-cover-image" priority={priority} sizes={sizes} />
  ) : (
    <span className="play-cover-blank" aria-hidden="true">
      {game.title.slice(0, 1)}
      <SignalIcon />
    </span>
  );
}

/**
 * Clean 16:10 store card: zero badges over cover art, opaque Panel caption plate below,
 * at most two indicators below artwork (content rating + live activity), and a separate
 * non-overlapping 44x44 Save button outside the game link.
 */
export function GameTile({
  game,
  tag,
  genres,
  wishlisted: initialWishlisted = false,
}: {
  game: PlayCard;
  tag?: ReactNode;
  genres?: PlayGenre[];
  wishlisted?: boolean;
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

  return (
    <article className="play-tile">
      <Link className="play-tile-link" to={playPath(`/games/${game.slug}`)}>
        <span className="play-tile-cover">
          <Cover game={game} />
        </span>
        <span className="play-tile-caption">
          <span className="play-tile-title">{game.title}</span>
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
        </span>
      </Link>
      <div className="play-tile-bar">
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
            <span className="play-mobile-badge">Optimized for Mobile</span>
          ) : null}
        </div>
        <button
          type="button"
          className={`play-tile-save${saved ? " is-saved" : ""}`}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${game.title} from wishlist` : `Save ${game.title} to wishlist`}
          disabled={saving}
          onClick={() => void toggleSave()}
        >
          <Heart size={18} weight={saved ? "fill" : "regular"} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

/** Horizontal 2:3 poster shelf with explicit Prev/Next group arrow buttons + View all link (Page 11). */
function GameRow({ title, items, more, genres }: { title: string; items: PlayCard[]; more?: string; genres?: PlayGenre[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const scrollGroup = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const delta = Math.max(240, Math.round(el.clientWidth * 0.85)) * dir;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };
  return (
    <section className="play-row" aria-label={title}>
      <div className="play-shelf-header">
        <SectionHead
          title={title}
          action={more ? { to: more, label: "View all", ariaLabel: `View all ${title}` } : undefined}
        />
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
      <div ref={trackRef} className="play-shelf-grid is-single-row play-poster-track">
        {items.slice(0, 12).map(game => (
          <GameTile key={game.id} game={game} genres={genres} />
        ))}
      </div>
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

function FoundingBand() {
  const pass = usePlayResource(() => playApi.pass(), []);
  if (!pass.value || pass.value.status.active) return null;
  const { offer } = pass.value;
  return (
    <section className="play-band" aria-label="Play Pass">
      <div className="play-band-copy">
        {offer.tier === "founding" && <p className="play-eyebrow">Founding Player</p>}
        <h2>Unlimited time on free games</h2>
        <p>
          Play Pass is <span className="play-num">{dollars(offer.monthly)}/month</span>
          {offer.tier === "founding" ? " for Founding Players while you stay subscribed" : ""}. Paid games are separate purchases.
        </p>
      </div>
      <Link className="play-button" to={playPath("/play-pass")}>See Play Pass</Link>
    </section>
  );
}

/** First sentence or line of a game's About text. */
function oneLine(text: string) {
  const first = text.trim().split(/\n|(?<=[.!?])\s/)[0]?.trim() || "";
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}

/** Featured hero on the Play homepage: clean 16:10 art beside solid Panel copy and one lime CTA. */
function FeaturedHero({ game, genres }: { game: PlayCard; genres?: PlayGenre[] }) {
  const summary = oneLine(game.description);
  const ctaLabel =
    game.price === 0
      ? "Play game"
      : game.demo
        ? "Try 15-minute demo"
        : `View game · ${priceLabel(game.sale ? game.sale.price : game.price)}`;

  return (
    <section className="play-hero" aria-label={`Featured game: ${game.title}`}>
      <Link className="play-hero-cover" to={playPath(`/games/${game.slug}`)} tabIndex={-1} aria-hidden="true">
        <Cover game={game} priority sizes="(max-width: 900px) 100vw, 60vw" />
      </Link>
      <div className="play-hero-text">
        <div className="play-hero-kicker">
          <span className="play-eyebrow">Featured</span>
          {game.contentRating?.rating && (
            <RatingBadge rating={game.contentRating.rating} tags={game.contentRating.tags} size="small" />
          )}
          {game.mobileOptimized && <span className="play-mobile-badge">Optimized for Mobile</span>}
          <PresenceBadge
            playingNow={game.playingNow}
            waitingPlayers={game.waitingPlayers}
            openRooms={game.openRooms}
          />
          <SaleBadge sale={game.sale} />
        </div>
        <h1 className="play-hero-title">
          <Link to={playPath(`/games/${game.slug}`)}>{game.title}</Link>
        </h1>
        <p className="play-hero-by">
          by {game.creator.name} · <span className="play-num">{gameMeta(game, genres)}</span>
        </p>
        {summary && <p className="play-hero-summary">{summary}</p>}
        <div className="play-actions">
          <Link className="play-button play-button-accent play-button-large" to={playPath(`/games/${game.slug}`)}>
            <Play size={18} weight="fill" aria-hidden="true" />
            {ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function PlayHome() {
  const home = usePlayResource(() => playApi.home(), []);
  if (home.loading && !home.value) return <PlayLoader label="Loading games…" />;
  if (home.error || !home.value) return <PlayError message={home.error || "Games couldn't load."} retry={home.retry} />;
  const { featured, activeNow = [], continuing, multiplayer = [], onSale = [], trending, newest, genres, rows } = home.value;
  const nothing = !featured && !newest.length;
  return (
    <div className="play-page">
      {featured && <FeaturedHero game={featured} genres={genres} />}
      {nothing && (
        <PlayEmpty heading="h1" title="No games published yet">
          <p>Nobody has published a game on Foundry Play yet. Check back soon.</p>
        </PlayEmpty>
      )}
      <GameRow title="Live Right Now" items={activeNow} more={`${playPath("/search")}?sort=playing`} genres={genres} />
      <GameRow title="Continue Playing" items={continuing} more={playPath("/library")} genres={genres} />
      <GameRow title="Multiplayer" items={multiplayer} more={`${playPath("/search")}?multiplayer=1`} genres={genres} />
      <GameRow title="On Sale" items={onSale} more={`${playPath("/search")}?price=sale`} genres={genres} />
      <GameRow title="Trending This Week" items={trending} more={`${playPath("/search")}?sort=trending`} genres={genres} />
      <GameRow title="New on Foundry Play" items={newest} more={playPath("/search")} genres={genres} />
      <FoundingBand />
      {genres.length > 0 && <GenreChips genres={genres} />}
      {rows.map(row => (
        <GameRow
          key={row.genre}
          title={genreLabel(genres, row.genre)}
          items={row.items}
          more={playPath(`/genres/${row.genre}`)}
          genres={genres}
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
  const page = Math.max(1, Number(params.get("page")) || 1);
  const genres = useGenres();
  const results = usePlayResource(
    () => playApi.list({ q, genre, price, multiplayer, control, loadsFast, mobileOptimized, sort, page }),
    [q, genre, price, multiplayer, control, loadsFast, mobileOptimized, sort, page],
  );
  const hasFilters = !!(price || multiplayer || control || loadsFast || mobileOptimized);
  const isTouchDevice = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const label = genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "Browse games";
  const pages = results.value ? Math.max(1, Math.ceil(results.value.total / results.value.pageSize)) : 1;

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams(params);
    for (const key of ["price", "multiplayer", "control", "loadsFast", "mobileOptimized", "page"]) next.delete(key);
    setParams(next);
  };

  return (
    <div className="play-page">
      <div className="play-page-head">
        <h1>{label}</h1>
        {!q && !genre ? null : <Link to={playPath("/search")}>All games</Link>}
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
        <button
          type="button"
          className={`play-chip${mobileOptimized ? " is-active" : ""}`}
          aria-pressed={!!mobileOptimized}
          onClick={() => set("mobileOptimized", mobileOptimized ? "" : "1")}
        >
          Optimized for Mobile
        </button>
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
        {hasFilters && (
          <button type="button" className="play-link-button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      {isTouchDevice && !mobileOptimized && (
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
        <div className="play-shelf-grid play-grid">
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
          <button type="button" className="play-button" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>
            Next
          </button>
        </nav>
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
          ? "This creator has earned Proofline: a verified identity, shipped work, real community traction and good standing."
          : "This creator hasn't earned Proofline yet."}
      </p>
      <p className="play-muted">{proofline.identityVerified ? "Identity verified" : "Identity not verified"}</p>
    </section>
  );
}

export function PlayCreator() {
  const { handle = "" } = useParams();
  const channel = usePlayResource(() => playApi.creator(handle), [handle]);
  const genres = useGenres();
  if (channel.loading && !channel.value) return <PlayLoader label="Loading creator…" />;
  if (channel.error || !channel.value)
    return <PlayError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const { creator, games } = channel.value;
  return (
    <div className="play-page">
      <header className="play-channel">
        <Avatar person={creator} size="large" />
        <div>
          <h1>{creator.name}</h1>
          {creator.headline && <p>{creator.headline}</p>}
          <p className="play-muted">
            <span className="play-num">{creator.followers.toLocaleString("en-US")}</span> followers ·{" "}
            <span className="play-num">{games.length}</span> games
          </p>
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
        <div className="play-shelf-grid play-grid">
          {games.map(game => (
            <GameTile key={game.id} game={game} genres={genres} />
          ))}
        </div>
      ) : (
        <PlayEmpty title="No games on Foundry Play yet" />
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

/** Free-game time left this month and localized reset date, or Play Pass unlimited status. */
function FreeMeter({ meter, onSignIn }: { meter: PlayFreeMeter; onSignIn: () => void }) {
  if (meter.pass) {
    return (
      <section className="play-card play-meter" aria-label="Free play">
        <h2>Unlimited free games</h2>
        <p className="play-muted">Included with your Pass. Paid games are separate purchases.</p>
      </section>
    );
  }
  const { remaining, limit, resetsAt } = meter.free;
  const lowThreshold = meter.guest || meter.needsVerification ? 600 : 1800;
  return (
    <section className="play-card play-meter" aria-label="Free play">
      <h2>
        <span className="play-num">{durationLabel(remaining)}</span> of {meter.guest ? "guest" : "free"} play left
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
          to unlock 5 hours every month, cloud saves, achievements, leaderboards and demos, or{" "}
          <Link to={playPath("/play-pass")}>see Play Pass</Link>.
        </p>
      ) : meter.needsVerification ? (
        <p className="play-muted">
          {durationLabel(limit)} each month until your email is verified.{" "}
          <Link to={playPath("/verify-email")}>Verify your email</Link> to unlock 5 hours every month and paid-game demos.
        </p>
      ) : (
        <p className="play-muted">
          {durationLabel(limit)} each month on free games. Resets{" "}
          {new Date(resetsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}.{" "}
          <Link to={playPath("/play-pass")}>Get Play Pass for unlimited free games</Link>
        </p>
      )}
    </section>
  );
}

export function PlayLibrary() {
  const { account } = useApp(), signIn = useSignIn();
  const [view, setView] = useState<(typeof LIBRARY_VIEWS)[number]["value"]>("all");
  const library = usePlayResource(() => playApi.library(), [account?.email]);
  const genres = useGenres();
  const items = useMemo(() => {
    const all = library.value?.items || [];
    if (view === "owned") return all.filter(item => item.owned);
    if (view === "recent")
      return all
        .filter(item => item.lastPlayedAt)
        .sort((a, b) => String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)));
    if (view === "wishlist") return all.filter(item => item.wishlisted);
    return all;
  }, [library.value, view]);

  return (
    <div className="play-page">
      <div className="play-page-head">
        <h1>Library</h1>
      </div>
      {library.value?.meter && <FreeMeter meter={library.value.meter} onSignIn={signIn} />}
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
        <div className="play-shelf-grid play-grid">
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
            !account && (
              <button type="button" className="play-button play-button-accent" onClick={signIn}>
                Sign In
              </button>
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
    <div className="play-page play-narrow">
      <div className="play-page-head">
        <h1>Notifications</h1>
        {unread && (
          <button type="button" className="play-button" onClick={readAll}>
            <Check size={16} aria-hidden="true" /> Mark all read
          </button>
        )}
      </div>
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
                <strong>{item.title}</strong>
                <span>{item.body}</span>
                <time className="play-muted" dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <PlayEmpty title="All quiet">
          <p>No notifications yet. Follow creators to hear about their new games.</p>
        </PlayEmpty>
      )}
      <p>
        <Link to={`${playPath("/account")}#notifications`}>Email settings</Link>
      </p>
    </div>
  );
}

const HELP: { slug: string; title: string; body: string[]; guide?: string }[] = [
  {
    slug: "free-hours",
    title: "Free hours",
    guide: "/help/play/playing-games",
    body: [
      "Jump into any free game without an account for 15 minutes of guest play each month. Sign in with a free verified Foundry account to unlock 5 hours total every month, persistent cloud saves, achievements, leaderboards and a custom Play display name. Hours reset on the 1st of the month (UTC).",
      "Only real play counts: time while the game's tab is open, the game is focused and you have used the keyboard, mouse, touch or a controller in the last minute.",
      "Play Pass removes the limit on every free game. Games you bought before they became free don't use free hours either.",
    ],
  },
  {
    slug: "demos",
    title: "Demos",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "Paid games can have a demo. Sign in with a free verified account to play each demo for 15 minutes in total, once per account. It doesn't use your free hours, and Play Pass doesn't extend it.",
      "When the demo's time is up, buy the full game to keep playing.",
    ],
  },
  {
    slug: "buying",
    title: "Buying games",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
      "Paid games are separate purchases and aren't part of Play Pass.",
    ],
  },
  {
    slug: "play-pass",
    title: "Play Pass",
    guide: "/help/play/play-pass-and-buying",
    body: [
      "Play Pass gives you unlimited time on every free game. It's separate from Foundry Plus and Pro, and you can have it alongside either.",
      "Founding Players keep their price while they stay subscribed. If you cancel and subscribe again later, you pay the regular price.",
    ],
  },
  {
    slug: "trouble",
    title: "If a game won't play",
    guide: "/help/play/troubleshooting",
    body: [
      "Games run in your browser. Use a current version of Chrome, Edge, Firefox or Safari, and allow the page to use full screen.",
      "If a game is broken, use Report a problem on its page so the team can look into it.",
    ],
  },
];

export function PlayHelp() {
  return (
    <div className="play-page play-narrow">
      <h1>Help</h1>
      {HELP.map(topic => (
        <section key={topic.slug} id={topic.slug} className="play-card">
          <h2>{topic.title}</h2>
          {topic.body.map(line => (
            <p key={line}>{line}</p>
          ))}
          {topic.guide && (
            <p>
              <a href={foundryUrl(topic.guide)}>Read the full guide</a>
            </p>
          )}
        </section>
      ))}
      <section id="make-games" className="play-card">
        <h2>Make games for Foundry Play</h2>
        <p>Publish your own browser game with Play Studio. The Help Center covers the whole path, from your first build to payouts.</p>
        <ul>
          <li><a href={foundryUrl("/help/play/create-a-game")}>Create a game in Play Studio</a></li>
          <li><a href={foundryUrl("/help/play/upload-a-build")}>Upload a build</a></li>
          <li><a href={foundryUrl("/help/developers/play-sdk")}>Foundry Play SDK quickstart</a></li>
          <li><a href={foundryUrl("/help/developers/play-sdk-api")}>JavaScript API reference</a></li>
        </ul>
      </section>
      <p className="play-muted">
        Still stuck? Email <a href={`mailto:${supportContactEmail}?subject=Foundry%20Play%20Help`}>{supportContactEmail}</a>.
      </p>
    </div>
  );
}

/** Play Pass: what it includes, exact billing toggle, price disclosure, and checkout. */
export function PlayPassPage() {
  const { account, toast } = useApp(), signIn = useSignIn(), { reload } = usePlayMe();
  const [params] = useSearchParams();
  const [annual, setAnnual] = useState(false), [busy, setBusy] = useState(false);
  const requestId = useMemo(() => crypto.randomUUID(), []);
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

  if (pass.loading && !pass.value) return <PlayLoader label="Loading Play Pass…" />;
  if (pass.error || !pass.value)
    return <PlayError message={pass.error || "Play Pass couldn't load."} retry={pass.retry} />;

  const { offer, status } = pass.value;
  const founding = offer.tier === "founding";
  const amount = annual ? offer.annual : offer.monthly;
  const annualSavings = Math.max(0, offer.monthly * 12 - offer.annual);

  const subscribe = async () => {
    if (!account) return signIn();
    setBusy(true);
    try {
      const { url } = await playApi.subscribe(annual ? "annual" : "monthly", requestId);
      window.location.assign(url);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Checkout couldn't open. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="play-page play-narrow">
      {founding && <p className="play-eyebrow">Founding Player</p>}
      <h1>Play Pass</h1>
      <p className="play-lede">Unlimited time on free games. Paid games are separate purchases.</p>
      {status.active ? (
        <section className="play-card" role="status">
          <h2>You have Play Pass</h2>
          <p>
            Every free game is unlimited for you.{" "}
            <Link to={`${playPath("/account")}#play-pass`}>Manage Play Pass</Link>
          </p>
        </section>
      ) : (
        <section className="play-card play-pass-offer" aria-label="Choose Play Pass billing">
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
            <button type="button" role="radio" aria-checked={!annual} className={!annual ? "is-active" : ""} onClick={() => setAnnual(false)}>
              Monthly
            </button>
            <button type="button" role="radio" aria-checked={annual} className={annual ? "is-active" : ""} onClick={() => setAnnual(true)}>
              Annual{annualSavings > 0 ? ` (save ${dollars(annualSavings)})` : ""}
            </button>
          </div>
          <p className="play-price">
            <span className="play-num">{dollars(amount)}</span>{" "}
            <span className="play-muted">/ {annual ? "year" : "month"}</span>
          </p>
          {annual && (
            <p className="play-muted play-num">
              Equivalent to {dollars(Math.round(offer.annual / 12))}/month, billed annually.
            </p>
          )}
          {offer.returning && <p className="play-muted">Welcome back. Returning subscribers pay the regular price.</p>}
          <button
            type="button"
            className="play-button play-button-accent play-button-large"
            disabled={busy || !offer.available}
            onClick={subscribe}
          >
            {offer.available
              ? `Get Play Pass · ${dollars(amount)}/${annual ? "year" : "month"}`
              : "Play Pass isn't available right now"}
          </button>
        </section>
      )}
      <PassDetails founding={founding} regular={offer.regular} />
    </div>
  );
}

export function PassDetails({ founding, regular }: { founding: boolean; regular: { monthly: number; annual: number } }) {
  return (
    <>
      <section className="play-card">
        <h2>What's included</h2>
        <ul className="play-list">
          <li>Unlimited time on every free game</li>
          <li>No monthly 5-hour limit</li>
          <li>Works alongside Foundry Plus or Pro</li>
        </ul>
      </section>
      <div className="play-table-wrap">
        <table className="play-table">
          <caption className="sr-only">Guest, free account, and Play Pass comparison</caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Guest</th>
              <th scope="col">Free account</th>
              <th scope="col">Play Pass</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Free games</th><td>15 min / month</td><td>5 hours / month</td><td>Unlimited</td></tr>
            <tr><th scope="row">Cloud saves &amp; leaderboards</th><td>Migrates on sign-in</td><td>Included</td><td>Included</td></tr>
            <tr><th scope="row">Demos of paid games</th><td>Sign in required</td><td>15 minutes each</td><td>15 minutes each</td></tr>
            <tr><th scope="row">Paid games</th><td>Separate purchase</td><td>Separate purchase</td><td>Separate purchase</td></tr>
          </tbody>
        </table>
      </div>
      <section className="play-fine-print">
        <p>{founding ? "The Founding Player price is locked in while you stay subscribed." : "Your price is locked in while you stay subscribed."}</p>
        <p>
          {founding
            ? `The regular price will be ${dollars(regular.monthly)} a month or ${dollars(regular.annual)} a year. `
            : ""}
          If you cancel and subscribe again later, you pay the regular price.
        </p>
        <p>Unlimited time on free games. Paid games are separate purchases. Taxes are calculated at checkout.</p>
      </section>
    </>
  );
}
