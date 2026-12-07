import { useEffect, useRef, useState, type FormEvent } from "react";
import { CaretLeft, CaretRight, Flag, Trash, X } from "@/components/icons";
import { useApp } from "../../app/state";
import { MediaImage } from "../../components/ui/media";
import type { MediaAttachment } from "../../domain/models";
import {
  glintApi,
  glintSdkApi,
  sizeLabel,
  type GlintGamePage as GamePageData,
  type GlintLeaderboardEntry,
  type GlintPublicAchievement,
  type GlintPublicLeaderboardDef,
  type GlintSaveMeta,
} from "../api";
import { useGlintResource } from "../GlintPages";
import { AchievementsView, LeaderboardsView, RatingsView } from "../public-view";
import { useSignIn } from "../sign-in";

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
      className="glint-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} screenshot ${index + 1} of ${shots.length}`}
      onClick={onClose}
    >
      <div className="glint-lightbox" ref={dialogRef} onClick={event => event.stopPropagation()}>
        <div className="glint-lightbox-head">
          <span className="glint-muted glint-num">
            Screenshot {index + 1} of {shots.length}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            className="glint-icon-button"
            aria-label="Close screenshot viewer"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="glint-lightbox-body">
          {shots.length > 1 && (
            <button
              type="button"
              className="glint-icon-button glint-lightbox-nav"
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
            className="glint-lightbox-img"
            sizes="95vw"
            priority
          />
          {shots.length > 1 && (
            <button
              type="button"
              className="glint-icon-button glint-lightbox-nav"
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

/** Public leaderboards for the game: the selected board and timeframe, and the viewer's best. */
export function GameLeaderboards({ slug, boards }: { slug: string; boards: GlintPublicLeaderboardDef[] }) {
  const [boardKey, setBoardKey] = useState(boards[0]?.key || "");
  const [scope, setScope] = useState<"all" | "weekly" | "daily">("all");
  const activeKey = boards.some(b => b.key === boardKey) ? boardKey : boards[0]?.key || "";
  const data = useGlintResource(
    async () => {
      if (!activeKey) return { entries: [] as GlintLeaderboardEntry[], me: null as GlintLeaderboardEntry | null };
      const [top, me] = await Promise.all([
        glintSdkApi.topScores(slug, activeKey, scope, 25),
        glintSdkApi.myRank(slug, activeKey, scope).catch(() => ({ entry: null })),
      ]);
      return { entries: top.entries || [], me: me.entry || null };
    },
    [slug, activeKey, scope],
  );
  return (
    <LeaderboardsView
      boards={boards}
      activeKey={activeKey}
      scope={scope}
      loading={data.loading && !data.value}
      entries={data.value?.entries || []}
      me={data.value?.me || null}
      onScope={setScope}
      onBoard={setBoardKey}
    />
  );
}

/** The game's public achievements, with the viewer's progress. */
export function GameAchievements({ slug, count }: { slug: string; count: number }) {
  const { account } = useApp();
  const data = useGlintResource(
    () => (count > 0 ? glintApi.achievements(slug) : Promise.resolve({ total: 0, unlockedCount: 0, items: [] as GlintPublicAchievement[] })),
    [slug, count, account?.email],
  );
  return <AchievementsView count={count} loading={data.loading && !data.value} value={data.value} />;
}

/** Player cloud save slots for this game with safe two-step reset and 1-click JSON export/import. */
export function CloudSavesCard({ slug }: { slug: string }) {
  const { account, toast } = useApp();
  const saves = useGlintResource(() => glintSdkApi.listSaves(slug).catch(() => ({ slots: [] as GlintSaveMeta[] })), [slug, account?.email]);
  const [confirmSlot, setConfirmSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slots = saves.value?.slots || [];

  const exportFile = async () => {
    setBusy(true);
    try {
      const bundle = await glintSdkApi.exportSaves(slug);
      if (!bundle.slots.length) {
        toast("No saved slots found to export yet.");
        return;
      }
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}-glint-saves.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`Exported ${bundle.slots.length} save slot${bundle.slots.length === 1 ? "" : "s"}.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Save export failed.");
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { slots?: { slot: string; data: unknown; label?: string; summary?: string }[] };
      if (!Array.isArray(parsed?.slots) || parsed.slots.length === 0) {
        throw new Error("Invalid save file format.");
      }
      const result = await glintSdkApi.importSaves(slug, { slots: parsed.slots });
      toast(`Imported ${result.imported} save slot${result.imported === 1 ? "" : "s"}.`);
      saves.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Save import failed.");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const remove = async (slot: string) => {
    setBusy(true);
    try {
      await glintSdkApi.deleteSave(slug, slot);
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
    <section className="glint-card" aria-label="Cloud saves">
      <h2>Saves &amp; Local Backup</h2>
      {slots.length > 0 && (
        <ul className="glint-sdk-list">
          {slots.map(slot => (
            <li key={slot.slot} className="glint-sdk-row">
              <div>
                <strong>{slot.slot}</strong>
                <p className="glint-muted glint-num">
                  {sizeLabel(slot.bytes)} · {new Date(slot.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </p>
              </div>
              {confirmSlot === slot.slot ? (
                <div className="glint-actions">
                  <button type="button" className="glint-link-button glint-danger-link" disabled={busy} onClick={() => void remove(slot.slot)}>
                    Confirm reset
                  </button>
                  <button type="button" className="glint-link-button" disabled={busy} onClick={() => setConfirmSlot(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" className="glint-link-button" disabled={busy} onClick={() => setConfirmSlot(slot.slot)}>
                  <Trash size={14} aria-hidden="true" /> Reset
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="glint-actions">
        {slots.length > 0 && (
          <button type="button" className="glint-button glint-button-small" disabled={busy} onClick={() => void exportFile()}>
            Export Save (.json)
          </button>
        )}
        <button
          type="button"
          className="glint-button glint-button-small"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          Import Save (.json)
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: "none" }}
          onChange={e => void importFile(e.target.files?.[0])}
        />
      </div>
      <p className="glint-muted">Saves sync automatically when signed in, and pre-update backups are kept automatically across game updates.</p>
    </section>
  );
}

export function Ratings({ page, onReviewed }: { page: GamePageData; onReviewed: () => void }) {
  const { toast } = useApp();
  const reviews = useGlintResource(() => glintApi.reviews(page.game.slug), [page.game.slug]);
  const [rating, setRating] = useState(page.viewer.review?.rating || 0);
  const [text, setText] = useState(page.viewer.review?.text || "");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return toast("Choose a rating from one to five stars.");
    setBusy(true);
    try {
      await glintApi.review(page.game.slug, rating, text);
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
    <RatingsView
      loading={reviews.loading && !reviews.value}
      items={reviews.value?.items}
      form={
        page.viewer.canRate && (
          <form className="glint-card glint-rate" onSubmit={submit}>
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
            <label className="glint-field">
              <span>What did you think?</span>
              <textarea value={text} onChange={event => setText(event.target.value)} minLength={10} maxLength={5000} rows={3} required />
            </label>
            <button type="submit" className="glint-button" disabled={busy}>
              Save rating
            </button>
          </form>
        )
      }
    />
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
      await glintApi.report(slug, details, reason);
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
      <button type="button" className="glint-link-button" onClick={() => (account ? setOpen(true) : signIn())}>
        <Flag size={16} aria-hidden="true" /> Report a problem
      </button>
    );
  }
  return (
    <form className="glint-card" onSubmit={submit}>
      <label className="glint-field">
        <span>What's the problem?</span>
        <select value={reason} onChange={event => setReason(event.target.value as "broken" | "rating")}>
          <option value="broken">The game is broken</option>
          <option value="rating">Wrong rating</option>
        </select>
      </label>
      <label className="glint-field">
        <span>What went wrong?</span>
        <textarea value={details} onChange={event => setDetails(event.target.value)} minLength={10} maxLength={2000} rows={3} required />
      </label>
      <div className="glint-actions">
        <button type="submit" className="glint-button" disabled={busy}>
          Send report
        </button>
        <button type="button" className="glint-button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
