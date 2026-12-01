import type {
  EcdEvidenceEvent,
  FieldComicPanelInput,
  FoundryPlaySdk,
  GamepadActionDef,
  GamepadBinding,
  GamepadBindingTarget,
  GamepadButtonId,
  GamepadButtonState,
  GamepadControllerConfig,
  GamepadDeviceMap,
  GamepadSnapshot,
  GamepadStickId,
  GamepadStickState,
  InputModule,
  KidProfileContext,
  LeaderboardEntry,
  LeaderboardScope,
  MeterState,
  MultiplayerPlayer,
  MultiplayerRoom,
  ParentBreadcrumb,
  PauseReason,
  PlayerIdentity,
  PublicRoomSummary,
  QuickJoinOptions,
  ResolvedGlyphStyle,
  RoomCreateOptions,
  SaveSlotMeta,
  SystemHints,
  Unsubscribe,
  WindDownState,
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
  gamepad?: { enabled?: boolean; deadzone?: number; actions?: GamepadActionDef[] } | null;
  controller?: GamepadControllerConfig | null;
  kidProfile?: KidProfileContext | null;
  windDown?: WindDownState | null;
}

const MAX_MSG_BYTES = 4096;
const MAX_MSG_PER_SEC = 20;
const SAVE_COALESCE_MS = 2000;
const HANDSHAKE_TIMEOUT_MS = 1500;
const STANDALONE_PREFIX = "foundry-play:standalone:";
const CONTROLLER_STORAGE_KEY = "foundry-play:controller:v1";

const BTN_IDS = "south,east,west,north,lb,rb,lt,rt,select,start,l3,r3,dpad_up,dpad_down,dpad_left,dpad_right".split(",") as GamepadButtonId[];
const DPAD_GLYPHS = ["D-Up", "D-Down", "D-Left", "D-Right"];
const GLYPH_HEADS: Record<ResolvedGlyphStyle, string> = {
  xbox: "A,B,X,Y,LB,RB,LT,RT,View,Menu,LS,RS",
  playstation: "Cross,Circle,Square,Triangle,L1,R1,L2,R2,Create,Options,L3,R3",
  nintendo: "B,A,Y,X,L,R,ZL,ZR,-,+,LS,RS",
  generic: "Btn 1,Btn 2,Btn 3,Btn 4,L1,R1,L2,R2,Select,Start,L3,R3",
};
const EMPTY_BTN: GamepadButtonState = { pressed: false, justPressed: false, justReleased: false, value: 0 };
const EMPTY_STICK: GamepadStickState = { x: 0, y: 0 };

const detectGlyph = (id: string): ResolvedGlyphStyle =>
  /dualsense|dualshock|playstation|sony|054c/i.test(id)
    ? "playstation"
    : /nintendo|switch|joy-con|pro controller|057e/i.test(id)
      ? "nintendo"
      : /xbox|xinput|microsoft|045e/i.test(id)
        ? "xbox"
        : "generic";

const defaultCtrlConfig = (deadzone = 0.15): GamepadControllerConfig => ({
  glyphStyle: "auto",
  deadzone,
  invertY: false,
  rumble: true,
  devices: {},
  games: {},
});

function loadStandaloneCtrl(dz = 0.15): GamepadControllerConfig {
  try {
    const raw = typeof localStorage !== "undefined" && localStorage.getItem(CONTROLLER_STORAGE_KEY);
    if (raw) return { ...defaultCtrlConfig(dz), ...(JSON.parse(raw) as Partial<GamepadControllerConfig>) };
  } catch { /* ignore */ }
  return defaultCtrlConfig(dz);
}

function readStickAxes(
  pad: Gamepad,
  xIdx: number,
  yIdx: number,
  dz: number,
  invX?: boolean,
  invY?: boolean,
): GamepadStickState {
  const x = (pad.axes?.[xIdx] || 0) * (invX ? -1 : 1);
  const y = (pad.axes?.[yIdx] || 0) * (invY ? -1 : 1);
  const m = Math.hypot(x, y);
  if (m <= dz) return EMPTY_STICK;
  const s = Math.min(1, (m - dz) / Math.max(0.01, 1 - dz)) / m;
  return { x: x * s, y: y * s };
}

