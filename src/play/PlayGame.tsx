import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowsIn,
  ArrowsOut,
  CaretLeft,
  CaretRight,
  ChatCircle,
  Check,
  Flag,
  GameController,
  Heart,
  LockSimple,
  Play,
  ShareNetwork,
  Trash,
  Trophy,
  X,
} from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { AiDisclosureSummary } from "../components/AiDisclosure";
import { MediaImage } from "../components/ui/media";
import type { MediaAttachment } from "../domain/models";
import { PlayLoader, SectionHead } from "./brand";
import { playPath } from "../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  playDocumentUrl,
  playSdkApi,
  priceLabel,
  sizeLabel,
  type PlayCard,
  type PlayGamePage as GamePageData,
  type PlayLeaderboardEntry,
  type PlayPassOffer,
  type PlayPublicAchievement,
  type PlayPublicLeaderboardDef,
  type PlayReview,
  type PlaySaveMeta,
  type PlayXRay,
} from "./api";
import { usePlayMobileScreen } from "./surface";
import { AchievementToast, GameFrame, InviteDialog, MuteIcon, SessionEnded, StageLoader, useGameSession } from "./player";
import { ControllerModal } from "./ControllerRemapper";
import { formatBindingLabel, type PlayGamepadActionDef } from "./controller";
import { PlayRoomRail } from "./PlayRoomRail";
import { BuyPanel, PURCHASE_MESSAGES, usePurchaseReturn } from "./purchase";
import {
  Cover,
  FollowButton,
  GameTile,
  PlayError,
  PresenceBadge,
  Proofline,
  Rating,
  SaleBadge,
  genreLabel,
  usePlayResource,
} from "./PlayPages";
import { usePlayMe, useSignIn } from "./PlayApp";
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

/** Persistent outer frame shown outside the game viewport when previewing a Studio draft. */
function PreviewFrameBanner({
  buildLabel,
  studioHref,
}: {
  buildLabel: string;
  studioHref: string;
}) {
  return (
    <div className="play-preview-banner" role="status">
      <div className="play-preview-banner-info">
        <span className="play-neutral-pill">
          <LockSimple size={14} aria-hidden="true" />
          Private preview · {buildLabel}
        </span>
        <span className="play-muted">Purchases disabled in preview</span>
      </div>
      <Link className="play-button play-button-small" to={studioHref}>
        <ArrowLeft size={15} aria-hidden="true" />
        Return to Glint Studio
      </Link>
    </div>
  );
}

/**
 * Clean 16:9 stage on the game detail page.
 * Displays artwork cleanly with zero duplicate lime CTA overlays while idle,
 * and hosts the inline game + synced fullscreen controls when launched inline.
 */
