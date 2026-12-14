import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Check, Copy, Trophy, Users, X } from "@/components/icons";
import { ServiceError } from "../domain/models";
import { authenticationPath } from "../domain/application";
import { glintPath } from "../domain/origins";
import {
  dollars,
  glintApi,
  glintSdkApi,
  type GlintLaunch,
  type GlintMeterState,
  type GlintRoomChatMessage,
  type GlintRoomVoicePeer,
  type GlintSaveConflict,
} from "./api";
import { isGlintMobileScreen } from "./surface";
import { sanitizeCrashEntry, sendGlintTelemetryBeacon, type GlintTelemetryCrash } from "./telemetry";
import "./glint.css";
import {
  createGlintSdkHost,
  type HostPlayerIdentity,
  type HostRoomSnapshot,
  type GlintSdkHostController,
  type SdkAchievementToast,
  type SdkRoomInvite,
} from "./sdk-host";
import {
  getConnectedGamepads,
  loadLocalControllerSettings,
  saveLocalControllerSettings,
  type GlintControllerSettings,
  type GlintGamepadActionDef,
} from "./controller";

/** The game's frame: scripts and its own storage, pointer lock, and nothing that reaches Glint. */
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock";
const allowFor = (
  advanced: boolean,
  allowedSensors?: { localMicDSP?: boolean; localVision?: boolean; motionSensors?: boolean },
) => {
  const parts = [
    "fullscreen",
    "gamepad",
    "autoplay",
    ...(advanced ? ["cross-origin-isolated"] : []),
    allowedSensors?.localMicDSP ? "microphone" : "microphone 'none'",
    allowedSensors?.localVision ? "camera" : "camera 'none'",
    allowedSensors?.motionSensors ? "accelerometer" : "accelerometer 'none'",
    allowedSensors?.motionSensors ? "gyroscope" : "gyroscope 'none'",
  ];
  return parts.join("; ");
};
/** Input counts as play for this long. */
const ACTIVE_MS = 60_000;
const BEAT_MS = 60_000;
/** Lightweight live presence heartbeat interval (matches locked 15s heartbeat / 45s expiry). */
const PRESENCE_BEAT_MS = 15_000;
const MUTE_KEY = "glint:muted";

export type SessionEnd = {
  reason: "free-hours" | "guest-hours" | "verify-hours" | "demo" | "sign-in" | "verify-email" | "room-full" | "error";
  message: string;
  resetsAt?: string;
  checkpointSavedAt?: number | null;
};

const metered = (meter: GlintMeterState | null): meter is Extract<GlintMeterState, { remaining: number }> =>
  !!meter && (meter.kind === "free" || meter.kind === "demo");

function ending(error: unknown): SessionEnd {
  const reason = error instanceof ServiceError ? error.fields.reason : undefined;
  const message = error instanceof Error ? error.message : "This game couldn't start. Try again.";
  if (reason === "room-full" || /room.*(?:full|filled)|capacity/i.test(message)) {
    return { reason: "room-full", message: "That room just filled." };
  }
  const mapped: SessionEnd["reason"] =
    reason === "demo" ||
    reason === "free-hours" ||
    reason === "guest-hours" ||
    reason === "verify-hours" ||
    reason === "sign-in" ||
    reason === "verify-email"
      ? reason
      : "error";
  return { reason: mapped, message };
}

