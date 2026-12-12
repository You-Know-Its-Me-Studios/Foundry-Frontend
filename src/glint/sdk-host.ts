import {
  glintSdkApi,
  type GlintMeterState,
  type GlintRoomChatMessage,
  type GlintRoomPlayer,
  type GlintRoomVoicePeer,
  type GlintSaveConflict,
  type GlintSdkBoot,
} from "./api";
import {
  kidsApi,
  type KidProfileContext,
  type WindDownState,
} from "./kids/api";
import {
  loadLocalControllerSettings,
  mergeControllerSettings,
  type GlintControllerSettings,
  type GlintGamepadActionDef,
  type GlintManifestGamepadConfig,
} from "./controller";
import { detectGlintDeviceClass, isGlintTouchDevice } from "./surface";

export type HostKidContext = {
  sessionId: string;
  profile: KidProfileContext;
  initialWindDown: WindDownState;
};

export type SdkAchievementToast = { key: string; name: string; description: string; icon: string | null };
export type SdkRoomInvite = { code: string; url: string };
export type HostPlayerIdentity = { isSignedIn: boolean; id: string; displayName: string; avatarUrl: string | null };
export type HostRoomSnapshot = {
  code: string;
  selfId: string;
  hostId: string | null;
  locked: boolean;
  players: GlintRoomPlayer[];
  spectators: GlintRoomPlayer[];
  chatHistory: GlintRoomChatMessage[];
  voicePeers: GlintRoomVoicePeer[];
};

export type GlintSdkHostCallbacks = {
  onLoadingProgress: (progress: number) => void;
  onReady: () => void;
  onGameplayChange?: (active: boolean) => void;
  onAchievementUnlock: (achievement: SdkAchievementToast) => void;
  onDemoTriggerEnd: () => void;
  onOpenPurchase: () => Promise<boolean>;
  onOpenInvite: (invite: SdkRoomInvite) => void;
  onPlayerReady?: (player: HostPlayerIdentity) => void;
  onRoomChange?: (room: HostRoomSnapshot | null) => void;
  onRoomChat?: (message: GlintRoomChatMessage) => void;
  onRoomChatError?: (message: string) => void;
  onVoicePeersChange?: (peers: GlintRoomVoicePeer[]) => void;
  onVoiceStatusChange?: (status: { playerId: string; muted: boolean; speaking: boolean }) => void;
  onControllerBoot?: (info: { settings: GlintControllerSettings; gamepadEnabled: boolean; actions: GlintGamepadActionDef[] }) => void;
  onInputActions?: (actions: GlintGamepadActionDef[]) => void;
  onOpenControllerRemapper?: () => void;
  onActivity?: () => void;
  onSaveStatus?: (status: { saving: boolean; savedAt: number | null; error: string | null }) => void;
  onSaveConflicts?: (conflicts: GlintSaveConflict[]) => void;
  onWindDownTuckIn?: () => void;
  onFieldPanelPublished?: (info: { panelIndex: number }) => void;
  onBootReady?: (boot: GlintSdkBoot) => void;
  onRuntimeError?: (error: { message: string; stack: string; at?: string }) => void;
};