function PlayerStage({
  page,
  session,
  onBuy,
  onPlayWithoutRoom,
}: {
  page: GamePageData;
  session: ReturnType<typeof useGameSession>;
  onBuy?: () => void;
  onPlayWithoutRoom: () => void;
}) {
  const { game } = page;
  const stage = useRef<HTMLDivElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { account } = useApp(), signIn = useSignIn();

  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === stage.current;
      if (wasFullscreenRef.current && !active) {
        fullscreenBtnRef.current?.focus();
      }
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement === stage.current) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void Promise.resolve(stage.current?.requestFullscreen?.())
        .catch(() => {})
        .finally(() => session.frame.current?.focus());
    }
  };

  return (
    <div className="play-stage" ref={stage}>
      {session.launch ? (
        <>
          <div className="play-stage-bar" role="toolbar" aria-label="Game controls">
            <span className="play-stage-bar-title">{game.title}</span>
            <div className="play-stage-bar-actions">
              <button
                type="button"
                className="play-button play-button-small"
                onClick={() => session.frame.current?.focus()}
              >
                Enter game
              </button>
              {session.meter?.kind === "demo" && (
                <span className="play-timer play-num" aria-label="Demo time left">
                  Demo {clockLabel(session.meter.remaining)}
                </span>
              )}
              {session.meter?.kind === "free" && (
                <span className="play-num play-muted" aria-label="Free time left">
                  {durationLabel(session.meter.remaining)} free
                </span>
              )}
              {session.showControllerButton && (
                <button
                  type="button"
                  className={`play-icon-button${session.gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                  aria-label="Controller settings and button mapping"
                  title="Controller mapping"
                  onClick={session.openController}
                >
                  <GameController size={18} />
                </button>
              )}
              <button
                type="button"
                className="play-icon-button"
                aria-label={session.muted ? "Unmute game" : "Mute game"}
                aria-pressed={session.muted}
                onClick={session.toggleMute}
              >
                <MuteIcon muted={session.muted} size={18} />
              </button>
              <button
                ref={fullscreenBtnRef}
                type="button"
                className="play-icon-button"
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
              </button>
              <button
                type="button"
                className="play-icon-button"
                aria-label="Stop playing"
                onClick={session.stop}
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="play-stage-canvas">
            <GameFrame launch={session.launch} title={game.title} frame={session.frame} onLoad={session.onFrameLoad} />
            <StageLoader progress={session.loadingProgress} visible={!session.gameReady} />
            <AchievementToast achievement={session.achievementToast} />
            <InviteDialog invite={session.roomInvite} onClose={session.dismissInvite} />
            <ControllerModal
              open={session.controllerOpen}
              slug={game.slug}
              gameTitle={game.title}
              actions={session.gamepadActions}
              settings={session.controllerSettings}
              saving={session.controllerSaving}
              signedIn={Boolean(session.playerIdentity?.isSignedIn || account)}
              onChange={session.updateControllerSettings}
              onClose={session.closeController}
            />
          </div>
        </>
      ) : session.ended ? (
        <div className="play-stage-ended">
          <SessionEnded
            end={session.ended}
            onBuy={onBuy}
            onSignIn={signIn}
            onPlayWithoutRoom={onPlayWithoutRoom}
          />
        </div>
      ) : (
        <div className="play-stage-idle">
          <Cover game={game} priority sizes="(max-width: 960px) 100vw, 68vw" />
        </div>
      )}
    </div>
  );
}

/** Keyboard-accessible full-resolution screenshot lightbox with focus trap and focus restore. */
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowLeft" && shots.length > 1) {
        onSelect((index - 1 + shots.length) % shots.length);
        return;
      }
      if (event.key === "ArrowRight" && shots.length > 1) {
        onSelect((index + 1) % shots.length);
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, shots.length, onSelect, onClose]);

  if (!shot) return null;
  return (
    <div
      className="play-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} screenshot ${index + 1} of ${shots.length}`}
      onClick={onClose}
    >
      <div className="play-lightbox" ref={dialogRef} onClick={event => event.stopPropagation()}>
        <div className="play-lightbox-head">
          <span className="play-muted play-num">
            Screenshot {index + 1} of {shots.length}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            className="play-icon-button"
            aria-label="Close screenshot viewer"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="play-lightbox-body">
          {shots.length > 1 && (
            <button
              type="button"
              className="play-icon-button play-lightbox-nav"
              aria-label="Previous screenshot"
              onClick={() => onSelect((index - 1 + shots.length) % shots.length)}
            >
              <CaretLeft size={24} />
            </button>
          )}
          <MediaImage
            mediaId={shot.id}
            media={shot}
            alt={`${title} screenshot ${index + 1}`}
            className="play-lightbox-img"
            sizes="95vw"
            priority
          />
          {shots.length > 1 && (
            <button
              type="button"
              className="play-icon-button play-lightbox-nav"
              aria-label="Next screenshot"
              onClick={() => onSelect((index + 1) % shots.length)}
            >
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
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              className={scope === value ? "is-active" : ""}
              onClick={() => setScope(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {boards.length > 1 && (
        <div className="play-tabs" role="tablist" aria-label="Leaderboard">
          {boards.map(board => (
            <button
              key={board.key}
              type="button"
              role="tab"
              aria-selected={activeKey === board.key}
              className={activeKey === board.key ? "is-active" : ""}
              onClick={() => setBoardKey(board.key)}
            >
              {board.name}
            </button>
          ))}
        </div>
      )}
      {data.loading && !data.value ? (
        <PlayLoader label="Loading leaderboard…" />
      ) : entries.length > 0 ? (
        <>
          <div className="play-table-wrap">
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
                    <td className="play-muted">
                      {entry.submittedAt
                        ? new Date(entry.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

/** Public achievements list with unlocked progress and global unlock percentages. */
function GameAchievements({ slug, count }: { slug: string; count: number }) {
  const { account } = useApp();
  const data = usePlayResource(
    () => (count > 0 ? playApi.achievements(slug) : Promise.resolve({ total: 0, unlockedCount: 0, items: [] as PlayPublicAchievement[] })),
    [slug, count, account?.email],
  );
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

/** Player cloud save slots for this game with safe two-step reset. */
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
          <li><span>External hosts</span><span className="play-num">{xray.outboundHostCount}</span></li>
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
          <button type="submit" className="play-button" disabled={busy}>Save rating</button>
        </form>
      )}
      {reviews.loading && !reviews.value ? (
        <PlayLoader label="Loading ratings…" />
      ) : reviews.value?.items.length ? (
        <ul className="play-reviews">
          {reviews.value.items.map((review: PlayReview) => (
            <li key={review.id}>
              <p>
                <span className="play-stars" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>{" "}
                <strong>{review.authorName}</strong> <span className="play-muted">· {review.acquisition}</span>
              </p>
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
  if (!open) {
    return (
      <button type="button" className="play-link-button" onClick={() => (account ? setOpen(true) : signIn())}>
        <Flag size={16} aria-hidden="true" /> Report a problem
      </button>
    );
  }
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
        <button type="submit" className="play-button" disabled={busy}>Send report</button>
        <button type="button" className="play-button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

/**
 * Ownership-first single primary CTA ladder for Game Detail.
 * Never flashes Buy while access is resolving; carries at most ONE filled lime button.
 */
function AccessActionBox({
  data,
  isPreview,
  inviteCode,
  roomFullNotice,
  purchasePending,
  buying,
  setBuying,
  onLaunch,
  onInlineLaunch,
  busy,
}: {
  data: GamePageData;
  isPreview: boolean;
  inviteCode: string | null;
  roomFullNotice: boolean;
  purchasePending: boolean;
  buying: boolean;
  setBuying: (value: boolean) => void;
  onLaunch: (mode: "game" | "demo", withRoom?: boolean) => void;
  onInlineLaunch: (mode: "game" | "demo") => void;
  busy: boolean;
}) {
  const { account } = useApp(), signIn = useSignIn(), { me } = usePlayMe();
  const mobileScreen = usePlayMobileScreen();
  const [passOffer, setPassOffer] = useState<PlayPassOffer | null>(null);
  const { game, viewer } = data;
  const paid = game.price > 0;
  const owned = viewer.owned || viewer.manager;
  const activePrice = game.sale ? game.sale.price : game.price;
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !account?.identityVerified;
  const freeMeter = me?.meter;
  const freeExhausted = !paid && !owned && Boolean(freeMeter && !freeMeter.pass && freeMeter.free.remaining <= 0);

  useEffect(() => {
    if (!freeExhausted) return;
    let alive = true;
    playApi.pass().then(
      res => alive && setPassOffer(res.offer),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [freeExhausted]);

  if (gated) {
    return <IdentityGate rating={game.contentRating!} action="play" onSignIn={signIn} className="identity-gate play-gate" />;
  }

  // Desktop Only: strictly blocked on mobile screens and the app (including for creators/managers).
  const desktopOnly = !game.mobileOptimized && !game.mobileOnly;
  if (desktopOnly && mobileScreen) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Desktop Only</strong>
        </p>
        <p className="play-note">
          This game is built for desktop computers. Open this page on a desktop computer to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  // Mobile Only: nothing to play or buy from a desktop-size screen. The creator's team can still test it anywhere.
  if (game.mobileOnly && !mobileScreen && !viewer.manager) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Mobile Only</strong>
        </p>
        <p className="play-note">
          This game is built for phones and tablets. Open this page on a phone or tablet to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  if (!owned && !paid && me === null) {
    return (
      <div className="play-access-box" role="status" aria-live="polite">
        <span className="play-access-skeleton">Checking access…</span>
      </div>
    );
  }

  const openRooms = data.openRooms || 0;
  const hasJoinableRoom = Boolean(inviteCode) || openRooms > 0;

  // 1. Owned paid game or Studio manager preview
  if (owned) {
    return (
      <div className="play-access-box">
        {roomFullNotice && (
          <p className="play-note" role="status">
            That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
          </p>
        )}
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-large"
            disabled={busy || !game.build}
            onClick={() => onLaunch("game", hasJoinableRoom)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {!game.build ? "No build yet" : isPreview ? "Play preview" : hasJoinableRoom ? "Join room" : "Play game"}
          </button>
          {!game.advanced && game.build && (
            <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch("game")}>
              Play on this page
            </button>
          )}
        </div>
        {viewer.owned && <p className="play-access-status">Owned · Online-only browser game in your Library</p>}
        {isPreview && <p className="play-muted">Preview plays without using free hours or counting toward analytics.</p>}
      </div>
    );
  }

  // 2. Paid game with available demo (playable immediately for guests & signed-in players)
  if (paid && game.demo && data.meter.demoRemaining !== 0) {
    const remaining = data.meter.demoRemaining;
    const hasStartedDemo = remaining !== null && remaining > 0 && remaining < 900;
    return (
      <div className="play-access-box">
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-large"
            disabled={busy}
            onClick={() => onLaunch("demo", false)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {hasStartedDemo ? `Resume demo · ${clockLabel(remaining)} left` : "Play 15-minute demo"}
          </button>
          {purchasePending ? (
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          ) : !isPreview && !buying ? (
            <button
              type="button"
              className="play-button"
              onClick={() => (account ? setBuying(true) : signIn())}
            >
              Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
            </button>
          ) : null}
          {isPreview && (
            <button type="button" className="play-button" disabled>
              Purchases disabled in preview
            </button>
          )}
        </div>
        {!game.advanced && (
          <button type="button" className="play-link-button" disabled={busy} onClick={() => onInlineLaunch("demo")}>
            Play demo on this page
          </button>
        )}
        <p className="play-muted">
          Play the 15-minute demo without signing in. Paid games are separate purchases for online-only browser play.
        </p>
        {buying && !isPreview && !purchasePending && (
          <BuyPanel slug={game.slug} gameTitle={game.title} onClose={() => setBuying(false)} />
        )}
      </div>
    );
  }

  // 3. Paid game with exhausted demo or no demo
  if (paid) {
    const demoUsed = Boolean(game.demo && data.meter.demoRemaining === 0);
    return (
      <div className="play-access-box">
        {purchasePending ? (
          <div className="play-access-primary">
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          </div>
        ) : !buying ? (
          <div className="play-access-primary">
            {isPreview ? (
              <button type="button" className="play-button" disabled>
                Purchases disabled in preview
              </button>
            ) : (
              <button
                type="button"
                className="play-button play-button-accent play-button-large"
                onClick={() => (account ? setBuying(true) : signIn())}
              >
                Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
              </button>
            )}
          </div>
        ) : (
          <BuyPanel slug={game.slug} gameTitle={game.title} onClose={() => setBuying(false)} />
        )}
        <p className="play-muted">
          {demoUsed
            ? "You've used this game's 15-minute demo. Paid games are separate purchases for online-only browser play."
            : "One-time purchase for online-only browser play. Paid games are separate from Glint Pass."}
        </p>
      </div>
    );
  }

  // 4. Free game with exhausted monthly allowance
  if (freeExhausted && freeMeter) {
    const resetDate = new Date(freeMeter.free.resetsAt).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const monthlyLabel = passOffer ? `${dollars(passOffer.monthly)}/month` : null;
    return (
      <div className="play-access-box">
        <p className="play-note" role="status">
          {freeMeter.guest
            ? "You've used your 15 minutes of guest play for this month."
            : freeMeter.needsVerification
              ? "You've used this month's play time for unverified accounts."
              : "You've used your free play hours for this month."}{" "}
          Resets {resetDate}.
        </p>
        <div className="play-access-primary">
          {freeMeter.guest ? (
            <>
              <button type="button" className="play-button play-button-accent play-button-large" onClick={signIn}>
                Sign in for 5 free hours/month
              </button>
              <Link className="play-button" to={playPath("/play-pass")}>
                {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
              </Link>
            </>
          ) : freeMeter.needsVerification ? (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/verify-email")}>
              Verify email for 5 free hours/month
            </Link>
          ) : (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/play-pass")}>
              {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
            </Link>
          )}
        </div>
        <p className="play-muted">Unlimited time on free games. Paid games are separate purchases.</p>
      </div>
    );
  }

  // 5. Free game with allowance remaining or active Glint Pass
  return (
    <div className="play-access-box">
      {roomFullNotice && (
        <p className="play-note" role="status">
          That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
        </p>
      )}
      <div className="play-access-primary">
        <button
          type="button"
          className="play-button play-button-accent play-button-large"
          disabled={busy || !game.build}
          onClick={() => onLaunch("game", hasJoinableRoom)}
        >
          <Play size={18} weight="fill" aria-hidden="true" />
          {!game.build ? "No build yet" : hasJoinableRoom ? "Join room" : "Play game"}
        </button>
        {!game.advanced && game.build && (
          <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch("game")}>
            Play on this page
          </button>
        )}
      </div>
      <p className="play-muted">
        {freeMeter?.pass ? (
          "Included with your Pass"
        ) : freeMeter ? (
          <>
            <span className="play-num">{durationLabel(freeMeter.free.remaining)}</span> of free play left this month
          </>
        ) : (
          "Free to play"
        )}
      </p>
    </div>
  );
}

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { account, toast } = useApp(), signIn = useSignIn();
  const mobileScreen = usePlayMobileScreen();
  const page = usePlayResource(() => playApi.game(slug, mobileScreen), [slug, account?.email, mobileScreen]);
  const genres = usePlayResource(() => playApi.genres(), []);
  const [buying, setBuying] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lightboxReturnRef = useRef<HTMLButtonElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const inviteCode = params.get("room");
  const roomFullNotice = params.get("roomFull") === "1";
  const isPreviewParam = params.get("preview") === "1";
  const studioParam = params.get("studio");
  const buildParam = params.get("build");

  const purchase = usePurchaseReturn(page.value?.viewer.owned, page.retry);

  const session = useGameSession(slug, {
    inviteCode,
    onBuy: () => {
      if (!isPreviewParam && page.value && page.value.game.price > 0 && !page.value.viewer.owned) {
        setBuying(true);
      }
    },
  });

  useEffect(() => {
    if (page.value) document.title = `${page.value.game.title} · Glint`;
  }, [page.value]);

  useEffect(() => {
    if (params.get("buy") !== "1" || !page.value || isPreviewParam) return;
    const next = new URLSearchParams(params);
    next.delete("buy");
    setParams(next, { replace: true });
    if (page.value.game.price > 0 && !page.value.viewer.owned) {
      if (account) setBuying(true);
      else signIn();
    }
  }, [params, setParams, page.value, account, signIn, isPreviewParam]);

  if (page.loading && !page.value) return <PlayLoader label="Checking access…" />;
  if (page.error || !page.value)
    return <PlayError message={page.error || "This game couldn't load."} retry={page.retry} />;

  const data = page.value, { game, creator, viewer } = data;
  const isPreview = isPreviewParam && viewer.manager;
  const studioBack = playPath(`/studio/games/${studioParam || game.id}`);
  const buildLabel = `build ${buildParam || game.revision}`;

  const openInPlayerTab = (mode: "game" | "demo", withRoom = false) => {
    if (session.launch) session.stop();
    const qs = new URLSearchParams({ mode });
    if (!game.advanced) qs.set("isolated", "0");
    if (withRoom && inviteCode) qs.set("room", inviteCode);
    if (isPreview) {
      qs.set("preview", "1");
      qs.set("studio", studioParam || game.id);
      qs.set("build", String(buildParam || game.revision));
    }
    const target = `${playPath(`/games/${game.slug}/play`)}?${qs.toString()}`;
    // Never pass "noopener" in window.open() features when checking the return value: per the HTML
    // spec that always returns null even when the new tab opened, which would also navigate this tab.
    const opened = window.open(target, "_blank");
    if (opened) {
      opened.opener = null;
    } else {
      window.location.assign(target);
    }
  };

  const wish = async () => {
    if (!account) return signIn();
    try {
      const result = await playApi.wishlist(game.slug, !viewer.wishlisted);
      page.set({ ...data, viewer: { ...viewer, wishlisted: result.active } });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your wishlist didn't save. Try again.");
    }
  };

  const shareGame = async () => {
    const shareUrl = `${window.location.origin}${playPath(`/games/${game.slug}`)}`;
    const outcome = await shareOrCopy(shareUrl, `${game.title} on Glint`);
    if (outcome === "copied") {
      setCopiedLink(true);
      toast("Game link copied.");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else if (outcome === "failed") {
      toast("Copy the address from your browser bar to share.");
    }
  };

  const paid = game.price > 0;
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;

  return (
    <div className="play-page play-game">
      {game.sample && <meta name="robots" content="noindex" />}
      {isPreview && <PreviewFrameBanner buildLabel={buildLabel} studioHref={studioBack} />}
      <header className="play-game-head">
        <div className="play-game-head-copy">
          {game.genres.length > 0 && (
            <p className="play-genres">
              {game.genres.map(value => (
                <Link key={value} className="play-chip" to={playPath(`/genres/${value}`)}>
                  {genreLabel(genres.value?.items, value)}
                </Link>
              ))}
            </p>
          )}
          <h1>{game.title}</h1>
          {(playingNow > 0 || waitingPlayers > 0 || openRooms > 0 || game.sale || game.mobileOptimized) && (
            <div className="play-side-badges">
              {game.mobileOptimized && (
                <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
              )}
              {waitingPlayers > 0 && <PresenceBadge waitingPlayers={waitingPlayers} />}
              {openRooms > 0 && <PresenceBadge openRooms={openRooms} />}
              {playingNow > 0 && <PresenceBadge playingNow={playingNow} />}
              <SaleBadge sale={game.sale} />
            </div>
          )}
        </div>
        <div className="play-creator">
          <Link to={playPath(`/creators/${creator.handle}`)} className="play-creator-link">
            <Avatar person={creator} size="small" />
            <span>{creator.name}</span>
          </Link>
          <FollowButton
            creatorId={creator.id}
            following={creator.viewerFollows}
            self={creator.self}
            onChange={on =>
              page.set({
                ...data,
                creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) },
              })
            }
          />
        </div>
      </header>

      <div className="play-game-layout">
        <div className="play-game-stage">
          <PlayerStage
            page={data}
            session={session}
            onBuy={!isPreview && paid && !viewer.owned ? () => setBuying(true) : undefined}
            onPlayWithoutRoom={() => {
              const next = new URLSearchParams(params);
              next.delete("room");
              next.delete("roomFull");
              setParams(next, { replace: true });
              void session.start("game");
            }}
          />

          {game.screenshots.length > 0 && (
            <div className="play-shots" aria-label="Screenshots">
              {game.screenshots.map((shot, idx) => (
                <button
                  key={shot.id}
                  type="button"
                  className="play-shot-button"
                  aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
                  onClick={event => {
                    lightboxReturnRef.current = event.currentTarget;
                    setLightboxIndex(idx);
                  }}
                >
                  <MediaImage
                    mediaId={shot.id}
                    media={shot}
                    alt={`${game.title} screenshot ${idx + 1}`}
                    className="play-shot"
                    sizes="(max-width: 700px) 80vw, 360px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="play-game-side" aria-label="Play this game">
          {purchase && <p className="play-note" role="status">{PURCHASE_MESSAGES[purchase]}</p>}

          <AccessActionBox
            data={data}
            isPreview={isPreview}
            inviteCode={inviteCode}
            roomFullNotice={roomFullNotice}
            purchasePending={purchase === "finishing" || purchase === "slow"}
            buying={buying}
            setBuying={setBuying}
            onLaunch={openInPlayerTab}
            onInlineLaunch={mode => void session.start(mode)}
            busy={session.busy}
          />

          <div className="play-actions">
            <button type="button" className="play-button" aria-pressed={viewer.wishlisted} onClick={wish}>
              <Heart size={16} weight={viewer.wishlisted ? "fill" : "regular"} aria-hidden="true" />
              {viewer.wishlisted ? "On your wishlist" : "Add to wishlist"}
            </button>
            <button type="button" className="play-button" onClick={() => void shareGame()}>
              {copiedLink ? <Check size={16} aria-hidden="true" /> : <ShareNetwork size={16} aria-hidden="true" />}
              {copiedLink ? "Copied" : "Share"}
            </button>
          </div>

          <ul className="play-facts">
            <li><span>Rating</span><Rating rating={game.rating} /></li>
            {playingNow > 0 && (
              <li><span>Playing now</span><span className="play-num">{playingNow.toLocaleString("en-US")}</span></li>
            )}
            {waitingPlayers > 0 && (
              <li><span>Looking for a match</span><span className="play-num">{waitingPlayers.toLocaleString("en-US")}</span></li>
            )}
            {openRooms > 0 && (
              <li><span>Open rooms</span><span className="play-num">{openRooms.toLocaleString("en-US")}</span></li>
            )}
            <li><span>Plays</span><span className="play-num">{data.plays.toLocaleString("en-US")}</span></li>
            <li>
              <span>Updated</span>
              <time dateTime={data.updatedAt}>
                {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </time>
            </li>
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
            {game.mobileOptimized && (
              <li>
                <span>Mobile</span>
                <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
              </li>
            )}
          </ul>

          {game.sale && !viewer.owned && (
            <p className="play-note">
              Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
            </p>
          )}
          <ContentRatingSummary value={game.contentRating} />
        </aside>

        <div className="play-game-body">
          <section className="play-section">
            <h2>About</h2>
            <p className="play-about">{game.description || "The creator hasn't written about this game yet."}</p>
          </section>

          <AiDisclosureSummary variant="play" value={game.aiDisclosure} />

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

          {!!game.documents?.length && (
            <section className="play-section play-documents" aria-labelledby="play-documents-heading">
              <h2 id="play-documents-heading">Documents</h2>
              <ul className="play-documents-list">
                {game.documents.map(item => (
                  <li key={item.id}>
                    <a href={playDocumentUrl(game.id, item.id)} rel="noopener">
                      {item.title}
                    </a>
                    <span className="play-muted play-num">PDF · {sizeLabel(item.size)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="play-section play-controls" aria-label="Controls">
            <h2>Controls</h2>
            <p>
              <GameController size={18} aria-hidden="true" />{" "}
              {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
              {game.mobileOnly ? " · Mobile Only" : game.mobileOptimized ? " · Optimized for Mobile" : " · Desktop Only"}
              {game.multiplayer ? " · Multiplayer" : ""}
              {game.advanced ? " · Opens full screen" : ""}
            </p>
            <p className="play-muted">
              {game.mobileOnly
                ? "Built for phones and tablets. Not playable on desktop."
                : game.mobileOptimized
                  ? "Playable on desktop browsers and optimized for mobile screens."
                  : "Built for desktop computers. Not playable on mobile."}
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
                    Use any USB or Bluetooth controller and remap buttons in-game or in{" "}
                    <Link to={playPath("/account#controller")}>Account controller settings</Link>.
                  </p>
                </div>
              );
            })()}
          </section>

          <GameLeaderboards slug={game.slug} boards={data.leaderboards || []} />
          <GameAchievements slug={game.slug} count={data.achievementCount || 0} />
          <Ratings page={data} onReviewed={page.retry} />

          <div className="play-game-plates">
            <CloudSavesCard slug={game.slug} />
            <XRayCard xray={data.xray} />
            <Proofline proofline={creator.proofline} />
          </div>
          <ReportBroken slug={game.slug} />
        </div>
      </div>

      {data.more.length > 0 && (
        <section className="play-row play-game-more" aria-label={`More from ${creator.name}`}>
          <SectionHead title={`More from ${creator.name}`} />
          <div className="play-grid">
            {data.more.map((other: PlayCard) => (
              <GameTile key={other.id} game={other} />
            ))}
          </div>
        </section>
      )}

      {lightboxIndex !== null && (
        <ScreenshotLightbox
          shots={game.screenshots}
          index={lightboxIndex}
          title={game.title}
          onSelect={setLightboxIndex}
          onClose={() => {
            setLightboxIndex(null);
            window.requestAnimationFrame(() => lightboxReturnRef.current?.focus());
          }}
        />
      )}
    </div>
  );
}

/**
 * Immersive full-screen player: host-owned toolbar with 2s auto-fade (pointer-events: none & inert when hidden),
 * persistent 44px touch theater bar outside the canvas on coarse pointers, Enter game keyboard focus button,
 * synced fullscreenchange toggle with focus restore, and persistent outer Studio preview frame.
 */
export function PlayFullScreen() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const mode = params.get("mode") === "demo" ? "demo" : "game";
  const inviteCode = params.get("room");
  const isPreview = params.get("preview") === "1";
  const studioId = params.get("studio");
  const buildNum = params.get("build");
  const back = playPath(`/games/${slug}${isPreview ? `?preview=1${studioId ? `&studio=${encodeURIComponent(studioId)}` : ""}` : ""}`);
  const studioBack = studioId ? playPath(`/studio/games/${studioId}`) : playPath("/studio");

  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const idleTimerRef = useRef<number>(0);

  const [copiedShare, setCopiedShare] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarFocused, setToolbarFocused] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [isCoarsePointer, setIsCoarsePointer] = useState<boolean>(() =>
    typeof window !== "undefined" ? Boolean(window.matchMedia?.("(pointer: coarse)").matches) : false,
  );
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
    saveConflicts,
    resolveSaveConflict,
    saveRetryState,
    retrySaveFlush,
    forceFinishWithoutSave,
    superseded,
  } = useGameSession(slug, {
    inviteCode,
    onBuy: isPreview ? undefined : () => window.location.assign(`${back}?buy=1`),
  });
  const [refillOpen, setRefillOpen] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [conflictBusy, setConflictBusy] = useState(false);
  const lastTitleRef = useRef<string>("");
  const lastPriceRef = useRef<number | undefined>(undefined);
  if (launch?.gameTitle) lastTitleRef.current = launch.gameTitle;
  if (typeof launch?.price === "number" && launch.price > 0) lastPriceRef.current = launch.price;
  const thresholdNotice = (() => {
    if (!launch || !meter) return null;
    if (meter.kind === "demo") {
      if (meter.remaining <= 60) return "Under 1 minute left in this demo · saving checkpoint soon";
      if (meter.remaining <= 180) return `${Math.ceil(meter.remaining / 60)} minutes left in this demo`;
    }
    if (meter.kind === "free") {
      if (meter.remaining <= 60) return "Under 1 minute of free play left · saving checkpoint soon";
      if (meter.remaining <= 1800) return `${Math.ceil(meter.remaining / 60)} minutes of free play left this month`;
    }
    return null;
  })();
  const toggleWishlistInPlayer = useCallback(async () => {
    try {
      const next = !wishlisted;
      await playApi.wishlist(slug, next);
      setWishlisted(next);
    } catch {
      // Guest or offline: ignore gracefully
    }
  }, [slug, wishlisted]);

  useEffect(() => {
    void start(mode);
  }, [start, mode]);

  useEffect(() => {
    const mq = window.matchMedia?.("(pointer: coarse)");
    if (!mq) return;
    const sync = () => setIsCoarsePointer(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      if (wasFullscreenRef.current && !active) {
        fullscreenBtnRef.current?.focus();
      }
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const canAutoHide = Boolean(
    launch && gameReady && !isCoarsePointer && !toolbarFocused && !controllerOpen && !roomInvite && !ended,
  );

  const scheduleHide = useCallback(() => {
    window.clearTimeout(idleTimerRef.current);
    setChromeVisible(true);
    if (!canAutoHide) return;
    // Page 11: theater chrome hides after 3 seconds of inactivity while keeping a 44px Menu target.
    idleTimerRef.current = window.setTimeout(() => {
      if (toolbarRef.current?.contains(document.activeElement)) return;
      setChromeVisible(false);
    }, 3000);
  }, [canAutoHide]);

  useEffect(() => {
    scheduleHide();
    return () => window.clearTimeout(idleTimerRef.current);
  }, [scheduleHide]);

  const chromeHidden = canAutoHide && !chromeVisible;

  useEffect(() => {
    const bar = toolbarRef.current as (HTMLElement & { inert?: boolean }) | null;
    if (bar && "inert" in bar) {
      bar.inert = chromeHidden;
    }
  }, [chromeHidden]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") scheduleHide();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scheduleHide]);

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
    const outcome = await shareOrCopy(
      url,
      activeCode ? `Join my game room (${activeCode}) on Glint` : "Play this game on Glint",
    );
    if (outcome === "copied") {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
    frame.current?.focus();
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void Promise.resolve(shellRef.current?.requestFullscreen?.())
        .catch(() => {})
        .finally(() => frame.current?.focus());
    }
  };

  return (
    <div
      ref={shellRef}
      className={`play-fullscreen${showMultiplayerRail && railOpen ? " has-room-rail" : ""}${isCoarsePointer ? " is-touch-theater" : ""}`}
      data-surface="play"
      data-theme="dark"
      data-density="comfortable"
      onPointerMove={scheduleHide}
      onPointerDown={scheduleHide}
    >
      {isPreview && (
        <PreviewFrameBanner
          buildLabel={buildNum ? `build ${buildNum}` : "draft build"}
          studioHref={studioBack}
        />
      )}
      <div className="play-fullscreen-body">
        <div className="play-fullscreen-stage">
          <header
            ref={toolbarRef}
            className={`play-player-bar${chromeHidden ? " is-chrome-hidden" : ""}`}
            aria-label="Player toolbar"
            aria-hidden={chromeHidden || undefined}
            onFocusCapture={() => {
              setToolbarFocused(true);
              setChromeVisible(true);
              window.clearTimeout(idleTimerRef.current);
            }}
            onBlurCapture={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setToolbarFocused(false);
              }
            }}
          >
            <div className="play-player-bar-left">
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
                <ArrowLeft size={17} aria-hidden="true" />
                <span>Return to game page</span>
              </a>
              {launch?.gameTitle && <span className="play-player-title">{launch.gameTitle}</span>}
              {meter?.kind === "demo" && (
                <>
                  <span className="play-timer play-num" aria-label="Demo time left">
                    Demo {clockLabel(meter.remaining)}
                  </span>
                  {!isPreview && (
                    <button
                      type="button"
                      className="play-button play-button-small play-button-accent"
                      onClick={() => window.location.assign(`${back}?buy=1`)}
                    >
                      {launch?.price && launch.price > 0 ? `Buy · ${dollars(launch.price)} once` : "Buy full game"}
                    </button>
                  )}
                </>
              )}
              {meter?.kind === "free" && (
                <span style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                  <span className="play-num play-muted" aria-label="Free time left">
                    {durationLabel(meter.remaining)} free
                  </span>
                  <button
                    type="button"
                    className="play-text-link"
                    style={{ fontSize: "0.75rem" }}
                    aria-expanded={refillOpen}
                    onClick={() => setRefillOpen(v => !v)}
                  >
                    When does this refill?
                  </button>
                  {refillOpen && (
                    <div
                      role="status"
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        marginTop: "0.4rem",
                        padding: "0.65rem 0.85rem",
                        background: "var(--play-surface, #121a2f)",
                        border: "1px solid var(--play-border, rgba(255,255,255,0.16))",
                        borderRadius: "6px",
                        width: "16rem",
                        zIndex: 20,
                        fontSize: "0.8rem",
                      }}
                    >
                      {meter.guest
                        ? "Guests get 15 minutes free. Sign in with a free verified account for 5 hours every month."
                        : `Refills ${new Date(meter.resetsAt).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} (1st of each month UTC).`}
                    </div>
                  )}
                </span>
              )}
              {thresholdNotice && (
                <span className="play-timer" role="status" aria-live="polite" style={{ fontSize: "0.78rem" }}>
                  {thresholdNotice}
                </span>
              )}
            </div>

            <div className="play-player-bar-right">
              {launch && (
                <>
                  <button
                    type="button"
                    className="play-button play-button-small"
                    onClick={() => frame.current?.focus()}
                  >
                    Enter game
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
                  <button
                    ref={fullscreenBtnRef}
                    type="button"
                    className="play-fullscreen-mute"
                    aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    aria-pressed={isFullscreen}
                    onClick={toggleFullscreen}
                  >
                    {isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
                  </button>
                </>
              )}
              {showMultiplayerRail && !railOpen && (
                <button
                  type="button"
                  className="play-fullscreen-rail-toggle"
                  aria-label="Open room chat and voice panel"
                  onClick={() => setRailOpen(true)}
                >
                  <ChatCircle size={17} aria-hidden="true" />
                  <span>{roomState ? `Room ${roomState.code}` : "Room Chat"}</span>
                  {unreadChat > 0 && <span className="play-fullscreen-unread play-num">{unreadChat > 9 ? "9+" : unreadChat}</span>}
                </button>
              )}
              {launch && (
                <span className="play-fullscreen-rating">
                  <RatingBadge rating={launch.contentRating?.rating} tags={launch.contentRating?.tags} size="small" />
                </span>
              )}
            </div>
          </header>

          {chromeHidden && (
            <button
              type="button"
              className="play-theater-menu-trigger"
              aria-label="Open player menu"
              onClick={() => {
                setChromeVisible(true);
                window.clearTimeout(idleTimerRef.current);
              }}
            >
              Menu
            </button>
          )}

          <div className="play-fullscreen-canvas">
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
                {superseded && (
                  <div className="play-invite-backdrop" role="dialog" aria-modal="true" aria-label="Session paused">
                    <div className="play-invite-modal">
                      <h3>Session active in another tab</h3>
                      <p className="play-muted">
                        This game was opened in another tab or device, so this tab was paused to prevent double-counting your time.
                      </p>
                      <div className="play-actions">
                        <button type="button" className="play-button play-button-accent" onClick={() => void start(mode)}>
                          Resume here
                        </button>
                        <a className="play-button" href={back}>Return to game page</a>
                      </div>
                    </div>
                  </div>
                )}
                {saveRetryState && (
                  <div className="play-invite-backdrop" role="dialog" aria-modal="true" aria-label="Save failed">
                    <div className="play-invite-modal">
                      <h3>Could not confirm cloud save</h3>
                      <p className="play-muted">{saveRetryState.error}</p>
                      <div className="play-actions">
                        <button type="button" className="play-button play-button-accent" onClick={() => void retrySaveFlush()}>
                          Retry save
                        </button>
                        <button type="button" className="play-button" onClick={forceFinishWithoutSave}>
                          Finish without saving
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {saveConflicts.length > 0 && (
                  <div className="play-invite-backdrop" role="dialog" aria-modal="true" aria-label="Choose cloud save">
                    <div className="play-invite-modal">
                      <h3>Choose which progress to keep</h3>
                      <p className="play-muted">
                        Slot <strong>{saveConflicts[0].slot}</strong> has different guest and account progress. Pick the checkpoint you want to keep.
                      </p>
                      <div className="play-actions">
                        <button
                          type="button"
                          className="play-button play-button-accent"
                          disabled={conflictBusy}
                          onClick={() => {
                            setConflictBusy(true);
                            void resolveSaveConflict(saveConflicts[0].slot, "guest").finally(() => setConflictBusy(false));
                          }}
                        >
                          Keep guest save ({new Date(saveConflicts[0].guestSave.updatedAt).toLocaleString()})
                        </button>
                        <button
                          type="button"
                          className="play-button"
                          disabled={conflictBusy}
                          onClick={() => {
                            setConflictBusy(true);
                            void resolveSaveConflict(saveConflicts[0].slot, "account").finally(() => setConflictBusy(false));
                          }}
                        >
                          Keep account save ({new Date(saveConflicts[0].accountSave.updatedAt).toLocaleString()})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : ended ? (
              <div className="play-fullscreen-message">
                <SessionEnded
                  end={ended}
                  gameTitle={lastTitleRef.current || undefined}
                  price={lastPriceRef.current}
                  wishlisted={wishlisted}
                  onToggleWishlist={playerIdentity?.isSignedIn ? () => void toggleWishlistInPlayer() : undefined}
                  onBuy={isPreview ? undefined : () => window.location.assign(`${back}?buy=1`)}
                  onSignIn={signIn}
                  onPlayWithoutRoom={() => window.location.assign(`${playPath(`/games/${slug}/play`)}?mode=${mode}`)}
                />
                <a className="play-button" href={back}>Return to game page</a>
              </div>
            ) : (
              <PlayLoader label="Opening the game…" />
            )}
          </div>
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
    </div>
  );
}
