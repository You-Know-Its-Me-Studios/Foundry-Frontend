import { useEffect, useRef, useState, type FormEvent } from "react";
import { CaretLeft, CaretRight, Flag, LockSimple, Trash, Trophy, X } from "@/components/icons";
import { useApp } from "../../app/state";
import { MediaImage } from "../../components/ui/media";
import type { MediaAttachment } from "../../domain/models";
import { PlayLoader } from "../brand";
import {
  playApi,
  playSdkApi,
  sizeLabel,
  type PlayGamePage as GamePageData,
  type PlayLeaderboardEntry,
  type PlayPublicAchievement,
  type PlayPublicLeaderboardDef,
  type PlayReview,
  type PlaySaveMeta,
  type PlayXRay,
} from "../api";
import { usePlayResource } from "../PlayPages";
import { useSignIn } from "../PlayApp";

/** Keyboard-accessible full-resolution screenshot lightbox with focus trap and focus restore. */
export function ScreenshotLightbox({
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
          dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
        );
        if (!focusable.length) return;
        const first = focusable[0],
          last = focusable[focusable.length - 1];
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
export function GameLeaderboards({ slug, boards }: { slug: string; boards: PlayPublicLeaderboardDef[] }) {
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
          {([
            ["all", "All-time"],
            ["weekly", "Weekly"],
            ["daily", "Daily"],
          ] as const).map(([value, label]) => (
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
                    <td>
                      <strong>{entry.displayName}</strong>
                    </td>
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
export function GameAchievements({ slug, count }: { slug: string; count: number }) {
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
        <span className="play-muted play-num">
          {unlockedCount} / {total} unlocked
        </span>
      </div>
      {total > 0 && (
        <div
          className="play-meter-bar"
          role="progressbar"
          aria-label="Achievements unlocked"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={unlockedCount}
        >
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
export function CloudSavesCard({ slug }: { slug: string }) {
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

export function XRayCard({ xray }: { xray: PlayXRay | null }) {
  return (
    <section className="play-card" aria-label="Package X-Ray">
      <h2>Package X-Ray</h2>
      {xray ? (
        <ul className="play-facts">
          <li>
            <span>Files</span>
            <span className="play-num">{xray.totalFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Readable source</span>
            <span className="play-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Binary files</span>
            <span className="play-num">{xray.binaryFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Obfuscation</span>
            <span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span>
          </li>
          <li>
            <span>External hosts</span>
            <span className="play-num">{xray.outboundHostCount}</span>
          </li>
        </ul>
      ) : (
        <p className="play-muted">No X-Ray summary yet.</p>
      )}
      <p className="play-muted">Every build passes Foundry's file inspection before it can be played.</p>
    </section>
  );
}

export function Ratings({ page, onReviewed }: { page: GamePageData; onReviewed: () => void }) {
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
          <button type="submit" className="play-button" disabled={busy}>
            Save rating
          </button>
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

export function ReportBroken({ slug }: { slug: string }) {
  const { account, toast } = useApp(),
    signIn = useSignIn();
  const [open, setOpen] = useState(false),
    [details, setDetails] = useState(""),
    [busy, setBusy] = useState(false);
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
        <button type="submit" className="play-button" disabled={busy}>
          Send report
        </button>
        <button type="button" className="play-button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