export interface GlintSdkHostController {
  handleWindowMessage: (event: MessageEvent) => void;
  setPaused: (paused: boolean, reason?: "tab_hidden" | "host_overlay" | "demo" | "free-hours") => void;
  setMuted: (muted: boolean) => void;
  updateMeter: (meter: GlintMeterState) => void;
  updateWindDown: (windDown: WindDownState) => void;
  updateControllerConfig: (settings: GlintControllerSettings) => void;
  sendRoomChat: (text: string, quick?: boolean) => boolean;
  sendVoiceStatus: (muted: boolean, speaking: boolean) => void;
  hasConnectedSdk: () => boolean;
  awaitSaveFlush: (timeoutMs?: number) => Promise<{ saved: boolean; savedAt: number | null; error: string | null }>;
  retryLastSave: () => Promise<{ saved: boolean; savedAt: number | null; error: string | null }>;
  destroy: () => void;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function detectSystemHints(muted: boolean) {
  const device = detectGlintDeviceClass();
  const touch =
    typeof window !== "undefined" &&
    ("ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0 || isGlintTouchDevice());
  const mobile = device === "mobile";
  const reducedMotion =
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return {
    device,
    inputs: {
      touch,
      mouse: !isGlintTouchDevice(),
      keyboard: !mobile,
      gamepad: typeof navigator !== "undefined" && typeof navigator.getGamepads === "function",
    },
    reducedMotion,
    maxDpr: mobile ? 2 : Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1),
    locale: typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US",
    environment: "production",
    muted,
  };
}

/**
 * Host-side MessageChannel bridge for `@foundry-ykims/foundry/glint` running inside the sandboxed game iframe.
 * Handles lifecycle, mute, saves, achievements, leaderboards, and the authenticated WebSocket
 * connection for online multiplayer rooms (with zero-copy ArrayBuffer forwarding, room text chat,
 * and Cloudflare Realtime voice peer sync).
 */
export function createGlintSdkHost(opts: {
  slug: string;
  mode: "game" | "demo";
  gamesOrigin: string;
  initialMeter: GlintMeterState;
  initialMuted: boolean;
  initialGamepad?: GlintManifestGamepadConfig | null;
  initialController?: GlintControllerSettings;
  inviteCode: string | null;
  kidContext?: HostKidContext | null;
  getFrame: () => HTMLIFrameElement | null;
  callbacks: GlintSdkHostCallbacks;
}): GlintSdkHostController {
  let port: MessagePort | null = null;
  let destroyed = false;
  let currentMeter: GlintMeterState = opts.initialMeter;
  let currentKidProfile: KidProfileContext | null = opts.kidContext?.profile || null;
  let currentWindDown: WindDownState | null = opts.kidContext?.initialWindDown || null;
  let currentMuted = opts.initialMuted;
  let currentController: GlintControllerSettings = opts.initialController || loadLocalControllerSettings();
  let roomSocket: WebSocket | null = null;
  let activeRoomCode: string | null = null;
  let currentRoom: HostRoomSnapshot | null = null;
  const inFlightSaves = new Set<Promise<void>>();
  let lastSaveAt: number | null = null;
  let ecdWindowStart = 0;
  let ecdWindowCount = 0;
  let lastSaveError: string | null = null;
  let lastFailedSave: { slot: string; data: unknown; meta?: { label?: string; summary?: string } } | null = null;
  let saveFlushWaiters: Array<() => void> = [];
  const notifySaveWaiters = () => {
    const list = saveFlushWaiters;
    saveFlushWaiters = [];
    for (const resolve of list) resolve();
  };

  // Start fetching boot state immediately alongside iframe load.
  const bootPromise: Promise<GlintSdkBoot | null> = glintSdkApi
    .boot(opts.slug)
    .then(boot => {
      if (!destroyed && boot) opts.callbacks.onBootReady?.(boot);
      if (!destroyed && boot?.player) opts.callbacks.onPlayerReady?.(boot.player);
      if (!destroyed && boot?.saveConflicts?.length) opts.callbacks.onSaveConflicts?.(boot.saveConflicts);
      if (!destroyed && boot) {
        currentController = mergeControllerSettings(currentController, boot.controller);
        const actions = Array.isArray(boot.gamepad?.actions) ? boot.gamepad!.actions : Array.isArray(opts.initialGamepad?.actions) ? opts.initialGamepad!.actions : [];
        opts.callbacks.onControllerBoot?.({
          settings: currentController,
          gamepadEnabled: Boolean(boot.gamepadEnabled),
          actions,
        });
      }
      return boot;
    })
    .catch(() => null);

  const emitRoom = () => {
    if (destroyed) return;
    opts.callbacks.onRoomChange?.(currentRoom ? { ...currentRoom, players: [...currentRoom.players], spectators: [...currentRoom.spectators], chatHistory: [...currentRoom.chatHistory], voicePeers: [...currentRoom.voicePeers] } : null);
  };

  const post = (msg: Record<string, unknown>, transfer?: Transferable[]) => {
    if (destroyed || !port) return;
    if (transfer?.length) port.postMessage(msg, transfer);
    else port.postMessage(msg);
  };

  const reply = (reqId: string, ok: boolean, data?: unknown, error?: string) => {
    post({ kind: "response", reqId, ok, ...(ok ? { data } : { error: error || "Request failed." }) });
  };

  const closeRoom = () => {
    if (roomSocket) {
      try {
        if (roomSocket.readyState === WebSocket.OPEN) roomSocket.send(JSON.stringify({ type: "leave" }));
        roomSocket.close(1000, "Session closed");
      } catch {
        // ignore close errors
      }
      roomSocket = null;
    }
    activeRoomCode = null;
    if (currentRoom) {
      currentRoom = null;
      emitRoom();
    }
  };

  const connectRoom = (wsUrl: string, code: string) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      closeRoom();
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      roomSocket = ws;
      activeRoomCode = code;
      let settled = false;

      ws.onmessage = event => {
        if (destroyed || roomSocket !== ws) return;
        if (event.data instanceof ArrayBuffer) {
          const buf = new Uint8Array(event.data);
          if (buf.length < 4 || buf[0] !== 1) return;
          const fromLen = buf[2];
          const typeLenAt = 3 + fromLen;
          if (typeLenAt >= buf.length) return;
          const from = dec.decode(buf.subarray(3, typeLenAt));
          const typeLen = buf[typeLenAt];
          const payloadAt = typeLenAt + 1 + typeLen;
          if (payloadAt > buf.length) return;
          const msgType = dec.decode(buf.subarray(typeLenAt + 1, payloadAt));
          const payload = buf.slice(payloadAt);
          post({ kind: "event", event: "mp:message", data: { from, type: msgType, payload: payload.buffer, binary: true } }, [payload.buffer]);
          return;
        }
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === "welcome") {
            const offset = typeof msg.serverTime === "number" ? msg.serverTime - Date.now() : 0;
            const snapshot = { ...msg, serverTimeOffsetMs: offset };
            currentRoom = {
              code: String(msg.code || code),
              selfId: String(msg.selfId || ""),
              hostId: typeof msg.hostId === "string" ? msg.hostId : null,
              locked: Boolean(msg.locked),
              players: Array.isArray(msg.players) ? (msg.players as GlintRoomPlayer[]) : [],
              spectators: Array.isArray(msg.spectators) ? (msg.spectators as GlintRoomPlayer[]) : [],
              chatHistory: Array.isArray(msg.chatHistory) ? (msg.chatHistory as GlintRoomChatMessage[]) : [],
              voicePeers: Array.isArray(msg.voicePeers) ? (msg.voicePeers as GlintRoomVoicePeer[]) : [],
            };
            emitRoom();
            if (!settled) {
              settled = true;
              resolve(snapshot);
            } else {
              post({ kind: "event", event: "mp:welcome", data: snapshot });
            }
          } else if (msg.type === "room_state") {
            post({ kind: "event", event: "mp:room_state", data: { state: msg.state, patch: msg.patch } });
          } else if (msg.type === "player_state") {
            post({ kind: "event", event: "mp:player_state", data: { playerId: msg.playerId, state: msg.state } });
          } else if (msg.type === "msg") {
            post({ kind: "event", event: "mp:message", data: { from: msg.from, type: msg.msgType, payload: msg.payload, binary: false } });
          } else if (msg.type === "player_join") {
            const player = msg.player as GlintRoomPlayer | undefined;
            if (currentRoom && player?.id) {
              currentRoom.players = [...currentRoom.players.filter(p => p.id !== player.id), player];
              emitRoom();
            }
            post({ kind: "event", event: "mp:player_join", data: msg.player });
          } else if (msg.type === "player_leave") {
            const leftId = String(msg.playerId || "");
            if (currentRoom && leftId) {
              currentRoom.players = currentRoom.players.filter(p => p.id !== leftId);
              currentRoom.voicePeers = currentRoom.voicePeers.filter(p => p.playerId !== leftId);
              emitRoom();
            }
            post({ kind: "event", event: "mp:player_leave", data: { playerId: msg.playerId, reason: msg.reason } });
          } else if (msg.type === "player_status") {
            const pid = String(msg.playerId || "");
            const status = msg.status as GlintRoomPlayer["status"];
            if (currentRoom && pid && status) {
              currentRoom.players = currentRoom.players.map(p => (p.id === pid ? { ...p, status } : p));
              emitRoom();
            }
            post({ kind: "event", event: "mp:player_status", data: { playerId: msg.playerId, status: msg.status } });
          } else if (msg.type === "host_change") {
            const nextHost = typeof msg.hostId === "string" ? msg.hostId : null;
            if (currentRoom) {
              currentRoom.hostId = nextHost;
              currentRoom.players = currentRoom.players.map(p => ({ ...p, isHost: p.id === nextHost }));
              emitRoom();
            }
            post({ kind: "event", event: "mp:host_change", data: { hostId: msg.hostId } });
          } else if (msg.type === "locked") {
            if (currentRoom) {
              currentRoom.locked = !!msg.locked;
              emitRoom();
            }
            post({ kind: "event", event: "mp:locked", data: { locked: !!msg.locked } });
          } else if (msg.type === "chat" && msg.message) {
            const chatMsg = msg.message as GlintRoomChatMessage;
            if (currentRoom) {
              currentRoom.chatHistory = [...currentRoom.chatHistory.slice(-49), chatMsg];
            }
            opts.callbacks.onRoomChat?.(chatMsg);
          } else if (msg.type === "voice_peers" && Array.isArray(msg.peers)) {
            const peers = msg.peers as GlintRoomVoicePeer[];
            if (currentRoom) {
              currentRoom.voicePeers = peers;
              emitRoom();
            }
            opts.callbacks.onVoicePeersChange?.(peers);
          } else if (msg.type === "voice_status") {
            const update = {
              playerId: String(msg.playerId || ""),
              muted: Boolean(msg.muted),
              speaking: Boolean(msg.speaking),
            };
            if (currentRoom && update.playerId) {
              currentRoom.voicePeers = currentRoom.voicePeers.map(p =>
                p.playerId === update.playerId ? { ...p, muted: update.muted, speaking: update.speaking } : p,
              );
              emitRoom();
            }
            opts.callbacks.onVoiceStatusChange?.(update);
          } else if (msg.type === "error") {
            if (msg.code === "CHAT_RATE_LIMIT") {
              opts.callbacks.onRoomChatError?.(String(msg.message || "Slow down before sending another message."));
            } else {
              post({ kind: "event", event: "mp:error", data: { code: msg.code, message: msg.message } });
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error("Could not connect to multiplayer room."));
        }
      };

