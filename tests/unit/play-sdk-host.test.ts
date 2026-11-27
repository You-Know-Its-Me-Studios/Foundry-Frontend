import { afterEach, describe, expect, it, vi } from "vitest";
import { playSdkApi } from "../../src/play/api";
import { createPlaySdkHost } from "../../src/play/sdk-host";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Play SDK host MessageChannel bridge", () => {
  it("completes foundry-play:hello handshake, forwards mute/pause/meter events, and handles SDK RPCs", async () => {
    vi.spyOn(playSdkApi, "boot").mockResolvedValue({
      protocol: 1,
      game: { id: "g1", slug: "neon-drift", title: "Neon Drift" },
      player: { isSignedIn: true, id: "fp_abc123", displayName: "Josh", avatarUrl: null },
      unlockedAchievements: ["first_win"],
      achievementDefs: [],
      leaderboards: [],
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
});
