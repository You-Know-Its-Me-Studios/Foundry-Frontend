import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, Play, Star } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import { foundryUrl, playPath } from "../domain/origins";
import { clockLabel, dollars, durationLabel, playApi, priceLabel, type PlayActiveSale, type PlayCard, type PlayFreeMeter, type PlayGenre, type PlayLibraryItem, type PlayNotification, type PlaySort } from "./api";
import { useSignIn, usePlayMe } from "./PlayApp";
import { PlayEmpty, PlayLoader, SectionHead, SignalIcon } from "./brand";
import { RatingBadge } from "../components/RatingBadge";
import { supportContactEmail } from "../content/legal-contact";

/** Loads a Play resource, keeping its error for a retry. */
export function usePlayResource<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ value?: T; error?: string; loading: boolean }>({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState(current => ({ ...current, loading: true, error: undefined }));
    load().then(
      value => live && setState({ value, loading: false }),
      error => live && setState(current => ({ ...current, error: error instanceof Error ? error.message : "This couldn't load.", loading: false })),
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
    <PlayEmpty role="alert" title="Lost the signal" action={retry && <button type="button" className="play-button" onClick={retry}>Try again</button>}>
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
    (genreCache ??= playApi.genres().then(result => result.items, error => {
      genreCache = undefined;
      throw error;
    })).then(items => live && setGenres(items), () => {});
    return () => {
      live = false;
    };
  }, []);
  return genres;
}
/** "Genre / Free", "Genre / $3.99", or the creator in place of the genre when a game has none. */
export function gameMeta(game: PlayCard, genres?: PlayGenre[]) {
  const first = game.genres[0];
  const price = game.sale ? dollars(game.sale.price) : priceLabel(game.price);
  const parts = [first ? genreLabel(genres, first) : game.creator.name, price];
  if (game.multiplayer) parts.push("Multiplayer");
  return parts.join(" / ");
}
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
  const label =
    openRooms > 0
      ? compact
        ? `${openRooms} ${openRooms === 1 ? "room" : "rooms"} open`
        : `${openRooms.toLocaleString("en-US")} ${openRooms === 1 ? "room with seats open" : "rooms with seats open"}`
      : waitingPlayers > 0
        ? compact
          ? `${waitingPlayers} waiting`
          : `${waitingPlayers.toLocaleString("en-US")} looking for a match`
        : compact
          ? `${playingNow.toLocaleString("en-US")} playing`
          : `${playingNow.toLocaleString("en-US")} playing now`;
  return (
    <span className={`play-live-badge${openRooms > 0 || waitingPlayers > 0 ? " is-waiting" : ""}`}>
      <span className="play-live-dot" aria-hidden="true" />
      <span className="play-num">{label}</span>
    </span>
  );
}
export function SaleBadge({ sale }: { sale?: PlayActiveSale | null }) {
  if (!sale) return null;
  return <span className="play-sale-badge play-num">-{sale.percent}%</span>;
}
function autoTileTag(game: PlayCard, explicit?: ReactNode): { label: ReactNode; isSale?: boolean } | null {
  if (explicit) return { label: explicit };
  if (game.sale) return { label: `-${game.sale.percent}%`, isSale: true };
  if (game.multiplayer) return { label: "Multiplayer" };
  return null;
}
export const genreLabel = (genres: PlayGenre[] | undefined, value: string) => genres?.find(genre => genre.value === value)?.label || value;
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
export function Cover({ game, priority = false, sizes = "(max-width: 700px) 50vw, 320px" }: { game: PlayCard; priority?: boolean; sizes?: string }) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="play-cover-image" priority={priority} sizes={sizes} />
  ) : (
    <span className="play-cover-blank" aria-hidden="true">
      {game.title.slice(0, 1)}
      <SignalIcon />
    </span>
  );
}
/** A clean 16:10 cover with an opaque midnight caption plane below (zero overlays on artwork). */
export function GameTile({ game, tag, genres }: { game: PlayCard; tag?: ReactNode; genres?: PlayGenre[] }) {
  const badge = autoTileTag(game, tag);
  const hasPresence = (game.playingNow || 0) > 0 || (game.waitingPlayers || 0) > 0 || (game.openRooms || 0) > 0;
  return (
    <Link className="play-tile" to={playPath(`/games/${game.slug}`)}>
      <span className="play-tile-cover">
        <Cover game={game} />
      </span>
      <span className="play-tile-caption">
        <span className="play-tile-title">{game.title}</span>
        <span className="play-tile-meta">
          {game.sale ? (
            <>
              {game.genres[0] ? genreLabel(genres, game.genres[0]) : game.creator.name} /{" "}
              <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
              <strong className="play-price-sale">{dollars(game.sale.price)}</strong>{" "}
              <span className="play-price-sale">(-{game.sale.percent}%)</span>
            </>
          ) : (
            <>
              {gameMeta(game, genres)}
              {badge && !badge.isSale && typeof badge.label === "string" && !gameMeta(game, genres).includes(badge.label)
                ? ` / ${badge.label}`
                : null}
            </>
          )}
        </span>
        <span className="play-tile-indicators">
          <RatingBadge rating={game.contentRating?.rating} tags={game.contentRating?.tags} size="small" />
          {hasPresence && (
            <PresenceBadge playingNow={game.playingNow} waitingPlayers={game.waitingPlayers} openRooms={game.openRooms} compact />
          )}
        </span>
      </span>
    </Link>
  );
}
/** The channel's row tile: clean 16:10 cover on the left, opaque caption panel on the right. */
function RowTile({ game, genres }: { game: PlayCard; genres?: PlayGenre[] }) {
  const hasPresence = (game.playingNow || 0) > 0 || (game.waitingPlayers || 0) > 0 || (game.openRooms || 0) > 0;
  return (
    <Link className="play-rowtile" to={playPath(`/games/${game.slug}`)}>
      <span className="play-tile-cover">
        <Cover game={game} sizes="(max-width: 700px) 45vw, 220px" />
      </span>
      <span className="play-rowtile-text">
        <span className="play-tile-title">{game.title}</span>
        <span className="play-tile-meta">
          {game.sale ? (
            <>
              {game.genres[0] ? genreLabel(genres, game.genres[0]) : game.creator.name} /{" "}
              <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
              <strong className="play-price-sale">{dollars(game.sale.price)}</strong>{" "}
              <span className="play-price-sale">(-{game.sale.percent}%)</span>
            </>
          ) : (
            gameMeta(game, genres)
          )}
        </span>
        <span className="play-tile-indicators">
          <RatingBadge rating={game.contentRating?.rating} tags={game.contentRating?.tags} size="small" />
          {hasPresence && (
            <PresenceBadge playingNow={game.playingNow} waitingPlayers={game.waitingPlayers} openRooms={game.openRooms} compact />
          )}
        </span>
      </span>
    </Link>
  );
}
function GameRow({ title, items, more, genres }: { title: string; items: PlayCard[]; more?: string; genres?: PlayGenre[] }) {
  if (!items.length) return null;
  return (
    <section className="play-row" aria-label={title}>
      <SectionHead title={title} action={more ? { to: more, label: "See all" } : undefined} />
      <div className="play-track">{items.map(game => <RowTile key={game.id} game={game} genres={genres} />)}</div>
    </section>
  );
}
function GenreChips({ genres, active }: { genres: PlayGenre[]; active?: string }) {
  return (
    <nav className="play-chips" aria-label="Genres">
      {genres.map(genre => (
        <Link key={genre.value} className={`play-chip${active === genre.value ? " is-active" : ""}`} to={playPath(`/genres/${genre.value}`)} aria-current={active === genre.value ? "page" : undefined}>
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
      <div>
        {offer.tier === "founding" && <p className="play-eyebrow">Founding Player</p>}
        <h2>Unlimited time on every free game</h2>
        <p>Play Pass is <span className="play-num">{dollars(offer.monthly)}</span> a month{offer.tier === "founding" ? " for Founding Players, locked in while you stay subscribed" : ""}.</p>
      </div>
      <Link className="play-button play-button-accent" to={playPath("/play-pass")}>See Play Pass</Link>
    </section>
  );
}
/** The first sentence or line of a game's About text, when it has one. */
function oneLine(text: string) {
  const first = text.trim().split(/\n|(?<=[.!?])\s/)[0]?.trim() || "";
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}
/** "Now playing": the featured game across the main area. */
function NowPlaying({ game }: { game: PlayCard }) {
  const summary = oneLine(game.description);
  return (
    <Link className="play-hero" to={playPath(`/games/${game.slug}`)}>
      <span className="play-hero-cover"><Cover game={game} priority sizes="(max-width: 900px) 100vw, 80vw" /></span>
      <span className="play-hero-text">
        <span className="play-hero-kicker">
          <span className="play-eyebrow">Now playing</span>
          <PresenceBadge playingNow={game.playingNow} waitingPlayers={game.waitingPlayers} />
          <SaleBadge sale={game.sale} />
        </span>
        <span className="play-hero-title">{game.title}</span>
        <span className="play-hero-by">by {game.creator.name}</span>
        {summary && <span className="play-hero-summary">{summary}</span>}
        <span className="play-button play-button-accent play-button-large">
          <Play size={18} weight="fill" aria-hidden="true" />{" "}
          {game.sale ? `Play · ${dollars(game.sale.price)}` : game.price ? "Play" : "Play free"}
        </span>
      </span>
    </Link>
  );
}

export function PlayHome() {
  const home = usePlayResource(() => playApi.home(), []);
  if (home.loading && !home.value) return <PlayLoader label="Tuning in…" />;
  if (home.error || !home.value) return <PlayError message={home.error || "Games couldn't load."} retry={home.retry} />;
  const { featured, activeNow = [], continuing, multiplayer = [], onSale = [], trending, newest, genres, rows } = home.value;
  const nothing = !featured && !newest.length;
  return (
    <div className="play-page">
      {featured && <NowPlaying game={featured} />}
      {nothing && (
        <PlayEmpty heading="h1" title="Off air for now">
          <p>Nobody has published a game on Play yet. Check back soon.</p>
        </PlayEmpty>
      )}
      <GameRow title="Live Right Now" items={activeNow} more={`${playPath("/search")}?sort=playing`} genres={genres} />
      <GameRow title="Continue Playing" items={continuing} more={playPath("/library")} genres={genres} />
      <GameRow title="Multiplayer" items={multiplayer} more={`${playPath("/search")}?multiplayer=1`} genres={genres} />
      <GameRow title="On Sale" items={onSale} more={`${playPath("/search")}?price=sale`} genres={genres} />
      <GameRow title="Trending This Week" items={trending} more={`${playPath("/search")}?sort=trending`} genres={genres} />
      <GameRow title="New on Play" items={newest} more={playPath("/search")} genres={genres} />
      <FoundingBand />
      {genres.length > 0 && <GenreChips genres={genres} />}
      {rows.map(row => (
        <GameRow key={row.genre} title={genreLabel(genres, row.genre)} items={row.items} more={playPath(`/genres/${row.genre}`)} genres={genres} />
      ))}
    </div>
  );
}

/** Search results and genre pages with filters for price, multiplayer, controls, startup speed and sorting. */
export function PlayBrowse() {
  const { genre } = useParams();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const rawSort = params.get("sort");
  const sort: PlaySort = rawSort === "trending" || rawSort === "playing" || rawSort === "rating" || rawSort === "title" ? rawSort : "new";
  const rawPrice = params.get("price");
  const price = rawPrice === "free" || rawPrice === "paid" || rawPrice === "demo" || rawPrice === "sale" ? rawPrice : undefined;
  const rawMp = params.get("multiplayer");
  const multiplayer = rawMp === "1" || rawMp === "online" || rawMp === "local" ? rawMp : undefined;
  const rawControl = params.get("control");
  const control = rawControl === "keyboard" || rawControl === "gamepad" || rawControl === "touch" ? rawControl : undefined;
  const loadsFast = params.get("loadsFast") === "1" ? ("1" as const) : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const genres = useGenres();
  const results = usePlayResource(
    () => playApi.list({ q, genre, price, multiplayer, control, loadsFast, sort, page }),
    [q, genre, price, multiplayer, control, loadsFast, sort, page],
  );
  const hasFilters = !!(price || multiplayer || control || loadsFast);
  const isTouchDevice = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const label = genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "All games";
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
    for (const key of ["price", "multiplayer", "control", "loadsFast", "page"]) next.delete(key);
    setParams(next);
  };
  return (
    <div className="play-page">
      <div className="play-page-head">
        <h1>{label}</h1>
        {!q && !genre ? null : <Link to={playPath("/search")}>See all games</Link>}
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
      {isTouchDevice && control !== "touch" && (
        <p className="play-note" role="status">
          Browsing on a touch device.{" "}
          <button type="button" className="play-link-button" onClick={() => set("control", "touch")}>
            Show touch-playable games only
          </button>
        </p>
      )}
      {results.loading && !results.value ? (
        <PlayLoader label="Finding games…" />
      ) : results.error ? (
        <PlayError message={results.error} retry={results.retry} />
      ) : results.value && !results.value.items.length ? (
        <PlayEmpty title="Nothing on this channel">
          <p>{hasFilters ? "No games match those filters yet. Try clearing one." : q ? "Try another word, or browse a genre." : "No games here yet."}</p>
        </PlayEmpty>
      ) : (
        <div className="play-grid">{results.value?.items.map(game => <GameTile key={game.id} game={game} genres={genres} />)}</div>
      )}
      {pages > 1 && (
        <nav className="play-pages" aria-label="Pages">
          <button type="button" className="play-button" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Previous</button>
          <span className="play-num">{page} / {pages}</span>
          <button type="button" className="play-button" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>Next</button>
        </nav>
      )}
    </div>
  );
}

export function FollowButton({ creatorId, following, self, onChange }: { creatorId: string; following: boolean; self: boolean; onChange: (on: boolean) => void }) {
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
    <button type="button" className={`play-button${following ? " play-button-lavender" : " play-button-accent"}`} aria-pressed={following} disabled={busy} onClick={toggle}>
      {following ? "Following" : "Follow"}
    </button>
  );
}
export function Proofline({ proofline }: { proofline: { earned: boolean; identityVerified: boolean } }) {
  return (
    <section className="play-card" aria-label="Proofline">
      <h2>Proofline</h2>
      <p>{proofline.earned ? "This creator has earned Proofline: a verified identity, shipped work, real community traction and good standing." : "This creator hasn't earned Proofline yet."}</p>
      <p className="play-muted">{proofline.identityVerified ? "Identity verified" : "Identity not verified"}</p>
    </section>
  );
}

export function PlayCreator() {
  const { handle = "" } = useParams();
  const channel = usePlayResource(() => playApi.creator(handle), [handle]);
  const genres = useGenres();
  if (channel.loading && !channel.value) return <PlayLoader label="Tuning in…" />;
  if (channel.error || !channel.value) return <PlayError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const { creator, games } = channel.value;
  return (
    <div className="play-page">
      <header className="play-channel">
        <Avatar person={creator} size="large" />
        <div>
          <h1>{creator.name}</h1>
          {creator.headline && <p>{creator.headline}</p>}
          <p className="play-muted"><span className="play-num">{creator.followers.toLocaleString("en-US")}</span> followers · <span className="play-num">{games.length}</span> games</p>
        </div>
        <FollowButton creatorId={creator.id} following={creator.viewerFollows} self={creator.self} onChange={on => channel.set({ ...channel.value!, creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) } })} />
      </header>
      {games.length ? (
        <div className="play-grid">{games.map(game => <GameTile key={game.id} game={game} genres={genres} />)}</div>
      ) : (
        <PlayEmpty title="No games on Play yet" />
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
  else if (!item.game.price) tags.push("Free");
  if (!item.owned && item.demoRemaining) tags.push(`Demo · ${clockLabel(item.demoRemaining)} left`);
  if (item.wishlisted) tags.push("Wishlist");
  return tags;
}
/** Free-game time left this month and when it resets, or that Play Pass makes it unlimited. */
function FreeMeter({ meter, onSignIn }: { meter: PlayFreeMeter; onSignIn: () => void }) {
  if (meter.pass)
    return (
      <section className="play-card play-meter" aria-label="Free play">
        <h2>Unlimited free games</h2>
        <p className="play-muted">Play Pass gives you unlimited time on every free game.</p>
      </section>
    );
  const { remaining, limit, resetsAt } = meter.free;
  const lowThreshold = meter.guest || meter.needsVerification ? 600 : 1800;
  return (
    <section className="play-card play-meter" aria-label="Free play">
      <h2><span className="play-num">{durationLabel(remaining)}</span> of {meter.guest ? "guest" : "free"} play left</h2>
      <div className={`play-meter-bar${remaining <= lowThreshold ? " is-low" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={remaining} aria-label="Free time left">
        <span style={{ width: `${Math.round((remaining / Math.max(1, limit)) * 100)}%` }} />
      </div>
      {meter.guest ? (
        <p className="play-muted">
          {durationLabel(limit)} of guest play each month.{" "}
          <button type="button" className="play-link-button" onClick={onSignIn}>Sign in for free</button> to unlock 5 hours every month, cloud saves, achievements, leaderboards and demos, or{" "}
          <Link to={playPath("/play-pass")}>get Play Pass for unlimited play</Link>.
        </p>
      ) : meter.needsVerification ? (
        <p className="play-muted">
          {durationLabel(limit)} each month until your email is verified.{" "}
          <Link to={playPath("/verify-email")}>Verify your email</Link> to unlock 5 hours every month and paid-game demos.
        </p>
      ) : (
        <p className="play-muted">
          {durationLabel(limit)} each month on free games. Resets {new Date(resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}.{" "}
          <Link to={playPath("/play-pass")}>Get Play Pass for unlimited play</Link>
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
    if (view === "recent") return all.filter(item => item.lastPlayedAt).sort((a, b) => String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)));
    if (view === "wishlist") return all.filter(item => item.wishlisted);
    return all;
  }, [library.value, view]);
  return (
    <div className="play-page">
      <div className="play-page-head"><h1>Library</h1></div>
      {library.value?.meter && <FreeMeter meter={library.value.meter} onSignIn={signIn} />}
      <div className="play-tabs" role="tablist" aria-label="Library">
        {LIBRARY_VIEWS.map(tab => (
          <button key={tab.value} type="button" role="tab" aria-selected={view === tab.value} className={view === tab.value ? "is-active" : ""} onClick={() => setView(tab.value)}>
            {tab.label}
          </button>
        ))}
      </div>
      {library.loading && !library.value ? (
        <PlayLoader label="Loading your library…" />
      ) : library.error ? (
        <PlayError message={library.error} retry={library.retry} />
      ) : items.length ? (
        <div className="play-grid">{items.map(item => <GameTile key={item.game.id} game={item.game} genres={genres} tag={libraryTags(item).join(" · ") || undefined} />)}</div>
      ) : (
        <PlayEmpty
          title={view === "wishlist" ? "Your wishlist is empty" : view === "owned" ? "You don't own any games yet" : "Nothing here yet"}
          action={!account && <button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}
        >
          <p>{account ? "Games you play, buy or wishlist show up here." : "Sign in to keep the games you buy and wishlist."}</p>
        </PlayEmpty>
      )}
    </div>
  );
}

export function PlayNotifications() {
  const { account } = useApp(), signIn = useSignIn(), { reload } = usePlayMe();
  const list = usePlayResource(() => (account ? playApi.notifications() : Promise.resolve({ items: [] as PlayNotification[] })), [account?.email]);
  const unread = list.value?.items.some(item => !item.read);
  const readAll = async () => {
    await playApi.readNotifications();
    list.set({ items: (list.value?.items || []).map(item => ({ ...item, read: true })) });
    reload();
  };
  if (!account)
    return (
      <div className="play-page">
        <PlayEmpty heading="h1" title="Notifications" action={<button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}>
          <p>Sign in to hear when creators you follow release games and when games you own are updated.</p>
        </PlayEmpty>
      </div>
    );
  return (
    <div className="play-page play-narrow">
      <div className="play-page-head">
        <h1>Notifications</h1>
        {unread && <button type="button" className="play-button play-button-lavender" onClick={readAll}><Check size={16} aria-hidden="true" /> Mark all read</button>}
      </div>
      {list.loading && !list.value ? (
        <PlayLoader label="Loading notifications…" />
      ) : list.error ? (
        <PlayError message={list.error} retry={list.retry} />
      ) : list.value?.items.length ? (
        <ul className="play-notices">
          {list.value.items.map(item => (
            <li key={item.id} className={item.read ? "" : "is-unread"}>
              <Link to={playPath(item.path)} onClick={() => !item.read && playApi.readNotifications(item.id).then(reload, () => {})}>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
                <time className="play-muted" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <PlayEmpty title="All quiet">
          <p>No notifications yet. Follow creators to hear about their new games.</p>
        </PlayEmpty>
      )}
      <p><Link to={`${playPath("/account")}#notifications`}>Email settings</Link></p>
    </div>
  );
}

const HELP: { slug: string; title: string; body: string[]; guide?: string }[] = [
  { slug: "free-hours", title: "Free hours", guide: "/help/play/playing-games", body: [
    "Jump into any free game without an account for 15 minutes of guest play each month. Sign in with a free verified Foundry account to unlock the remaining 4h 45m (5 hours total every month), persistent cloud saves, achievements, leaderboards and a custom Play display name. Hours reset on the 1st of the month (UTC).",
    "Only real play counts: time while the game's tab is open, the game is focused and you have used the keyboard, mouse, touch or a controller in the last minute.",
    "Play Pass removes the limit on every free game. Games you bought before they became free don't use free hours either.",
  ] },
  { slug: "demos", title: "Demos", guide: "/help/play/play-pass-and-buying", body: [
    "Paid games can have a demo. Sign in with a free verified account to play each demo for 15 minutes in all, once. It doesn't use your free hours, and Play Pass doesn't extend it.",
    "When the demo's time is up, buy the full game to keep playing.",
  ] },
  { slug: "buying", title: "Buying games", guide: "/help/play/play-pass-and-buying", body: [
    "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
    "Paid games aren't part of Play Pass.",
  ] },
  { slug: "play-pass", title: "Play Pass", guide: "/help/play/play-pass-and-buying", body: [
    "Play Pass gives you unlimited time on every free game. It's separate from Foundry Plus and Pro, and you can have it alongside either.",
    "Founding Players keep their price while they stay subscribed. If you cancel and subscribe again later, you pay the regular price.",
  ] },
  { slug: "trouble", title: "If a game won't play", guide: "/help/play/troubleshooting", body: [
    "Games run in your browser. Use a current version of Chrome, Edge, Firefox or Safari, and allow the page to use full screen.",
    "If a game is broken, use Report a problem on its page so the team can look into it.",
  ] },
];
export function PlayHelp() {
  return (
    <div className="play-page play-narrow">
      <h1>Help</h1>
      {HELP.map(topic => (
        <section key={topic.slug} id={topic.slug} className="play-card">
          <h2>{topic.title}</h2>
          {topic.body.map(line => <p key={line}>{line}</p>)}
          {topic.guide && <p><a href={foundryUrl(topic.guide)}>Read the full guide</a></p>}
        </section>
      ))}
      <section id="make-games" className="play-card">
        <h2>Make games for Play</h2>
        <p>Publish your own browser game with Play Studio. The Help Center covers the whole path, from your first build to payouts.</p>
        <ul>
          <li><a href={foundryUrl("/help/play/create-a-game")}>Create a game in Play Studio</a></li>
          <li><a href={foundryUrl("/help/play/upload-a-build")}>Upload a build</a></li>
          <li><a href={foundryUrl("/help/developers/play-sdk")}>Foundry Play SDK quickstart</a></li>
          <li><a href={foundryUrl("/help/developers/play-sdk-api")}>JavaScript API reference</a></li>
        </ul>
      </section>
      <p className="play-muted">
        Still stuck? Email <a href={`mailto:${supportContactEmail}?subject=Play%20Help`}>{supportContactEmail}</a>.
      </p>
    </div>
  );
}

/** Play Pass: what it includes, the price this player would pay now, and checkout. */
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
  if (pass.error || !pass.value) return <PlayError message={pass.error || "Play Pass couldn't load."} retry={pass.retry} />;
  const { offer, status } = pass.value;
  const founding = offer.tier === "founding";
  const amount = annual ? offer.annual : offer.monthly;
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
      <p className="play-lede">Unlimited time on every free game on Play.</p>
      {status.active ? (
        <section className="play-card" role="status">
          <h2>You have Play Pass</h2>
          <p>Every free game is unlimited for you. <Link to={`${playPath("/account")}#play-pass`}>Manage Play Pass</Link></p>
        </section>
      ) : (
        <>
          {subscribed && <p className="play-note" role="status">{waited >= 20 ? "Your payment is still being confirmed. This page updates when it's done." : "Finishing your subscription…"}</p>}
          {params.get("cancelled") === "1" && <p className="play-note" role="status">Checkout was cancelled. You weren't charged.</p>}
          <div className="play-switch" role="radiogroup" aria-label="Billing">
            <button type="button" role="radio" aria-checked={!annual} className={!annual ? "is-active" : ""} onClick={() => setAnnual(false)}>Monthly</button>
            <button type="button" role="radio" aria-checked={annual} className={annual ? "is-active" : ""} onClick={() => setAnnual(true)}>Annual</button>
          </div>
          <p className="play-price"><span className="play-num">{dollars(amount)}</span> <span className="play-muted">/ {annual ? "year" : "month"}</span></p>
          {offer.returning && <p className="play-muted">Welcome back. Returning subscribers pay the regular price.</p>}
          <button type="button" className="play-button play-button-accent play-button-large" disabled={busy || !offer.available} onClick={subscribe}>
            {offer.available ? `Get Play Pass for ${dollars(amount)}` : "Play Pass isn't available right now"}
          </button>
        </>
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
      <table className="play-table">
        <caption className="sr-only">Guest, free account, and Play Pass comparison</caption>
        <thead><tr><th scope="col"></th><th scope="col">Guest</th><th scope="col">Free account</th><th scope="col">Play Pass</th></tr></thead>
        <tbody>
          <tr><th scope="row">Free games</th><td>30 min / month</td><td>5 hours / month</td><td>Unlimited</td></tr>
          <tr><th scope="row">Cloud saves &amp; leaderboards</th><td>Migrates on sign-in</td><td>Included</td><td>Included</td></tr>
          <tr><th scope="row">Demos of paid games</th><td>Sign in required</td><td>15 minutes each</td><td>15 minutes each</td></tr>
          <tr><th scope="row">Paid games</th><td>Buy to play</td><td>Buy to play</td><td>Buy to play</td></tr>
        </tbody>
      </table>
      <section className="play-fine-print">
        <p>{founding ? "The Founding Player price is locked in while you stay subscribed." : "Your price is locked in while you stay subscribed."}</p>
        <p>{founding ? `The regular price will be ${dollars(regular.monthly)} a month or ${dollars(regular.annual)} a year. ` : ""}If you cancel and subscribe again later, you pay the regular price.</p>
        <p>Paid games aren't included in Play Pass. Taxes are calculated at checkout.</p>
      </section>
    </>
  );
}
