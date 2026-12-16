import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowsClockwise, Check, Copy, Play, Trophy } from "@/components/icons";
import { useApp } from "../app/state";
import { pinStickyTabBar } from "../app/stickyMeasure";
import { ServiceError } from "../domain/models";
import { foundryUrl, glintPath, glintUrl } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  glintApi,
  glintSdkApi,
  type GlintCard,
  type GlintDirectoryRoom,
  type GlintFreeMeter,
  type GlintLeaderboardEntry,
  type GlintLibraryItem,
  type GlintNotification,
  type GlintPublicAchievement,
  type GlintPublicLeaderboardDef,
  type GlintRoomLookupResult,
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

function ArcadePulseBoard({ game }: { game: GlintCard }) {
  const [board, setBoard] = useState<GlintPublicLeaderboardDef | null>(null);
  const [entries, setEntries] = useState<GlintLeaderboardEntry[]>([]);
  const [scope, setScope] = useState<"weekly" | "all">("weekly");
  const [achievements, setAchievements] = useState<GlintPublicAchievement[]>([]);
  const [unlockedCount, setUnlockedCount] = useState(0);
  const [totalAchievements, setTotalAchievements] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    setLoaded(false);
    Promise.all([
      glintApi.leaderboards(game.slug).catch(() => ({ items: [] as GlintPublicLeaderboardDef[] })),
      glintApi
        .achievements(game.slug)
        .catch(() => ({ total: 0, unlockedCount: 0, items: [] as GlintPublicAchievement[] })),
    ]).then(async ([lbs, achs]) => {
      if (!live) return;
      setAchievements(achs.items || []);
      setUnlockedCount(achs.unlockedCount || 0);
      setTotalAchievements(achs.total || 0);
      const firstBoard = lbs.items?.[0] || null;
      setBoard(firstBoard);
      if (firstBoard) {
        const weekly = await glintSdkApi
          .topScores(game.slug, firstBoard.key, "weekly", 5)
          .catch(() => ({ entries: [] as GlintLeaderboardEntry[] }));
        if (!live) return;
        if (weekly.entries.length > 0) {
          setScope("weekly");
          setEntries(weekly.entries);
        } else {
          const allTime = await glintSdkApi
            .topScores(game.slug, firstBoard.key, "all", 5)
            .catch(() => ({ entries: [] as GlintLeaderboardEntry[] }));
          if (!live) return;
          setScope("all");
          setEntries(allTime.entries);
        }
      } else {
        setEntries([]);
      }
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [game.slug]);

  if (!loaded || (!board && totalAchievements === 0)) return null;

  return (
    <section
      className={`glint-arcade-pulse${board && totalAchievements > 0 ? "" : " is-single"}`}
      aria-label={`${game.title} leaderboards and medals`}
    >
      {board && (
        <div className="glint-arcade-panel">
          <header className="glint-arcade-panel-head">
            <div className="glint-arcade-panel-title">
              <Trophy size={15} aria-hidden="true" />
              <h2>
                {board.name} · {scope === "weekly" ? "This week" : "All-time"}
              </h2>
            </div>
            <Link className="glint-head-link" to={glintPath(`/games/${game.slug}`)}>
              Play to rank
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </header>
          {entries.length > 0 ? (
            <ol className="glint-score-board">
              {entries.map(row => (
                <li key={`${row.playerId}-${row.rank}`}>
                  <span className="glint-score-rank glint-num">#{row.rank}</span>
                  <span className="glint-score-player">{row.displayName}</span>
                  <strong className="glint-score-val glint-num">{row.score.toLocaleString("en-US")}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="glint-arcade-empty">No scores submitted yet. Launch {game.title} to set #1.</p>
          )}
        </div>
      )}

      {totalAchievements > 0 && (
        <div className="glint-arcade-panel">
          <header className="glint-arcade-panel-head">
            <div className="glint-arcade-panel-title">
              <h2>Medals</h2>
              <span className="glint-mono-chip glint-num">
                {unlockedCount}/{totalAchievements}
              </span>
            </div>
            <Link className="glint-head-link" to={glintPath(`/games/${game.slug}`)}>
              All medals
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </header>
          <ul className="glint-medal-list">
            {achievements.slice(0, 5).map(ach => (
              <li key={ach.key} className={ach.unlocked ? "is-unlocked" : undefined}>
                <span className="glint-medal-state" aria-hidden="true">
                  {ach.unlocked ? <Check size={12} /> : null}
                </span>
                <span className="glint-medal-copy">
                  <strong>{ach.hidden && !ach.unlocked ? "Hidden medal" : ach.name}</strong>
                  <span>{ach.hidden && !ach.unlocked ? "Unlock in-game to reveal." : ach.description}</span>
                </span>
                {ach.unlockRate !== null && (
                  <span className="glint-medal-rate glint-num">{Math.round(ach.unlockRate * 100)}%</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function GlintHome() {
  const { data } = useApp();
  const viewerProfileId = data.session?.profileId ?? "";
  const mobileScreen = useGlintMobileScreen();
  const home = useGlintResource(() => glintApi.home(mobileScreen), [mobileScreen, viewerProfileId]);
  if (home.loading && !home.value) return <GlintLoader label="Loading games…" />;
  if (home.error || !home.value) return <GlintError message={home.error || "Games couldn't load."} retry={home.retry} />;
  return (
    <GlintHomeView
      home={home.value}
      passBand={<PassBand />}
      arcadeBoard={home.value.featured ? <ArcadePulseBoard game={home.value.featured} /> : undefined}
    />
  );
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

function roomStatusLabel(status: GlintDirectoryRoom["status"]) {
  if (status === "full") return "Full";
  if (status === "locked") return "In progress";
  return "Waiting";
}

function SeatPips({ count, max }: { count: number; max: number }) {
  const visible = Math.min(max, 8);
  return (
    <span className="glint-seat-meter" aria-hidden="true">
      {Array.from({ length: visible }, (_, i) => {
        const pipClass = i < count ? "glint-seat-pip is-filled" : "glint-seat-pip";
        return <span key={i} className={pipClass} />;
      })}
    </span>
  );
}

/** Rooms: join-by-code, instant room hosting with invite link copy, live server browser, and online/local games. */
export function GlintRooms() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { toast } = useApp();
  const genres = useGenres();
  const screen = useGlintMobileScreen() ? ("mobile" as const) : undefined;
  const [hideFull, setHideFull] = useState(false);
  const [hideInProgress, setHideInProgress] = useState(false);

  const directory = useGlintResource(
    () => glintSdkApi.listAllRooms({ hideFull, hideInProgress }),
    [hideFull, hideInProgress],
  );
  const online = useGlintResource(() => glintApi.list({ multiplayer: "online", sort: "playing", screen }), [screen]);
  const local = useGlintResource(() => glintApi.list({ multiplayer: "local", sort: "playing", screen }), [screen]);

  const games = useMemo(() => online.value?.items || [], [online.value?.items]);
  const onlineIds = useMemo(() => new Set(games.map(game => game.id)), [games]);
  const sameScreen = (local.value?.items || []).filter(game => !onlineIds.has(game.id));

  // Join-by-code state
  const [joinCode, setJoinCode] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupResult, setLookupResult] = useState<GlintRoomLookupResult | null>(null);
  const [lookupError, setLookupError] = useState("");

  // Host-room state
  const requestedHostSlug = params.get("host") || "";
  const [hostSlug, setHostSlug] = useState(requestedHostSlug);
  const [hostVisibility, setHostVisibility] = useState<"public" | "invite_only">("public");
  const [hostMaxPlayers, setHostMaxPlayers] = useState(4);
  const [hostBusy, setHostBusy] = useState(false);
  const [hostError, setHostError] = useState("");
  const [hostedRoom, setHostedRoom] = useState<{
    code: string;
    slug: string;
    title: string;
    inviteUrl: string;
    copied: boolean;
  } | null>(null);
  const [quickBusySlug, setQuickBusySlug] = useState<string | null>(null);

  useEffect(() => {
    if (!games.length) return;
    if (requestedHostSlug && games.some(g => g.slug === requestedHostSlug)) {
      setHostSlug(requestedHostSlug);
    } else if (!hostSlug || !games.some(g => g.slug === hostSlug)) {
      setHostSlug(games[0].slug);
    }
  }, [games, requestedHostSlug, hostSlug]);

  const handleCodeJoin = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length < 4) {
      setLookupError("Enter a 4 to 8 character room code.");
      setLookupResult(null);
      return;
    }
    setLookupBusy(true);
    setLookupError("");
    setLookupResult(null);
    try {
      const res = await glintSdkApi.lookupRoom(cleaned);
      if (res.found && res.status === "open") {
        navigate(`${glintPath(`/games/${encodeURIComponent(res.gameSlug)}`)}?room=${encodeURIComponent(res.code)}`);
        return;
      }
      setLookupResult(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not look up that room code.");
    } finally {
      setLookupBusy(false);
    }
  };

  const handleHostRoom = async (event: FormEvent) => {
    event.preventDefault();
    const chosen = games.find(g => g.slug === hostSlug) || games[0];
    if (!chosen) return;
    setHostBusy(true);
    setHostError("");
    try {
      const created = await glintSdkApi.createRoom(chosen.slug, {
        visibility: hostVisibility,
        maxPlayers: hostMaxPlayers,
      });
      const inviteUrl = glintUrl(`/games/${encodeURIComponent(chosen.slug)}?room=${encodeURIComponent(created.code)}`);
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(inviteUrl);
          copied = true;
        }
      } catch {
        copied = false;
      }
      setHostedRoom({
        code: created.code,
        slug: chosen.slug,
        title: chosen.title,
        inviteUrl,
        copied,
      });
      toast(copied ? `Room ${created.code} ready. Invite link copied.` : `Room ${created.code} created.`);
      directory.retry();
    } catch (err) {
      setHostError(err instanceof Error ? err.message : "Could not create a room.");
    } finally {
      setHostBusy(false);
    }
  };

  const handleQuickJoin = async (game: GlintCard) => {
    setQuickBusySlug(game.slug);
    try {
      const joined = await glintSdkApi.quickJoin(game.slug, { createIfNone: true });
      navigate(`${glintPath(`/games/${encodeURIComponent(game.slug)}`)}?room=${encodeURIComponent(joined.code)}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not join a room right now.");
    } finally {
      setQuickBusySlug(null);
    }
  };

  if (online.loading && !online.value && directory.loading && !directory.value) {
    return <GlintLoader label="Loading rooms…" />;
  }
  if (online.error && !online.value) {
    return <GlintError message={online.error || "Rooms couldn't load."} retry={online.retry} />;
  }

  const publicRooms = directory.value?.rooms || [];
  const totalRooms = directory.value?.totalRooms ?? publicRooms.length;
  const totalPlayers = directory.value?.totalPlayers ?? 0;

  return (
    <div className="glint-page glint-rooms">
      <header className="glint-rooms-header">
        <div>
          <h1>Rooms</h1>
        </div>
        <div className="glint-rooms-stats glint-num">
          <span>
            <strong>{totalRooms}</strong> {totalRooms === 1 ? "public room" : "public rooms"}
          </span>
          <span>
            <strong>{totalPlayers}</strong> {totalPlayers === 1 ? "player" : "players"} in lobbies
          </span>
        </div>
      </header>

      <section className="glint-rooms-command" aria-label="Join or host a multiplayer room">
        <form className="glint-rooms-panel" onSubmit={handleCodeJoin}>
          <div className="glint-rooms-panel-head">
            <h2>Join by code</h2>
            <span className="glint-mono-chip">INSTANT ENTRY</span>
          </div>
          <div className="glint-code-join-row">
            <input
              type="text"
              className="glint-code-input glint-mono"
              aria-label="Room code"
              placeholder="ENTER CODE (E.G. K7M4P2)"
              maxLength={12}
              value={joinCode}
              onChange={e => {
                setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                if (lookupError) setLookupError("");
                if (lookupResult) setLookupResult(null);
              }}
            />
            <button
              type="submit"
              className="glint-button glint-button-accent"
              disabled={lookupBusy || joinCode.trim().length < 4}
            >
              {lookupBusy ? "Checking…" : "Join Room"}
            </button>
          </div>
          {lookupError && (
            <p className="glint-form-error" role="alert">
              {lookupError}
            </p>
          )}
          {lookupResult && !lookupResult.found && (
            <p className="glint-form-error" role="alert">
              Room {lookupResult.code || joinCode} has expired or was closed. Host a new room beside this panel.
            </p>
          )}
          {lookupResult && lookupResult.found && (
            <div className="glint-room-lookup-state" role="status">
              <p>
                <strong>
                  Room {lookupResult.code} ({lookupResult.gameTitle})
                </strong>{" "}
                is {lookupResult.status === "full" ? `full (${lookupResult.playerCount}/${lookupResult.maxPlayers})` : "already in progress"}.
              </p>
              <div className="glint-actions">
                {lookupResult.allowSpectators && (
                  <Link
                    className="glint-button glint-button-small glint-button-accent"
                    to={`${glintPath(`/games/${encodeURIComponent(lookupResult.gameSlug)}`)}?room=${encodeURIComponent(lookupResult.code)}&spectate=1`}
                  >
                    Watch as Spectator
                  </Link>
                )}
                <Link
                  className="glint-button glint-button-small"
                  to={glintPath(`/games/${encodeURIComponent(lookupResult.gameSlug)}`)}
                >
                  Open {lookupResult.gameTitle}
                </Link>
              </div>
            </div>
          )}
        </form>

        <form className="glint-rooms-panel" onSubmit={handleHostRoom}>
          <div className="glint-rooms-panel-head">
            <h2>Host a room</h2>
            <span className="glint-mono-chip">INVITE LINK</span>
          </div>
          {games.length > 0 ? (
            <>
              <div className="glint-host-controls">
                <label className="glint-field">
                  <span>Game</span>
                  <select value={hostSlug} onChange={e => setHostSlug(e.target.value)}>
                    {games.map(g => (
                      <option key={g.id} value={g.slug}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="glint-field">
                  <span>Access</span>
                  <select
                    value={hostVisibility}
                    onChange={e => setHostVisibility(e.target.value as "public" | "invite_only")}
                  >
                    <option value="public">Public browser</option>
                    <option value="invite_only">Invite link only</option>
                  </select>
                </label>
                <label className="glint-field">
                  <span>Seats</span>
                  <select
                    value={hostMaxPlayers}
                    onChange={e => setHostMaxPlayers(Number(e.target.value))}
                  >
                    {[2, 4, 6, 8].map(n => (
                      <option key={n} value={n}>
                        {n} players
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="glint-actions">
                <button type="submit" className="glint-button glint-button-accent" disabled={hostBusy}>
                  {hostBusy ? "Creating…" : "Create Room & Copy Link"}
                </button>
              </div>
              {hostError && (
                <p className="glint-form-error" role="alert">
                  {hostError}
                </p>
              )}
              {hostedRoom && (
                <div className="glint-hosted-ready" role="status">
                  <div className="glint-hosted-ready-copy">
                    <span className="glint-mono-chip">{hostedRoom.code}</span>
                    <strong>{hostedRoom.title}</strong>
                    <span className="glint-muted">
                      {hostedRoom.copied ? "Invite link copied to clipboard." : "Room ready to share."}
                    </span>
                  </div>
                  <div className="glint-actions">
                    <button
                      type="button"
                      className="glint-button glint-button-small"
                      onClick={() => {
                        navigator.clipboard?.writeText(hostedRoom.inviteUrl).then(
                          () => {
                            setHostedRoom(prev => (prev ? { ...prev, copied: true } : prev));
                            toast("Invite link copied.");
                          },
                          () => {},
                        );
                      }}
                    >
                      <Copy size={13} aria-hidden="true" />
                      {hostedRoom.copied ? "Copied" : "Copy Link"}
                    </button>
                    <Link
                      className="glint-button glint-button-small glint-button-accent"
                      to={`${glintPath(`/games/${encodeURIComponent(hostedRoom.slug)}`)}?room=${encodeURIComponent(hostedRoom.code)}`}
                    >
                      <Play size={12} weight="fill" aria-hidden="true" />
                      Enter Room
                    </Link>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="glint-muted">No online multiplayer games published yet.</p>
          )}
        </form>
      </section>

      <section className="glint-rooms-browser" aria-label="Public room browser">
        <div className="glint-browser-bar">
          <div className="glint-browser-bar-left">
            <h2>Live Lobby Browser</h2>
          </div>
          <div className="glint-browser-controls">
            <button
              type="button"
              className={`glint-chip${hideFull ? " is-active" : ""}`}
              aria-pressed={hideFull}
              onClick={() => setHideFull(v => !v)}
            >
              Hide full
            </button>
            <button
              type="button"
              className={`glint-chip${hideInProgress ? " is-active" : ""}`}
              aria-pressed={hideInProgress}
              onClick={() => setHideInProgress(v => !v)}
            >
              Waiting only
            </button>
            <button
              type="button"
              className="glint-button glint-button-small"
              onClick={() => directory.retry()}
            >
              <ArrowsClockwise size={13} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {publicRooms.length > 0 ? (
          <div className="glint-rooms-table-wrap">
            <table className="glint-rooms-table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Game &amp; Mode</th>
                  <th scope="col">Host</th>
                  <th scope="col">Seats</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="is-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {publicRooms.map(room => {
                  const gameHref = glintPath(`/games/${encodeURIComponent(room.gameSlug)}`);
                  const canJoin = room.status === "open";
                  const canSpectate = !canJoin && room.allowSpectators;
                  return (
                    <tr key={room.code}>
                      <td className="glint-mono">
                        <strong>{room.code}</strong>
                      </td>
                      <td>
                        <Link className="glint-room-game-link" to={gameHref}>
                          {room.gameTitle}
                        </Link>
                        {room.mode && room.mode !== "default" && (
                          <span className="glint-mono-chip" style={{ marginLeft: 8 }}>
                            {room.mode}
                          </span>
                        )}
                      </td>
                      <td>{room.hostName}</td>
                      <td>
                        <div className="glint-seat-cell glint-num">
                          <SeatPips count={room.playerCount} max={room.maxPlayers} />
                          <span>
                            {room.playerCount}/{room.maxPlayers}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`glint-room-status is-${room.status}`}>
                          {roomStatusLabel(room.status)}
                        </span>
                      </td>
                      <td className="is-right">
                        {canJoin ? (
                          <Link
                            className="glint-button glint-button-small glint-button-accent"
                            to={`${gameHref}?room=${encodeURIComponent(room.code)}`}
                          >
                            Join
                          </Link>
                        ) : canSpectate ? (
                          <Link
                            className="glint-button glint-button-small"
                            to={`${gameHref}?room=${encodeURIComponent(room.code)}&spectate=1`}
                          >
                            Spectate
                          </Link>
                        ) : (
                          <span className="glint-muted">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="glint-rooms-empty-bar">
            <div>
              <strong>No public rooms open right now</strong>
              <p className="glint-muted">
                {games.length
                  ? "Start a room above to get an invite link, or use Quick Match on any online game below."
                  : "No online multiplayer games published yet."}
              </p>
            </div>
            {games.length > 0 && (
              <button
                type="button"
                className="glint-button glint-button-accent glint-button-small"
                disabled={quickBusySlug === games[0].slug}
                onClick={() => void handleQuickJoin(games[0])}
              >
                <Play size={12} weight="fill" aria-hidden="true" />
                Quick Match: {games[0].title}
              </button>
            )}
          </div>
        )}
      </section>

      {games.length > 0 && (
        <section className="glint-rooms-start" aria-label="Online multiplayer games">
          <SectionHead
            title="Online multiplayer games"
            action={{ to: `${glintPath("/search")}?multiplayer=online`, label: "View all", ariaLabel: "View all online multiplayer games" }}
          />
          <ul className="glint-online-game-list">
            {games.slice(0, 12).map(game => (
              <li key={game.id} className="glint-online-game-row">
                <Link className="glint-online-game-main" to={glintPath(`/games/${game.slug}`)}>
                  <span className="glint-online-game-thumb">
                    <Cover game={game} sizes="180px" />
                  </span>
                  <span className="glint-online-game-copy">
                    <strong>{game.title}</strong>
                    <span className="glint-muted glint-num">{gameMeta(game, genres)}</span>
                  </span>
                </Link>
                <div className="glint-actions">
                  <button
                    type="button"
                    className="glint-button glint-button-small glint-button-accent"
                    disabled={quickBusySlug === game.slug}
                    onClick={() => void handleQuickJoin(game)}
                  >
                    {quickBusySlug === game.slug ? "Matching…" : "Quick Match"}
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    onClick={() => {
                      setHostSlug(game.slug);
                      window.scrollTo?.({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Host Room
                  </button>
                </div>
              </li>
            ))}
          </ul>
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
        <p className="glint-eyebrow">Player Pass</p>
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
          <Link to={glintPath("/glint-pass")}>see Player Pass</Link>.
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
          <Link to={glintPath("/glint-pass")}>Get Player Pass for unlimited free games</Link>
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
  const tabsRef = useRef<HTMLDivElement>(null);
  const view = readLibraryView(params);
  const setView = (nextView: LibraryView) => {
    pinStickyTabBar(tabsRef.current);
    const next = new URLSearchParams(params);
    if (nextView === "all") next.delete("tab");
    else next.set("tab", nextView);
    next.delete("view");
    setParams(next, { replace: true, preventScrollReset: true });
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
      </header>
      <div className="glint-library-layout">
        <div className="glint-library-main">
          <div ref={tabsRef} className="glint-tabs" role="tablist" aria-label="Library">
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
                  ? "Games you play, buy, or wishlist appear here."
                  : "Sign in to keep games you buy and wishlist."}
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
          <p>Sign in to see new releases from creators you follow and updates to games you own.</p>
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
          <p>No notifications yet. Follow creators to see their new releases.</p>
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
      "Player Pass removes the limit on every free game. Games you bought before they became free don't use free hours either.",
    ],
  },
  {
    slug: "demos",
    title: "Demos",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "Paid games can include a 15-minute demo you can try right away without signing in (Adult 18+ games still require a verified adult account). Demos don't use your free hours, and Player Pass doesn't extend them.",
      "When the demo's time is up, buy the full game to keep playing.",
    ],
  },
  {
    slug: "buying",
    title: "Buying games",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
      "Paid games are separate purchases and aren't part of Player Pass.",
    ],
  },
  {
    slug: "glint-pass",
    title: "Player Pass",
    guide: "/help/glint/glint-pass-and-buying",
    body: [
      "Player Pass gives you unlimited time on every free game, ad-free video and stream viewing, and live chat perks. Foundry Complete includes Player Pass, or you can hold it on its own alongside a Free account.",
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
                  <Link to={foundryUrl(topic.guide)}>
                    Read the full guide <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </p>
              )}
            </section>
          ))}
          <section id="make-games" className="glint-help-topic">
            <h2>Make games for Glint</h2>
            <p>Publish browser games in Glint Studio. Read the docs for builds, SDK setup, and payouts.</p>
            <ul>
              <li><Link to={foundryUrl("/help/glint/create-a-game")}>Create a game in Glint Studio</Link></li>
              <li><Link to={foundryUrl("/help/glint/upload-a-build")}>Upload a build</Link></li>
              <li><Link to={foundryUrl("/help/developers/glint-sdk")}>Glint SDK quickstart</Link></li>
              <li><Link to={foundryUrl("/help/developers/glint-sdk-api")}>JavaScript API reference</Link></li>
              <li><Link to={foundryUrl("/testing/new")}>Request human testers on UX Testing</Link></li>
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

  if (pass.loading && !pass.value) return <GlintLoader label="Loading Player Pass…" />;
  if (pass.error || !pass.value)
    return <GlintError message={pass.error || "Player Pass couldn't load."} retry={pass.retry} />;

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
            <h2>{status.includedVia ? "Player Pass is included with your plan" : "Player Pass is active"}</h2>
            <p>
              {status.includedVia
                ? `Unlimited time on free games (${status.includedVia}).`
                : "Unlimited time on free games."}
            </p>
            {status.includedVia && !status.standaloneActive ? (
              <a className="glint-button" href={foundryUrl("/workspace/billing")}>
                Manage Foundry Plan
              </a>
            ) : (
              <Link className="glint-button" to={`${glintPath("/account")}#glint-pass`}>
                Manage Player Pass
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
                <div className="glint-pass-confirm" role="region" aria-label="Confirm Player Pass subscription">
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
                    itemTitle={`Player Pass (${annual ? "Annual" : "Monthly"})`}
                    priceLabel={`${dollars(amount)}/${interval} plus tax`}
                    accountEmail={account?.email}
                    recurring
                    renewalLabel={`I agree that Player Pass renews automatically at ${dollars(amount)} plus applicable tax every ${interval} until I cancel anytime in Glint > Account > Cancel Player Pass.`}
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
