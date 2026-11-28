import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowsOut, CaretLeft, CaretRight, ChatCircle, Check, Flag, GameController, Heart, LockSimple, Play, ShareNetwork, Trash, Trophy, X } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { MediaImage } from "../components/ui/media";
import type { MediaAttachment } from "../domain/models";
import { PlayLoader } from "./brand";
import { playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  playSdkApi,
  priceLabel,
  sizeLabel,
  type PlayCard,
  type PlayGamePage as GamePageData,
  type PlayLeaderboardEntry,
  type PlayPublicAchievement,
  type PlayPublicLeaderboardDef,
  type PlayReview,
  type PlaySaveMeta,
  type PlayXRay,
} from "./api";
import { AchievementToast, GameFrame, InviteDialog, MuteIcon, SessionEnded, StageLoader, useGameSession } from "./player";
import { ControllerModal } from "./ControllerRemapper";
import { formatBindingLabel, type PlayGamepadActionDef } from "./controller";
import { PlayRoomRail } from "./PlayRoomRail";
import { BuyPanel, PURCHASE_MESSAGES, usePurchaseReturn } from "./purchase";
import { Cover, FollowButton, GameTile, PlayError, PresenceBadge, Proofline, Rating, SaleBadge, genreLabel, usePlayResource } from "./PlayPages";
import { useSignIn } from "./PlayApp";
import { ContentRatingSummary, RatingBadge } from "../components/RatingBadge";
import { IdentityGate } from "../components/IdentityGate";
import { isRestrictedRating } from "../domain/content-rating";

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;

async function shareOrCopy(url: string, title: string): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch {
      // User cancelled or share unavailable; fall back to clipboard copy.
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return "copied";
    } catch {
      return "failed";
    }
  }
  return "failed";
}

