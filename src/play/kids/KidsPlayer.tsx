import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, LockSimple, Sparkle, Sun } from "@/components/icons";
import { playPath } from "../../domain/origins";
import { GameFrame, MuteIcon } from "../player";
import { createPlaySdkHost, type PlaySdkHostController } from "../sdk-host";
import {
  kidsApi,
  type FieldComicPanel,
  type KidGameLaunch,
  type WindDownState,
} from "./api";
import { KidAvatarBadge } from "./KidsIcons";
import "./kids.css";

function phaseLabel(phase: WindDownState["phase"], remainingSeconds: number) {
  const mins = Math.max(0, Math.ceil(remainingSeconds / 60));
  if (phase === "tuck_in") return "Bedtime Tuck-In";
  if (phase === "twilight") return `Twilight · ${mins}m left`;
  if (phase === "golden_hour") return `Golden Hour · ${mins}m left`;
  return `${mins}m play time left`;
}

/**
 * Dedicated zero-upsell Kid Game Player with host-enforced Kid Guardrails,
 * sensor-gated iframe allow permissions, Diegetic Sunset Wind-Down, and 3-Panel Field Comic Tuck-In replay.
 */
export function KidsPlayer() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const hostRef = useRef<PlaySdkHostController | null>(null);
  const sessionIdRef = useRef(crypto.randomUUID());
  const activeSecondsRef = useRef(0);
  const lastActivityRef = useRef(Date.now());

  const [launch, setLaunch] = useState<KidGameLaunch | null>(null);
  const [windDown, setWindDown] = useState<WindDownState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pausedByParent, setPausedByParent] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const [frameKey, setFrameKey] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [tuckInReplay, setTuckInReplay] = useState<FieldComicPanel[] | null>(null);
  const [panelsCaptured, setPanelsCaptured] = useState(0);

  const openTuckInComic = useCallback(async () => {
    try {
      const comic = await kidsApi.sessionComic(sessionIdRef.current);
      setTuckInReplay(comic.panels);
    } catch {
      setTuckInReplay([]);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setLaunch(null);
    setReady(false);
    setTuckInReplay(null);
    sessionIdRef.current = crypto.randomUUID();
    void kidsApi
      .launchGame(slug)
      .then(data => {
        if (cancelled) return;
        setLaunch(data);
        setWindDown(data.windDown);
        if (data.windDown.phase === "tuck_in") {
          void openTuckInComic();
        }
      })
      .catch(err => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Could not start this adventure.";
        if (/paused/i.test(message)) setPausedByParent(true);
        else setError(message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, openTuckInComic]);

  useEffect(() => {
    if (!launch || tuckInReplay !== null) return;
    const sdkHost = createPlaySdkHost({
      slug: launch.slug,
      mode: "game",
      gamesOrigin: launch.gamesOrigin,
      initialMeter: { kind: "owned" },
      initialMuted: mutedRef.current,
      inviteCode: null,
      kidContext: {
        sessionId: sessionIdRef.current,
        profile: launch.kidProfile,
        initialWindDown: launch.windDown,
      },
      getFrame: () => frameRef.current,
      callbacks: {
        onLoadingProgress: p => setLoadingProgress(p),
        onReady: () => {
          setLoadingProgress(1);
          setReady(true);
        },
        onAchievementUnlock: () => {},
        onDemoTriggerEnd: () => {},
        onOpenPurchase: async () => false,
        onOpenInvite: () => {},
        onActivity: () => {
          lastActivityRef.current = Date.now();
        },
        onFieldPanelPublished: () => setPanelsCaptured(c => c + 1),
        onWindDownTuckIn: () => {
          void openTuckInComic();
        },
      },
    });
    hostRef.current = sdkHost;

    const onMessage = (event: MessageEvent) => {
      sdkHost.handleWindowMessage(event);
      if (event.origin === launch.gamesOrigin && event.source === frameRef.current?.contentWindow) {
        if (event.data?.type === "foundry-play:activity") lastActivityRef.current = Date.now();
      }
    };
    window.addEventListener("message", onMessage);

    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityRef.current <= 60_000) {
        activeSecondsRef.current += 1;
      }
      setWindDown(prev => {
        if (!prev) return prev;
        const remainingSeconds = Math.max(0, prev.remainingSeconds - 1);
        const phase: WindDownState["phase"] =
          remainingSeconds <= 0
            ? "tuck_in"
            : prev.bedtimeWindDownEnabled && remainingSeconds <= 60
              ? "twilight"
              : prev.bedtimeWindDownEnabled && remainingSeconds <= 180
                ? "golden_hour"
                : "active";
        const next = { ...prev, remainingSeconds, phase };
        sdkHost.updateWindDown(next);
        return next;
      });
    }, 1000);

    const beat = window.setInterval(() => {
      const secs = Math.min(60, activeSecondsRef.current);
      if (!secs) return;
      activeSecondsRef.current -= secs;
      void kidsApi
        .heartbeat(launch.slug, {
          sessionId: sessionIdRef.current,
          seconds: secs,
          activeAgencySeconds: secs,
        })
        .then(res => {
          setWindDown(res.windDown);
          sdkHost.updateWindDown(res.windDown);
          // Immediately revoke open mic/camera/motion MediaStreams if parent turned a sensor OFF mid-session (M4).
          if (res.allowedSensors) {
            const nextSensors = res.allowedSensors;
            setLaunch(prev => {
              if (!prev) return prev;
              const cur = prev.kidProfile.allowedSensors;
              const revoked =
                (cur.localMicDSP && !nextSensors.localMicDSP) ||
                (cur.localVision && !nextSensors.localVision) ||
                (cur.motionSensors && !nextSensors.motionSensors);
              if (revoked) {
                setFrameKey(k => k + 1);
                return { ...prev, kidProfile: { ...prev.kidProfile, allowedSensors: nextSensors } };
              }
              return prev;
            });
          }
        })
        .catch(err => {
          if (err instanceof Error && /paused/i.test(err.message)) {
            sdkHost.setPaused(true, "host_overlay");
            setPausedByParent(true);
          }
        });
    }, 30_000);

    return () => {
      sdkHost.destroy();
      hostRef.current = null;
      window.removeEventListener("message", onMessage);
      window.clearInterval(tick);
      window.clearInterval(beat);
      const leftover = Math.min(60, activeSecondsRef.current);
      if (leftover > 0) {
        activeSecondsRef.current = 0;
        void kidsApi
          .heartbeat(launch.slug, { sessionId: sessionIdRef.current, seconds: leftover, activeAgencySeconds: leftover }, true)
          .catch(() => {});
      }
    };
  }, [launch, tuckInReplay, openTuckInComic]);

  const toggleMute = () => {
    setMuted(prev => {
      const next = !prev;
      mutedRef.current = next;
      hostRef.current?.setMuted(next);
      return next;
    });
  };

  const handleBackToShelf = async () => {
    if (panelsCaptured > 0 && tuckInReplay === null) {
      await openTuckInComic();
      return;
    }
    navigate(playPath("/kids"));
  };

  if (pausedByParent) {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="light" data-phase="tuck_in">
        <div className="kids-container">
          <div className="kids-hero" style={{ textAlign: "center" }}>
            <Sparkle size={42} color="#facc15" />
            <h1>Time for a Cozy Pause</h1>
            <p className="kids-muted">A parent paused playtime for now. Your world is safely saved.</p>
            <div className="kids-row" style={{ justifyContent: "center", marginTop: 18 }}>
              <button type="button" className="kids-btn kids-btn-primary" onClick={() => navigate(playPath("/kids"))}>
                Back to Kids Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tuckInReplay !== null) {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="light" data-phase="tuck_in">
        <div className="kids-container">
          <div className="kids-hero">
            <p className="kids-eyebrow">Bedtime Sunset Complete</p>
            <h1>See You Tomorrow, {launch?.kidProfile.nickname || "Explorer"}!</h1>
            <p className="kids-muted">
              Everything you built is tucked in safely. Here is your Explorer&apos;s Field Comic from today&apos;s adventure:
            </p>
            {tuckInReplay.length > 0 ? (
              <div className="kids-comic-strip" style={{ marginTop: 18 }}>
                {tuckInReplay.map(panel => (
                  <div className="kids-comic-panel" key={panel.panelIndex}>
                    <img src={panel.imageDataUrl} alt={panel.caption} />
                    <div className="kids-comic-caption">{panel.caption}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="kids-card-soft" style={{ marginTop: 16 }}>
                Your adventure is safely saved in the cloud for next time.
              </div>
            )}
            <div className="kids-row" style={{ marginTop: 22 }}>
              <button type="button" className="kids-btn kids-btn-primary" onClick={() => navigate(playPath("/kids"))}>
                <ArrowLeft size={16} /> Back to My Games
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="light">
        <div className="kids-container">
          <div className="kids-card">
            <h2>Adventure Unavailable</h2>
            <p className="kids-alert">{error}</p>
            <div className="kids-row" style={{ marginTop: 14 }}>
              <button type="button" className="kids-btn kids-btn-primary" onClick={() => navigate(playPath("/kids"))}>
                <ArrowLeft size={16} /> Back to Kids Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const phase = windDown?.phase || "active";
  return (
    <div className="kids-shell kids-player-wrap" data-surface="kids" data-theme="light" data-phase={phase}>
      <div className="kids-player-bar">
        <div className="kids-row">
          <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleBackToShelf()}>
            <ArrowLeft size={16} /> Games
          </button>
          {launch && (
            <>
              <KidAvatarBadge avatarId={launch.kidProfile.avatarId} size={34} />
              <strong>{launch.gameTitle}</strong>
            </>
          )}
        </div>
        <div className="kids-row">
          {windDown && (
            <span className={`kids-pill ${phase === "golden_hour" || phase === "twilight" ? "kids-pill-warm" : ""}`}>
              <Sun size={14} /> {phaseLabel(windDown.phase, windDown.remainingSeconds)}
            </span>
          )}
          <button
            type="button"
            className="kids-btn kids-btn-sm"
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            onClick={toggleMute}
          >
            <MuteIcon muted={muted} size={16} />
          </button>
          <button
            type="button"
            className="kids-btn kids-btn-sm"
            aria-label="Parent controls"
            onClick={() => navigate(playPath("/kids/parent"))}
          >
            <LockSimple size={14} /> Parents
          </button>
        </div>
      </div>
      <div className="kids-player-stage">
        {launch ? (
          <>
            <GameFrame
              key={frameKey}
              launch={{ url: launch.url, advanced: launch.advanced }}
              title={launch.gameTitle}
              frame={frameRef}
              allowedSensors={launch.kidProfile.allowedSensors}
              onLoad={() => {
                window.setTimeout(() => {
                  if (!hostRef.current?.hasConnectedSdk()) setReady(true);
                }, 400);
              }}
            />
            {!ready && (
              <div className="kids-modal-backdrop" style={{ position: "absolute" }} role="status" aria-live="polite">
                <div className="kids-card" style={{ textAlign: "center", minWidth: 240 }}>
                  <strong>Loading adventure... {Math.max(10, Math.round(loadingProgress * 100))}%</strong>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="kids-modal-backdrop" style={{ position: "absolute" }} role="status" aria-live="polite">
            <div className="kids-card" style={{ textAlign: "center", minWidth: 240 }}>
              <strong>Preparing your adventure...</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
