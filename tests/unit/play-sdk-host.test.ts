import { afterEach, describe, expect, it, vi } from "vitest";
import { playSdkApi } from "../../src/play/api";
import { createPlaySdkHost } from "../../src/play/sdk-host";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Play SDK host MessageChannel bridge", () => {
  it("completes foundry-play:hello handshake, forwards mute/pause/meter events, and handles SDK RPCs", async () => {
    vi.spyOn(playSdkApi, "boot").mockResolvedValue({
      gameId: "g1",
      slug: "neon-drift",
      player: { isSignedIn: true, id: "fp_abc123", displayName: "Josh", avatarUrl: null },
      saves: [],
      unlockedAchievements: ["first_win"],
      achievements: [],
      multiplayer: null,
    });
    const saveSpy = vi.spyOn(playSdkApi, "writeSave").mockResolvedValue({
      ok: true,
      slot: "main",
      bytes: 16,
      bytesUsed: 16,
      updatedAt: 1700000000000,
    });
    vi.spyOn(playSdkApi, "unlockAchievement").mockResolvedValue({
      newlyUnlocked: true,
      achievement: { key: "speedrun", name: "Speed Demon", description: "Under 30s", icon: null },
    });

    const onLoadingProgress = vi.fn();
    const onReady = vi.fn();
    const onAchievementUnlock = vi.fn();
    const onDemoTriggerEnd = vi.fn();
    const onOpenPurchase = vi.fn(async () => false);
    const onOpenInvite = vi.fn();

    let transferredPort: MessagePort | null = null;
    let initMessage: any = null;
    const fakeWindow = {
      postMessage: vi.fn((data: any, _origin: string, transfer?: Transferable[]) => {
        initMessage = data;
        transferredPort = (transfer?.[0] as MessagePort) || null;
      }),
    };
    const fakeFrame = { contentWindow: fakeWindow } as unknown as HTMLIFrameElement;

    const host = createPlaySdkHost({
      slug: "neon-drift",
      mode: "demo",
      gamesOrigin: "https://games.joinfoundry.xyz",
      initialMeter: { kind: "demo", remaining: 900, limit: 900 },
      initialMuted: true,
      inviteCode: "DRIFT9",
      getFrame: () => fakeFrame,
      callbacks: {
        onLoadingProgress,
        onReady,
        onAchievementUnlock,
        onDemoTriggerEnd,
        onOpenPurchase,
        onOpenInvite,
      },
    });

    // Wrong origin is ignored
    host.handleWindowMessage({
      origin: "https://evil.example",
      source: fakeWindow,
      data: { type: "foundry-play:hello", protocol: 1 },
    } as unknown as MessageEvent);
    await new Promise(r => setTimeout(r, 15));
    expect(fakeWindow.postMessage).not.toHaveBeenCalled();

    // Valid hello completes handshake
    host.handleWindowMessage({
      origin: "https://games.joinfoundry.xyz",
      source: fakeWindow,
      data: { type: "foundry-play:hello", protocol: 1 },
    } as unknown as MessageEvent);
    await new Promise(r => setTimeout(r, 20));

    expect(fakeWindow.postMessage).toHaveBeenCalledTimes(1);
    expect(initMessage.type).toBe("foundry-play:init");
    expect(initMessage.bootState.isDemo).toBe(true);
    expect(initMessage.bootState.system.muted).toBe(true);
    expect(initMessage.bootState.pendingInviteCode).toBe("DRIFT9");
    expect(initMessage.bootState.player.id).toBe("fp_abc123");
    expect(host.hasConnectedSdk()).toBe(true);
    expect(transferredPort).toBeTruthy();

    const received: any[] = [];
    transferredPort!.onmessage = e => received.push(e.data);

    // Host -> game events
    host.setMuted(false);
    host.setPaused(true, "tab_hidden");
    host.updateMeter({ kind: "demo", remaining: 120, limit: 900 });
    await new Promise(r => setTimeout(r, 20));
    expect(received.some(m => m.event === "system:mute" && m.data.muted === false)).toBe(true);
    expect(received.some(m => m.event === "lifecycle:pause" && m.data.reason === "tab_hidden")).toBe(true);
    expect(received.some(m => m.event === "meter:update" && m.data.remainingSeconds === 120)).toBe(true);

    // Game -> host notifications & RPCs
    transferredPort!.postMessage({ kind: "notify", action: "lifecycle:progress", payload: { progress: 0.75 } });
    transferredPort!.postMessage({ kind: "notify", action: "lifecycle:ready", payload: {} });
    transferredPort!.postMessage({ kind: "notify", action: "demo:triggerEnd", payload: {} });
    transferredPort!.postMessage({ kind: "request", reqId: "req-save", action: "saves:save", payload: { slot: "main", data: { level: 3 } } });
    transferredPort!.postMessage({ kind: "request", reqId: "req-ach", action: "achievements:unlock", payload: { key: "speedrun" } });

    await new Promise(r => setTimeout(r, 40));

    expect(onLoadingProgress).toHaveBeenCalledWith(0.75);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onDemoTriggerEnd).toHaveBeenCalledTimes(1);
    expect(saveSpy).toHaveBeenCalledWith("neon-drift", "main", { level: 3 });
    expect(onAchievementUnlock).toHaveBeenCalledWith({
      key: "speedrun",
      name: "Speed Demon",
      description: "Under 30s",
      icon: null,
    });
    expect(received.find(m => m.reqId === "req-save")?.ok).toBe(true);
    expect(received.find(m => m.reqId === "req-ach")?.data).toEqual({ newlyUnlocked: true });

    host.destroy();
    expect(host.hasConnectedSdk()).toBe(false);
  });

  it("bridges room chat and voice peer state between the active room WebSocket and the Play host rail", async () => {
    vi.spyOn(playSdkApi, "boot").mockResolvedValue({
      gameId: "g2",
      slug: "voltbreach",
      player: { isSignedIn: false, id: "fp_guest1", displayName: "CobaltFox-42", avatarUrl: null },
      saves: [],
      unlockedAchievements: [],
      achievements: [],
      multiplayer: { online: { enabled: true, maxPlayers: 4 } },
    });
    vi.spyOn(playSdkApi, "createRoom").mockResolvedValue({
      code: "K7M2",
      wsUrl: "ws://room.test/ws",
      roomId: "K7M2",
      hostId: "fp_guest1",
    });

    const sentFrames: string[] = [];
    let mockSocket: {
      readyState: number;
      binaryType: string;
      send: (d: string) => void;
      close: () => void;
      onmessage: ((e: { data: string }) => void) | null;
      onerror: (() => void) | null;
      onclose: (() => void) | null;
    } | null = null;
    const OrigWebSocket = globalThis.WebSocket;
    class MockWebSocket {
      static OPEN = 1;
      readyState = 1;
      binaryType = "arraybuffer";
      onmessage: ((e: { data: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      constructor() {
        mockSocket = this;
        queueMicrotask(() => {
          this.onmessage?.({
            data: JSON.stringify({
              type: "welcome",
              code: "K7M2",
              selfId: "fp_guest1",
              hostId: "fp_guest1",
              locked: false,
              serverTime: Date.now(),
              players: [{ id: "fp_guest1", displayName: "CobaltFox-42", avatarUrl: null, isHost: true, role: "player", seat: 0, status: "active", state: {} }],
              spectators: [],
              chatHistory: [{ id: "m0", playerId: "fp_guest1", displayName: "CobaltFox-42", avatarUrl: null, text: "Ready!", sentAt: 1 }],
              voicePeers: [],
            }),
          });
        });
      }
      send(data: string) {
        sentFrames.push(data);
      }
      close() {
        this.readyState = 3;
        this.onclose?.();
      }
    }
    vi.stubGlobal("WebSocket", MockWebSocket);

    try {
      const onPlayerReady = vi.fn();
      const onRoomChange = vi.fn();
      const onRoomChat = vi.fn();
      const onVoicePeersChange = vi.fn();

      let transferredPort: MessagePort | null = null;
      const fakeWindow = {
        postMessage: vi.fn((_data: unknown, _origin: string, transfer?: Transferable[]) => {
          transferredPort = (transfer?.[0] as MessagePort) || null;
        }),
      };
      const fakeFrame = { contentWindow: fakeWindow } as unknown as HTMLIFrameElement;

      const host = createPlaySdkHost({
        slug: "voltbreach",
        mode: "game",
        gamesOrigin: "https://games.joinfoundry.xyz",
        initialMeter: { kind: "owned" },
        initialMuted: false,
        inviteCode: null,
        getFrame: () => fakeFrame,
        callbacks: {
          onLoadingProgress: vi.fn(),
          onReady: vi.fn(),
          onAchievementUnlock: vi.fn(),
          onDemoTriggerEnd: vi.fn(),
          onOpenPurchase: async () => false,
          onOpenInvite: vi.fn(),
          onPlayerReady,
          onRoomChange,
          onRoomChat,
          onVoicePeersChange,
        },
      });

      host.handleWindowMessage({
        origin: "https://games.joinfoundry.xyz",
        source: fakeWindow,
        data: { type: "foundry-play:hello", protocol: 1 },
      } as unknown as MessageEvent);
      await new Promise(r => setTimeout(r, 25));

      expect(onPlayerReady).toHaveBeenCalledWith(expect.objectContaining({ displayName: "CobaltFox-42" }));

      transferredPort!.postMessage({ kind: "request", reqId: "r-create", action: "mp:createRoom", payload: { visibility: "public" } });
      await new Promise(r => setTimeout(r, 25));

      expect(onRoomChange).toHaveBeenLastCalledWith(expect.objectContaining({ code: "K7M2", selfId: "fp_guest1" }));
      expect(host.sendRoomChat("GG!", true)).toBe(true);
      host.sendVoiceStatus(false, true);
      expect(sentFrames.some(f => JSON.parse(f).type === "chat" && JSON.parse(f).text === "GG!")).toBe(true);
      expect(sentFrames.some(f => JSON.parse(f).type === "voice_status" && JSON.parse(f).speaking === true)).toBe(true);

      mockSocket!.onmessage?.({
        data: JSON.stringify({
          type: "chat",
          message: { id: "m1", playerId: "fp_guest1", displayName: "CobaltFox-42", avatarUrl: null, text: "GG!", sentAt: 2 },
        }),
      });
      mockSocket!.onmessage?.({
        data: JSON.stringify({
          type: "voice_peers",
          peers: [{ playerId: "fp_guest1", displayName: "CobaltFox-42", sessionId: "s1", trackName: "t1", muted: false, speaking: true, joinedAt: 2 }],
        }),
      });
      expect(onRoomChat).toHaveBeenCalledWith(expect.objectContaining({ id: "m1", text: "GG!" }));
      expect(onVoicePeersChange).toHaveBeenCalledWith([expect.objectContaining({ playerId: "fp_guest1", sessionId: "s1" })]);

      host.destroy();
    } finally {
      vi.stubGlobal("WebSocket", OrigWebSocket);
    }
  });
});