function readInitialMuted() {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export type GameSessionOptions = {
  gameId?: string;
  inviteCode?: string | null;
  onBuy?: () => void;
};

/**
 * One play session. Counts active seconds only while the tab is visible, the game has focus
 * and the game reported input in the last minute, reporting at most once a minute.
 */
export function useGameSession(slug: string, options?: GameSessionOptions) {
  const [launch, setLaunch] = useState<GlintLaunch | null>(null);
  const mobileScreen = useRef(false);
  const [meter, setMeter] = useState<GlintMeterState | null>(null);
  const [ended, setEnded] = useState<SessionEnd | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState<boolean>(readInitialMuted);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [gameReady, setGameReady] = useState<boolean>(false);
  const [achievementToast, setAchievementToast] = useState<SdkAchievementToast | null>(null);
  const [roomInvite, setRoomInvite] = useState<SdkRoomInvite | null>(null);
  const [playerIdentity, setPlayerIdentity] = useState<HostPlayerIdentity | null>(null);
  const [roomState, setRoomState] = useState<HostRoomSnapshot | null>(null);
  const [chatMessages, setChatMessages] = useState<GlintRoomChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [voicePeers, setVoicePeers] = useState<GlintRoomVoicePeer[]>([]);
  const [controllerOpen, setControllerOpen] = useState(false);
  const [controllerSettings, setControllerSettings] = useState<GlintControllerSettings>(loadLocalControllerSettings);
  const [controllerSaving, setControllerSaving] = useState(false);
  const [gamepadActions, setGamepadActions] = useState<GlintGamepadActionDef[]>([]);
  const [gamepadCount, setGamepadCount] = useState<number>(() => getConnectedGamepads().length);
  const [saveConflicts, setSaveConflicts] = useState<GlintSaveConflict[]>([]);
  const [saveRetryState, setSaveRetryState] = useState<{ end: SessionEnd; error: string } | null>(null);
  const [superseded, setSuperseded] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const chatErrorTimerRef = useRef<number>(0);
  const controllerSaveTimerRef = useRef<number>(0);
  const controllerSettingsRef = useRef<GlintControllerSettings>(controllerSettings);
  const playerSignedInRef = useRef(false);
  controllerSettingsRef.current = controllerSettings;
  playerSignedInRef.current = Boolean(playerIdentity?.isSignedIn);

  const frame = useRef<HTMLIFrameElement>(null);
  const current = useRef<GlintLaunch | null>(null),
    gameIdRef = useRef<string>(options?.gameId || ""),
    session = useRef(""),
    leaseRef = useRef<string | undefined>(undefined),
    active = useRef(0),
    totalActiveSeconds = useRef(0),
    pendingCrashes = useRef<GlintTelemetryCrash[]>([]),
    lastFlushedSeconds = useRef(0),
    input = useRef(0),
    reporting = useRef(false),
    finishingRef = useRef(false);
  const sdkHostRef = useRef<GlintSdkHostController | null>(null);
  const mutedRef = useRef(muted);
  const gameReadyRef = useRef(false);
  gameReadyRef.current = gameReady;
  if (options?.gameId) gameIdRef.current = options.gameId;
  const inviteCodeRef = useRef(options?.inviteCode ?? null);
  const onBuyRef = useRef(options?.onBuy);
  const endTimerRef = useRef<number>(0);
  const readyTimerRef = useRef<number>(0);
  const toastTimerRef = useRef<number>(0);

  inviteCodeRef.current = options?.inviteCode ?? null;
  onBuyRef.current = options?.onBuy;

  const flushTelemetry = useCallback((beacon = false) => {
    const running = current.current;
    const targetGameId = gameIdRef.current || running?.gameId || "";
    const sessionId = session.current;
    if (!targetGameId || !sessionId || running?.meter.kind === "preview") return;
    const crashes = pendingCrashes.current.splice(0, 10);
    const seconds = totalActiveSeconds.current;
    if (crashes.length === 0 && seconds <= lastFlushedSeconds.current) return;
    if (sendGlintTelemetryBeacon({ gameId: targetGameId, sessionId, sessionSeconds: seconds, crashes }, { beacon })) {
      lastFlushedSeconds.current = Math.max(lastFlushedSeconds.current, seconds);
    } else if (crashes.length > 0) {
      pendingCrashes.current.unshift(...crashes.slice(0, Math.max(0, 10 - pendingCrashes.current.length)));
    }
  }, []);

  const recordCrash = useCallback(
    (entry: { message?: unknown; stack?: unknown; at?: unknown }) => {
      const sanitized = sanitizeCrashEntry(entry);
      if (!sanitized) return;
      if (pendingCrashes.current.length < 10) {
        pendingCrashes.current.push(sanitized);
      }
      flushTelemetry(false);
    },
    [flushTelemetry],
  );

  const finish = useCallback((end: SessionEnd | null) => {
    flushTelemetry(true);
    window.clearTimeout(endTimerRef.current);
    endTimerRef.current = 0;
    finishingRef.current = false;
    window.clearTimeout(readyTimerRef.current);
    readyTimerRef.current = 0;
    try {
      if (typeof document !== "undefined" && document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // Ignore browser pointer lock exit errors.
    }
    current.current = null;
    leaseRef.current = undefined;
    setLaunch(null);
    setRoomInvite(null);
    setRoomState(null);
    setChatMessages([]);
    setChatError(null);
    setVoicePeers([]);
    setControllerOpen(false);
    setGamepadActions([]);
    setGameReady(false);
    setSaveRetryState(null);
    setSuperseded(false);
    setEnded(end);
  }, [flushTelemetry]);

  /** Pauses SDK-connected games and awaits explicit cloud-save flush ACK before unmounting.
   * If a save write fails, keeps the game paused so the player can retry saving instead of losing progress. */
  const finishWithSaveGrace = useCallback(
    (end: SessionEnd) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      try {
        if (typeof document !== "undefined" && document.pointerLockElement) document.exitPointerLock?.();
      } catch {
        // Ignore browser pointer lock exit errors.
      }
      const host = sdkHostRef.current;
      if (
        host?.hasConnectedSdk() &&
        (end.reason === "demo" || end.reason === "free-hours" || end.reason === "guest-hours" || end.reason === "verify-hours")
      ) {
        host.setPaused(true, end.reason === "demo" ? "demo" : "free-hours");
        void host.awaitSaveFlush(3500).then(result => {
          if (result.error) {
            setSaveRetryState({ end, error: result.error });
            return;
          }
          finish({ ...end, checkpointSavedAt: result.savedAt });
        });
      } else {
        finish({ ...end, checkpointSavedAt: lastSavedAt });
      }
    },
    [finish, lastSavedAt],
  );

  const retrySaveFlush = useCallback(async () => {
    const pending = saveRetryState;
    if (!pending) return;
    const host = sdkHostRef.current;
    if (!host) {
      finish(pending.end);
      return;
    }
    const result = await host.retryLastSave();
    if (result.error) {
      setSaveRetryState({ end: pending.end, error: result.error });
      return;
    }
    finish({ ...pending.end, checkpointSavedAt: result.savedAt });
  }, [saveRetryState, finish]);

  const forceFinishWithoutSave = useCallback(() => {
    const pending = saveRetryState;
    if (pending) finish(pending.end);
  }, [saveRetryState, finish]);

  const resolveSaveConflict = useCallback(
    async (slot: string, choice: "guest" | "account") => {
      await glintSdkApi.resolveSaveConflict(slug, slot, choice);
      setSaveConflicts(prev => prev.filter(item => item.slot !== slot));
    },
    [slug],
  );

  const report = useCallback(
    async (opts?: { force?: boolean; keepalive?: boolean }) => {
      const running = current.current;
      if (!running || (reporting.current && !opts?.keepalive)) return;
      const seconds = Math.min(60, active.current);
      if (!seconds && !opts?.force) return;
      active.current -= seconds;
      reporting.current = true;
      try {
        const reply = await glintApi.heartbeat(slug, running.mode, seconds, session.current, !!opts?.keepalive, leaseRef.current);
        if (current.current !== running) return;
        if (reply.superseded) {
          setSuperseded(true);
          sdkHostRef.current?.setPaused(true, "host_overlay");
          return;
        }
        const nextMeter = metered(reply.meter)
          ? { ...reply.meter, remaining: Math.max(0, reply.meter.remaining - active.current) }
          : reply.meter;
        setMeter(nextMeter);
        sdkHostRef.current?.updateMeter(nextMeter);
        if (metered(reply.meter) && reply.meter.remaining <= 0) {
          const isDemo = reply.meter.kind === "demo";
          const isGuest = reply.meter.kind === "free" && Boolean(reply.meter.guest);
          const needsVerify = reply.meter.kind === "free" && Boolean(reply.meter.needsVerification);
          finishWithSaveGrace({
            reason: isDemo ? "demo" : isGuest ? "guest-hours" : needsVerify ? "verify-hours" : "free-hours",
            message: isDemo
              ? "You've used this game's 15-minute demo."
              : isGuest
                ? "Your 15 minutes of guest play are used up."
                : needsVerify
                  ? "Your 15 minutes are used up. Verify your email to get 5 free hours every month."
                  : "Your free hours for this month are used up.",
            ...(reply.meter.kind === "free" && reply.meter.resetsAt ? { resetsAt: reply.meter.resetsAt } : {}),
          });
        }
      } catch {
        active.current += seconds;
      } finally {
        reporting.current = false;
      }
    },
    [slug, finishWithSaveGrace],
  );

  const start = useCallback(
    async (mode: "game" | "demo") => {
      setBusy(true);
      setEnded(null);
      setSuperseded(false);
      setSaveRetryState(null);
      setLoadingProgress(0);
      setGameReady(false);
      setRoomInvite(null);
      try {
        // The screen is read once, at the start: a session already running keeps going if the window is resized.
        mobileScreen.current = isGlintMobileScreen();
        const next = await glintApi.launch(slug, mode, mobileScreen.current);
        if (next.gameId) gameIdRef.current = next.gameId;
        session.current = crypto.randomUUID();
        leaseRef.current = next.leaseId;
        active.current = 0;
        totalActiveSeconds.current = 0;
        lastFlushedSeconds.current = 0;
        pendingCrashes.current = [];
        input.current = Date.now();
        current.current = next;
        setLaunch(next);
        setMeter(next.meter);
        setGamepadActions(Array.isArray(next.gamepad?.actions) ? next.gamepad!.actions : []);
      } catch (error) {
        finish(ending(error));
      } finally {
        setBusy(false);
      }
    },
    [slug, finish],
  );

  const stop = useCallback(() => {
    sdkHostRef.current?.setPaused(true, "host_overlay");
    void report({ keepalive: true });
    void glintApi.leave(slug, true).catch(() => {});
    finish(null);
  }, [report, finish, slug]);

  const toggleMute = useCallback(() => {
    setMuted(prev => {
      const next = !prev;
      mutedRef.current = next;
      try {
        localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      sdkHostRef.current?.setMuted(next);
      return next;
    });
    frame.current?.focus();
  }, []);

  const onFrameLoad = useCallback(() => {
    frame.current?.focus();
    window.clearTimeout(readyTimerRef.current);
    readyTimerRef.current = window.setTimeout(() => {
      if (!sdkHostRef.current?.hasConnectedSdk()) {
        setGameReady(true);
      } else {
        readyTimerRef.current = window.setTimeout(() => setGameReady(true), 15_000);
      }
    }, 350);
  }, []);

  const dismissInvite = useCallback(() => {
    setRoomInvite(null);
    frame.current?.focus();
  }, []);

  const sendRoomChat = useCallback((text: string, quick = false) => {
    setChatError(null);
    return sdkHostRef.current?.sendRoomChat(text, quick) ?? false;
  }, []);

  const sendVoiceStatus = useCallback((micMuted: boolean, speaking: boolean) => {
    sdkHostRef.current?.sendVoiceStatus(micMuted, speaking);
  }, []);

  const openController = useCallback(() => {
    sdkHostRef.current?.setPaused(true, "host_overlay");
    setControllerOpen(true);
  }, []);

  const closeController = useCallback(() => {
    setControllerOpen(false);
    sdkHostRef.current?.setPaused(false);
    frame.current?.focus();
  }, []);

  const updateControllerSettings = useCallback((next: GlintControllerSettings) => {
    setControllerSettings(next);
    controllerSettingsRef.current = next;
    saveLocalControllerSettings(next);
    sdkHostRef.current?.updateControllerConfig(next);
    if (!playerSignedInRef.current) return;
    window.clearTimeout(controllerSaveTimerRef.current);
    setControllerSaving(true);
    controllerSaveTimerRef.current = window.setTimeout(() => {
      void glintApi
        .saveController(next)
        .catch(() => {})
        .finally(() => setControllerSaving(false));
    }, 350);
  }, []);

  useEffect(() => {
    const syncPads = () => setGamepadCount(getConnectedGamepads().length);
    syncPads();
    window.addEventListener("gamepadconnected", syncPads);
    window.addEventListener("gamepaddisconnected", syncPads);
    return () => {
      window.removeEventListener("gamepadconnected", syncPads);
      window.removeEventListener("gamepaddisconnected", syncPads);
    };
  }, []);

  useEffect(() => {
    if (!launch) return;
    let renewal = 0, renewFailures = 0;
    const sdkHost = createGlintSdkHost({
      slug,
      mode: launch.mode,
      gamesOrigin: launch.gamesOrigin,
      initialMeter: launch.meter,
      initialMuted: mutedRef.current,
      initialGamepad: launch.gamepad || null,
      initialController: controllerSettingsRef.current,
      inviteCode: inviteCodeRef.current,
      getFrame: () => frame.current,
      callbacks: {
        onLoadingProgress: progress => setLoadingProgress(progress),
        onReady: () => {
          window.clearTimeout(readyTimerRef.current);
          setLoadingProgress(1);
          setGameReady(true);
        },
        onAchievementUnlock: achievement => {
          setAchievementToast(achievement);
          window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setAchievementToast(null), 5000);
        },
        onDemoTriggerEnd: () => {
          finishWithSaveGrace({
            reason: "demo",
            message: "You've reached the end of this 15-minute demo.",
          });
        },
        onOpenPurchase: async () => {
          if (onBuyRef.current) {
            onBuyRef.current();
            return false;
          }
          return false;
        },
        onOpenInvite: invite => setRoomInvite(invite),
        onPlayerReady: player => setPlayerIdentity(player),
        onBootReady: boot => {
          if (boot.gameId) gameIdRef.current = boot.gameId;
          flushTelemetry(false);
        },
        onRuntimeError: err => recordCrash(err),
        onSaveStatus: status => {
          if (status.savedAt) setLastSavedAt(status.savedAt);
        },
        onSaveConflicts: conflicts => setSaveConflicts(conflicts),
        onControllerBoot: info => {
          setControllerSettings(info.settings);
          controllerSettingsRef.current = info.settings;
          saveLocalControllerSettings(info.settings);
          if (info.actions.length) setGamepadActions(info.actions);
        },
        onInputActions: nextActions => {
          setGamepadActions(nextActions);
        },
        onOpenControllerRemapper: () => {
          sdkHostRef.current?.setPaused(true, "host_overlay");
          setControllerOpen(true);
        },
        onActivity: () => {
          input.current = Date.now();
        },
        onRoomChange: nextRoom => {
          setRoomState(nextRoom);
          if (!nextRoom) {
            setChatMessages([]);
            setVoicePeers([]);
          } else {
            setChatMessages(nextRoom.chatHistory);
            setVoicePeers(nextRoom.voicePeers);
          }
        },
        onRoomChat: message => {
          setChatMessages(prev => (prev.some(m => m.id === message.id) ? prev : [...prev.slice(-99), message]));
        },
        onRoomChatError: message => {
          setChatError(message);
          window.clearTimeout(chatErrorTimerRef.current);
          chatErrorTimerRef.current = window.setTimeout(() => setChatError(null), 4000);
        },
        onVoicePeersChange: peers => setVoicePeers(peers),
        onVoiceStatusChange: status => {
          setVoicePeers(prev =>
            prev.map(p => (p.playerId === status.playerId ? { ...p, muted: status.muted, speaking: status.speaking } : p)),
          );
        },
      },
    });
    sdkHostRef.current = sdkHost;

    const renew = async () => {
      try {
        const next = await glintApi.launch(slug, launch.mode, mobileScreen.current);
        if (current.current !== launch) return;
        if (next.leaseId) leaseRef.current = next.leaseId;
        frame.current?.contentWindow?.postMessage({ type: "glint:renew", url: next.renewUrl }, launch.gamesOrigin);
        const nextMeter = metered(next.meter)
          ? { ...next.meter, remaining: Math.max(0, next.meter.remaining - active.current) }
          : next.meter;
        setMeter(nextMeter);
        sdkHost.updateMeter(nextMeter);
        renewal = window.setTimeout(renew, Math.max(15_000, Date.parse(next.expiresAt) - Date.now() - 90_000));
      } catch (error) {
        await report();
        finish(ending(error));
      }
    };
    const onMessage = (event: MessageEvent) => {
      sdkHost.handleWindowMessage(event);
      if (event.origin !== launch.gamesOrigin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "glint:activity") input.current = Date.now();
      if (event.data?.type === "glint:error" || event.data?.type === "glint:crash") {
        recordCrash({
          message: event.data.message || event.data.error || "Uncaught game runtime error",
          stack: event.data.stack || "",
          at: event.data.at,
        });
      }
      if (event.data?.type === "glint:renewed") {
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
      if (
        !gameReadyRef.current ||
        document.visibilityState !== "visible" ||
        document.activeElement !== frame.current ||
        Date.now() - input.current > ACTIVE_MS
      ) {
        return;
      }
      active.current++;
      totalActiveSeconds.current++;
      setMeter(value => {
        const next = metered(value) ? { ...value, remaining: Math.max(0, value.remaining - 1) } : value;
        if (next) sdkHost.updateMeter(next);
        return next;
      });
    }, 1000);
    const beat = window.setInterval(() => {
      void report();
      flushTelemetry(false);
    }, BEAT_MS);
    const presenceBeat = window.setInterval(() => {
      if (document.visibilityState === "visible") void glintApi.presence(slug, launch.mode).catch(() => {});
    }, PRESENCE_BEAT_MS);
    const leave = () => {
      if (document.visibilityState === "hidden") {
        sdkHost.setPaused(true, "tab_hidden");
        void report({ keepalive: true });
        flushTelemetry(true);
      } else {
        sdkHost.setPaused(false);
      }
    };
    document.addEventListener("visibilitychange", leave);
    const onPageHide = () => {
      flushTelemetry(true);
      void glintApi.leave(slug, true).catch(() => {});
    };
    const onWindowError = (event: ErrorEvent) => {
      if (!current.current) return;
      recordCrash({
        message: event.message || "Uncaught player runtime error",
        stack: event.error instanceof Error ? event.error.stack || "" : `${event.filename || ""}:${event.lineno || 0}:${event.colno || 0}`,
      });
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (!current.current) return;
      const reason = event.reason;
      recordCrash({
        message: reason instanceof Error ? reason.message : String(reason || "Unhandled promise rejection"),
        stack: reason instanceof Error ? reason.stack || "" : "",
      });
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    renewal = window.setTimeout(renew, Math.max(15_000, Date.parse(launch.expiresAt) - Date.now() - 90_000));
    return () => {
      flushTelemetry(true);
      sdkHost.destroy();
      if (sdkHostRef.current === sdkHost) sdkHostRef.current = null;
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      document.removeEventListener("visibilitychange", leave);
      window.clearInterval(tick);
      window.clearInterval(beat);
      window.clearInterval(presenceBeat);
      window.clearTimeout(renewal);
    };
  }, [launch, slug, report, finish, finishWithSaveGrace, flushTelemetry, recordCrash]);

  useEffect(() => {
    if (launch && metered(meter) && meter.remaining <= 0) void report({ force: true });
  }, [launch, meter, report]);

  useEffect(
    () => () => {
      window.clearTimeout(endTimerRef.current);
      window.clearTimeout(readyTimerRef.current);
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(chatErrorTimerRef.current);
      window.clearTimeout(controllerSaveTimerRef.current);
      flushTelemetry(true);
      void report({ keepalive: true });
    },
    [report, flushTelemetry],
  );

  const showControllerButton = Boolean(launch && (launch.gamepadEnabled || gamepadActions.length > 0 || gamepadCount > 0));
  return {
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
    lastSavedAt,
  };
}

export function MuteIcon({ muted, size = 18 }: { muted: boolean; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {muted ? (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.8 5.8a9 9 0 0 1 0 12.4" />
        </>
      )}
    </svg>
  );
}

export function StageLoader({ progress, visible }: { progress: number; visible: boolean }) {
  if (!visible) return null;
  const pct = Math.max(4, Math.min(100, Math.round(progress * 100)));
  return (
    <div className="glint-stage-loader" role="status" aria-live="polite" aria-label="Loading game">
      <p className="glint-eyebrow">Loading game</p>
      <div className="glint-stage-loader-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function AchievementToast({ achievement }: { achievement: SdkAchievementToast | null }) {
  if (!achievement) return null;
  return (
    <div className="glint-ach-toast" role="status" aria-live="polite">
      <span className="glint-ach-toast-icon" aria-hidden="true">
        <Trophy size={20} />
      </span>
      <div className="glint-ach-toast-body">
        <span className="glint-ach-toast-eyebrow">Achievement unlocked</span>
        <strong>{achievement.name}</strong>
        {achievement.description && <span className="glint-muted">{achievement.description}</span>}
      </div>
    </div>
  );
}

export function InviteDialog({ invite, onClose }: { invite: SdkRoomInvite | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setCopied(false);
  }, [invite?.code]);
  if (!invite) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied(true);
    } catch {
      // Fallback: leave code visible for manual copy.
    }
  };
  return (
    <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-label="Invite players">
      <div className="glint-invite-modal">
        <div className="glint-invite-head">
          <h3><Users size={18} aria-hidden="true" /> Invite players</h3>
          <button type="button" className="glint-icon-button" aria-label="Close invite dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="glint-muted">Share this room code or link so friends can join your match.</p>
        <div className="glint-invite-code glint-num" aria-label="Room code">{invite.code}</div>
        <div className="glint-actions">
          <button type="button" className="glint-button glint-button-accent" onClick={() => void copy()}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copied ? "Link copied" : "Copy invite link"}
          </button>
          <button type="button" className="glint-button" onClick={onClose}>Back to game</button>
        </div>
      </div>
    </div>
  );
}