      ws.onclose = () => {
        if (roomSocket === ws) {
          roomSocket = null;
          activeRoomCode = null;
          if (currentRoom) {
            currentRoom = null;
            emitRoom();
          }
        }
        if (!settled) {
          settled = true;
          reject(new Error("Multiplayer room connection closed."));
        } else {
          post({ kind: "event", event: "mp:closed", data: {} });
        }
      };
    });

  const handlePortMessage = async (event: MessageEvent) => {
    if (destroyed) return;
    const msg = event.data as Record<string, unknown> | null;
    if (!msg || typeof msg !== "object") return;

    // Fire-and-forget notifications
    if (msg.kind === "notify") {
      const action = String(msg.action || "");
      const payload = (msg.payload || {}) as Record<string, unknown>;
      if (action === "lifecycle:progress" && typeof payload.progress === "number") {
        opts.callbacks.onLoadingProgress(Math.max(0, Math.min(1, payload.progress)));
      } else if (action === "lifecycle:ready") {
        opts.callbacks.onReady();
      } else if (action === "lifecycle:gameplayStart") {
        opts.callbacks.onGameplayChange?.(true);
      } else if (action === "lifecycle:gameplayStop") {
        opts.callbacks.onGameplayChange?.(false);
      } else if (action === "demo:triggerEnd") {
        opts.callbacks.onDemoTriggerEnd();
      } else if (action === "input:actions" && Array.isArray(payload.actions)) {
        opts.callbacks.onInputActions?.(payload.actions as GlintGamepadActionDef[]);
      } else if (action === "input:openRemapper") {
        opts.callbacks.onOpenControllerRemapper?.();
      } else if (action === "input:activity") {
        opts.callbacks.onActivity?.();
      } else if (action === "metrics:emitEvidence" && opts.kidContext) {
        const now = Date.now();
        if (now - ecdWindowStart >= 60_000) {
          ecdWindowStart = now;
          ecdWindowCount = 0;
        }
        if (ecdWindowCount < 60) {
          ecdWindowCount++;
          void kidsApi
            .emitEvidence(opts.slug, { ...payload, sessionId: opts.kidContext.sessionId })
            .then(res => {
              if (currentKidProfile && res?.skillHints) {
                currentKidProfile = { ...currentKidProfile, skillHints: res.skillHints };
                post({ kind: "event", event: "kids:profile", data: { profile: currentKidProfile } });
              }
            })
            .catch(() => {});
        }
      } else if (action === "mp:setRoomState" && roomSocket?.readyState === WebSocket.OPEN) {
        roomSocket.send(JSON.stringify({ type: "set_room_state", patch: payload.patch }));
      } else if (action === "mp:setPlayerState" && roomSocket?.readyState === WebSocket.OPEN) {
        roomSocket.send(JSON.stringify({ type: "set_player_state", patch: payload.patch }));
      } else if (action === "mp:setLocked" && roomSocket?.readyState === WebSocket.OPEN) {
        roomSocket.send(JSON.stringify({ type: "set_locked", locked: !!payload.locked }));
      } else if (action === "mp:send" && roomSocket?.readyState === WebSocket.OPEN) {
        if (payload.binary && payload.buffer instanceof ArrayBuffer) {
          const targetBytes = enc.encode(String(payload.to || "all"));
          const typeBytes = enc.encode(String(payload.type || ""));
          const raw = new Uint8Array(payload.buffer);
          const frame = new Uint8Array(3 + targetBytes.length + 1 + typeBytes.length + raw.length);
          frame[0] = 1;
          frame[1] = payload.reliable === false ? 0 : 1;
          frame[2] = targetBytes.length;
          frame.set(targetBytes, 3);
          frame[3 + targetBytes.length] = typeBytes.length;
          frame.set(typeBytes, 4 + targetBytes.length);
          frame.set(raw, 4 + targetBytes.length + typeBytes.length);
          roomSocket.send(frame);
        } else {
          roomSocket.send(
            JSON.stringify({
              type: "msg",
              to: String(payload.to || "all"),
              msgType: String(payload.type || ""),
              payload: payload.payload ?? null,
            }),
          );
        }
      }
      return;
    }

    // Request / Response RPC
    if (msg.kind === "request" && typeof msg.reqId === "string") {
      const reqId = msg.reqId;
      const action = String(msg.action || "");
      const payload = (msg.payload || {}) as Record<string, unknown>;
      try {
        switch (action) {
          case "saves:list": {
            const res = await glintSdkApi.listSaves(opts.slug);
            reply(reqId, true, res.slots);
            break;
          }
          case "saves:load": {
            const res = await glintSdkApi.loadSave(opts.slug, String(payload.slot || "main"));
            reply(reqId, true, res.save);
            break;
          }
          case "saves:save": {
            const slot = String(payload.slot || "main");
            const meta =
              typeof payload.label === "string" || typeof payload.summary === "string"
                ? {
                    ...(typeof payload.label === "string" ? { label: payload.label } : {}),
                    ...(typeof payload.summary === "string" ? { summary: payload.summary } : {}),
                  }
                : undefined;
            opts.callbacks.onSaveStatus?.({ saving: true, savedAt: lastSaveAt, error: null });
            const op = (async () => {
              try {
                const res = meta
                  ? await glintSdkApi.writeSave(opts.slug, slot, payload.data, meta)
                  : await glintSdkApi.writeSave(opts.slug, slot, payload.data);
                lastSaveAt = res.updatedAt || Date.now();
                lastSaveError = null;
                lastFailedSave = null;
                opts.callbacks.onSaveStatus?.({ saving: false, savedAt: lastSaveAt, error: null });
                reply(reqId, true, { ok: res.ok, bytesUsed: res.bytesUsed, updatedAt: res.updatedAt });
              } catch (saveErr) {
                const message = saveErr instanceof Error ? saveErr.message : "Could not save progress.";
                lastSaveError = message;
                lastFailedSave = { slot, data: payload.data, meta };
                opts.callbacks.onSaveStatus?.({ saving: false, savedAt: lastSaveAt, error: message });
                reply(reqId, false, undefined, message);
              } finally {
                notifySaveWaiters();
              }
            })();
            inFlightSaves.add(op);
            void op.finally(() => inFlightSaves.delete(op));
            await op;
            break;
          }
          case "saves:delete": {
            await glintSdkApi.deleteSave(opts.slug, String(payload.slot || "main"));
            reply(reqId, true, { deleted: true });
            break;
          }
          case "achievements:list": {
            const res = await glintSdkApi.listUnlocked(opts.slug);
            reply(reqId, true, res.keys);
            break;
          }
          case "achievements:unlock": {
            const res = await glintSdkApi.unlockAchievement(opts.slug, String(payload.key || ""));
            if (res.newlyUnlocked && res.achievement) opts.callbacks.onAchievementUnlock(res.achievement);
            reply(reqId, true, { newlyUnlocked: res.newlyUnlocked });
            break;
          }
          case "leaderboards:submit": {
            if (opts.kidContext) throw new Error("Leaderboards are disabled in Kids Mode.");
            const res = await glintSdkApi.submitScore(
              opts.slug,
              String(payload.boardKey || ""),
              Number(payload.score),
              payload.metadata as Record<string, string | number> | undefined,
            );
            reply(reqId, true, { accepted: res.accepted, rank: res.rank });
            break;
          }
          case "leaderboards:top": {
            if (opts.kidContext) throw new Error("Leaderboards are disabled in Kids Mode.");
            const res = await glintSdkApi.topScores(
              opts.slug,
              String(payload.boardKey || ""),
              (payload.scope as "all" | "weekly" | "daily") || "all",
              typeof payload.limit === "number" ? payload.limit : 10,
            );
            reply(reqId, true, res.entries);
            break;
          }
          case "leaderboards:me": {
            if (opts.kidContext) throw new Error("Leaderboards are disabled in Kids Mode.");
            const res = await glintSdkApi.myRank(
              opts.slug,
              String(payload.boardKey || ""),
              (payload.scope as "all" | "weekly" | "daily") || "all",
            );
            reply(reqId, true, res.entry);
            break;
          }
          case "demo:openPurchase": {
            if (opts.kidContext) {
              reply(reqId, true, { purchased: false, blockedByKidGuard: true });
              break;
            }
            const purchased = await opts.callbacks.onOpenPurchase();
            reply(reqId, true, { purchased });
            break;
          }
          case "mp:listRooms": {
            if (opts.kidContext) throw new Error("Public multiplayer is disabled in Kids Mode. Use sdk.coPlay.");
            const mode = typeof payload.mode === "string" ? payload.mode : typeof payload.bucket === "string" ? payload.bucket : undefined;
            const res = await glintSdkApi.listRooms(opts.slug, mode);
            reply(reqId, true, res);
            break;
          }
          case "mp:createRoom": {
            if (opts.kidContext) throw new Error("Public multiplayer is disabled in Kids Mode. Use sdk.coPlay.");
            const created = await glintSdkApi.createRoom(opts.slug, payload);
            const welcome = await connectRoom(created.wsUrl, created.code);
            reply(reqId, true, welcome);
            break;
          }
          case "mp:joinRoom": {
            if (opts.kidContext) throw new Error("Public multiplayer is disabled in Kids Mode. Use sdk.coPlay.");
            const joined = await glintSdkApi.joinRoom(opts.slug, String(payload.code || ""), !!payload.asSpectator);
            const welcome = await connectRoom(joined.wsUrl, joined.code);
            reply(reqId, true, welcome);
            break;
          }
          case "mp:quickJoin": {
            if (opts.kidContext) throw new Error("Public multiplayer is disabled in Kids Mode. Use sdk.coPlay.");
            const joined = await glintSdkApi.quickJoin(opts.slug, payload);
            const welcome = await connectRoom(joined.wsUrl, joined.code);
            reply(reqId, true, welcome);
            break;
          }
          case "mp:leave": {
            closeRoom();
            reply(reqId, true, { left: true });
            break;
          }
          case "mp:openInviteDialog": {
            if (opts.kidContext) throw new Error("Public invite dialogs are disabled in Kids Mode.");
            if (!activeRoomCode) throw new Error("Join or create a room before inviting players.");
            const basePath = window.location.pathname.replace(/\/play\/?$/, "");
            const url = `${window.location.origin}${basePath}?room=${encodeURIComponent(activeRoomCode)}`;
            opts.callbacks.onOpenInvite({ code: activeRoomCode, url });
            reply(reqId, true, { code: activeRoomCode, url });
            break;
          }
          case "kids:getProfile": {
            reply(reqId, true, currentKidProfile);
            break;
          }
          case "windDown:completeTuckIn": {
            if (!opts.kidContext) {
              reply(reqId, true, { saved: true });
              break;
            }
            if (inFlightSaves.size > 0) await Promise.allSettled([...inFlightSaves]);
            await kidsApi.heartbeat(opts.slug, {
              sessionId: opts.kidContext.sessionId,
              seconds: 0,
              tuckInCompleted: true,
            });
            opts.callbacks.onWindDownTuckIn?.();
            reply(reqId, true, { saved: !lastSaveError });
            break;
          }
          case "artifacts:publishPanel": {
            if (!opts.kidContext) throw new Error("Field Comic panels are available only in Kids Mode.");
            const res = await kidsApi.publishPanel(opts.slug, {
              ...payload,
              sessionId: opts.kidContext.sessionId,
            });
            opts.callbacks.onFieldPanelPublished?.({ panelIndex: res.panelIndex });
            reply(reqId, true, { ok: res.ok, panelIndex: res.panelIndex });
            break;
          }
          case "coPlay:createRoom": {
            if (!opts.kidContext) throw new Error("Household Co-Play is available only in Kids Mode.");
            const created = await kidsApi.kidCreateCoPlayRoom(
              opts.slug,
              payload.initialState as Record<string, unknown> | undefined,
            );
            const welcome = await connectRoom(created.wsUrl, created.code);
            reply(reqId, true, welcome);
            break;
          }
          case "coPlay:joinRoom": {
            if (!opts.kidContext) throw new Error("Household Co-Play is available only in Kids Mode.");
            const joined = await kidsApi.kidJoinCoPlayRoom(opts.slug, String(payload.code || ""));
            const welcome = await connectRoom(joined.wsUrl, joined.code);
            reply(reqId, true, welcome);
            break;
          }
          case "coPlay:getBreadcrumbs": {
            if (!opts.kidContext) {
              reply(reqId, true, []);
              break;
            }
            const res = await kidsApi.kidBreadcrumbs(opts.slug);
            reply(reqId, true, res.items);
            break;
          }
          case "coPlay:ackBreadcrumb": {
            if (opts.kidContext) {
              await kidsApi.ackKidBreadcrumb(String(payload.id || ""));
            }
            reply(reqId, true, { acknowledged: true });
            break;
          }
          case "telemetry:error":
          case "telemetry:crash": {
            const message = String(payload.message || payload.error || "Runtime error").trim().slice(0, 400);
            const stack = String(payload.stack || "").trim().slice(0, 1500);
            if (message) {
              opts.callbacks.onRuntimeError?.({ message, stack, at: new Date().toISOString() });
            }
            reply(reqId, true, { recorded: true });
            break;
          }
          default:
            reply(reqId, false, undefined, `Unknown SDK action: ${action}`);
        }
      } catch (error) {
        reply(reqId, false, undefined, error instanceof Error ? error.message : "SDK request failed.");
      }
    }
  };

  return {
    handleWindowMessage(event: MessageEvent) {
      if (destroyed) return;
      const frame = opts.getFrame();
      if (event.origin !== opts.gamesOrigin || event.source !== frame?.contentWindow) return;
      if (event.data?.type !== "glint:hello" || event.data?.protocol !== 1) return;

      void bootPromise.then(boot => {
        if (destroyed || opts.getFrame() !== frame || !frame?.contentWindow) return;
        port?.close();
        const channel = new MessageChannel();
        port = channel.port1;
        port.onmessage = e => void handlePortMessage(e);
        const meterSnapshot = {
          kind: currentMeter.kind,
          remainingSeconds: "remaining" in currentMeter ? currentMeter.remaining : null,
        };
        const bootState = {
          protocol: 1,
          slug: opts.slug,
          isDemo: opts.kidContext ? false : opts.mode === "demo",
          meter: meterSnapshot,
          system: detectSystemHints(currentMuted),
          player: boot?.player || { isSignedIn: false, id: "fp_guest", displayName: currentKidProfile?.nickname || "Guest", avatarUrl: null },
          unlockedAchievements: boot?.unlockedAchievements || [],
          pendingInviteCode: opts.kidContext ? null : opts.inviteCode,
          gamepad: boot?.gamepad || opts.initialGamepad || null,
          controller: currentController,
          kidProfile: currentKidProfile,
          windDown: currentWindDown
            ? { phase: currentWindDown.phase, remainingSeconds: currentWindDown.remainingSeconds }
            : null,
        };
        frame.contentWindow.postMessage({ type: "glint:init", protocol: 1, bootState }, opts.gamesOrigin, [channel.port2]);
      });
    },
    setPaused(paused, reason = "tab_hidden") {
      if (roomSocket?.readyState === WebSocket.OPEN) {
        roomSocket.send(JSON.stringify({ type: "status", status: paused ? "away" : "active" }));
      }
      post({ kind: "event", event: paused ? "lifecycle:pause" : "lifecycle:resume", data: paused ? { reason } : {} });
    },
    setMuted(muted) {
      currentMuted = muted;
      post({ kind: "event", event: "system:mute", data: { muted } });
    },
    updateMeter(meter) {
      currentMeter = meter;
      post({
        kind: "event",
        event: "meter:update",
        data: { kind: meter.kind, remainingSeconds: "remaining" in meter ? meter.remaining : null },
      });
    },
    updateWindDown(windDown) {
      currentWindDown = windDown;
      post({
        kind: "event",
        event: "windDown:phase",
        data: { phase: windDown.phase, remainingSeconds: windDown.remainingSeconds },
      });
    },
    updateControllerConfig(settings) {
      currentController = settings;
      post({ kind: "event", event: "input:config", data: settings as unknown as Record<string, unknown> });
    },
    sendRoomChat(text, quick = false) {
      if (!roomSocket || roomSocket.readyState !== WebSocket.OPEN) return false;
      const trimmed = text.trim().slice(0, 280);
      if (!trimmed) return false;
      roomSocket.send(JSON.stringify({ type: "chat", text: trimmed, ...(quick ? { quick: true } : {}) }));
      return true;
    },
    sendVoiceStatus(muted, speaking) {
      if (!roomSocket || roomSocket.readyState !== WebSocket.OPEN) return;
      roomSocket.send(JSON.stringify({ type: "voice_status", muted, speaking: !muted && speaking }));
    },
    hasConnectedSdk() {
      return port !== null;
    },
    async awaitSaveFlush(timeoutMs = 3500) {
      if (inFlightSaves.size === 0) {
        // Give the game ~400ms after receiving lifecycle:pause to initiate a checkpoint save if it wants to.
        await new Promise<void>(resolve => window.setTimeout(resolve, 400));
      }
      if (inFlightSaves.size > 0) {
        await Promise.race([
          Promise.allSettled([...inFlightSaves]),
          new Promise<void>(resolve => window.setTimeout(resolve, Math.max(500, timeoutMs - 400))),
        ]);
      }
      return { saved: !lastSaveError, savedAt: lastSaveAt, error: lastSaveError };
    },
    async retryLastSave() {
      if (!lastFailedSave) {
        return { saved: !lastSaveError, savedAt: lastSaveAt, error: lastSaveError };
      }
      const { slot, data, meta } = lastFailedSave;
      opts.callbacks.onSaveStatus?.({ saving: true, savedAt: lastSaveAt, error: null });
      try {
        const res = await glintSdkApi.writeSave(opts.slug, slot, data, meta);
        lastSaveAt = res.updatedAt || Date.now();
        lastSaveError = null;
        lastFailedSave = null;
        opts.callbacks.onSaveStatus?.({ saving: false, savedAt: lastSaveAt, error: null });
        return { saved: true, savedAt: lastSaveAt, error: null };
      } catch (saveErr) {
        const message = saveErr instanceof Error ? saveErr.message : "Could not save progress.";
        lastSaveError = message;
        opts.callbacks.onSaveStatus?.({ saving: false, savedAt: lastSaveAt, error: message });
        return { saved: false, savedAt: lastSaveAt, error: message };
      }
    },
    destroy() {
      destroyed = true;
      notifySaveWaiters();
      closeRoom();
      port?.close();
      port = null;
    },
  };
}
