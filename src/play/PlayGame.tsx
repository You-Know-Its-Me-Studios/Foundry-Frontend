import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowsOut, Flag, GameController, Heart, Play, X } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import { SectionLoader } from "../components/loading/Loaders";
import { playPath } from "../domain/origins";
import { playApi, priceLabel, type PlayCard, type PlayGamePage as GamePageData, type PlayLaunch, type PlayReview, type PlayXRay } from "./api";
import { Cover, FollowButton, GameTile, PlayError, Proofline, Rating, genreLabel, usePlayResource } from "./PlayPages";
import { useSignIn } from "./PlayApp";

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;
/** The game's frame: scripts and its own storage, pointer lock, and nothing that reaches Play. */
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock";
const allowFor = (advanced: boolean) => `fullscreen; gamepad; autoplay${advanced ? "; cross-origin-isolated" : ""}`;

/** Keeps a launch's access fresh while the game runs: a new link is requested before the current
 * one lapses and handed to the game's page, which renews its own access cookie. */
function useRenewal(slug: string, launch: PlayLaunch | null, frame: React.RefObject<HTMLIFrameElement | null>, onEnd: (message: string) => void) {
  useEffect(() => {
    if (!launch) return;
    let timer = 0, live = true;
    const schedule = (expiresAt: string) => {
      timer = window.setTimeout(renew, Math.max(15000, Date.parse(expiresAt) - Date.now() - 90000));
    };
    const renew = async () => {
      try {
        const next = await playApi.launch(slug, launch.mode);
        if (!live) return;
        frame.current?.contentWindow?.postMessage({ type: "foundry-play:renew", url: next.renewUrl }, launch.gamesOrigin);
        schedule(next.expiresAt);
      } catch (error) {
        if (live) onEnd(error instanceof Error ? error.message : "Your play session ended.");
      }
    };
    schedule(launch.expiresAt);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [slug, launch, frame, onEnd]);
}

function GameFrame({ launch, title, frame }: { launch: PlayLaunch; title: string; frame: React.RefObject<HTMLIFrameElement | null> }) {
  return <iframe ref={frame} className="play-frame" src={launch.url} title={title} sandbox={SANDBOX} allow={allowFor(launch.advanced)} allowFullScreen referrerPolicy="no-referrer" />;
}

/** The 16:9 player on a game page. Advanced games open in the full-screen player instead. */
function Player({ page }: { page: GamePageData }) {
  const { game, viewer } = page;
  const [launch, setLaunch] = useState<PlayLaunch | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const end = useCallback((message: string) => {
    setLaunch(null);
    setError(message);
  }, []);
  useRenewal(game.slug, launch, frame, end);
  const canPlay = !game.price || viewer.owned || viewer.manager;
  const start = async (mode: "game" | "demo") => {
    if (game.advanced) {
      // Cross-origin isolation is set when a page loads, so the full-screen player is its own page.
      window.location.assign(`${playPath(`/games/${game.slug}/play`)}?mode=${mode}`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setLaunch(await playApi.launch(game.slug, mode));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "This game couldn't start. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="play-stage" ref={stage}>
      {launch ? (
        <>
          <GameFrame launch={launch} title={game.title} frame={frame} />
          <div className="play-stage-bar">
            {launch.mode === "demo" && <span className="play-mono">Demo</span>}
            <button type="button" className="play-icon-button" aria-label="Full screen" onClick={() => stage.current?.requestFullscreen?.().catch(() => {})}>
              <ArrowsOut size={18} />
            </button>
            <button type="button" className="play-icon-button" aria-label="Stop playing" onClick={() => setLaunch(null)}>
              <X size={18} />
            </button>
          </div>
        </>
      ) : (
        <div className="play-stage-idle">
          <Cover game={game} priority />
          <div className="play-stage-overlay">
            {error && <p className="play-stage-error" role="alert">{error}</p>}
            {canPlay ? (
              <button type="button" className="play-button play-button-accent play-button-large" disabled={busy || !game.build} onClick={() => start("game")}>
                <Play size={20} weight="fill" aria-hidden="true" /> {game.build ? "Play" : "No build yet"}
              </button>
            ) : (
              game.demo && (
                <button type="button" className="play-button play-button-accent play-button-large" disabled={busy} onClick={() => start("demo")}>
                  <Play size={20} weight="fill" aria-hidden="true" /> Play the demo
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function XRayCard({ xray }: { xray: PlayXRay | null }) {
  return (
    <section className="play-card" aria-label="Package X-Ray">
      <h2>Package X-Ray</h2>
      {xray ? (
        <ul className="play-facts">
          <li><span>Files</span><span className="play-mono">{xray.totalFiles.toLocaleString("en-US")}</span></li>
          <li><span>Readable source</span><span className="play-mono">{xray.readableSourceFiles.toLocaleString("en-US")}</span></li>
          <li><span>Binary files</span><span className="play-mono">{xray.binaryFiles.toLocaleString("en-US")}</span></li>
          <li><span>Obfuscation</span><span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span></li>
          <li><span>Outside addresses named</span><span className="play-mono">{xray.outboundHostCount}</span></li>
        </ul>
      ) : (
        <p className="play-muted">No X-Ray summary yet.</p>
      )}
      <p className="play-muted">Every build passes Foundry's file inspection before it can be played.</p>
    </section>
  );
}

function Ratings({ page, onReviewed }: { page: GamePageData; onReviewed: () => void }) {
  const { toast } = useApp();
  const reviews = usePlayResource(() => playApi.reviews(page.game.slug), [page.game.slug]);
  const [rating, setRating] = useState(page.viewer.review?.rating || 0);
  const [text, setText] = useState(page.viewer.review?.text || "");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return toast("Choose a rating from one to five stars.");
    setBusy(true);
    try {
      await playApi.review(page.game.slug, rating, text);
      toast("Your rating was saved.");
      reviews.retry();
      onReviewed();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your rating didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="play-section" aria-label="Ratings">
      <h2>Ratings</h2>
      {page.viewer.canRate && (
        <form className="play-card play-rate" onSubmit={submit}>
          <fieldset>
            <legend>Your rating</legend>
            {[1, 2, 3, 4, 5].map(value => (
              <label key={value} className={value <= rating ? "is-on" : ""}>
                <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} />
                <span aria-hidden="true">★</span>
                <span className="sr-only">{value} stars</span>
              </label>
            ))}
          </fieldset>
          <label className="play-field">
            <span>What did you think?</span>
            <textarea value={text} onChange={event => setText(event.target.value)} minLength={10} maxLength={5000} rows={3} required />
          </label>
          <button type="submit" className="play-button play-button-accent" disabled={busy}>Save rating</button>
        </form>
      )}
      {reviews.loading && !reviews.value ? (
        <SectionLoader label="Loading ratings…" />
      ) : reviews.value?.items.length ? (
        <ul className="play-reviews">
          {reviews.value.items.map((review: PlayReview) => (
            <li key={review.id}>
              <p><span className="play-stars" aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span> <strong>{review.authorName}</strong> <span className="play-muted">· {review.acquisition}</span></p>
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

function ReportBroken({ slug }: { slug: string }) {
  const { account, toast } = useApp(), signIn = useSignIn();
  const [open, setOpen] = useState(false), [details, setDetails] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await playApi.report(slug, details);
      toast("Thanks. Your report was sent.");
      setOpen(false);
      setDetails("");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your report didn't send. Try again.");
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <button type="button" className="play-link-button" onClick={() => (account ? setOpen(true) : signIn())}>
        <Flag size={16} aria-hidden="true" /> Report a broken game
      </button>
    );
  return (
    <form className="play-card" onSubmit={submit}>
      <label className="play-field">
        <span>What went wrong?</span>
        <textarea value={details} onChange={event => setDetails(event.target.value)} minLength={10} maxLength={2000} rows={3} required />
      </label>
      <div className="play-actions">
        <button type="submit" className="play-button play-button-accent" disabled={busy}>Send report</button>
        <button type="button" className="play-button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const { account, toast } = useApp(), signIn = useSignIn();
  const page = usePlayResource(() => playApi.game(slug), [slug, account?.email]);
  const genres = usePlayResource(() => playApi.genres(), []);
  useEffect(() => {
    if (page.value) document.title = `${page.value.game.title} · Foundry Play`;
  }, [page.value]);
  if (page.loading && !page.value) return <SectionLoader label="Loading game…" />;
  if (page.error || !page.value) return <PlayError message={page.error || "This game couldn't load."} retry={page.retry} />;
  const data = page.value, { game, creator, viewer } = data;
  const wish = async () => {
    if (!account) return signIn();
    try {
      const result = await playApi.wishlist(game.slug, !viewer.wishlisted);
      page.set({ ...data, viewer: { ...viewer, wishlisted: result.active } });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your wishlist didn't save. Try again.");
    }
  };
  const paid = game.price > 0;
  return (
    <div className="play-page play-game">
      {game.sample && <meta name="robots" content="noindex" />}
      <div className="play-game-main">
        <Player page={data} />
        {game.screenshots.length > 0 && (
          <div className="play-shots" aria-label="Screenshots">
            {game.screenshots.map(shot => <MediaImage key={shot.id} mediaId={shot.id} media={shot} alt={`${game.title} screenshot`} className="play-shot" sizes="(max-width: 700px) 80vw, 360px" />)}
          </div>
        )}
        <section className="play-section">
          <h2>About</h2>
          <p className="play-about">{game.description || "The creator hasn't written about this game yet."}</p>
        </section>
        <section className="play-section play-controls" aria-label="Controls">
          <h2>Controls</h2>
          <p><GameController size={18} aria-hidden="true" /> {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}{game.advanced ? " · Opens full screen" : ""}</p>
        </section>
        <Ratings page={data} onReviewed={page.retry} />
      </div>
      <aside className="play-game-side">
        <h1>{game.title}</h1>
        <p className="play-genres">{game.genres.map(value => <Link key={value} className="play-chip" to={playPath(`/genres/${value}`)}>{genreLabel(genres.value?.items, value)}</Link>)}</p>
        <div className="play-creator">
          <Link to={playPath(`/creators/${creator.handle}`)} className="play-creator-link">
            <Avatar person={creator} size="small" />
            <span>{creator.name}</span>
          </Link>
          <FollowButton creatorId={creator.id} following={creator.viewerFollows} self={creator.self} onChange={on => page.set({ ...data, creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) } })} />
        </div>
        <ul className="play-facts">
          <li><span>Rating</span><Rating rating={game.rating} /></li>
          <li><span>Plays</span><span className="play-mono">{data.plays.toLocaleString("en-US")}</span></li>
          <li><span>Updated</span><time dateTime={data.updatedAt}>{new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time></li>
          <li><span>Price</span><span className="play-mono">{viewer.owned ? "Owned" : priceLabel(game.price)}</span></li>
        </ul>
        {paid && !viewer.owned && game.demo && <p className="play-muted">The demo gives you 15 minutes of play.</p>}
        {paid && <p className="play-note">Paid games aren't included in Play Pass.</p>}
        {!paid && game.unlimited && <p className="play-note">The creator made this game unlimited: it doesn't use your free hours.</p>}
        <button type="button" className="play-button" aria-pressed={viewer.wishlisted} onClick={wish}>
          <Heart size={16} weight={viewer.wishlisted ? "fill" : "regular"} aria-hidden="true" /> {viewer.wishlisted ? "On your wishlist" : "Add to wishlist"}
        </button>
        <XRayCard xray={data.xray} />
        <Proofline proofline={creator.proofline} />
        <ReportBroken slug={game.slug} />
      </aside>
      {data.more.length > 0 && (
        <section className="play-row play-game-more" aria-label={`More from ${creator.name}`}>
          <div className="play-row-head"><h2>More from {creator.name}</h2></div>
          <div className="play-grid">{data.more.map((other: PlayCard) => <GameTile key={other.id} game={other} />)}</div>
        </section>
      )}
    </div>
  );
}

/** The full-screen player: a page of its own, served cross-origin isolated, for games that need
 * advanced browser features. Leaving it is a full page load, which ends the isolation. */
export function PlayFullScreen() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const mode = params.get("mode") === "demo" ? "demo" : "game";
  const [launch, setLaunch] = useState<PlayLaunch | null>(null), [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const end = useCallback((message: string) => {
    setLaunch(null);
    setError(message);
  }, []);
  useEffect(() => {
    playApi.launch(slug, mode).then(setLaunch, failure => setError(failure instanceof Error ? failure.message : "This game couldn't start."));
  }, [slug, mode]);
  useRenewal(slug, launch, frame, end);
  const back = playPath(`/games/${slug}`);
  return (
    <div className="play-fullscreen">
      <a className="play-fullscreen-exit" href={back}><X size={18} aria-hidden="true" /> Exit</a>
      {launch ? (
        <GameFrame launch={launch} title="Game" frame={frame} />
      ) : error ? (
        <div className="play-fullscreen-message">
          <p role="alert">{error}</p>
          <a className="play-button play-button-accent" href={back}>Back to the game page</a>
        </div>
      ) : (
        <SectionLoader label="Opening the game…" />
      )}
    </div>
  );
}