export function GameFrame({
  launch,
  title,
  frame,
  allowedSensors,
  onLoad,
}: {
  launch: Pick<GlintLaunch, "url" | "advanced">;
  title: string;
  frame: RefObject<HTMLIFrameElement | null>;
  allowedSensors?: { localMicDSP?: boolean; localVision?: boolean; motionSensors?: boolean };
  onLoad?: () => void;
}) {
  return (
    <iframe
      ref={frame}
      className="glint-frame"
      src={launch.url}
      title={title}
      sandbox={SANDBOX}
      allow={allowFor(launch.advanced, allowedSensors)}
      allowFullScreen
      referrerPolicy="no-referrer"
      onLoad={() => {
        frame.current?.focus();
        onLoad?.();
      }}
    />
  );
}

/**
 * Shown when play time ends, a room fills, or launch fails.
 * Focuses the boundary heading and requires a 1.5s neutral-input cooldown PLUS zero held keys/gamepad buttons
 * before commerce actions activate so rapid game inputs never trigger checkout.
 */
export function SessionEnded({
  end,
  gameTitle,
  price,
  wishlisted,
  onToggleWishlist,
  onBuy,
  onRegister,
  onSignIn,
  onPlayWithoutRoom,
}: {
  end: SessionEnd;
  gameTitle?: string;
  price?: number;
  wishlisted?: boolean;
  onToggleWishlist?: () => void;
  onBuy?: () => void;
  onRegister?: () => void;
  onSignIn?: () => void;
  onPlayWithoutRoom?: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [armed, setArmed] = useState(end.reason === "error" || end.reason === "room-full");
  useEffect(() => {
    headingRef.current?.focus();
    if (end.reason === "error" || end.reason === "room-full") {
      setArmed(true);
      return;
    }
    setArmed(false);
    let cooldownDone = false;
    const heldKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => heldKeys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
      tryArm();
    };
    const anyGamepadPressed = () => {
      if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return false;
      for (const pad of navigator.getGamepads()) {
        if (!pad) continue;
        if (pad.buttons.some(btn => btn.pressed)) return true;
      }
      return false;
    };
    const tryArm = () => {
      if (!cooldownDone) return;
      if (heldKeys.size === 0 && !anyGamepadPressed()) {
        setArmed(true);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    const poll = window.setInterval(tryArm, 150);
    const timer = window.setTimeout(() => {
      cooldownDone = true;
      tryArm();
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [end.reason, end.message]);

  if (end.reason === "error") return <p className="glint-stage-error" role="alert">{end.message}</p>;

  if (end.reason === "room-full") {
    return (
      <div className="glint-out" role="status">
        <h2 ref={headingRef} tabIndex={-1}>{end.message}</h2>
        <p className="glint-muted">Start a new session or join another open room from the game page.</p>
        {onPlayWithoutRoom && (
          <div className="glint-actions">
            <button type="button" className="glint-button glint-button-accent" onClick={onPlayWithoutRoom}>
              Play game
            </button>
          </div>
        )}
      </div>
    );
  }

  const refillLabel = end.resetsAt
    ? `Free hours refill on ${new Date(end.resetsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })} (UTC).`
    : "Free hours reset on the 1st of each month (UTC).";
  const buyLabel =
    gameTitle && price && price > 0
      ? `Buy ${gameTitle} · ${dollars(price)} once`
      : price && price > 0
        ? `Buy full game · ${dollars(price)} once`
        : gameTitle
          ? `Buy ${gameTitle}`
          : "Buy the full game";

  return (
    <div className="glint-out" role="status">
      <h2 ref={headingRef} tabIndex={-1}>{gameTitle ? `${gameTitle}: ${end.message}` : end.message}</h2>
      {end.checkpointSavedAt && (
        <p className="glint-muted">
          Progress checkpoint saved at {new Date(end.checkpointSavedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}.
        </p>
      )}
      {end.reason === "guest-hours" || end.reason === "sign-in" ? (
        <>
          <div className="glint-actions">
            {onRegister ? (
              <button type="button" className="glint-button glint-button-accent glint-button-large" disabled={!armed} onClick={onRegister}>
                Create free account (5h/month)
              </button>
            ) : (
              <a
                className="glint-button glint-button-accent glint-button-large"
                href={authenticationPath(
                  glintPath("/register"),
                  "foundry",
                  typeof window !== "undefined" ? window.location.pathname + window.location.search : undefined,
                )}
                aria-disabled={!armed}
                onClick={event => !armed && event.preventDefault()}
              >
                Create free account (5h/month)
              </a>
            )}
            <a
              className="glint-button"
              href={glintPath("/glint-pass")}
              aria-disabled={!armed}
              onClick={event => !armed && event.preventDefault()}
            >
              See Player Pass
            </a>
            <a className="glint-button" href={glintPath("/library")}>
              Back to library
            </a>
          </div>
          <p className="glint-muted">
            Free verified accounts include 5 hours every month, cloud saves, achievements, and leaderboards.{" "}
            {onSignIn ? (
              <button type="button" className="glint-link-button" disabled={!armed} onClick={onSignIn}>
                Already have an account? Sign in
              </button>
            ) : (
              <a
                href={glintPath("/sign-in")}
                aria-disabled={!armed}
                onClick={event => !armed && event.preventDefault()}
              >
                Already have an account? Sign in
              </a>
            )}
          </p>
        </>
      ) : end.reason === "verify-hours" || end.reason === "verify-email" ? (
        <>
          <div className="glint-actions">
            <a
              className="glint-button glint-button-accent glint-button-large"
              href={glintPath("/verify-email")}
              aria-disabled={!armed}
              onClick={event => !armed && event.preventDefault()}
            >
              Verify email for 5h/month
            </a>
            <a className="glint-button" href={glintPath("/library")}>
              Back to library
            </a>
          </div>
          <p className="glint-muted">Verifying your email gives you 5 free hours every month and access to leaderboards.</p>
        </>
      ) : end.reason === "free-hours" ? (
        <>
          <div className="glint-actions">
            <a
              className="glint-button glint-button-accent glint-button-large"
              href={glintPath("/glint-pass")}
              aria-disabled={!armed}
              onClick={event => !armed && event.preventDefault()}
            >
              Get Player Pass
            </a>
            <a className="glint-button" href={glintPath("/library")}>
              Back to library
            </a>
          </div>
          <p className="glint-muted">{refillLabel} Unlimited time on free games. Paid games are separate purchases.</p>
        </>
      ) : (
        <>
          <div className="glint-actions">
            {onBuy && (
              <button type="button" className="glint-button glint-button-accent glint-button-large" disabled={!armed} onClick={onBuy}>
                {buyLabel}
              </button>
            )}
            {onToggleWishlist && (
              <button type="button" className="glint-button" onClick={onToggleWishlist}>
                {wishlisted ? "Wishlisted" : "Add to wishlist"}
              </button>
            )}
            <a className="glint-button" href={glintPath("/library")}>
              Back to library
            </a>
          </div>
          <p className="glint-muted">Paid games are one-time purchases for online-only browser play and stay in your Library.</p>
        </>
      )}
    </div>
  );
}
