import type {
  FoundryPlaySdk,
  LeaderboardEntry,
  LeaderboardScope,
  MeterState,
  MultiplayerPlayer,
  MultiplayerRoom,
  PauseReason,
  PlayerIdentity,
  PublicRoomSummary,
  QuickJoinOptions,
  RoomCreateOptions,
  SaveSlotMeta,
  SystemHints,
  Unsubscribe,
} from "./types";

export * from "./types";

interface BootState {
  protocol: 1;
  slug: string;
  isDemo: boolean;
  meter: MeterState;
  system: SystemHints;
  player: PlayerIdentity;
  unlockedAchievements: string[];
  pendingInviteCode: string | null;
}

const MAX_MSG_BYTES = 4096;
const MAX_MSG_PER_SEC = 20;
const SAVE_COALESCE_MS = 2000;
const HANDSHAKE_TIMEOUT_MS = 1500;
const STANDALONE_PREFIX = "foundry-play:standalone:";

function detectStandaloneHints(): SystemHints {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const touch = typeof window !== "undefined" && ("ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0);
  const mobile = /Android|iPhone|iPod/i.test(ua);
  const tablet = /iPad|Tablet/i.test(ua);
  const reducedMotion = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return {
    device: tablet ? "tablet" : mobile ? "mobile" : "desktop",
    inputs: {
      touch,
      mouse: typeof window !== "undefined" ? !window.matchMedia?.("(pointer: coarse)").matches : true,
      keyboard: !mobile,
      gamepad: typeof navigator !== "undefined" && typeof navigator.getGamepads === "function",
    },
    reducedMotion,
    maxDpr: mobile ? 2 : Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1),
    locale: typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US",
    environment: "standalone",
    muted: false,
  };
}

