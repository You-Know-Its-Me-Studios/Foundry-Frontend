import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CaretLeft, CaretRight, Play } from "@/components/icons";
import { RatingBadge } from "../../components/RatingBadge";
import { foundryUrl, glintPath } from "../../domain/origins";
import { priceLabel, type GlintCard, type GlintGenre, type GlintHome as GlintHomeData } from "../api";
import { SectionHead } from "../brand";
import {
  Cover,
  gameMeta,
  GameTile,
  genreLabel,
  mobileLabel,
  oneLine,
  PresenceBadge,
  priceText,
  Rating,
  SaleBadge,
} from "./GamePrimitives";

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

/** A high-score table: games in ranked order, ten at most, each row opening its game. Short lists fall back to a shelf. */
function GameChart({ title, items, more, genres }: ShelfProps) {
  if (!items.length) return null;
  if (items.length < 3) return <GameRow title={title} items={items} more={more} genres={genres} />;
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

/** The marquee: compact 2-column arcade cabinet stage with art left and play specs/launch right. */
function Marquee({ game, genres, personalized = false }: { game: GlintCard; genres?: GlintGenre[]; personalized?: boolean }) {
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
            <p className="glint-eyebrow">{personalized ? "Recommended" : "Featured"}</p>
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
  ["With Player Pass", "No limit on free games, ad-free games and live streams, and live chat perks. Paid games are separate purchases."],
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
            {desktopGamesLive ? "No mobile-playable games yet." : "No games published yet."}
          </h1>
          <p className="glint-lede">
            {desktopGamesLive
              ? `${desktopOnlyCount} ${desktopOnlyCount === 1 ? "desktop browser game is" : "desktop browser games are"} live on Glint right now. Open joinfoundry.xyz/glint on a desktop browser to play with keyboard, mouse, or controller.`
              : "Instant browser games with cloud saves, leaderboards, and multiplayer rooms will appear here as games go live."}
          </p>
          <div className="glint-actions">
            <Link className="glint-button" to={foundryUrl("/discover")}>
              Explore Discover
            </Link>
            <Link className="glint-button" to={glintPath("/help")}>
              How Glint works
            </Link>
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

const SPARSE_CATALOG_THRESHOLD = 6;

/** Client-side safeguard guaranteeing every discovery shelf shows distinct games with zero duplicate shelves. */
function dedupeHomeShelves(home: GlintHomeData) {
  const featured = home.featured;
  const continuingRaw: GlintCard[] = [];
  const continuingSeen = new Set<string>();
  for (const game of home.continuing || []) {
    if (continuingSeen.has(game.id)) continue;
    continuingSeen.add(game.id);
    continuingRaw.push(game);
  }
  const continuing =
    featured && continuingRaw.length === 1 && continuingRaw[0].id === featured.id ? [] : continuingRaw;

  const seen = new Set<string>(featured ? [featured.id] : []);
  const take = (list: GlintCard[] | undefined): GlintCard[] => {
    const out: GlintCard[] = [];
    for (const game of list || []) {
      if (seen.has(game.id)) continue;
      seen.add(game.id);
      out.push(game);
    }
    return out;
  };

  const recommended = take(home.recommended);
  const activeNow = take(home.activeNow);
  const trending = take(home.trending);
  const rising = take(home.rising);
  const topRated = take(home.topRated);
  const onSale = take(home.onSale);
  const newest = take(home.newest);
  const multiplayer = take(home.multiplayer);

  const seenGenres = new Set<string>();
  const rows: { genre: string; items: GlintCard[] }[] = [];
  for (const row of home.rows || []) {
    if (seenGenres.has(row.genre)) continue;
    const items = take(row.items);
    if (!items.length) continue;
    seenGenres.add(row.genre);
    rows.push({ genre: row.genre, items });
  }

  const allShownIds = new Set<string>(seen);
  for (const game of continuing) allShownIds.add(game.id);
  const catalogTotal = Math.max(home.catalogTotal ?? 0, allShownIds.size);

  return {
    featured,
    continuing,
    recommended,
    activeNow,
    trending,
    rising,
    topRated,
    onSale,
    newest,
    multiplayer,
    rows,
    catalogTotal,
  };
}

/** Prompt shown while the catalog is still growing so devs know they can ship browser builds on Glint. */
function PublishGameBand() {
  return (
    <section className="glint-band glint-publish-band" aria-label="Publish your game on Glint">
      <div className="glint-band-copy">
        <h2>Publish your game on Glint</h2>
        <p>
          Upload an HTML5 or WebGL build in Glint Studio to host playable browser games with cloud saves,
          leaderboards, and multiplayer rooms.
        </p>
      </div>
      <Link className="glint-button glint-button-accent" to={glintPath("/studio")}>
        Open Glint Studio
      </Link>
    </section>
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
    personalized = false,
    trendingStale = false,
    genres,
    desktopOnlyCount = 0,
  } = home;
  const {
    featured,
    continuing,
    recommended,
    activeNow,
    trending,
    rising,
    topRated,
    onSale,
    newest,
    multiplayer,
    rows,
    catalogTotal,
  } = dedupeHomeShelves(home);
  if (!featured && !newest.length && !recommended.length && !activeNow.length && !trending.length) {
    return <EmptyArcade passBand={passBand} desktopOnlyCount={desktopOnlyCount} />;
  }
  const showPublishPrompt = catalogTotal > 0 && catalogTotal < SPARSE_CATALOG_THRESHOLD;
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
      {featured && <Marquee game={featured} genres={genres} personalized={personalized} />}
      {arcadeBoard}
      <ContinueStrip items={continuing} genres={genres} />
      <GameRow title="Recommended for you" items={recommended} more={glintPath("/search")} genres={genres} />
      <GameRow title="Live Right Now" items={activeNow} more={`${glintPath("/search")}?sort=playing`} genres={genres} />
      <GameChart
        title={trendingStale ? "Popular" : "Trending Now"}
        items={trending}
        more={`${glintPath("/search")}?sort=trending`}
        genres={genres}
      />
      <GameRow title="Rising Indie Releases" items={rising} more={`${glintPath("/search")}?sort=new`} genres={genres} />
      <GameRow title="Top Rated" items={topRated} more={`${glintPath("/search")}?sort=rating`} genres={genres} />
      <GameRow title="On Sale" items={onSale} more={`${glintPath("/search")}?price=sale`} genres={genres} />
      <GameWall title="New on Glint" items={newest} more={glintPath("/search")} genres={genres} />
      <GameRow title="Multiplayer" items={multiplayer} more={glintPath("/rooms")} genres={genres} />
      {showPublishPrompt && <PublishGameBand />}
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