function readRawVal(pad: Gamepad, src: { type: "button"; index: number } | { type: "axis"; index: number; dir: 1 | -1 }): number {
  if (src.type === "button") {
    const b = pad.buttons?.[src.index];
    return b ? (typeof b.value === "number" ? b.value : b.pressed ? 1 : 0) : 0;
  }
  const v = (pad.axes?.[src.index] || 0) * src.dir;
  return v > 0 ? Math.min(1, v) : 0;
}

function createInputModule(
  slug: string,
  bootGamepad: BootState["gamepad"],
  initialConfig: GamepadControllerConfig,
  notify: (action: string, payload: Record<string, unknown>) => void,
  configEmitter: { on: (cb: () => void) => Unsubscribe; emit: () => void },
): { api: InputModule; applyConfig: (next: GamepadControllerConfig) => void } {
  let cfg = initialConfig;
  let actions: GamepadActionDef[] = Array.isArray(bootGamepad?.actions) ? [...bootGamepad!.actions] : [];
  const prevBtn = new Map<number, Record<string, boolean>>();
  const prevAct = new Map<number, Record<string, boolean>>();
  let lastAct = 0;

  const rawPads = (): Gamepad[] =>
    typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
      ? Array.from(navigator.getGamepads()).filter((g): g is Gamepad => !!g && g.connected !== false)
      : [];

  const resolveStyle = (pad?: Gamepad): ResolvedGlyphStyle => {
    const p = (pad && cfg.devices?.[pad.id]?.glyphStyle) || cfg.glyphStyle;
    return p && p !== "auto" ? p : pad ? detectGlyph(pad.id) : "xbox";
  };

  const vBtn = (pad: Gamepad, id: GamepadButtonId, dev?: GamepadDeviceMap) => {
    const m = dev?.buttons?.[id];
    if (m) return readRawVal(pad, m);
    const b = pad.buttons?.[BTN_IDS.indexOf(id)];
    return b ? (typeof b.value === "number" ? b.value : b.pressed ? 1 : 0) : 0;
  };

  const getBinding = (id: string): GamepadBinding | null =>
    cfg.games?.[slug]?.[id] ?? actions.find(a => a.id === id)?.default ?? null;

  const formatTarget = (t: GamepadBindingTarget, style: ResolvedGlyphStyle): string => {
    if (t === "left_stick") return "Left Stick";
    if (t === "right_stick") return "Right Stick";
    if (t === "dpad") return "D-Pad";
    const i = BTN_IDS.indexOf(t);
    return i >= 12 ? DPAD_GLYPHS[i - 12] : i >= 0 ? GLYPH_HEADS[style].split(",")[i] : t;
  };

  const api: InputModule = {
    defineActions(next) {
      actions = next.slice(0, 32).map(a => ({ ...a, kind: a.kind || "button" }));
      notify("input:actions", { actions });
      configEmitter.emit();
    },
    getActions: () => actions.map(a => ({ ...a })),
    getConnected: () => rawPads().map((p, index) => ({ index, id: p.id, glyphStyle: resolveStyle(p) })),
    poll(slot = 0): GamepadSnapshot {
      const pad = rawPads()[slot];
      const style = resolveStyle(pad);
      const btns: Record<string, GamepadButtonState> = {};
      const acts: Record<string, GamepadButtonState> = {};
      const axes: Record<string, GamepadStickState> = {};
      let sticks: Record<GamepadStickId, GamepadStickState> = { left_stick: EMPTY_STICK, right_stick: EMPTY_STICK };

      if (!pad) {
        prevBtn.delete(slot);
        prevAct.delete(slot);
      } else {
        const dev = cfg.devices?.[pad.id];
        const dz = Math.max(0, Math.min(0.5, cfg.deadzone ?? 0.15));
        const pB = prevBtn.get(slot) || {};
        const nB: Record<string, boolean> = {};
        let moved = false;

        for (const id of BTN_IDS) {
          const value = vBtn(pad, id, dev);
          const pressed = value > 0.5;
          if (pressed) moved = true;
          nB[id] = pressed;
          btns[id] = { pressed, justPressed: pressed && !pB[id], justReleased: !pressed && !!pB[id], value };
        }
        prevBtn.set(slot, nB);

        const ls = dev?.sticks?.left_stick;
        const rs = dev?.sticks?.right_stick;
        sticks = {
          left_stick: readStickAxes(pad, ls ? ls.xAxis : 0, ls ? ls.yAxis : 1, dz, ls?.invertX, Boolean(ls?.invertY) !== Boolean(cfg.invertY)),
          right_stick: readStickAxes(pad, rs ? rs.xAxis : 2, rs ? rs.yAxis : 3, dz, rs?.invertX, Boolean(rs?.invertY) !== Boolean(cfg.invertY)),
        };
        if (Math.hypot(sticks.left_stick.x, sticks.left_stick.y) > 0.2 || Math.hypot(sticks.right_stick.x, sticks.right_stick.y) > 0.2) moved = true;

        const pA = prevAct.get(slot) || {};
        const nA: Record<string, boolean> = {};
        for (const id of new Set([...actions.map(a => a.id), ...Object.keys(cfg.games?.[slug] || {})])) {
          const b = getBinding(id);
          let value = 0;
          let ax = EMPTY_STICK;
          if (typeof b === "string") {
            if (b === "left_stick" || b === "right_stick") {
              ax = sticks[b];
              value = Math.min(1, Math.hypot(ax.x, ax.y));
            } else if (b === "dpad") {
              let x = (btns.dpad_right.pressed ? 1 : 0) - (btns.dpad_left.pressed ? 1 : 0);
              let y = (btns.dpad_down.pressed ? 1 : 0) - (btns.dpad_up.pressed ? 1 : 0);
              if (x && y) { x *= 0.7071; y *= 0.7071; }
              ax = { x, y };
              value = x || y ? 1 : 0;
            } else {
              value = btns[b]?.value || 0;
            }
          } else if (b) {
            if (b.type === "stick") {
              ax = readStickAxes(pad, b.xAxis, b.yAxis, dz, b.invertX, Boolean(b.invertY) !== Boolean(cfg.invertY));
              value = Math.min(1, Math.hypot(ax.x, ax.y));
            } else {
              value = readRawVal(pad, b);
            }
          }
          const pressed = value > 0.5;
          if (pressed) moved = true;
          nA[id] = pressed;
          acts[id] = { pressed, justPressed: pressed && !pA[id], justReleased: !pressed && !!pA[id], value };
          axes[id] = ax;
        }
        prevAct.set(slot, nA);

        if (moved && Date.now() - lastAct > 15_000) {
          lastAct = Date.now();
          notify("input:activity", {});
        }
      }

      return {
        index: slot,
        connected: !!pad,
        id: pad?.id || "",
        glyphStyle: style,
        button: id => btns[id] || EMPTY_BTN,
        stick: id => sticks[id] || EMPTY_STICK,
        pressed: id => acts[id]?.pressed || false,
        justPressed: id => acts[id]?.justPressed || false,
        justReleased: id => acts[id]?.justReleased || false,
        actionValue: id => acts[id]?.value || 0,
        actionAxis: id => axes[id] || EMPTY_STICK,
      };
    },
    getBinding,
    getActionLabel(id, slot = 0) {
      const b = getBinding(id);
      if (!b) return "";
      if (typeof b === "string") return formatTarget(b, resolveStyle(rawPads()[slot]));
      return b.type === "button" ? `Btn ${b.index + 1}` : b.type === "axis" ? `Axis ${b.index}${b.dir > 0 ? "+" : "-"}` : `Axes ${b.xAxis}/${b.yAxis}`;
    },
    getButtonLabel: (t, slot = 0) => formatTarget(t, resolveStyle(rawPads()[slot])),
    rumble(slot = 0, opts) {
      if (cfg.rumble === false) return false;
      const act = (rawPads()[slot] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: Record<string, number>) => Promise<unknown> } }) | undefined)?.vibrationActuator;
      if (!act?.playEffect) return false;
      void act.playEffect("dual-rumble", {
        startDelay: 0,
        duration: Math.max(10, Math.min(2000, opts?.durationMs ?? 120)),
        strongMagnitude: Math.max(0, Math.min(1, opts?.strong ?? 0.6)),
        weakMagnitude: Math.max(0, Math.min(1, opts?.weak ?? 0.3)),
      }).catch(() => {});
      return true;
    },
    openRemapper: () => notify("input:openRemapper", {}),
    onConfigChange: cb => configEmitter.on(cb),
    onGamepadChange(cb) {
      if (typeof window === "undefined") return () => {};
      const h = () => cb(api.getConnected());
      window.addEventListener("gamepadconnected", h);
      window.addEventListener("gamepaddisconnected", h);
      return () => {
        window.removeEventListener("gamepadconnected", h);
        window.removeEventListener("gamepaddisconnected", h);
      };
    },
  };

  return {
    api,
    applyConfig(next) {
      cfg = next;
      configEmitter.emit();
    },
  };
}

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
  const inputConfigEmitter = createEmitter<[]>();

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

  const initialCtrl = boot.controller || (port ? defaultCtrlConfig(boot.gamepad?.deadzone ?? 0.15) : loadStandaloneCtrl(boot.gamepad?.deadzone ?? 0.15));
  const inputMod = createInputModule(boot.slug, boot.gamepad, initialCtrl, notify, inputConfigEmitter);
  let kidProfile: KidProfileContext | null = boot.kidProfile || null;
  let windDown: WindDownState = boot.windDown || { phase: "active", remainingSeconds: null };
  const windDownEmitter = createEmitter<[WindDownState]>();
  let ecdWindow = 0;
  let ecdCount = 0;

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
        } else if (ev === "windDown:phase") {
          windDown = {
            phase: (data.phase as WindDownState["phase"]) || windDown.phase,
            remainingSeconds: typeof data.remainingSeconds === "number" ? data.remainingSeconds : null,
          };
          windDownEmitter.emit(windDown);
        } else if (ev === "kids:profile" && data.profile) {
          kidProfile = data.profile as KidProfileContext;
        } else if (ev === "input:config") {
          inputMod.applyConfig(data as unknown as GamepadControllerConfig);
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
    protocolVersion: 2,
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
        if (kidProfile) return { purchased: false, blockedByKidGuard: true };
        if (!port) return { purchased: false };
        return rpc<{ purchased: boolean; blockedByKidGuard?: boolean }>("demo:openPurchase", {});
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
    kids: {
      isKidSession: () => Boolean(kidProfile),
      getProfile: () =>
        kidProfile
          ? {
              ...kidProfile,
              approvedAgeBands: [...kidProfile.approvedAgeBands],
              skillHints: { ...kidProfile.skillHints },
              allowedSensors: { ...kidProfile.allowedSensors },
            }
          : null,
    },
    windDown: {
      getPhase: () => ({ ...windDown }),
      onPhase: cb => windDownEmitter.on(cb),
      async completeTuckIn() {
        await flushAllSaves();
        if (!port) return { saved: true };
        return rpc<{ saved: boolean }>("windDown:completeTuckIn", {});
      },
    },
    metrics: {
      emitEvidence(evt: EcdEvidenceEvent) {
        if (!port) return;
        const now = Date.now();
        if (now - ecdWindow >= 60_000) {
          ecdWindow = now;
          ecdCount = 0;
        }
        if (ecdCount >= 60) return;
        ecdCount++;
        notify("metrics:emitEvidence", evt as unknown as Record<string, unknown>);
      },
    },
    artifacts: {
      async publishPanel(panel: FieldComicPanelInput) {
        if (!port) return { ok: true, panelIndex: panel.panelIndex };
        return rpc<{ ok: boolean; panelIndex: number }>("artifacts:publishPanel", panel as unknown as Record<string, unknown>);
      },
    },
    coPlay: {
      async createHouseholdRoom(opts?: { initialState?: Record<string, unknown> }) {
        const snap = await rpc<Record<string, unknown>>("coPlay:createRoom", (opts || {}) as Record<string, unknown>);
        return createRoomHandle(snap, notify, rpc, mpBus);
      },
      async joinHouseholdRoom(code: string) {
        const snap = await rpc<Record<string, unknown>>("coPlay:joinRoom", { code });
        return createRoomHandle(snap, notify, rpc, mpBus);
      },
      async getBreadcrumbs() {
        if (!port) return [] as ParentBreadcrumb[];
        return rpc<ParentBreadcrumb[]>("coPlay:getBreadcrumbs", {});
      },
      async ackBreadcrumb(id: string) {
        if (!port) return;
        await rpc("coPlay:ackBreadcrumb", { id });
      },
    },
    input: inputMod.api,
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