function createEmitter<T extends unknown[]>() {
  const listeners = new Set<(...args: T) => void>();
  return {
    on(cb: (...args: T) => void): Unsubscribe {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    emit(...args: T) {
      for (const cb of [...listeners]) {
        try {
          cb(...args);
        } catch {
          // Isolate listener errors so host events continue cleanly.
        }
      }
    },
  };
}

function createLocalGamepadHelper() {
  const getConnectedGamepads = () =>
    typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
      ? Array.from(navigator.getGamepads()).filter((g): g is Gamepad => g !== null)
      : [];
  return {
    getConnectedGamepads,
    onGamepadChange(cb: (pads: Gamepad[]) => void): Unsubscribe {
      if (typeof window === "undefined") return () => {};
      const handler = () => cb(getConnectedGamepads());
      window.addEventListener("gamepadconnected", handler);
      window.addEventListener("gamepaddisconnected", handler);
      return () => {
        window.removeEventListener("gamepadconnected", handler);
        window.removeEventListener("gamepaddisconnected", handler);
      };
    },
  };
}

function createRoomHandle(
  snapshot: Record<string, unknown>,
  notify: (action: string, payload: Record<string, unknown>, transfer?: Transferable[]) => void,
  rpc: <T>(action: string, payload: Record<string, unknown>) => Promise<T>,
  mpBus: {
    onRoomState: (cb: (state: Record<string, unknown>, patch?: Record<string, unknown>) => void) => Unsubscribe;
    onPlayerState: (cb: (playerId: string, state: Record<string, unknown>) => void) => Unsubscribe;
    onMessage: (cb: (from: string, type: string, payload: unknown, binary: boolean) => void) => Unsubscribe;
    onPlayerJoin: (cb: (player: MultiplayerPlayer) => void) => Unsubscribe;
    onPlayerLeave: (cb: (playerId: string, reason: string) => void) => Unsubscribe;
    onPlayerStatus: (cb: (playerId: string, status: "active" | "away" | "reconnecting") => void) => Unsubscribe;
    onHostChange: (cb: (hostId: string) => void) => Unsubscribe;
    onLocked: (cb: (locked: boolean) => void) => Unsubscribe;
    onError: (cb: (err: { code: string; message: string }) => void) => Unsubscribe;
    onClose: (cb: () => void) => Unsubscribe;
  },
): MultiplayerRoom {
  const code = String(snapshot.code || "");
  const id = String(snapshot.roomId || code);
  const mode = String(snapshot.mode || snapshot.bucket || "default");
  const maxPlayers = Number(snapshot.maxPlayers || 8);
  const selfId = String(snapshot.selfId || "");
  const timeOffset = Number(snapshot.serverTimeOffsetMs || 0);
  let locked = !!snapshot.locked;
  let hostId = String(snapshot.hostId || "");
  let state: Record<string, unknown> = {
    ...(((snapshot.state ?? snapshot.roomState) as Record<string, unknown>) || {}),
  };
  let players: MultiplayerPlayer[] = Array.isArray(snapshot.players) ? [...(snapshot.players as MultiplayerPlayer[])] : [];
  let spectators: MultiplayerPlayer[] = Array.isArray(snapshot.spectators)
    ? [...(snapshot.spectators as MultiplayerPlayer[])]
    : [];

  const sendTimestamps: number[] = [];
  const cleanups: Unsubscribe[] = [];

  const stateEmitter = createEmitter<[Record<string, unknown>, Record<string, unknown> | undefined]>();
  const playerStateEmitter = createEmitter<[string, Record<string, unknown>]>();
  const messageEmitter = createEmitter<[string, string, unknown, boolean]>();
  const joinEmitter = createEmitter<[MultiplayerPlayer]>();
  const leaveEmitter = createEmitter<[string, string]>();
  const statusEmitter = createEmitter<[string, "active" | "away" | "reconnecting"]>();
  const hostEmitter = createEmitter<[string, boolean]>();
  const errorEmitter = createEmitter<[{ code: string; message: string }]>();
  const closeEmitter = createEmitter<[]>();

  cleanups.push(
    mpBus.onRoomState((next, patch) => {
      state = { ...next };
      stateEmitter.emit(state, patch);
    }),
    mpBus.onPlayerState((playerId, pState) => {
      players = players.map(p => (p.id === playerId ? { ...p, state: { ...pState } } : p));
      playerStateEmitter.emit(playerId, pState);
    }),
    mpBus.onMessage((from, type, payload, binary) => messageEmitter.emit(from, type, payload, binary)),
    mpBus.onPlayerJoin(player => {
      if (player.role === "spectator") {
        spectators = [...spectators.filter(s => s.id !== player.id), player];
      } else {
        players = [...players.filter(p => p.id !== player.id), player];
      }
      joinEmitter.emit(player);
    }),
    mpBus.onPlayerLeave((playerId, reason) => {
      players = players.filter(p => p.id !== playerId);
      spectators = spectators.filter(s => s.id !== playerId);
      leaveEmitter.emit(playerId, reason);
    }),
    mpBus.onPlayerStatus((playerId, status) => {
      players = players.map(p => (p.id === playerId ? { ...p, status } : p));
      statusEmitter.emit(playerId, status);
    }),
    mpBus.onHostChange(nextHostId => {
      hostId = nextHostId;
      players = players.map(p => ({ ...p, isHost: p.id === nextHostId }));
      hostEmitter.emit(nextHostId, nextHostId === selfId);
    }),
    mpBus.onLocked(nextLocked => {
      locked = !!nextLocked;
    }),
    mpBus.onError(err => errorEmitter.emit(err)),
    mpBus.onClose(() => closeEmitter.emit()),
  );

  return {
    get id() { return id; },
    get code() { return code; },
    get mode() { return mode; },
    get maxPlayers() { return maxPlayers; },
    get locked() { return locked; },
    get selfId() { return selfId; },
    get hostId() { return hostId; },
    get isHost() { return hostId === selfId; },
    get players() { return players; },
    get spectators() { return spectators; },
    get state() { return state; },
    serverNow() {
      return Date.now() + timeOffset;
    },
    setRoomState(patch) {
      notify("mp:setRoomState", { patch });
    },
    setPlayerState(patch) {
      notify("mp:setPlayerState", { patch });
    },
    setLocked(nextLocked) {
      locked = !!nextLocked;
      notify("mp:setLocked", { locked });
    },
    send(target, type, payload, opts) {
      const now = Date.now();
      while (sendTimestamps.length && now - sendTimestamps[0] >= 1000) sendTimestamps.shift();
      if (sendTimestamps.length >= MAX_MSG_PER_SEC) return false;
      sendTimestamps.push(now);

      if (payload instanceof Uint8Array) {
        if (payload.byteLength > MAX_MSG_BYTES) return false;
        const copy =
          payload.byteOffset === 0 &&
          payload.byteLength === payload.buffer.byteLength &&
          payload.buffer instanceof ArrayBuffer
            ? payload.buffer
            : payload.slice().buffer;
        notify("mp:send", { to: target, type, buffer: copy, binary: true, reliable: opts?.reliable !== false }, [copy]);
        return true;
      }
      const serialized = JSON.stringify(payload ?? null);
      if (serialized && serialized.length > MAX_MSG_BYTES) return false;
      notify("mp:send", { to: target, type, payload: payload ?? null, binary: false });
      return true;
    },
    onStateChange: cb => stateEmitter.on(cb),
    onPlayerState: cb => playerStateEmitter.on(cb),
    onMessage: cb => messageEmitter.on(cb),
    onPlayerJoin: cb => joinEmitter.on(cb),
    onPlayerLeave: cb => leaveEmitter.on(cb),
    onPlayerStatus: cb => statusEmitter.on(cb),
    onHostChange: cb => hostEmitter.on(cb),
    onError: cb => errorEmitter.on(cb),
    onClose: cb => closeEmitter.on(cb),
    async leave() {
      for (const unsub of cleanups) unsub();
      cleanups.length = 0;
      await rpc("mp:leave", {});
    },
  };
}

function buildSdk(boot: BootState, port: MessagePort | null): FoundryPlaySdk {
  let meter: MeterState = { ...boot.meter };
  let hints: SystemHints = { ...boot.system };
  let muted = !!boot.system.muted;
  const unlockedCache = new Set<string>(boot.unlockedAchievements || []);
  let reqCounter = 0;
  const pendingRpc = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  const pauseEmitter = createEmitter<[PauseReason]>();
  const resumeEmitter = createEmitter<[]>();
  const muteEmitter = createEmitter<[boolean]>();
  const meterEmitter = createEmitter<[MeterState]>();

  const mpRoomState = createEmitter<[Record<string, unknown>, Record<string, unknown> | undefined]>();
  const mpPlayerState = createEmitter<[string, Record<string, unknown>]>();
  const mpMessage = createEmitter<[string, string, unknown, boolean]>();
  const mpPlayerJoin = createEmitter<[MultiplayerPlayer]>();
  const mpPlayerLeave = createEmitter<[string, string]>();
  const mpPlayerStatus = createEmitter<[string, "active" | "away" | "reconnecting"]>();
  const mpHostChange = createEmitter<[string]>();
  const mpLocked = createEmitter<[boolean]>();
  const mpError = createEmitter<[{ code: string; message: string }]>();
  const mpClose = createEmitter<[]>();

  const notify = (action: string, payload: Record<string, unknown>, transfer?: Transferable[]) => {
    if (!port) return;
    if (transfer?.length) port.postMessage({ kind: "notify", action, payload }, transfer);
    else port.postMessage({ kind: "notify", action, payload });
  };

  const rpc = <T>(action: string, payload: Record<string, unknown>): Promise<T> => {
    if (!port) return Promise.reject(new Error("Standalone mode: host bridge unavailable."));
    const reqId = `fp_${++reqCounter}`;
    return new Promise<T>((resolve, reject) => {
      pendingRpc.set(reqId, {
        resolve: value => resolve(value as T),
        reject,
      });
      port.postMessage({ kind: "request", reqId, action, payload });
    });
  };

  // Coalesced cloud save queue (max 1 write per slot every 2s; flushes immediately on pause).
  const lastSaveAt = new Map<string, number>();
  const pendingSaves = new Map<
    string,
    {
      data: unknown;
      timer: number;
      resolvers: Array<{ resolve: (v: { ok: boolean; bytesUsed: number }) => void; reject: (e: Error) => void }>;
    }
  >();

  const writeSaveDirect = async (slot: string, data: unknown): Promise<{ ok: boolean; bytesUsed: number }> => {
    lastSaveAt.set(slot, Date.now());
    if (!port) {
      const json = JSON.stringify({ data, updatedAt: Date.now() });
      try {
        localStorage.setItem(`${STANDALONE_PREFIX}save:${slot}`, json);
      } catch {
        // ignore storage quota errors in standalone fallback
      }
      return { ok: true, bytesUsed: json.length };
    }
    return rpc<{ ok: boolean; bytesUsed: number }>("saves:save", { slot, data });
  };

  const flushSlot = async (slot: string) => {
    const queued = pendingSaves.get(slot);
    if (!queued) return;
    pendingSaves.delete(slot);
    clearTimeout(queued.timer);
    try {
      const result = await writeSaveDirect(slot, queued.data);
      for (const r of queued.resolvers) r.resolve(result);
    } catch (error) {
      const err = error instanceof Error ? error : new Error("Save failed.");
      for (const r of queued.resolvers) r.reject(err);
    }
  };

  const flushAllSaves = async () => {
    await Promise.all([...pendingSaves.keys()].map(slot => flushSlot(slot)));
  };

  if (port) {
    port.onmessage = event => {
      const msg = event.data as Record<string, unknown> | null;
      if (!msg || typeof msg !== "object") return;
      if (msg.kind === "response" && typeof msg.reqId === "string") {
        const entry = pendingRpc.get(msg.reqId);
        if (!entry) return;
        pendingRpc.delete(msg.reqId);
        if (msg.ok) entry.resolve(msg.data);
        else entry.reject(new Error(String(msg.error || "SDK request failed.")));
        return;
      }
      if (msg.kind === "event") {
        const ev = String(msg.event || "");
        const data = (msg.data || {}) as Record<string, unknown>;
        if (ev === "lifecycle:pause") {
          void flushAllSaves();
          pauseEmitter.emit((data.reason as PauseReason) || "tab_hidden");
        } else if (ev === "lifecycle:resume") {
          resumeEmitter.emit();
        } else if (ev === "system:mute") {
          muted = !!data.muted;
          hints = { ...hints, muted };
          muteEmitter.emit(muted);
        } else if (ev === "meter:update") {
          meter = {
            kind: (data.kind as MeterState["kind"]) || meter.kind,
            remainingSeconds: typeof data.remainingSeconds === "number" ? data.remainingSeconds : null,
          };
          meterEmitter.emit(meter);
        } else if (ev === "mp:room_state") {
          mpRoomState.emit((data.state as Record<string, unknown>) || {}, data.patch as Record<string, unknown> | undefined);
        } else if (ev === "mp:player_state") {
          mpPlayerState.emit(String(data.playerId || ""), (data.state as Record<string, unknown>) || {});
        } else if (ev === "mp:message") {
          const payload = data.binary && data.payload instanceof ArrayBuffer ? new Uint8Array(data.payload) : data.payload;
          mpMessage.emit(String(data.from || ""), String(data.type || ""), payload, !!data.binary);
        } else if (ev === "mp:player_join") {
          mpPlayerJoin.emit(data as unknown as MultiplayerPlayer);
        } else if (ev === "mp:player_leave") {
          mpPlayerLeave.emit(String(data.playerId || ""), String(data.reason || "left"));
        } else if (ev === "mp:player_status") {
          mpPlayerStatus.emit(String(data.playerId || ""), (data.status as "active" | "away" | "reconnecting") || "active");
        } else if (ev === "mp:host_change") {
          mpHostChange.emit(String(data.hostId || ""));
        } else if (ev === "mp:locked") {
          mpLocked.emit(!!data.locked);
        } else if (ev === "mp:error") {
          mpError.emit({ code: String(data.code || "ERROR"), message: String(data.message || "Room error") });
        } else if (ev === "mp:closed") {
          mpClose.emit();
        }
      }
    };
  } else if (typeof document !== "undefined") {
    // Standalone browser fallback: pause/resume follow tab visibility so games behave consistently.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void flushAllSaves();
        pauseEmitter.emit("tab_hidden");
      } else {
        resumeEmitter.emit();
      }
    });
  }

  const mpBus = {
    onRoomState: mpRoomState.on,
    onPlayerState: mpPlayerState.on,
    onMessage: mpMessage.on,
    onPlayerJoin: mpPlayerJoin.on,
    onPlayerLeave: mpPlayerLeave.on,
    onPlayerStatus: mpPlayerStatus.on,
    onHostChange: mpHostChange.on,
    onLocked: mpLocked.on,
    onError: mpError.on,
    onClose: mpClose.on,
  };

  const sdk: FoundryPlaySdk = {
    protocol: 1,
    slug: boot.slug,
    lifecycle: {
      loadingProgress(progress) {
        notify("lifecycle:progress", { progress: Math.max(0, Math.min(1, Number(progress) || 0)) });
      },
      ready() {
        notify("lifecycle:ready", {});
      },
      gameplayStart() {
        notify("lifecycle:gameplayStart", {});
      },
      gameplayStop() {
        notify("lifecycle:gameplayStop", {});
      },
      onPause: cb => pauseEmitter.on(cb),
      onResume: cb => resumeEmitter.on(cb),
    },
    meter: {
      getState: () => ({ ...meter }),
      onUpdate: cb => meterEmitter.on(cb),
    },
    demo: {
      isDemo: () => !!boot.isDemo,
      getRemainingSeconds: () => (meter.kind === "demo" ? meter.remainingSeconds : null),
      triggerDemoEnd() {
        notify("demo:triggerEnd", {});
      },
      async openPurchaseModal() {
        if (!port) return { purchased: false };
        return rpc<{ purchased: boolean }>("demo:openPurchase", {});
      },
    },
    system: {
      getHints: () => ({ ...hints, inputs: { ...hints.inputs } }),
      isMuted: () => muted,
      onMuteChange: cb => muteEmitter.on(cb),
    },
    player: {
      get: () => ({ ...boot.player }),
    },
    saves: {
      async list(): Promise<SaveSlotMeta[]> {
        if (!port) {
          const slots: SaveSlotMeta[] = [];
          try {
            const prefix = `${STANDALONE_PREFIX}save:`;
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (!k?.startsWith(prefix)) continue;
              const raw = localStorage.getItem(k) || "";
              const parsed = JSON.parse(raw) as { updatedAt?: number };
              slots.push({ slot: k.slice(prefix.length), bytes: raw.length, updatedAt: parsed.updatedAt || Date.now() });
            }
          } catch {
            // ignore
          }
          return slots;
        }
        return rpc<SaveSlotMeta[]>("saves:list", {});
      },
      async load<T = unknown>(slot: string) {
        if (!port) {
          try {
            const raw = localStorage.getItem(`${STANDALONE_PREFIX}save:${slot}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw) as { data: T; updatedAt: number };
            return { data: parsed.data, updatedAt: parsed.updatedAt || Date.now(), bytes: raw.length };
          } catch {
            return null;
          }
        }
        const rec = await rpc<{ data: T; updatedAt: number; bytes: number } | null>("saves:load", { slot });
        return rec;
      },
      save<T = unknown>(slot: string, data: T, opts?: { immediate?: boolean }) {
        const elapsed = Date.now() - (lastSaveAt.get(slot) || 0);
        if (opts?.immediate || (elapsed >= SAVE_COALESCE_MS && !pendingSaves.has(slot))) {
          return writeSaveDirect(slot, data);
        }
        return new Promise<{ ok: boolean; bytesUsed: number }>((resolve, reject) => {
          const existing = pendingSaves.get(slot);
          if (existing) {
            existing.data = data;
            existing.resolvers.push({ resolve, reject });
            return;
          }
          const delay = Math.max(50, SAVE_COALESCE_MS - elapsed);
          const timer = setTimeout(() => void flushSlot(slot), delay) as unknown as number;
          pendingSaves.set(slot, { data, timer, resolvers: [{ resolve, reject }] });
        });
      },
      async delete(slot: string) {
        const queued = pendingSaves.get(slot);
        if (queued) {
          clearTimeout(queued.timer);
          pendingSaves.delete(slot);
        }
        if (!port) {
          try {
            localStorage.removeItem(`${STANDALONE_PREFIX}save:${slot}`);
          } catch {
            // ignore
          }
          return;
        }
        await rpc("saves:delete", { slot });
      },
      flush: flushAllSaves,
    },
    achievements: {
      async listUnlocked() {
        if (!port) return [...unlockedCache];
        const keys = await rpc<string[]>("achievements:list", {});
        for (const k of keys) unlockedCache.add(k);
        return keys;
      },
      async unlock(key: string) {
        const normalized = key.trim().toLowerCase();
        if (unlockedCache.has(normalized)) return { newlyUnlocked: false };
        if (!port) {
          unlockedCache.add(normalized);
          return { newlyUnlocked: true };
        }
        const res = await rpc<{ newlyUnlocked: boolean }>("achievements:unlock", { key: normalized });
        unlockedCache.add(normalized);
        return res;
      },
    },
    leaderboards: {
      async submit(boardKey: string, score: number, metadata?: Record<string, string | number>) {
        if (!port) return { accepted: true, rank: 1 };
        return rpc<{ accepted: boolean; rank?: number }>("leaderboards:submit", { boardKey, score, metadata });
      },
      async getTop(boardKey: string, opts?: { scope?: LeaderboardScope; limit?: number }): Promise<LeaderboardEntry[]> {
        if (!port) return [];
        return rpc<LeaderboardEntry[]>("leaderboards:top", {
          boardKey,
          scope: opts?.scope || "all",
          limit: opts?.limit || 10,
        });
      },
      async getPlayerRank(boardKey: string, opts?: { scope?: LeaderboardScope }): Promise<LeaderboardEntry | null> {
        if (!port) return null;
        return rpc<LeaderboardEntry | null>("leaderboards:me", {
          boardKey,
          scope: opts?.scope || "all",
        });
      },
    },
    multiplayer: {
      getPendingInviteCode: () => boot.pendingInviteCode || null,
      async listRooms(opts?: { mode?: string; bucket?: string }) {
        if (!port) return { rooms: [] as PublicRoomSummary[], waitingPlayers: 0 };
        return rpc<{ rooms: PublicRoomSummary[]; waitingPlayers: number }>("mp:listRooms", (opts || {}) as Record<string, unknown>);
      },
      async createRoom(opts?: RoomCreateOptions) {
        const snap = await rpc<Record<string, unknown>>("mp:createRoom", (opts || {}) as Record<string, unknown>);
        return createRoomHandle(snap, notify, rpc, mpBus);
      },
      async joinRoom(code: string, opts?: { asSpectator?: boolean }) {
        const snap = await rpc<Record<string, unknown>>("mp:joinRoom", { code, asSpectator: !!opts?.asSpectator });
        return createRoomHandle(snap, notify, rpc, mpBus);
      },
      async quickJoin(opts?: QuickJoinOptions) {
        const snap = await rpc<Record<string, unknown>>("mp:quickJoin", (opts || {}) as Record<string, unknown>);
        return createRoomHandle(snap, notify, rpc, mpBus);
      },
      async openInviteDialog() {
        return rpc<{ code: string; url: string }>("mp:openInviteDialog", {});
      },
      local: createLocalGamepadHelper(),
    },
  };

  return sdk;
}

let cachedInit: Promise<FoundryPlaySdk> | null = null;

/**
 * Initializes the Foundry Play SDK inside the sandboxed game iframe.
 * Automatically falls back to a standalone local mock when opened directly outside Foundry Play.
 */
export function init(opts?: { timeoutMs?: number }): Promise<FoundryPlaySdk> {
  if (cachedInit) return cachedInit;

  cachedInit = new Promise<FoundryPlaySdk>(resolve => {
    const standalone = () => {
      const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      return buildSdk(
        {
          protocol: 1,
          slug: "standalone",
          isDemo: false,
          meter: { kind: "preview", remainingSeconds: null },
          system: detectStandaloneHints(),
          player: { isSignedIn: false, id: "fp_standalone", displayName: "Player", avatarUrl: null },
          unlockedAchievements: [],
          pendingInviteCode: params?.get("room") || null,
        },
        null,
      );
    };

    if (typeof window === "undefined" || window.parent === window) {
      resolve(standalone());
      return;
    }

    let settled = false;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; protocol?: number; bootState?: BootState } | null;
      if (!data || data.type !== "foundry-play:init" || data.protocol !== 1 || !data.bootState) return;
      const transferred = event.ports?.[0] || null;
      if (!transferred) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(buildSdk(data.bootState, transferred));
    };

    window.addEventListener("message", onMessage);
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      window.removeEventListener("message", onMessage);
      resolve(standalone());
    }, opts?.timeoutMs ?? HANDSHAKE_TIMEOUT_MS);

    try {
      window.parent.postMessage({ type: "foundry-play:hello", protocol: 1 }, "*");
    } catch {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(standalone());
    }
  });

  return cachedInit;
}

/** Resets the cached SDK promise (primarily for unit tests). */
export function _resetForTesting() {
  cachedInit = null;
}

export const FoundryPlay = { init };
export default FoundryPlay;
