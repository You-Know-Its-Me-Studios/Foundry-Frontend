import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "@/components/icons";
import { useApp } from "../app/state";
import { ServiceError } from "../domain/models";
import { foundryUrl, playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  playSdkApi,
  type PlayCard,
  type PlayFreeMeter,
  type PlayGenre,
  type PlayLibraryItem,
  type PlayNotification,
} from "./api";
import { usePlayMobileScreen, usePlayTouchDevice } from "./surface";
import { useGenres, usePlayMe } from "./PlayApp";
import { useSignIn } from "./sign-in";
import { PlayEmpty, PlayLoader, SectionHead } from "./brand";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { supportContactEmail } from "../content/legal-contact";
import {
  BrowseHeader,
  BrowseResults,
  Cover,
  GameTile,
  GenreChips,
  PassBandView,
  PassDetails,
  PassHeader,
  PassIncluded,
  PassOfferView,
  PassReviewButton,
  PlayCreatorView,
  PlayHomeView,
  PresenceBadge,
  browseLabel,
  gameMeta,
  hasBrowseFilters,
  readBrowseQuery,
} from "./public-view";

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

function PassBand() {
  const pass = usePlayResource(() => playApi.pass(), []);
  return <PassBandView pass={pass.value} />;
}

export function PlayHome() {
  const mobileScreen = usePlayMobileScreen();
  const home = usePlayResource(() => playApi.home(mobileScreen), [mobileScreen]);
  if (home.loading && !home.value) return <PlayLoader label="Loading games…" />;
  if (home.error || !home.value) return <PlayError message={home.error || "Games couldn't load."} retry={home.retry} />;
  return <PlayHomeView home={home.value} passBand={<PassBand />} />;
}

/** Search results and genre catalog pages with price, multiplayer, controls, startup speed and sorting. */
export function PlayBrowse() {
  const { genre } = useParams();
  const [params, setParams] = useSearchParams();
  const { q, sort, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, page, cursor } = readBrowseQuery(params);
  const screen = usePlayMobileScreen() ? ("mobile" as const) : undefined;
  const genres = useGenres();
  const results = usePlayResource(
    () => playApi.list({ q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen }),
    [q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen],
  );
  const hasFilters = hasBrowseFilters({ price, multiplayer, control, loadsFast, mobileOptimized, aiFilter });
  const isTouchDevice = usePlayTouchDevice();
  const label = browseLabel(genres, genre, q);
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
      <BrowseHeader back={!!(q || genre)} label={label} total={total} />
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
      ) : (
        <BrowseResults items={results.value?.items} genres={genres} hasFilters={hasFilters} q={q} />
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

export function PlayCreator() {
  const { handle = "" } = useParams();
  const mobileScreen = usePlayMobileScreen();
  const channel = usePlayResource(() => playApi.creator(handle, mobileScreen), [handle, mobileScreen]);
  const genres = useGenres();
  if (channel.loading && !channel.value) return <PlayLoader label="Loading creator…" />;
  if (channel.error || !channel.value)
    return <PlayError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const value = channel.value;
  return (
    <PlayCreatorView
      channel={value}
      genres={genres}
      onFollowChange={on =>
        channel.set({
          ...value,
          creator: { ...value.creator, viewerFollows: on, followers: value.creator.followers + (on ? 1 : -1) },
        })
      }
    />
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
          <Link to={playPath("/glint-pass")}>see Glint Pass</Link>.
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
          <Link to={playPath("/glint-pass")}>Get Glint Pass for unlimited free games</Link>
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
    guide: "/help/glint/playing-games",
    body: [
      "Play any free game without an account for 15 minutes each month. Sign in with a free verified Foundry account for 5 hours every month, cloud saves, achievements, leaderboards, and a custom Glint display name. Hours reset on the 1st of the month (UTC).",
      "Only active play counts. The game's tab has to be open and focused, and you must have used the keyboard, mouse, touch or a controller in the last minute.",
      "Glint Pass removes the limit on every free game. Games you bought before they became free don't use free hours either.",
    ],
  },
  {
    slug: "demos",
    title: "Demos",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "Paid games can include a 15-minute demo you can try right away without signing in (Mature and Adult games still require a verified account). Demos don't use your free hours, and Glint Pass doesn't extend them.",
      "When the demo's time is up, buy the full game to keep playing.",
    ],
  },
  {
    slug: "buying",
    title: "Buying games",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
      "Paid games are separate purchases and aren't part of Glint Pass.",
    ],
  },
  {
    slug: "glint-pass",
    title: "Glint Pass",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "Glint Pass gives you unlimited time on every free game. It's separate from Foundry Plus and Pro, and you can have it alongside either.",
    ],
  },
  {
    slug: "trouble",
    title: "If a game won't play",
    guide: "/help/glint/troubleshooting",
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
              <li><a href={foundryUrl("/help/glint/create-a-game")}>Create a game in Glint Studio</a></li>
              <li><a href={foundryUrl("/help/glint/upload-a-build")}>Upload a build</a></li>
              <li><a href={foundryUrl("/help/developers/glint-sdk")}>Glint SDK quickstart</a></li>
              <li><a href={foundryUrl("/help/developers/glint-sdk-api")}>JavaScript API reference</a></li>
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
      <PassHeader />
      <div className="play-pass-layout">
        {status.active ? (
          <section className="play-pass-ticket" role="status">
            <p className="play-eyebrow">Active</p>
            <h2>You have Glint Pass</h2>
            <p>Every free game is unlimited for you.</p>
            <Link className="play-button" to={`${playPath("/account")}#glint-pass`}>
              Manage Glint Pass
            </Link>
          </section>
        ) : (
          <PassOfferView
            offer={offer}
            annual={annual}
            onAnnualChange={value => {
              setAnnual(value);
              setReviewing(false);
              confirmation.reset();
            }}
            notices={
              <>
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
              </>
            }
            action={
              !reviewing ? (
                <PassReviewButton offer={offer} annual={annual} disabled={busy} onClick={openReview} />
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
              )
            }
          />
        )}
        <PassIncluded />
      </div>
      <PassDetails />
    </div>
  );
}
