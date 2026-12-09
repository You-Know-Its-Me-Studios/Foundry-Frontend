import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LockSimple } from "@/components/icons";
import { clockLabel, dollars, durationLabel } from "../api";
import { AchievementToast, GameFrame, InviteDialog, StageLoader, type useGameSession } from "../player";
import { ControllerModal } from "../ControllerRemapper";

export async function shareOrCopy(url: string, title: string): Promise<"shared" | "copied" | "failed"> {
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
export function PreviewFrameBanner({ buildLabel, studioHref }: { buildLabel: string; studioHref: string }) {
  return (
    <div className="glint-preview-banner" role="status">
      <div className="glint-preview-banner-info">
        <span className="glint-neutral-pill">
          <LockSimple size={14} aria-hidden="true" />
          Private preview · {buildLabel}
        </span>
        <span className="glint-muted">Purchases disabled in preview</span>
      </div>
      <Link className="glint-button glint-button-small" to={studioHref}>
        <ArrowLeft size={15} aria-hidden="true" />
        Return to Glint Studio
      </Link>
    </div>
  );
}

/** Shared meter timer, low-time threshold notice, and free-time refill popover.
 * Pass `hideFreeMeter` inside inline game stages so the single top-bar meter in FamilyBar stays authoritative. */
export function MeterStatusControl({
  session,
  onBuy,
  hideFreeMeter = false,
}: {
  session: ReturnType<typeof useGameSession>;
  onBuy?: () => void;
  hideFreeMeter?: boolean;
}) {
  const [refillOpen, setRefillOpen] = useState(false);
  const { launch, meter } = session;
  if (!launch || !meter) return null;

  const thresholdNotice = (() => {
    if (meter.kind === "demo") {
      if (meter.remaining <= 60) return "Under 1 minute left in this demo · saving checkpoint soon";
      if (meter.remaining <= 180) return `${Math.ceil(meter.remaining / 60)} minutes left in this demo`;
    }
    if (meter.kind === "free") {
      if (meter.remaining <= 60) return "Under 1 minute of free play left · saving checkpoint soon";
      if (!hideFreeMeter && meter.remaining <= 1800) return `${Math.ceil(meter.remaining / 60)} minutes of free play left this month`;
    }
    return null;
  })();

  return (
    <>
      {meter.kind === "demo" && (
        <>
          <span className="glint-timer glint-num" aria-label="Demo time left">
            Demo {clockLabel(meter.remaining)}
          </span>
          {onBuy && (
            <button type="button" className="glint-button glint-button-small glint-button-accent" onClick={onBuy}>
              {launch.price && launch.price > 0 ? `Buy · ${dollars(launch.price)} once` : "Buy full game"}
            </button>
          )}
        </>
      )}
      {meter.kind === "free" && !hideFreeMeter && (
        <span className="glint-refill-wrap">
          <span className="glint-num glint-muted" aria-label="Free time left">
            {durationLabel(meter.remaining)} free
          </span>
          <button
            type="button"
            className="glint-link-button glint-refill-trigger"
            aria-expanded={refillOpen}
            onClick={() => setRefillOpen(v => !v)}
          >
            Refill info
          </button>
          {refillOpen && (
            <div className="glint-refill-popover" role="status">
              {meter.guest
                ? "Guests get 15 minutes free per month. Sign in with a free verified account for 5 hours every month."
                : `Refills ${new Date(meter.resetsAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} at 00:00 UTC.`}
            </div>
          )}
        </span>
      )}
      {thresholdNotice && (
        <span className="glint-timer glint-threshold-notice" role="status" aria-live="polite">
          {thresholdNotice}
        </span>
      )}
    </>
  );
}

/**
 * Single authoritative game canvas + session overlay stack shared by both inline PlayerStage
 * and GlintFullScreen so neither playback mode ever silently drops save recovery, conflict
 * resolution, session-superseded handling, controller remapping, or invites.
 */
export function GameSessionViewport({
  slug,
  title,
  session,
  signedIn,
  onResume,
  onLeave,
  leaveLabel,
  leaveHref,
}: {
  slug: string;
  title: string;
  session: ReturnType<typeof useGameSession>;
  signedIn: boolean;
  onResume: () => void;
  onLeave?: () => void;
  leaveLabel: string;
  leaveHref?: string;
}) {
  const [conflictBusy, setConflictBusy] = useState(false);
  const { launch } = session;
  if (!launch) return null;

  return (
    <>
      <GameFrame launch={launch} title={title} frame={session.frame} onLoad={session.onFrameLoad} />
      <StageLoader progress={session.loadingProgress} visible={!session.gameReady} />
      <AchievementToast achievement={session.achievementToast} />
      <InviteDialog invite={session.roomInvite} onClose={session.dismissInvite} />
      <ControllerModal
        open={session.controllerOpen}
        slug={slug}
        gameTitle={title}
        actions={session.gamepadActions}
        settings={session.controllerSettings}
        saving={session.controllerSaving}
        signedIn={signedIn}
        onChange={session.updateControllerSettings}
        onClose={session.closeController}
      />
      {session.superseded && (
        <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-label="Session paused">
          <div className="glint-invite-modal">
            <h3>Session active in another tab</h3>
            <p className="glint-muted">
              This game is open in another tab or on another device. We paused it here so your time isn&apos;t counted twice.
            </p>
            <div className="glint-actions">
              <button type="button" className="glint-button glint-button-accent" onClick={onResume}>
                Resume here
              </button>
              {leaveHref ? (
                <a className="glint-button" href={leaveHref}>
                  {leaveLabel}
                </a>
              ) : onLeave ? (
                <button type="button" className="glint-button" onClick={onLeave}>
                  {leaveLabel}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
      {session.saveRetryState && (
        <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-label="Save failed">
          <div className="glint-invite-modal">
            <h3>Could not confirm cloud save</h3>
            <p className="glint-muted">{session.saveRetryState.error}</p>
            <div className="glint-actions">
              <button type="button" className="glint-button glint-button-accent" onClick={() => void session.retrySaveFlush()}>
                Retry save
              </button>
              <button type="button" className="glint-button" onClick={session.forceFinishWithoutSave}>
                Finish without saving
              </button>
            </div>
          </div>
        </div>
      )}
      {session.saveConflicts.length > 0 && (
        <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-label="Choose cloud save">
          <div className="glint-invite-modal">
            <h3>Choose which progress to keep</h3>
            <p className="glint-muted">
              Slot <strong>{session.saveConflicts[0].slot}</strong> has different guest and account progress. Pick the checkpoint
              you want to keep.
            </p>
            <div className="glint-actions">
              <button
                type="button"
                className="glint-button glint-button-accent"
                disabled={conflictBusy}
                onClick={() => {
                  setConflictBusy(true);
                  void session.resolveSaveConflict(session.saveConflicts[0].slot, "guest").finally(() => setConflictBusy(false));
                }}
              >
                Keep guest save ({new Date(session.saveConflicts[0].guestSave.updatedAt).toLocaleString()})
              </button>
              <button
                type="button"
                className="glint-button"
                disabled={conflictBusy}
                onClick={() => {
                  setConflictBusy(true);
                  void session.resolveSaveConflict(session.saveConflicts[0].slot, "account").finally(() => setConflictBusy(false));
                }}
              >
                Keep account save ({new Date(session.saveConflicts[0].accountSave.updatedAt).toLocaleString()})
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