/** The 16:9 player on a game page. Clicking Play opens a dedicated tab for full-screen play. */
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
    playerIdentity,
    controllerOpen,
    controllerSettings,
    controllerSaving,
    gamepadActions,
    gamepadCount,
    showControllerButton,
    openController,
    closeController,
    updateControllerSettings,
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
          <ControllerModal
            open={controllerOpen}
            slug={game.slug}
            gameTitle={game.title}
            actions={gamepadActions}
            settings={controllerSettings}
            saving={controllerSaving}
            signedIn={Boolean(playerIdentity?.isSignedIn || account)}
            onChange={updateControllerSettings}
            onClose={closeController}
          />
          <div className="play-stage-bar">
            {meter?.kind === "demo" && <span className="play-timer play-num" aria-label="Demo time left">Demo {clockLabel(meter.remaining)}</span>}
            {meter?.kind === "free" && <span className="play-num play-muted" aria-label="Free time left">{durationLabel(meter.remaining)} free</span>}
            {showControllerButton && (
              <button
                type="button"
                className={`play-icon-button${gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                aria-label="Controller settings and button mapping"
                title="Controller mapping"
                onClick={openController}
              >
                <GameController size={18} />
              </button>
            )}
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
        <SessionEnded end={ended} onBuy={onBuy} onSignIn={signIn} />
      ) : (
        <div className="play-stage-idle">
          <Cover game={game} priority />
          <div className="play-stage-overlay">
            {ended && <SessionEnded end={ended} onSignIn={signIn} />}
            {inviteCode && !gated && (
              <p className="play-note" role="status">Room invite <strong>{inviteCode}</strong> ready. Press Play to join.</p>
            )}
            {!inviteCode && (page.waitingPlayers || 0) > 0 && !gated && (
              <p className="play-note" role="status">
                <PresenceBadge waitingPlayers={page.waitingPlayers} />
              </p>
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
                !account ? (
                  <>
                    <button type="button" className="play-button play-button-accent play-button-large" onClick={signIn}>
                      <Play size={20} weight="fill" aria-hidden="true" /> Sign in to play demo
                    </button>
                    <p className="play-note">Sign in with a free verified account to play the 15-minute demo.</p>
                  </>
                ) : !account.emailVerified ? (
                  <>
                    <Link className="play-button play-button-accent play-button-large" to={playPath("/verify-email")}>
                      Verify email to play demo
                    </Link>
                    <p className="play-note">Verify your email to unlock 15-minute demos and 5 free hours every month.</p>
                  </>
                ) : (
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
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Keyboard-accessible full-resolution screenshot viewer. */
function ScreenshotLightbox({
  shots,
  index,
  title,
  onSelect,
  onClose,
}: {
  shots: MediaAttachment[];
  index: number;
  title: string;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const shot = shots[index];
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && shots.length > 1) onSelect((index - 1 + shots.length) % shots.length);
      else if (event.key === "ArrowRight" && shots.length > 1) onSelect((index + 1) % shots.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, shots.length, onSelect, onClose]);
  if (!shot) return null;
  return (
    <div className="play-lightbox-backdrop" role="dialog" aria-modal="true" aria-label={`${title} screenshot ${index + 1} of ${shots.length}`} onClick={onClose}>
      <div className="play-lightbox" onClick={event => event.stopPropagation()}>
        <div className="play-lightbox-head">
          <span className="play-muted play-num">{index + 1} / {shots.length}</span>
          <button type="button" className="play-icon-button" aria-label="Close screenshot viewer" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="play-lightbox-body">
          {shots.length > 1 && (
            <button type="button" className="play-icon-button play-lightbox-nav" aria-label="Previous screenshot" onClick={() => onSelect((index - 1 + shots.length) % shots.length)}>
              <CaretLeft size={24} />
            </button>
          )}
          <MediaImage mediaId={shot.id} media={shot} alt={`${title} screenshot ${index + 1}`} className="play-lightbox-img" sizes="95vw" priority />
          {shots.length > 1 && (
            <button type="button" className="play-icon-button play-lightbox-nav" aria-label="Next screenshot" onClick={() => onSelect((index + 1) % shots.length)}>
              <CaretRight size={24} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Public leaderboards table with All-time / Weekly / Daily scope switcher and personal rank. */
function GameLeaderboards({ slug, boards }: { slug: string; boards: PlayPublicLeaderboardDef[] }) {
  const [boardKey, setBoardKey] = useState(boards[0]?.key || "");
  const [scope, setScope] = useState<"all" | "weekly" | "daily">("all");
  const activeKey = boards.some(b => b.key === boardKey) ? boardKey : boards[0]?.key || "";
  const data = usePlayResource(
    async () => {
      if (!activeKey) return { entries: [] as PlayLeaderboardEntry[], me: null as PlayLeaderboardEntry | null };
      const [top, me] = await Promise.all([
        playSdkApi.topScores(slug, activeKey, scope, 25),
        playSdkApi.myRank(slug, activeKey, scope).catch(() => ({ entry: null })),
      ]);
      return { entries: top.entries || [], me: me.entry || null };
    },
    [slug, activeKey, scope],
  );
  if (!boards.length) return null;
  const entries = data.value?.entries || [];
  const me = data.value?.me || null;
  const meInTop = !!me && entries.some(entry => entry.playerId === me.playerId);
  return (
    <section className="play-section play-leaderboards" aria-label="Leaderboards">
      <div className="play-section-inline">
        <h2>Leaderboards</h2>
        <div className="play-switch" role="radiogroup" aria-label="Leaderboard timeframe">
          {([["all", "All-time"], ["weekly", "Weekly"], ["daily", "Daily"]] as const).map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={scope === value} className={scope === value ? "is-active" : ""} onClick={() => setScope(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {boards.length > 1 && (
        <div className="play-tabs" role="tablist" aria-label="Leaderboard">
          {boards.map(board => (
            <button key={board.key} type="button" role="tab" aria-selected={activeKey === board.key} className={activeKey === board.key ? "is-active" : ""} onClick={() => setBoardKey(board.key)}>
              {board.name}
            </button>
          ))}
        </div>
      )}
      {data.loading && !data.value ? (
        <PlayLoader label="Loading leaderboard…" />
      ) : entries.length > 0 ? (
        <>
          <table className="play-table play-lb-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Player</th>
                <th scope="col">Score</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(entry => (
                <tr key={entry.entryId || `${entry.rank}-${entry.playerId}`} className={me && entry.playerId === me.playerId ? "is-me" : ""}>
                  <td className="play-num">{entry.rank}</td>
                  <td><strong>{entry.displayName}</strong></td>
                  <td className="play-num">{entry.score.toLocaleString("en-US")}</td>
                  <td className="play-muted">{entry.submittedAt ? new Date(entry.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {me && !meInTop && (
            <p className="play-note play-num">
              Your best: <strong>#{me.rank}</strong> · {me.score.toLocaleString("en-US")}
            </p>
          )}
        </>
      ) : (
        <p className="play-muted">No scores recorded for this period yet. Play to claim the top spot.</p>
      )}
    </section>
  );
}

/** Public achievements list with player's unlocked progress and global unlock percentages. */
function GameAchievements({ slug, count }: { slug: string; count: number }) {
  const { account } = useApp();
  const data = usePlayResource(() => (count > 0 ? playApi.achievements(slug) : Promise.resolve({ total: 0, unlockedCount: 0, items: [] as PlayPublicAchievement[] })), [slug, count, account?.email]);
  if (count <= 0) return null;
  const items = data.value?.items || [];
  const unlockedCount = data.value?.unlockedCount || 0;
  const total = data.value?.total || count;
  return (
    <section className="play-section play-achievements" aria-label="Achievements">
      <div className="play-section-inline">
        <h2>Achievements</h2>
        <span className="play-muted play-num">{unlockedCount} / {total} unlocked</span>
      </div>
      {total > 0 && (
        <div className="play-meter-bar" role="progressbar" aria-label="Achievements unlocked" aria-valuemin={0} aria-valuemax={total} aria-valuenow={unlockedCount}>
          <span style={{ width: `${Math.round((unlockedCount / total) * 100)}%` }} />
        </div>
      )}
      {data.loading && !data.value ? (
        <PlayLoader label="Loading achievements…" />
      ) : items.length > 0 ? (
        <ul className="play-ach-grid">
          {items.map(ach => (
            <li key={ach.key} className={`play-ach-item${ach.unlocked ? " is-unlocked" : ""}`}>
              <span className="play-ach-icon" aria-hidden="true">
                {ach.unlocked ? <Trophy size={18} /> : <LockSimple size={18} />}
              </span>
              <div className="play-ach-info">
                <strong>{ach.name}</strong>
                {ach.description && <p className="play-muted">{ach.description}</p>}
                <span className="play-ach-meta play-muted play-num">
                  {ach.unlocked ? "Unlocked" : "Locked"}
                  {ach.unlockRate !== null ? ` · ${ach.unlockRate}% of players` : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Player cloud save slots for this game with safe two-step reset. Shown only if the player has saves. */
function CloudSavesCard({ slug }: { slug: string }) {
  const { account, toast } = useApp();
  const saves = usePlayResource(() => playSdkApi.listSaves(slug).catch(() => ({ slots: [] as PlaySaveMeta[] })), [slug, account?.email]);
  const [confirmSlot, setConfirmSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slots = saves.value?.slots || [];
  if (!slots.length) return null;

  const remove = async (slot: string) => {
    setBusy(true);
    try {
      await playSdkApi.deleteSave(slug, slot);
      setConfirmSlot(null);
      toast(`Cloud save "${slot}" was cleared.`);
      saves.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That save couldn't be cleared.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="play-card" aria-label="Cloud saves">
      <h2>Cloud saves</h2>
      <ul className="play-sdk-list">
        {slots.map(slot => (
          <li key={slot.slot} className="play-sdk-row">
            <div>
              <strong>{slot.slot}</strong>
              <p className="play-muted play-num">
                {sizeLabel(slot.bytes)} · {new Date(slot.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </p>
            </div>
            {confirmSlot === slot.slot ? (
              <div className="play-actions">
                <button type="button" className="play-link-button play-danger-link" disabled={busy} onClick={() => void remove(slot.slot)}>
                  Confirm reset
                </button>
                <button type="button" className="play-link-button" disabled={busy} onClick={() => setConfirmSlot(null)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" className="play-link-button" disabled={busy} onClick={() => setConfirmSlot(slot.slot)}>
                <Trash size={14} aria-hidden="true" /> Reset
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="play-muted">Saves sync automatically when you play signed in.</p>
    </section>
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
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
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
  const activePrice = game.sale ? game.sale.price : game.price;
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !account?.identityVerified;
  const inviteCode = params.get("room");
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  const shareGame = async () => {
    const shareUrl = `${window.location.origin}${playPath(`/games/${game.slug}`)}`;
    const outcome = await shareOrCopy(shareUrl, `${game.title} on Play`);
    if (outcome === "copied") {
      setCopiedLink(true);
      toast("Game link copied.");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else if (outcome === "failed") {
      toast("Copy the address from your browser bar to share.");
    }
  };
  return (
    <div className="play-page play-game">
      {game.sample && <meta name="robots" content="noindex" />}
      <div className="play-game-main">
        <Player page={data} inviteCode={inviteCode} onBuy={paid && !viewer.owned ? () => setBuying(true) : undefined} />
        {game.screenshots.length > 0 && (
          <div className="play-shots" aria-label="Screenshots">
            {game.screenshots.map((shot, idx) => (
              <button
                key={shot.id}
                type="button"
                className="play-shot-button"
                aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
                onClick={() => setLightboxIndex(idx)}
              >
                <MediaImage mediaId={shot.id} media={shot} alt={`${game.title} screenshot ${idx + 1}`} className="play-shot" sizes="(max-width: 700px) 80vw, 360px" />
              </button>
            ))}
          </div>
        )}
        <section className="play-section">
          <h2>About</h2>
          <p className="play-about">{game.description || "The creator hasn't written about this game yet."}</p>
        </section>
        {latestNote && (
          <section className="play-section play-changelog" aria-label="What's new">
            <h2>What's new</h2>
            <p className="play-about">{latestNote}</p>
            {changelog.length > 1 && (
              <details className="play-policy">
                <summary>Previous updates ({changelog.length - 1})</summary>
                <ul className="play-changelog-list">
                  {changelog.slice(1).map((entry, idx) => (
                    <li key={`${entry.at}-${idx}`}>
                      <p className="play-muted play-num">
                        {new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        {entry.version ? ` · v${entry.version}` : ""}
                      </p>
                      <p>{entry.notes}</p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
        <section className="play-section play-controls" aria-label="Controls">
          <h2>Controls</h2>
          <p>
            <GameController size={18} aria-hidden="true" /> {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
            {game.multiplayer ? " · Multiplayer" : ""}
            {game.advanced ? " · Opens full screen" : ""}
          </p>
          {(() => {
            const manifestInputs = (game.manifest as { inputs?: { gamepad?: { actions?: PlayGamepadActionDef[] } } } | undefined)?.inputs;
            const actions = Array.isArray(manifestInputs?.gamepad?.actions) ? manifestInputs!.gamepad!.actions : [];
            if (!game.controls.includes("gamepad") && !actions.length) return null;
            return (
              <div className="play-controls-gamepad">
                {actions.length > 0 && (
                  <ul className="play-controls-actions" aria-label="Default controller bindings">
                    {actions.map(act => (
                      <li key={act.id}>
                        <span>{act.label}</span>
                        <span className="play-ctrl-badge">{formatBindingLabel(act.default, "xbox")}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="play-muted">
                  Use any USB or Bluetooth controller and remap buttons in-game or in <Link to={playPath("/account#controller")}>Account controller settings</Link>.
                </p>
              </div>
            );
          })()}
        </section>
        <GameLeaderboards slug={game.slug} boards={data.leaderboards || []} />
        <GameAchievements slug={game.slug} count={data.achievementCount || 0} />
        <Ratings page={data} onReviewed={page.retry} />
      </div>
      <aside className="play-game-side">
        <h1>{game.title}</h1>
        {((data.playingNow || 0) > 0 || (data.waitingPlayers || 0) > 0 || game.sale) && (
          <div className="play-side-badges">
            <PresenceBadge playingNow={data.playingNow} waitingPlayers={data.waitingPlayers} />
            <SaleBadge sale={game.sale} />
          </div>
        )}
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
          {(data.playingNow || 0) > 0 && (
            <li><span>Playing now</span><span className="play-num play-live-num">{data.playingNow!.toLocaleString("en-US")}</span></li>
          )}
          <li><span>Plays</span><span className="play-num">{data.plays.toLocaleString("en-US")}</span></li>
          <li><span>Updated</span><time dateTime={data.updatedAt}>{new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time></li>
          <li>
            <span>Price</span>
            <span className="play-num">
              {viewer.owned ? (
                "Owned"
              ) : game.sale ? (
                <>
                  <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                  <strong className="play-price-sale">{dollars(game.sale.price)}</strong>
                </>
              ) : (
                priceLabel(game.price)
              )}
            </span>
          </li>
          {game.build?.loadsFast && (
            <li><span>Startup</span><span className="play-fast-badge">Loads Fast</span></li>
          )}
        </ul>
        {game.sale && !viewer.owned && (
          <p className="play-note">
            Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
          </p>
        )}
        {purchase && <p className="play-note" role="status">{PURCHASE_MESSAGES[purchase]}</p>}
        {paid && !viewer.owned && !gated && (buying ? <BuyPanel slug={game.slug} onClose={() => setBuying(false)} /> : <button type="button" className="play-button play-button-accent play-button-large" onClick={() => (account ? setBuying(true) : signIn())}>Buy {priceLabel(activePrice)}</button>)}
        {paid && !viewer.owned && game.demo && <p className="play-muted">The demo gives you 15 minutes of play.</p>}
        {paid && <p className="play-note">Paid games aren't included in Play Pass.</p>}
        <div className="play-actions">
          <button type="button" className="play-button" aria-pressed={viewer.wishlisted} onClick={wish}>
            <Heart size={16} weight={viewer.wishlisted ? "fill" : "regular"} aria-hidden="true" /> {viewer.wishlisted ? "On your wishlist" : "Add to wishlist"}
          </button>
          <button type="button" className="play-button play-button-lavender" onClick={() => void shareGame()}>
            {copiedLink ? <Check size={16} aria-hidden="true" /> : <ShareNetwork size={16} aria-hidden="true" />}
            {copiedLink ? "Copied" : "Share"}
          </button>
        </div>
        <CloudSavesCard slug={game.slug} />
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
      {lightboxIndex !== null && (
        <ScreenshotLightbox
          shots={game.screenshots}
          index={lightboxIndex}
          title={game.title}
          onSelect={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}

/** The full-screen player: a dedicated tab/page for focused gameplay, cross-origin isolation, and docked room chat/voice. */
export function PlayFullScreen() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const mode = params.get("mode") === "demo" ? "demo" : "game";
  const inviteCode = params.get("room");
  const back = playPath(`/games/${slug}`);
  const [copiedShare, setCopiedShare] = useState(false);
  const [railOpen, setRailOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 860 : true,
  );
  const [unreadChat, setUnreadChat] = useState(0);
  const lastSeenCountRef = useRef(0);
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
    playerIdentity,
    roomState,
    chatMessages,
    chatError,
    voicePeers,
    sendRoomChat,
    sendVoiceStatus,
    controllerOpen,
    controllerSettings,
    controllerSaving,
    gamepadActions,
    gamepadCount,
    showControllerButton,
    openController,
    closeController,
    updateControllerSettings,
  } = useGameSession(slug, {
    inviteCode,
    onBuy: () => window.location.assign(`${back}?buy=1`),
  });
  useEffect(() => {
    void start(mode);
  }, [start, mode]);

  const showMultiplayerRail = Boolean(launch && (launch.onlineMultiplayer || roomState));

  useEffect(() => {
    if (railOpen) {
      lastSeenCountRef.current = chatMessages.length;
      setUnreadChat(0);
    } else if (chatMessages.length > lastSeenCountRef.current) {
      setUnreadChat(chatMessages.length - lastSeenCountRef.current);
    } else if (chatMessages.length < lastSeenCountRef.current) {
      lastSeenCountRef.current = chatMessages.length;
      setUnreadChat(0);
    }
  }, [chatMessages.length, railOpen]);

  const copyQuickShare = async () => {
    const activeCode = roomState?.code || roomInvite?.code || inviteCode;
    const url = activeCode
      ? `${window.location.origin}${playPath(`/games/${slug}`)}?room=${encodeURIComponent(activeCode)}`
      : `${window.location.origin}${playPath(`/games/${slug}`)}`;
    const outcome = await shareOrCopy(url, activeCode ? `Join my game room (${activeCode}) on Play` : "Play this game on Play");
    if (outcome === "copied") {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
    frame.current?.focus();
  };
  return (
    <div
      className={`play-fullscreen${showMultiplayerRail && railOpen ? " has-room-rail" : ""}`}
      data-surface="play"
      data-theme="dark"
      data-density="comfortable"
    >
      <div className="play-fullscreen-stage">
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
            <>
              <button
                type="button"
                className="play-fullscreen-mute"
                aria-label={muted ? "Unmute game" : "Mute game"}
                aria-pressed={muted}
                onClick={toggleMute}
              >
                <MuteIcon muted={muted} size={18} />
              </button>
              <button
                type="button"
                className="play-fullscreen-mute"
                aria-label={copiedShare ? "Link copied" : "Share game link"}
                title={copiedShare ? "Link copied" : "Share link"}
                onClick={() => void copyQuickShare()}
              >
                {copiedShare ? <Check size={18} /> : <ShareNetwork size={18} />}
              </button>
              {showControllerButton && (
                <button
                  type="button"
                  className={`play-fullscreen-mute${gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                  aria-label="Controller settings and button mapping"
                  title="Controller mapping"
                  onClick={openController}
                >
                  <GameController size={18} />
                </button>
              )}
            </>
          )}
        </div>
        {showMultiplayerRail && !railOpen && (
          <button
            type="button"
            className="play-fullscreen-rail-toggle"
            aria-label="Open room chat and voice panel"
            onClick={() => setRailOpen(true)}
          >
            <ChatCircle size={17} aria-hidden="true" />
            <span>{roomState ? `Room ${roomState.code}` : "Room Chat"}</span>
            {unreadChat > 0 && <span className="play-fullscreen-unread">{unreadChat > 9 ? "9+" : unreadChat}</span>}
          </button>
        )}
        {launch && <span className="play-fullscreen-rating"><RatingBadge rating={launch.contentRating?.rating} tags={launch.contentRating?.tags} size="small" /></span>}
        {launch ? (
          <>
            <GameFrame launch={launch} title={launch.gameTitle || "Game"} frame={frame} onLoad={onFrameLoad} />
            <StageLoader progress={loadingProgress} visible={!gameReady} />
            <AchievementToast achievement={achievementToast} />
            <InviteDialog invite={roomInvite} onClose={dismissInvite} />
            <ControllerModal
              open={controllerOpen}
              slug={slug}
              gameTitle={launch.gameTitle}
              actions={gamepadActions}
              settings={controllerSettings}
              saving={controllerSaving}
              signedIn={Boolean(playerIdentity?.isSignedIn)}
              onChange={updateControllerSettings}
              onClose={closeController}
            />
          </>
        ) : ended ? (
          <div className="play-fullscreen-message">
            <SessionEnded end={ended} onBuy={() => window.location.assign(`${back}?buy=1`)} onSignIn={signIn} />
            <a className="play-button" href={back}>Back to the game page</a>
          </div>
        ) : (
          <PlayLoader label="Opening the game…" />
        )}
      </div>
      {showMultiplayerRail && (
        <div style={railOpen ? { display: "contents" } : { display: "none" }} aria-hidden={!railOpen}>
          <PlayRoomRail
            slug={slug}
            voiceAvailable={Boolean(launch?.voiceAvailable)}
            playerIdentity={playerIdentity}
            room={roomState}
            messages={chatMessages}
            chatError={chatError}
            voicePeers={voicePeers}
            onSendChat={sendRoomChat}
            onVoiceStatus={sendVoiceStatus}
            onCollapse={() => {
              setRailOpen(false);
              frame.current?.focus();
            }}
            onReturnFocus={() => frame.current?.focus()}
          />
        </div>
      )}
    </div>
  );
}
