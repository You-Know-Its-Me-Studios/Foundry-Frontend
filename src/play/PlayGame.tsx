import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowsOut, Flag, GameController, Heart, Play, X } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import { PlayLoader } from "./brand";
import { playPath } from "../domain/origins";
import { clockLabel, durationLabel, playApi, priceLabel, type PlayCard, type PlayGamePage as GamePageData, type PlayReview, type PlayXRay } from "./api";
import { AchievementToast, GameFrame, InviteDialog, MuteIcon, SessionEnded, StageLoader, useGameSession } from "./player";
import { BuyPanel, PURCHASE_MESSAGES, usePurchaseReturn } from "./purchase";
import { Cover, FollowButton, GameTile, PlayError, Proofline, Rating, genreLabel, usePlayResource } from "./PlayPages";
import { useSignIn } from "./PlayApp";
import { ContentRatingSummary, RatingBadge } from "../components/RatingBadge";
import { IdentityGate } from "../components/IdentityGate";
import { isRestrictedRating } from "../domain/content-rating";

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;
/** The 16:9 player on a game page. Advanced games open in the full-screen player instead. */
function Player({ page, onBuy, inviteCode }: { page: GamePageData; onBuy?: () => void; inviteCode?: string | null }) {
  const { game, viewer } = page;
  const {
    launch,
    meter,
    ended,
    busy,
    frame,
    start,
    stop,
    muted,
    toggleMute,
    loadingProgress,
    gameReady,
    onFrameLoad,
    achievementToast,
    roomInvite,
    dismissInvite,
  } = useGameSession(game.slug, { inviteCode, onBuy });
  const stage = useRef<HTMLDivElement>(null);
  const { account } = useApp(), signIn = useSignIn();
  const canPlay = !game.price || viewer.owned || viewer.manager;
  // Mature and Adult: playing and the demo need a verified identity, except for the creator's team.
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !account?.identityVerified;
  const openInNewTab = (mode: "game" | "demo") => {
    const qs = new URLSearchParams({ mode });
    if (!game.advanced) qs.set("isolated", "0");
    if (inviteCode) qs.set("room", inviteCode);
    const target = `${playPath(`/games/${game.slug}/play`)}?${qs.toString()}`;
    const opened = window.open(target, "_blank", "noopener,noreferrer");
    if (!opened) window.location.assign(target);
  };
  return (
    <div className="play-stage" ref={stage}>
      {launch ? (
        <>
          <GameFrame launch={launch} title={game.title} frame={frame} onLoad={onFrameLoad} />
          <StageLoader progress={loadingProgress} visible={!gameReady} />
          <AchievementToast achievement={achievementToast} />
          <InviteDialog invite={roomInvite} onClose={dismissInvite} />
          <div className="play-stage-bar">
            {meter?.kind === "demo" && <span className="play-timer play-num" aria-label="Demo time left">Demo {clockLabel(meter.remaining)}</span>}
            {meter?.kind === "free" && <span className="play-num play-muted" aria-label="Free time left">{durationLabel(meter.remaining)} free</span>}
            <button
              type="button"
              className="play-icon-button"
              aria-label={muted ? "Unmute game" : "Mute game"}
              aria-pressed={muted}
              onClick={toggleMute}
            >
              <MuteIcon muted={muted} size={18} />
            </button>
            <button
              type="button"
              className="play-icon-button"
              aria-label="Full screen"
              onClick={() => {
                void Promise.resolve(stage.current?.requestFullscreen?.())
                  .catch(() => {})
                  .finally(() => frame.current?.focus());
              }}
            >
              <ArrowsOut size={18} />
            </button>
            <button type="button" className="play-icon-button" aria-label="Stop playing" onClick={stop}>
              <X size={18} />
            </button>
          </div>
        </>
      ) : ended && ended.reason !== "error" ? (
        <SessionEnded end={ended} onBuy={onBuy} />
      ) : (
        <div className="play-stage-idle">
          <Cover game={game} priority />
          <div className="play-stage-overlay">
            {ended && <SessionEnded end={ended} />}
            {inviteCode && !gated && (
              <p className="play-note" role="status">Room invite <strong>{inviteCode}</strong> ready. Press Play to join.</p>
            )}
            {gated ? (
              <IdentityGate rating={game.contentRating!} action="play" onSignIn={signIn} className="identity-gate play-gate" />
            ) : canPlay ? (
              <>
                <button type="button" className="play-button play-button-accent play-button-large" disabled={busy || !game.build} onClick={() => openInNewTab("game")}>
                  <Play size={20} weight="fill" aria-hidden="true" /> {game.build ? (inviteCode ? "Join Room" : "Play") : "No build yet"}
                </button>
                {!game.advanced && game.build && (
                  <button type="button" className="play-link-button" disabled={busy} onClick={() => void start("game")}>
                    Play on this page instead
                  </button>
                )}
              </>
            ) : (
              game.demo && (
                <>
                  <button type="button" className="play-button play-button-accent play-button-large" disabled={busy || page.meter.demoRemaining === 0} onClick={() => openInNewTab("demo")}>
                    <Play size={20} weight="fill" aria-hidden="true" /> {page.meter.demoRemaining === 0 ? "Demo time used" : "Play the demo"}
                  </button>
                  {!game.advanced && page.meter.demoRemaining !== 0 && (
                    <button type="button" className="play-link-button" disabled={busy} onClick={() => void start("demo")}>
                      Play demo on this page
                    </button>
                  )}
                </>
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
          <li><span>Files</span><span className="play-num">{xray.totalFiles.toLocaleString("en-US")}</span></li>
          <li><span>Readable source</span><span className="play-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span></li>
          <li><span>Binary files</span><span className="play-num">{xray.binaryFiles.toLocaleString("en-US")}</span></li>
          <li><span>Obfuscation</span><span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span></li>
          <li><span>Outside addresses named</span><span className="play-num">{xray.outboundHostCount}</span></li>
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
        <PlayLoader label="Loading ratings…" />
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
  const [reason, setReason] = useState<"broken" | "rating">("broken");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await playApi.report(slug, details, reason);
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
        <Flag size={16} aria-hidden="true" /> Report a problem
      </button>
    );
  return (
    <form className="play-card" onSubmit={submit}>
      <label className="play-field">
        <span>What's the problem?</span>
        <select value={reason} onChange={event => setReason(event.target.value as "broken" | "rating")}>
          <option value="broken">The game is broken</option>
          <option value="rating">Wrong rating</option>
        </select>
      </label>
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
  const [params, setParams] = useSearchParams();
  const { account, toast } = useApp(), signIn = useSignIn();
  const page = usePlayResource(() => playApi.game(slug), [slug, account?.email]);
  const genres = usePlayResource(() => playApi.genres(), []);
  const [buying, setBuying] = useState(false);
  const purchase = usePurchaseReturn(page.value?.viewer.owned, page.retry);
  useEffect(() => {
    if (page.value) document.title = `${page.value.game.title} · Play`;
  }, [page.value]);
  useEffect(() => {
    if (params.get("buy") !== "1" || !page.value) return;
    const next = new URLSearchParams(params);
    next.delete("buy");
    setParams(next, { replace: true });
    if (page.value.game.price > 0 && !page.value.viewer.owned) {
      if (account) setBuying(true);
      else signIn();
    }
  }, [params, setParams, page.value, account, signIn]);
  if (page.loading && !page.value) return <PlayLoader label="Loading game…" />;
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
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !account?.identityVerified;
  const inviteCode = params.get("room");
  return (
    <div className="play-page play-game">
      {game.sample && <meta name="robots" content="noindex" />}
      <div className="play-game-main">
        <Player page={data} inviteCode={inviteCode} onBuy={paid && !viewer.owned ? () => setBuying(true) : undefined} />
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
        <ContentRatingSummary value={game.contentRating} />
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
          <li><span>Plays</span><span className="play-num">{data.plays.toLocaleString("en-US")}</span></li>
          <li><span>Updated</span><time dateTime={data.updatedAt}>{new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time></li>
          <li><span>Price</span><span className="play-num">{viewer.owned ? "Owned" : priceLabel(game.price)}</span></li>
          {game.build?.loadsFast && (
            <li><span>Startup</span><span className="play-fast-badge">Loads Fast</span></li>
          )}
        </ul>
        {purchase && <p className="play-note" role="status">{PURCHASE_MESSAGES[purchase]}</p>}
        {paid && !viewer.owned && !gated && (buying ? <BuyPanel slug={game.slug} onClose={() => setBuying(false)} /> : <button type="button" className="play-button play-button-accent play-button-large" onClick={() => (account ? setBuying(true) : signIn())}>Buy {priceLabel(game.price)}</button>)}
        {paid && !viewer.owned && game.demo && <p className="play-muted">The demo gives you 15 minutes of play.</p>}
        {paid && <p className="play-note">Paid games aren't included in Play Pass.</p>}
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
  const inviteCode = params.get("room");
  const back = playPath(`/games/${slug}`);
  const {
    launch,
    meter,
    ended,
    frame,
    start,
    muted,
    toggleMute,
    loadingProgress,
    gameReady,
    onFrameLoad,
    achievementToast,
    roomInvite,
    dismissInvite,
  } = useGameSession(slug, {
    inviteCode,
    onBuy: () => window.location.assign(`${back}?buy=1`),
  });
  useEffect(() => {
    void start(mode);
  }, [start, mode]);
  return (
    <div className="play-fullscreen">
      <div className="play-fullscreen-controls">
        <a
          className="play-fullscreen-exit"
          href={back}
          onClick={event => {
            if (window.history.length <= 1) {
              window.close();
              if (window.closed) event.preventDefault();
            }
          }}
        >
          <X size={18} aria-hidden="true" /> Exit{meter?.kind === "demo" ? ` · Demo ${clockLabel(meter.remaining)}` : ""}
        </a>
        {launch && (
          <button
            type="button"
            className="play-fullscreen-mute"
            aria-label={muted ? "Unmute game" : "Mute game"}
            aria-pressed={muted}
            onClick={toggleMute}
          >
            <MuteIcon muted={muted} size={18} />
          </button>
        )}
      </div>
      {launch && <span className="play-fullscreen-rating"><RatingBadge rating={launch.contentRating?.rating} tags={launch.contentRating?.tags} size="small" /></span>}
      {launch ? (
        <>
          <GameFrame launch={launch} title="Game" frame={frame} onLoad={onFrameLoad} />
          <StageLoader progress={loadingProgress} visible={!gameReady} />
          <AchievementToast achievement={achievementToast} />
          <InviteDialog invite={roomInvite} onClose={dismissInvite} />
        </>
      ) : ended ? (
        <div className="play-fullscreen-message">
          <SessionEnded end={ended} onBuy={() => window.location.assign(`${back}?buy=1`)} />
          <a className="play-button" href={back}>Back to the game page</a>
        </div>
      ) : (
        <PlayLoader label="Opening the game…" />
      )}
    </div>
  );
}
