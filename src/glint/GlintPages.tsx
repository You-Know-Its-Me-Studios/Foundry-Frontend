import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "@/components/icons";
import { useApp } from "../app/state";
import { ServiceError } from "../domain/models";
import { foundryUrl, glintPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  glintApi,
  glintSdkApi,
  type GlintCard,
  type GlintFreeMeter,
  type GlintGenre,
  type GlintLibraryItem,
  type GlintNotification,
} from "./api";
import { useGlintMobileScreen, useGlintTouchDevice } from "./surface";
import { useGenres, useGlintMe } from "./GlintApp";
import { useSignIn } from "./sign-in";
import { FoundryRedirect, GlintEmpty, GlintLoader, SectionHead } from "./brand";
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
  GlintCreatorView,
  GlintHomeView,
  PresenceBadge,
  browseLabel,
  gameMeta,
  hasBrowseFilters,
  readBrowseQuery,
} from "./public-view";

/** Loads a Glint resource, retaining status and code for access handling and retry. */
export function useGlintResource<T>(load: () => Promise<T>, deps: unknown[]) {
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

export function GlintError({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <GlintEmpty
      role="alert"
      title="Could not load"
      action={retry && <button type="button" className="glint-button" onClick={retry}>Try again</button>}
    >
      <p>{message}</p>
    </GlintEmpty>
  );
}

function PassBand() {
  const pass = useGlintResource(() => glintApi.pass(), []);
  return <PassBandView pass={pass.value} />;
}

export function GlintHome() {
  const mobileScreen = useGlintMobileScreen();
  const home = useGlintResource(() => glintApi.home(mobileScreen), [mobileScreen]);
  if (home.loading && !home.value) return <GlintLoader label="Loading games…" />;
  if (home.error || !home.value) return <GlintError message={home.error || "Games couldn't load."} retry={home.retry} />;
  return <GlintHomeView home={home.value} passBand={<PassBand />} />;
}

/** Search results and genre catalog pages with price, multiplayer, controls, startup speed and sorting. */
export function GlintBrowse() {
  const { genre } = useParams();
  const [params, setParams] = useSearchParams();
  const { q, sort, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, page, cursor } = readBrowseQuery(params);
  const screen = useGlintMobileScreen() ? ("mobile" as const) : undefined;
  const genres = useGenres();
  const results = useGlintResource(
    () => glintApi.list({ q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen }),
    [q, genre, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, sort, page, cursor, screen],
  );
  const hasFilters = hasBrowseFilters({ price, multiplayer, control, loadsFast, mobileOptimized, aiFilter });
  const isTouchDevice = useGlintTouchDevice();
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
    <div className="glint-page glint-browse">
      <BrowseHeader back={!!(q || genre)} label={label} total={total} />
      {genres && <GenreChips genres={genres} active={genre} />}
      <div className="glint-filters" role="region" aria-label="Filter games">
        <label className="glint-select">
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
          className={`glint-chip${multiplayer ? " is-active" : ""}`}
          aria-pressed={!!multiplayer}
          onClick={() => set("multiplayer", multiplayer ? "" : "1")}
        >
          Multiplayer
        </button>
        <button
          type="button"
          className={`glint-chip${loadsFast ? " is-active" : ""}`}
          aria-pressed={!!loadsFast}
          onClick={() => set("loadsFast", loadsFast ? "" : "1")}
        >
          Loads Fast
        </button>
        {!screen && (
          <button
            type="button"
            className={`glint-chip${mobileOptimized ? " is-active" : ""}`}
            aria-pressed={!!mobileOptimized}
            onClick={() => set("mobileOptimized", mobileOptimized ? "" : "1")}
          >
            Optimized for Mobile
          </button>
        )}
        <button
          type="button"
          className={`glint-chip${control === "touch" ? " is-active" : ""}`}
          aria-pressed={control === "touch"}
          onClick={() => set("control", control === "touch" ? "" : "touch")}
        >
          Touch-friendly
        </button>
        <button
          type="button"
          className={`glint-chip${control === "gamepad" ? " is-active" : ""}`}
          aria-pressed={control === "gamepad"}
          onClick={() => set("control", control === "gamepad" ? "" : "gamepad")}
        >
          Controller
        </button>
        <label className="glint-select">
          <span>AI disclosure</span>
          <select value={aiFilter || ""} onChange={event => set("aiFilter", event.target.value)}>
            <option value="">All games</option>
            <option value="no-ai">No AI declared</option>
            <option value="no-shipped-generated">No shipped AI assets</option>
            <option value="includes-ai">Includes AI</option>
          </select>
        </label>
        {hasFilters && (
          <button type="button" className="glint-link-button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
        <label className="glint-select">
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
        <p className="glint-note" role="status">
          Browsing on mobile?{" "}
          <button type="button" className="glint-link-button" onClick={() => set("mobileOptimized", "1")}>
            Show games optimized for mobile
          </button>
        </p>
      )}
      {results.loading && !results.value ? (
        <GlintLoader label="Finding games…" />
      ) : results.error ? (
        <GlintError message={results.error} retry={results.retry} />
      ) : (
        <BrowseResults items={results.value?.items} genres={genres} hasFilters={hasFilters} q={q} />
      )}
      {pages > 1 && (
        <nav className="glint-pages" aria-label="Pages">
          <button type="button" className="glint-button" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>
            Previous
          </button>
          <span className="glint-num">
            {page} / {pages}
          </span>
          <button
            type="button"
            className="glint-button"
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
function RoomBoard({ game, genres }: { game: GlintCard; genres?: GlintGenre[] }) {
  const rooms = useGlintResource(() => glintSdkApi.listRooms(game.slug), [game.slug]);
  const open = rooms.value?.rooms || [];
  const gamePath = glintPath(`/games/${game.slug}`);
  return (
    <article className="glint-room-board">
      <Link className="glint-room-board-game" to={gamePath}>
        <span className="glint-room-board-art">
          <Cover game={game} sizes="(max-width: 639px) 92vw, 300px" />
        </span>
        <span className="glint-room-board-copy">
          <strong>{game.title}</strong>
          <span className="glint-num">{gameMeta(game, genres)}</span>
        </span>
      </Link>
      <div className="glint-room-board-rooms">
        <PresenceBadge
          playingNow={game.playingNow}
          waitingPlayers={rooms.value?.waitingPlayers ?? game.waitingPlayers}
          openRooms={rooms.value ? open.length : game.openRooms}
        />
        {rooms.loading && !rooms.value ? (
          <p className="glint-muted" role="status">
            Checking rooms…
          </p>
        ) : open.length ? (
          <ul className="glint-room-seats">
            {open.slice(0, 6).map(room => (
              <li key={room.code}>
                <span className="glint-room-seat-count glint-num">
                  {room.playerCount}/{room.maxPlayers}
                </span>
                <span className="glint-room-seat-copy">
                  <strong>Room {room.code}</strong>
                  <span>
                    {room.maxPlayers - room.playerCount === 1
                      ? "1 seat open"
                      : `${Math.max(0, room.maxPlayers - room.playerCount)} seats open`}
                    {room.mode && room.mode !== "default" ? ` · ${room.mode}` : ""}
                  </span>
                </span>
                <Link
                  className="glint-button glint-button-small"
                  to={`${gamePath}?room=${encodeURIComponent(room.code)}`}
                  aria-label={`Join room ${room.code} in ${game.title}`}
                >
                  Join
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="glint-muted">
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
export function GlintRooms() {
  const genres = useGenres();
  const screen = useGlintMobileScreen() ? ("mobile" as const) : undefined;
  const online = useGlintResource(() => glintApi.list({ multiplayer: "online", sort: "playing", screen }), [screen]);
  const local = useGlintResource(() => glintApi.list({ multiplayer: "local", sort: "playing", screen }), [screen]);

  if (online.loading && !online.value) return <GlintLoader label="Finding rooms…" />;
  if (online.error || !online.value)
    return <GlintError message={online.error || "Rooms couldn't load."} retry={online.retry} />;

  const games = online.value.items;
  const live = games
    .filter(game => (game.openRooms || 0) > 0 || (game.waitingPlayers || 0) > 0)
    .slice(0, 8);
  const quiet = games.filter(game => !live.includes(game));
  const onlineIds = new Set(games.map(game => game.id));
  const sameScreen = (local.value?.items || []).filter(game => !onlineIds.has(game.id));

  return (
    <div className="glint-page glint-rooms">
      <header className="glint-page-head">
        <h1>Rooms</h1>
        <p className="glint-lede">
          Public rooms with a seat open right now. Join one, or open a game and start a room of your own.
        </p>
      </header>

      <section className="glint-rooms-live" aria-label="Open rooms">
        <SectionHead title="Open now" />
        {live.length ? (
          <div className="glint-room-boards">
            {live.map(game => (
              <RoomBoard key={game.id} game={game} genres={genres} />
            ))}
          </div>
        ) : (
          <GlintEmpty title="No open rooms right now">
            <p>
              {games.length
                ? "Nobody is waiting for players at the moment. Pick an online game below and start a room."
                : "No online multiplayer games have been published yet."}
            </p>
          </GlintEmpty>
        )}
      </section>

      {quiet.length > 0 && (
        <section className="glint-rooms-start" aria-label="Start a room">
          <SectionHead
            title="Start a room"
            action={{ to: `${glintPath("/search")}?multiplayer=online`, label: "View all", ariaLabel: "View all online multiplayer games" }}
          />
          <div className="glint-grid" data-single={quiet.length === 1 ? "true" : undefined}>
            {quiet.slice(0, 12).map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      )}

      {sameScreen.length > 0 && (
        <section className="glint-rooms-local" aria-label="Same-screen multiplayer">
          <SectionHead
            title="On one screen"
            action={{ to: `${glintPath("/search")}?multiplayer=local`, label: "View all", ariaLabel: "View all same-screen multiplayer games" }}
          />
          <div className="glint-grid" data-single={sameScreen.length === 1 ? "true" : undefined}>
            {sameScreen.slice(0, 8).map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function GlintCreator() {
  const { handle = "" } = useParams();
  const mobileScreen = useGlintMobileScreen();
  const channel = useGlintResource(() => glintApi.creator(handle, mobileScreen), [handle, mobileScreen]);
  const genres = useGenres();
  if (channel.loading && !channel.value) return <GlintLoader label="Loading creator…" />;
  if (channel.error || !channel.value)
    return <GlintError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const value = channel.value;
  return (
    <GlintCreatorView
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

type LibraryView = "all" | "owned" | "recent" | "wishlist";

function getLibraryViews() {
  return [
    { value: "all", label: "All" },
    { value: "owned", label: "Owned" },
    { value: "recent", label: "Recently Played" },
    { value: "wishlist", label: "Wishlist" },
  ] as const;
}

function readLibraryView(params: URLSearchParams): LibraryView {
  const raw = params.get("tab") || params.get("view");
  return raw === "owned" || raw === "recent" || raw === "wishlist" ? raw : "all";
}

function libraryTags(item: GlintLibraryItem) {
  const tags: string[] = [];
  if (item.owned) tags.push("Owned");
  if (!item.owned && item.demoRemaining) tags.push(`Demo · ${clockLabel(item.demoRemaining)} left`);
  return tags;
}

/** Free-game time left this month and localized reset date, or Glint Pass unlimited status. */
function FreeMeter({ meter, onSignIn }: { meter: GlintFreeMeter; onSignIn: () => void }) {
  if (meter.pass) {
    return (
      <section className="glint-meter" aria-label="Free play">
        <p className="glint-eyebrow">Glint Pass</p>
        <h2 className="glint-meter-time">Unlimited free games</h2>
        <p className="glint-muted">Included with your Pass. Paid games are separate purchases.</p>
      </section>
    );
  }
  const { remaining, limit, resetsAt } = meter.free;
  const lowThreshold = meter.guest || meter.needsVerification ? 600 : 1800;
  return (
    <section className="glint-meter" aria-label="Free play">
      <p className="glint-eyebrow">{meter.guest ? "Guest play" : "Free play"} this month</p>
      <h2 className="glint-meter-time">
        <span className="glint-num">{durationLabel(remaining)}</span> left
      </h2>
      <div
        className={`glint-meter-bar${remaining <= lowThreshold ? " is-low" : ""}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={remaining}
        aria-label="Free time left"
      >
        <span style={{ width: `${Math.round((remaining / Math.max(1, limit)) * 100)}%` }} />
      </div>
      {meter.guest ? (
        <p className="glint-muted">
          {durationLabel(limit)} of guest play each month.{" "}
          <button type="button" className="glint-link-button" onClick={onSignIn}>
            Sign in for free
          </button>{" "}
          to get 5 hours every month, cloud saves, achievements, and leaderboards, or{" "}
          <Link to={glintPath("/glint-pass")}>see Glint Pass</Link>.
        </p>
      ) : meter.needsVerification ? (
        <p className="glint-muted">
          {durationLabel(limit)} each month until your email is verified.{" "}
          <Link to={glintPath("/verify-email")}>Verify your email</Link> to get 5 hours every month on free games.
        </p>
      ) : (
        <p className="glint-muted">
          {durationLabel(limit)} each month on free games. Resets{" "}
          {new Date(resetsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })} (UTC).{" "}
          <Link to={glintPath("/glint-pass")}>Get Glint Pass for unlimited free games</Link>
        </p>
      )}
    </section>
  );
}

export function GlintLibrary() {
  const [params, setParams] = useSearchParams();
  if (params.get("tab") === "playtests" || params.get("view") === "playtests") {
    return <FoundryRedirect to="/workspace/testing" />;
  }
  return <GlintLibraryContent params={params} setParams={setParams} />;
}

function GlintLibraryContent({
  params,
  setParams,
}: {
  params: URLSearchParams;
  setParams: ReturnType<typeof useSearchParams>[1];
}) {
  const { account } = useApp(), signIn = useSignIn();
  const mobileScreen = useGlintMobileScreen();
  const view = readLibraryView(params);
  const setView = (nextView: LibraryView) => {
    const next = new URLSearchParams(params);
    if (nextView === "all") next.delete("tab");
    else next.set("tab", nextView);
    next.delete("view");
    setParams(next, { replace: true });
  };
  const library = useGlintResource(() => glintApi.library(mobileScreen), [account?.email, mobileScreen]);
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
    <div className="glint-page glint-library">
      <header className="glint-page-head">
        <h1>Library</h1>
        <div className="glint-page-head-actions">
          <a className="glint-button glint-button-small" href={foundryUrl("/testing?target=glint")}>
            Test Unreleased Games
          </a>
          {account && (
            <a className="glint-head-link" href={foundryUrl("/workspace/testing")}>
              My Tests
            </a>
          )}
        </div>
      </header>
      <div className="glint-library-layout">
        <div className="glint-library-main">
          <div className="glint-tabs" role="tablist" aria-label="Library">
            {getLibraryViews().map(tab => (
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
            <GlintLoader label="Loading your library…" />
          ) : library.error ? (
            <GlintError message={library.error} retry={library.retry} />
          ) : items.length ? (
            <div className="glint-grid" data-single={items.length === 1 ? "true" : undefined}>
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
            <GlintEmpty
              title={
                view === "wishlist"
                  ? "Your wishlist is empty"
                  : view === "owned"
                    ? "You don't own any games yet"
                    : "Nothing here yet"
              }
              action={
                account ? (
                  <Link className="glint-button glint-button-accent" to={glintPath("/")}>
                    Browse Glint
                  </Link>
                ) : (
                  <div className="glint-actions">
                    <button type="button" className="glint-button glint-button-accent" onClick={signIn}>
                      Sign In
                    </button>
                    <Link className="glint-button" to={glintPath("/")}>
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
            </GlintEmpty>
          )}
        </div>
        {library.value?.meter && <FreeMeter meter={library.value.meter} onSignIn={signIn} />}
      </div>
    </div>
  );
}

export function GlintNotifications() {
  const { account } = useApp(), signIn = useSignIn(), { reload } = useGlintMe();
  const list = useGlintResource(
    () => (account ? glintApi.notifications() : Promise.resolve({ items: [] as GlintNotification[] })),
    [account?.email],
  );
  const unread = list.value?.items.some(item => !item.read);
  const readAll = async () => {
    await glintApi.readNotifications();
    list.set({ items: (list.value?.items || []).map(item => ({ ...item, read: true })) });
    reload();
  };
  if (!account) {
    return (
      <div className="glint-page">
        <GlintEmpty
          heading="h1"
          title="Notifications"
          action={
            <button type="button" className="glint-button glint-button-accent" onClick={signIn}>
              Sign In
            </button>
          }
        >
          <p>Sign in to hear when creators you follow release games and when games you own are updated.</p>
        </GlintEmpty>
      </div>
    );
  }
  return (
    <div className="glint-page glint-notifications">
      <header className="glint-page-head">
        <h1>Notifications</h1>
        <div className="glint-page-head-actions">
          {unread && (
            <button type="button" className="glint-button glint-button-small" onClick={readAll}>
              <Check size={16} aria-hidden="true" /> Mark all read
            </button>
          )}
          <Link className="glint-head-link" to={`${glintPath("/account")}#notifications`}>
            Email settings
          </Link>
        </div>
      </header>
      {list.loading && !list.value ? (
        <GlintLoader label="Loading notifications…" />
      ) : list.error ? (
        <GlintError message={list.error} retry={list.retry} />
      ) : list.value?.items.length ? (
        <ul className="glint-notices">
          {list.value.items.map(item => (
            <li key={item.id} className={item.read ? "" : "is-unread"}>
              <Link
                to={glintPath(item.path)}
                onClick={() => !item.read && glintApi.readNotifications(item.id).then(reload, () => {})}
              >
                <time className="glint-num" dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </time>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <GlintEmpty title="All quiet">
          <p>No notifications yet. Follow creators to hear about their new games.</p>
        </GlintEmpty>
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
      "Paid games can include a 15-minute demo you can try right away without signing in (Adult 18+ games still require a verified adult account). Demos don't use your free hours, and Glint Pass doesn't extend them.",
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
      "Glint Pass gives you unlimited time on every free game. Every paid Foundry membership includes Glint Pass, or you can hold it on its own alongside a Free account.",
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

export function GlintHelp() {
  return (
    <div className="glint-page glint-help">
      <header className="glint-page-head">
        <h1>Help</h1>
      </header>
      <div className="glint-index-layout">
        <nav className="glint-index-nav" aria-label="Help topics">
          {HELP.map(topic => (
            <a key={topic.slug} href={`#${topic.slug}`}>
              {topic.title}
            </a>
          ))}
          <a href="#make-games">Make games for Glint</a>
        </nav>
        <div className="glint-help-topics">
          {HELP.map(topic => (
            <section key={topic.slug} id={topic.slug} className="glint-help-topic">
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
          <section id="make-games" className="glint-help-topic">
            <h2>Make games for Glint</h2>
            <p>Publish your browser game with Glint Studio. The Help Center covers everything from uploading your first build to payouts.</p>
            <ul>
              <li><a href={foundryUrl("/help/glint/create-a-game")}>Create a game in Glint Studio</a></li>
              <li><a href={foundryUrl("/help/glint/upload-a-build")}>Upload a build</a></li>
              <li><a href={foundryUrl("/help/developers/glint-sdk")}>Glint SDK quickstart</a></li>
              <li><a href={foundryUrl("/help/developers/glint-sdk-api")}>JavaScript API reference</a></li>
              <li><a href={foundryUrl("/testing/new")}>Request human playtesters on Foundry Testing</a></li>
            </ul>
          </section>
          <p className="glint-muted">
            Still stuck? Email <a href={`mailto:${supportContactEmail}?subject=Glint%20Help`}>{supportContactEmail}</a>.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Glint Pass: what it includes, exact billing toggle, price disclosure, and deliberate review before checkout. */
export function GlintPassPage() {
  const { account, toast } = useApp(), signIn = useSignIn(), { reload } = useGlintMe();
  const [params] = useSearchParams();
  const [annual, setAnnual] = useState(false), [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const confirmation = usePurchaseConfirmationState();
  const pass = useGlintResource(() => glintApi.pass(), [account?.email]);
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

  if (pass.loading && !pass.value) return <GlintLoader label="Loading Glint Pass…" />;
  if (pass.error || !pass.value)
    return <GlintError message={pass.error || "Glint Pass couldn't load."} retry={pass.retry} />;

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
      const { url } = await glintApi.subscribe(annual ? "annual" : "monthly", requestId.current, {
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
    <div className="glint-page glint-pass">
      <PassHeader />
      <div className="glint-pass-layout">
        {status.active ? (
          <section className="glint-pass-ticket" role="status">
            <p className="glint-eyebrow">{status.includedVia ? "Included with Foundry" : "Active"}</p>
            <h2>{status.includedVia ? "Glint Pass is included free with your plan" : "You have Glint Pass"}</h2>
            <p>
              {status.includedVia
                ? `Every free game is unlimited for you at no extra charge (${status.includedVia}).`
                : "Every free game is unlimited for you."}
            </p>
            {status.includedVia && !status.standaloneActive ? (
              <a className="glint-button" href={foundryUrl("/workspace/billing")}>
                Manage Foundry Plan
              </a>
            ) : (
              <Link className="glint-button" to={`${glintPath("/account")}#glint-pass`}>
                Manage Glint Pass
              </Link>
            )}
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
                  <p className="glint-note" role="status">
                    {waited >= 20
                      ? "Your payment is still being confirmed. This page updates when it's done."
                      : "Finishing your subscription…"}
                  </p>
                )}
                {params.get("cancelled") === "1" && (
                  <p className="glint-note" role="status">Checkout was cancelled. You weren't charged.</p>
                )}
              </>
            }
            action={
              !reviewing ? (
                <PassReviewButton offer={offer} annual={annual} disabled={busy} onClick={openReview} />
              ) : (
                <div className="glint-pass-confirm" role="region" aria-label="Confirm Glint Pass subscription">
                  <p className="glint-muted">
                    Unlimited free-game access starts as soon as your payment is confirmed. Paid games
                    are separate purchases. Applicable tax is calculated at Stripe checkout. Review the{" "}
                    <a href={foundryUrl("/terms")} target="_blank" rel="noopener noreferrer">Terms of Service</a>{" "}
                    and{" "}
                    <a href={foundryUrl("/privacy")} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
                  </p>
                  <PurchaseConfirmationBox
                    state={confirmation}
                    variant="glint"
                    itemTitle={`Glint Pass (${annual ? "Annual" : "Monthly"})`}
                    priceLabel={`${dollars(amount)}/${interval} plus tax`}
                    accountEmail={account?.email}
                    recurring
                    renewalLabel={`I agree that Glint Pass renews automatically at ${dollars(amount)} plus applicable tax every ${interval} until I cancel anytime in Glint > Account > Cancel Glint Pass.`}
                  />
                  <div className="glint-actions">
                    <button
                      type="button"
                      className="glint-button glint-button-accent glint-button-large"
                      disabled={busy || !offer.available || !confirmation.isReady({ recurring: true })}
                      onClick={subscribe}
                    >
                      Subscribe · {dollars(amount)}/{interval}
                    </button>
                    <button
                      type="button"
                      className="glint-button"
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
