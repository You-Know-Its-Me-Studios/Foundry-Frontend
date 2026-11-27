import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { ServiceError } from "../domain/models";
import { playPath } from "../domain/origins";
import { playApi, type PlayLaunch, type PlayMeterState } from "./api";

/** The game's frame: scripts and its own storage, pointer lock, and nothing that reaches Play. */
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock";
const allowFor = (advanced: boolean) => `fullscreen; gamepad; autoplay${advanced ? "; cross-origin-isolated" : ""}`;
/** Input counts as play for this long. */
const ACTIVE_MS = 60_000;
const BEAT_MS = 60_000;
export type SessionEnd = { reason: "free-hours" | "demo" | "error"; message: string };
const metered = (meter: PlayMeterState | null): meter is Extract<PlayMeterState, { remaining: number }> => !!meter && (meter.kind === "free" || meter.kind === "demo");
function ending(error: unknown): SessionEnd {
  const reason = error instanceof ServiceError ? error.fields.reason : undefined;
  const message = error instanceof Error ? error.message : "This game couldn't start. Try again.";
  return { reason: reason === "demo" || reason === "free-hours" ? reason : "error", message };
}

/**
 * One play session. It counts active seconds only while the tab is visible, the game has focus
 * and the game reported input in the last minute, and reports them at most once a minute. The
 * launch link is renewed before it lapses, only while time remains; when time runs out the game
 * is removed.
 */
export function useGameSession(slug: string) {
  const [launch, setLaunch] = useState<PlayLaunch | null>(null);
  const [meter, setMeter] = useState<PlayMeterState | null>(null);
  const [ended, setEnded] = useState<SessionEnd | null>(null);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useRef<PlayLaunch | null>(null), session = useRef(""), active = useRef(0), input = useRef(0), reporting = useRef(false);
  const finish = useCallback((end: SessionEnd | null) => {
    current.current = null;
    setLaunch(null);
    setEnded(end);
  }, []);
  const report = useCallback(async (opts?: { force?: boolean; keepalive?: boolean }) => {
    const running = current.current;
    if (!running || (reporting.current && !opts?.keepalive)) return;
    const seconds = Math.min(60, active.current);
    if (!seconds && !opts?.force) return;
    active.current -= seconds;
    reporting.current = true;
    try {
      const reply = await playApi.heartbeat(slug, running.mode, seconds, session.current, !!opts?.keepalive);
      if (current.current !== running) return;
      setMeter(
        metered(reply.meter)
          ? { ...reply.meter, remaining: Math.max(0, reply.meter.remaining - active.current) }
          : reply.meter,
      );
      if (metered(reply.meter) && reply.meter.remaining <= 0)
        finish({ reason: reply.meter.kind === "demo" ? "demo" : "free-hours", message: reply.meter.kind === "demo" ? "You've played this demo's 15 minutes." : "Your free hours for this month are used up." });
    } catch {
      // Kept for the next report.
      active.current += seconds;
    } finally {
      reporting.current = false;
    }
  }, [slug, finish]);
  const start = useCallback(
    async (mode: "game" | "demo") => {
      setBusy(true);
      setEnded(null);
      try {
        const next = await playApi.launch(slug, mode);
        session.current = crypto.randomUUID();
        active.current = 0;
        input.current = Date.now();
        current.current = next;
        setLaunch(next);
        setMeter(next.meter);
      } catch (error) {
        finish(ending(error));
      } finally {
        setBusy(false);
      }
    },
    [slug, finish],
  );
  const stop = useCallback(() => {
    void report({ keepalive: true });
    finish(null);
  }, [report, finish]);

  useEffect(() => {
    if (!launch) return;
    let renewal = 0, renewFailures = 0;
    const renew = async () => {
      try {
        const next = await playApi.launch(slug, launch.mode);
        if (current.current !== launch) return;
        frame.current?.contentWindow?.postMessage({ type: "foundry-play:renew", url: next.renewUrl }, launch.gamesOrigin);
        setMeter(
          metered(next.meter)
            ? { ...next.meter, remaining: Math.max(0, next.meter.remaining - active.current) }
            : next.meter,
        );
        renewal = window.setTimeout(renew, Math.max(15_000, Date.parse(next.expiresAt) - Date.now() - 90_000));
      } catch (error) {
        await report();
        finish(ending(error));
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== launch.gamesOrigin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "foundry-play:activity") input.current = Date.now();
      if (event.data?.type === "foundry-play:renewed") {
        if (event.data.ok) {
          renewFailures = 0;
        } else if (renewFailures < 1) {
          renewFailures++;
          window.clearTimeout(renewal);
          renewal = window.setTimeout(renew, 5_000);
        } else {
          void report({ keepalive: true });
          finish({ reason: "error", message: "Your game session couldn't be renewed. Press Play to continue." });
        }
      }
    };
    window.addEventListener("message", onMessage);
    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible" || document.activeElement !== frame.current || Date.now() - input.current > ACTIVE_MS) return;
      active.current++;
      setMeter(value => (metered(value) ? { ...value, remaining: Math.max(0, value.remaining - 1) } : value));
    }, 1000);
    const beat = window.setInterval(() => void report(), BEAT_MS);
    const leave = () => {
      if (document.visibilityState === "hidden") void report({ keepalive: true });
    };
    document.addEventListener("visibilitychange", leave);
    renewal = window.setTimeout(renew, Math.max(15_000, Date.parse(launch.expiresAt) - Date.now() - 90_000));
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", leave);
      window.clearInterval(tick);
      window.clearInterval(beat);
      window.clearTimeout(renewal);
    };
  }, [launch, slug, report, finish]);
  // Local time ran out: confirm with the server at once.
  useEffect(() => {
    if (launch && metered(meter) && meter.remaining <= 0) void report({ force: true });
  }, [launch, meter, report]);
  useEffect(() => () => void report({ keepalive: true }), [report]);
  return { launch, meter, ended, busy, frame, start, stop };
}

export function GameFrame({ launch, title, frame }: { launch: PlayLaunch; title: string; frame: RefObject<HTMLIFrameElement | null> }) {
  return (
    <iframe
      ref={frame}
      className="play-frame"
      src={launch.url}
      title={title}
      sandbox={SANDBOX}
      allow={allowFor(launch.advanced)}
      allowFullScreen
      referrerPolicy="no-referrer"
      onLoad={() => frame.current?.focus()}
    />
  );
}

/** What a player sees when their time runs out, or the game can't start. */
export function SessionEnded({ end, onBuy }: { end: SessionEnd; onBuy?: () => void }) {
  if (end.reason === "error") return <p className="play-stage-error" role="alert">{end.message}</p>;
  return (
    <div className="play-out" role="status">
      <p>{end.message}</p>
      {end.reason === "free-hours" ? (
        <>
          <Link className="play-button play-button-accent play-button-large" to={playPath("/play-pass")}>Get Play Pass for unlimited play</Link>
          <p className="play-muted">Free hours reset on the 1st of each month.</p>
        </>
      ) : (
        onBuy && <button type="button" className="play-button play-button-accent play-button-large" onClick={onBuy}>Buy the full game</button>
      )}
    </div>
  );
}
