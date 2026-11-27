import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, Play, Star } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import { SectionLoader } from "../components/loading/Loaders";
import { playPath } from "../domain/origins";
import { clockLabel, dollars, durationLabel, playApi, priceLabel, type PlayCard, type PlayFreeMeter, type PlayGenre, type PlayLibraryItem, type PlayNotification } from "./api";
import { useSignIn, usePlayMe } from "./PlayApp";

/** Loads a Play resource, keeping its error for a retry. */
export function usePlayResource<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ value?: T; error?: string; loading: boolean }>({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState(current => ({ ...current, loading: true, error: undefined }));
    load().then(
      value => live && setState({ value, loading: false }),
      error => live && setState({ error: error instanceof Error ? error.message : "This couldn't load.", loading: false }),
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
    <div className="play-error" role="alert">
      <p>{message}</p>
      {retry && <button type="button" className="play-button" onClick={retry}>Try again</button>}
    </div>
  );
}
export const genreLabel = (genres: PlayGenre[] | undefined, value: string) => genres?.find(genre => genre.value === value)?.label || value;
export function Rating({ rating }: { rating: PlayCard["rating"] }) {
  if (!rating.count || rating.average === null) return <span className="play-muted">No ratings yet</span>;
  return (
    <span className="play-rating" aria-label={`Rated ${rating.average.toFixed(1)} out of 5 from ${rating.count} ratings`}>
      <Star size={14} weight="fill" aria-hidden="true" />
      <span className="play-mono">{rating.average.toFixed(1)}</span>
      <span className="play-muted">({rating.count})</span>
    </span>
  );
}
export function Cover({ game, priority = false }: { game: PlayCard; priority?: boolean }) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="play-cover-image" priority={priority} sizes="(max-width: 700px) 50vw, 320px" />
  ) : (
    <span className="play-cover-blank" aria-hidden="true">{game.title.slice(0, 1)}</span>
  );
}
/** A 16:10 cover tile: hover shows the accent outline and a play button. */
export function GameTile({ game, tag }: { game: PlayCard; tag?: ReactNode }) {
  return (
    <Link className="play-tile" to={playPath(`/games/${game.slug}`)}>
      <span className="play-tile-cover">
        <Cover game={game} />
        <span className="play-tile-play" aria-hidden="true"><Play size={22} weight="fill" /></span>
        {tag && <span className="play-tile-tag">{tag}</span>}
      </span>
      <span className="play-tile-title">{game.title}</span>
      <span className="play-tile-meta">
        <span>{game.creator.name}</span>
        <span className="play-mono">{priceLabel(game.price)}</span>
      </span>
    </Link>
  );
}
function GameRow({ title, items, more }: { title: string; items: PlayCard[]; more?: string }) {
  if (!items.length) return null;
  return (
    <section className="play-row" aria-label={title}>
      <div className="play-row-head">
        <h2>{title}</h2>
        {more && <Link to={more}>See all</Link>}
      </div>
      <div className="play-grid">{items.map(game => <GameTile key={game.id} game={game} />)}</div>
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
        <p>Play Pass is {dollars(offer.monthly)} a month{offer.tier === "founding" ? " for Founding Players, locked in while you stay subscribed" : ""}.</p>
      </div>
      <Link className="play-button play-button-accent" to={playPath("/play-pass")}>See Play Pass</Link>
    </section>
  );
}

export function PlayHome() {
  const home = usePlayResource(() => playApi.home(), []);
  if (home.loading && !home.value) return <SectionLoader label="Loading games…" />;
  if (home.error || !home.value) return <PlayError message={home.error || "Games couldn't load."} retry={home.retry} />;
  const { featured, continuing, trending, newest, genres, rows } = home.value;
  const nothing = !featured && !newest.length;
  return (
    <div className="play-page">
      {featured && (
        <Link className="play-featured" to={playPath(`/games/${featured.slug}`)}>
          <span className="play-featured-cover"><Cover game={featured} priority /></span>
          <span className="play-featured-text">
            <span className="play-eyebrow">Featured</span>
            <span className="play-featured-title">{featured.title}</span>
            <span className="play-featured-meta">{featured.creator.name} · {priceLabel(featured.price)}</span>
            <span className="play-button play-button-accent"><Play size={18} weight="fill" aria-hidden="true" /> Play</span>
          </span>
        </Link>
      )}
      <FoundingBand />
      {genres.length > 0 && <GenreChips genres={genres} />}
      {nothing && (
        <section className="play-empty">
          <h1>Games are on their way</h1>
          <p>Nobody has published a game on Play yet. Check back soon.</p>
        </section>
      )}
      <GameRow title="Continue Playing" items={continuing} more={playPath("/library")} />
      <GameRow title="Trending This Week" items={trending} more={`${playPath("/search")}?sort=trending`} />
      <GameRow title="New on Play" items={newest} more={playPath("/search")} />
      {rows.map(row => (
        <GameRow key={row.genre} title={genreLabel(genres, row.genre)} items={row.items} more={playPath(`/genres/${row.genre}`)} />
      ))}
    </div>
  );
}

/** Search results and genre pages. */
export function PlayBrowse() {
  const { genre } = useParams();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "", sort = (params.get("sort") as "new" | "trending" | "title") || "new", page = Math.max(1, Number(params.get("page")) || 1);
  const genres = usePlayResource(() => playApi.genres(), []);
  const results = usePlayResource(() => playApi.list({ q, genre, sort, page }), [q, genre, sort, page]);
  const label = genre ? genreLabel(genres.value?.items, genre) : q ? `Results for "${q}"` : "All Games";
  const pages = results.value ? Math.max(1, Math.ceil(results.value.total / results.value.pageSize)) : 1;
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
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
            {!q && !genre && <option value="trending">Trending this week</option>}
            <option value="title">Title</option>
          </select>
        </label>
      </div>
      {genres.value && <GenreChips genres={genres.value.items} active={genre} />}
      {results.loading && !results.value ? (
        <SectionLoader label="Finding games…" />
      ) : results.error ? (
        <PlayError message={results.error} retry={results.retry} />
      ) : results.value && !results.value.items.length ? (
        <section className="play-empty">
          <h2>No games found</h2>
          <p>{q ? "Try another word, or browse a genre." : "No games here yet."}</p>
        </section>
      ) : (
        <div className="play-grid">{results.value?.items.map(game => <GameTile key={game.id} game={game} />)}</div>
      )}
      {pages > 1 && (
        <nav className="play-pages" aria-label="Pages">
          <button type="button" className="play-button" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Previous</button>
          <span className="play-mono">{page} / {pages}</span>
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
    <button type="button" className={`play-button${following ? "" : " play-button-accent"}`} aria-pressed={following} disabled={busy} onClick={toggle}>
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
  if (channel.loading && !channel.value) return <SectionLoader label="Loading creator…" />;
  if (channel.error || !channel.value) return <PlayError message={channel.error || "This creator couldn't load."} retry={channel.retry} />;
  const { creator, games } = channel.value;
  return (
    <div className="play-page">
      <header className="play-channel">
        <Avatar person={creator} size="large" />
        <div>
          <h1>{creator.name}</h1>
          {creator.headline && <p>{creator.headline}</p>}
          <p className="play-muted"><span className="play-mono">{creator.followers.toLocaleString("en-US")}</span> followers · <span className="play-mono">{games.length}</span> games</p>
        </div>
        <FollowButton creatorId={creator.id} following={creator.viewerFollows} self={creator.self} onChange={on => channel.set({ ...channel.value!, creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) } })} />
      </header>
      {games.length ? <div className="play-grid">{games.map(game => <GameTile key={game.id} game={game} />)}</div> : <p className="play-muted">No games on Play yet.</p>}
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
function FreeMeter({ meter }: { meter: PlayFreeMeter }) {
  if (meter.pass)
    return (
      <section className="play-card play-meter" aria-label="Free play">
        <h2>Unlimited free games</h2>
        <p className="play-muted">Play Pass gives you unlimited time on every free game.</p>
      </section>
    );
  const { remaining, limit, resetsAt } = meter.free;
  return (
    <section className="play-card play-meter" aria-label="Free play">
      <h2><span className="play-mono">{durationLabel(remaining)}</span> of free play left</h2>
      <div className="play-meter-bar" role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={remaining} aria-label="Free time left">
        <span style={{ width: `${Math.round((remaining / limit) * 100)}%` }} />
      </div>
      <p className="play-muted">
        {durationLabel(limit)} each month on free games. Resets {new Date(resetsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}.{" "}
        <Link to={playPath("/play-pass")}>Get Play Pass for unlimited play</Link>
      </p>
    </section>
  );
}
export function PlayLibrary() {
  const { account } = useApp(), signIn = useSignIn();
  const [view, setView] = useState<(typeof LIBRARY_VIEWS)[number]["value"]>("all");
  const library = usePlayResource(() => playApi.library(), [account?.email]);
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
      {library.value?.meter && <FreeMeter meter={library.value.meter} />}
      <div className="play-tabs" role="tablist" aria-label="Library">
        {LIBRARY_VIEWS.map(tab => (
          <button key={tab.value} type="button" role="tab" aria-selected={view === tab.value} className={view === tab.value ? "is-active" : ""} onClick={() => setView(tab.value)}>
            {tab.label}
          </button>
        ))}
      </div>
      {library.loading && !library.value ? (
        <SectionLoader label="Loading your library…" />
      ) : library.error ? (
        <PlayError message={library.error} retry={library.retry} />
      ) : items.length ? (
        <div className="play-grid">{items.map(item => <GameTile key={item.game.id} game={item.game} tag={libraryTags(item).join(" · ") || undefined} />)}</div>
      ) : (
        <section className="play-empty">
          <h2>{view === "wishlist" ? "Your wishlist is empty" : view === "owned" ? "You don't own any games yet" : "Nothing here yet"}</h2>
          <p>{account ? "Games you play, buy or wishlist show up here." : "Sign in to keep the games you buy and wishlist."}</p>
          {!account && <button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}
        </section>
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
      <section className="play-page play-empty">
        <h1>Notifications</h1>
        <p>Sign in to hear when creators you follow release games and when games you own are updated.</p>
        <button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>
      </section>
    );
  return (
    <div className="play-page play-narrow">
      <div className="play-page-head">
        <h1>Notifications</h1>
        {unread && <button type="button" className="play-button" onClick={readAll}><Check size={16} aria-hidden="true" /> Mark all read</button>}
      </div>
      {list.loading && !list.value ? (
        <SectionLoader label="Loading notifications…" />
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
        <p className="play-muted">No notifications yet. Follow creators to hear about their new games.</p>
      )}
      <p><Link to={`${playPath("/account")}#notifications`}>Email settings</Link></p>
    </div>
  );
}

const HELP: { slug: string; title: string; body: string[] }[] = [
  { slug: "free-hours", title: "Free hours", body: [
    "Everyone gets 5 hours of play on free games each month. The hours reset on the 1st of the month (UTC).",
    "Only real play counts: time while the game's tab is open, the game is focused and you have used the keyboard, mouse, touch or a controller in the last minute.",
    "Some creators make their free game unlimited for everyone. Games you own and Play Pass never use free hours.",
  ] },
  { slug: "demos", title: "Demos", body: [
    "Paid games can have a demo. Each demo gives you 15 minutes of play in all, once. It doesn't use your free hours, and Play Pass doesn't extend it.",
    "When the demo's time is up, buy the full game to keep playing.",
  ] },
  { slug: "buying", title: "Buying games", body: [
    "A game you buy is yours to keep in your Library, with no time limit. Updates from the creator are included.",
    "Paid games aren't part of Play Pass.",
  ] },
  { slug: "play-pass", title: "Play Pass", body: [
    "Play Pass gives you unlimited time on every free game. It's separate from Foundry Plus and Pro, and you can have it alongside either.",
    "Founding Players keep their price while they stay subscribed. If you cancel and subscribe again later, you pay the regular price.",
  ] },
  { slug: "trouble", title: "If a game won't play", body: [
    "Games run in your browser. Use a current version of Chrome, Edge, Firefox or Safari, and allow the page to use full screen.",
    "If a game is broken, use Report a broken game on its page so the team can look into it.",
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
        </section>
      ))}
      <p className="play-muted">Still stuck? Email support from the Contact link on the sign-in page.</p>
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
  if (pass.loading && !pass.value) return <SectionLoader label="Loading Play Pass…" />;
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
      <p className="play-lede">Unlimited time on every free game on Foundry Play.</p>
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
          <p className="play-price"><span className="play-mono">{dollars(amount)}</span> <span className="play-muted">/ {annual ? "year" : "month"}</span></p>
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
        <caption className="sr-only">Free compared with Play Pass</caption>
        <thead><tr><th scope="col"></th><th scope="col">Free</th><th scope="col">Play Pass</th></tr></thead>
        <tbody>
          <tr><th scope="row">Free games</th><td>5 hours a month</td><td>Unlimited</td></tr>
          <tr><th scope="row">Demos of paid games</th><td>15 minutes each</td><td>15 minutes each</td></tr>
          <tr><th scope="row">Paid games</th><td>Buy to play</td><td>Buy to play</td></tr>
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
