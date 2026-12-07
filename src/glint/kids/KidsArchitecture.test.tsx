// @vitest-environment jsdom
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { glintSdkApi } from "../api";
import { GameFrame } from "../player";
import { createGlintSdkHost } from "../sdk-host";
import { kidsApi } from "./api";
import { ConstellationBloom } from "./ConstellationBloom";
import { KidsApp } from "./KidsApp";
import { ParentControlCenter } from "./ParentControlCenter";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("Glint Kids SDK Host Guardrails & UI Components", () => {
  it("hard-blocks purchase modals, leaderboards, and public multiplayer in Kid Sessions while bridging Kids v2 RPCs", async () => {
    vi.spyOn(glintSdkApi, "boot").mockResolvedValue({
      gameId: "g-kids",
      slug: "breathforge",
      player: { isSignedIn: false, id: "fp_kid1", displayName: "Maya", avatarUrl: null },
      saves: [],
      unlockedAchievements: [],
      achievements: [],
      multiplayer: null,
    });
    const evidenceSpy = vi.spyOn(kidsApi, "emitEvidence").mockResolvedValue({
      accepted: true,
      petal: "causal_science",
      skillHints: {
        subitizingMax: 6,
        readingStage: "partial_alphabetic",
        causalLevel: 3,
        inhibitionLevel: 2,
        empathyLevel: 2,
        logicLevel: 2,
      },
    });
    const panelSpy = vi.spyOn(kidsApi, "publishPanel").mockResolvedValue({ ok: true, panelIndex: 0, bytes: 512 });
    const heartbeatSpy = vi.spyOn(kidsApi, "heartbeat").mockResolvedValue({
      windDown: { phase: "tuck_in", remainingSeconds: 0, dailyBudgetSeconds: 1200, usedSeconds: 1200, bedtimeWindDownEnabled: true },
      tuckInRecorded: true,
    });
    vi.spyOn(kidsApi, "kidBreadcrumbs").mockResolvedValue({
      items: [{ id: "b1", clueKind: "treasure", clueIcon: "owl", clueText: "Check the lantern!", createdAt: "2026-04-22T00:00:00Z" }],
    });

    const onOpenPurchase = vi.fn(async () => true);
    const onWindDownTuckIn = vi.fn();
    const onFieldPanelPublished = vi.fn();

    let transferredPort: MessagePort | null = null;
    let initMessage: Record<string, unknown> | null = null;
    const fakeWindow = {
      postMessage: vi.fn((data: Record<string, unknown>, _origin: string, transfer?: Transferable[]) => {
        initMessage = data;
        transferredPort = (transfer?.[0] as MessagePort) || null;
      }),
    };
    const fakeFrame = { contentWindow: fakeWindow } as unknown as HTMLIFrameElement;

    const host = createGlintSdkHost({
      slug: "breathforge",
      mode: "game",
      gamesOrigin: "https://games.joinfoundry.xyz",
      initialMeter: { kind: "owned" },
      initialMuted: false,
      inviteCode: "PUBLIC99",
      kidContext: {
        sessionId: "11111111-1111-4111-8111-111111111111",
        profile: {
          kidId: "kid-1",
          nickname: "Maya",
          avatarId: "owl",
          ageBand: "4-6",
          approvedAgeBands: ["4-6"],
          skillHints: {
            subitizingMax: 5,
            readingStage: "partial_alphabetic",
            causalLevel: 2,
            inhibitionLevel: 2,
            empathyLevel: 2,
            logicLevel: 2,
          },
          allowedSensors: { localMicDSP: true, localVision: false, motionSensors: false },
        },
        initialWindDown: {
          phase: "active",
          remainingSeconds: 600,
          dailyBudgetSeconds: 1200,
          usedSeconds: 600,
          bedtimeWindDownEnabled: true,
        },
      },
      getFrame: () => fakeFrame,
      callbacks: {
        onLoadingProgress: vi.fn(),
        onReady: vi.fn(),
        onAchievementUnlock: vi.fn(),
        onDemoTriggerEnd: vi.fn(),
        onOpenPurchase,
        onOpenInvite: vi.fn(),
        onWindDownTuckIn,
        onFieldPanelPublished,
      },
    });

    host.handleWindowMessage({
      origin: "https://games.joinfoundry.xyz",
      source: fakeWindow,
      data: { type: "glint:hello", protocol: 1 },
    } as unknown as MessageEvent);
    await new Promise(r => setTimeout(r, 25));

    const bootState = ((initMessage as unknown) as { bootState: Record<string, unknown> }).bootState;
    expect(bootState.isDemo).toBe(false);
    expect(bootState.pendingInviteCode).toBeNull();
    expect((bootState.kidProfile as { nickname: string }).nickname).toBe("Maya");

    const received: Array<Record<string, unknown>> = [];
    transferredPort!.onmessage = e => received.push(e.data as Record<string, unknown>);

    // 1. Purchase modal HARD-BLOCKED
    transferredPort!.postMessage({ kind: "request", reqId: "req-buy", action: "demo:openPurchase", payload: {} });
    // 2. Leaderboards HARD-BLOCKED
    transferredPort!.postMessage({ kind: "request", reqId: "req-lb", action: "leaderboards:submit", payload: { boardKey: "top", score: 50 } });
    // 3. Public multiplayer HARD-BLOCKED
    transferredPort!.postMessage({ kind: "request", reqId: "req-mp", action: "mp:quickJoin", payload: {} });
    // 4. Kids v2 RPCs & notifications work cleanly
    transferredPort!.postMessage({
      kind: "notify",
      action: "metrics:emitEvidence",
      payload: {
        domain: "causal_reasoning",
        construct: "control_of_variables",
        outcome: "isolated_single_variable",
        difficulty: 0.6,
        latencyMs: 3000,
        scaffoldingLevel: 0,
        strategyTag: "systematic",
      },
    });
    transferredPort!.postMessage({
      kind: "request",
      reqId: "req-panel",
      action: "artifacts:publishPanel",
      payload: { panelIndex: 0, imageDataUrl: "data:image/webp;base64,AAAA", momentTag: "creation", domain: "creative_logic", subjectTag: "bouncy_river" },
    });
    transferredPort!.postMessage({ kind: "request", reqId: "req-crumbs", action: "coPlay:getBreadcrumbs", payload: {} });
    transferredPort!.postMessage({ kind: "request", reqId: "req-tuck", action: "windDown:completeTuckIn", payload: {} });

    host.updateWindDown({
      phase: "golden_hour",
      remainingSeconds: 150,
      dailyBudgetSeconds: 1200,
      usedSeconds: 1050,
      bedtimeWindDownEnabled: true,
    });

    await new Promise(r => setTimeout(r, 40));

    expect(onOpenPurchase).not.toHaveBeenCalled();
    expect(received.find(m => m.reqId === "req-buy")).toMatchObject({
      ok: true,
      data: { purchased: false, blockedByKidGuard: true },
    });
    expect(received.find(m => m.reqId === "req-lb")).toMatchObject({ ok: false });
    expect(received.find(m => m.reqId === "req-mp")).toMatchObject({ ok: false });

    expect(evidenceSpy).toHaveBeenCalledWith(
      "breathforge",
      expect.objectContaining({ sessionId: "11111111-1111-4111-8111-111111111111", domain: "causal_reasoning" }),
    );
    expect(panelSpy).toHaveBeenCalledTimes(1);
    expect(onFieldPanelPublished).toHaveBeenCalledWith({ panelIndex: 0 });
    expect(heartbeatSpy).toHaveBeenCalledWith(
      "breathforge",
      expect.objectContaining({ tuckInCompleted: true }),
    );
    expect(onWindDownTuckIn).toHaveBeenCalledTimes(1);
    expect(received.find(m => m.reqId === "req-crumbs")?.data).toHaveLength(1);
    expect(received.some(m => m.event === "windDown:phase" && (m.data as { phase: string }).phase === "golden_hour")).toBe(true);

    host.destroy();
  });

  it("gates iframe microphone and camera permissions strictly by allowedSensors", () => {
    const hostEl = document.createElement("div");
    document.body.appendChild(hostEl);
    const root = createRoot(hostEl);
    const ref1 = createRef<HTMLIFrameElement>();

    act(() => {
      root.render(
        <GameFrame
          launch={{ url: "https://games.joinfoundry.xyz/g/launch", advanced: false }}
          title="Kids Game"
          frame={ref1}
          allowedSensors={{ localMicDSP: false, localVision: false, motionSensors: false }}
        />,
      );
    });
    const iframe = hostEl.querySelector("iframe")!;
    expect(iframe.getAttribute("allow")).toContain("microphone 'none'");
    expect(iframe.getAttribute("allow")).toContain("camera 'none'");
    expect(iframe.getAttribute("allow")).toContain("accelerometer 'none'");

    act(() => {
      root.render(
        <GameFrame
          launch={{ url: "https://games.joinfoundry.xyz/g/launch", advanced: false }}
          title="Kids Game"
          frame={ref1}
          allowedSensors={{ localMicDSP: true, localVision: false, motionSensors: false }}
        />,
      );
    });
    expect(iframe.getAttribute("allow")).toContain("; microphone;");
    expect(iframe.getAttribute("allow")).toContain("camera 'none'");

    act(() => root.unmount());
  });

  it("renders the 6-petal Developmental Constellation without peer grades or percentiles", () => {
    const hostEl = document.createElement("div");
    document.body.appendChild(hostEl);
    const root = createRoot(hostEl);
    act(() => {
      root.render(
        <ConstellationBloom
          petals={[
            { id: "sound_language", label: "Sound & Language", color: "#38bdf8", stage: "exploring", momentum: 52, evidenceCount: 3, recentDomains: ["phonemic_awareness"] },
            { id: "number_space", label: "Number & Space", color: "#f59e0b", stage: "confident", momentum: 74, evidenceCount: 6, recentDomains: ["number_sense"] },
            { id: "causal_science", label: "Causal Science", color: "#34d399", stage: "teaching", momentum: 90, evidenceCount: 9, recentDomains: ["causal_reasoning"] },
            { id: "executive_control", label: "Executive Control", color: "#a78bfa", stage: "emerging", momentum: 28, evidenceCount: 1, recentDomains: [] },
            { id: "mind_empathy", label: "Mind & Empathy", color: "#fb7185", stage: "emerging", momentum: 20, evidenceCount: 0, recentDomains: [] },
            { id: "creative_logic", label: "Creative Logic", color: "#facc15", stage: "exploring", momentum: 48, evidenceCount: 2, recentDomains: [] },
          ]}
        />,
      );
    });
    expect(hostEl.textContent).toContain("Sound & Language");
    expect(hostEl.textContent).toContain("Causal Science");
    expect(hostEl.textContent).toContain("Teaching Others");
    expect(hostEl.textContent).not.toMatch(/%/);

    act(() => root.unmount());
  });

  it("verifies Parent Gate PIN once from Kids Mode into unlocked Parent Control Center without password autofill or Adult Glint links", async () => {
    let unlocked = false;
    vi.spyOn(kidsApi, "session").mockResolvedValue({
      state: "active",
      sessionId: "sess-1",
      deviceKind: "kiosk",
      profile: {
        kidId: "kid-1",
        nickname: "Josh - Kid Test",
        avatarId: "gloop",
        ageBand: "4-6",
        approvedAgeBands: ["4-6"],
        skillHints: {
          subitizingMax: 5,
          readingStage: "partial_alphabetic",
          causalLevel: 1,
          inhibitionLevel: 1,
          empathyLevel: 1,
          logicLevel: 1,
        },
        allowedSensors: { localMicDSP: false, localVision: false, motionSensors: false },
      },
      windDown: {
        phase: "active",
        remainingSeconds: 1200,
        dailyBudgetSeconds: 1200,
        usedSeconds: 0,
        bedtimeWindDownEnabled: true,
      },
    });
    vi.spyOn(kidsApi, "catalog").mockResolvedValue({ items: [] });
    const verifySpy = vi.spyOn(kidsApi, "verifyParentGate").mockImplementation(async () => {
      unlocked = true;
      return { unlocked: true, expiresAt: "2026-12-07T18:00:00Z" };
    });
    vi.spyOn(kidsApi, "parentStatus").mockImplementation(async () => ({
      configured: true,
      parentGateUnlocked: unlocked,
      kioskLocked: !unlocked,
      vpc: null,
      eligibility: null,
      kids: unlocked
        ? [
            {
              id: "kid-1",
              nickname: "Josh - Kid Test",
              avatarId: "gloop",
              ageBand: "4-6",
              approvedAgeBands: ["4-6"],
              hasPasscode: false,
              dailyBudgetMinutes: 20,
              bedtimeWindDownEnabled: true,
              allowedSensors: { localMicDSP: false, localVision: false, motionSensors: false },
              paused: false,
              createdAt: "2026-12-07T00:00:00Z",
              updatedAt: "2026-12-07T00:00:00Z",
            },
          ]
        : [],
      devices: [],
      activeCoPlayRooms: [],
      oath: [],
      retention: {
        version: "2026.1",
        title: "COPPA",
        zeroPiiGuarantee: "",
        firstPartyOnly: "",
        edgeSensorGuarantee: "",
        rawEventRetentionDays: 90,
        retentionSchedule: "",
      },
    }));
    vi.spyOn(kidsApi, "kidDashboard").mockResolvedValue({
      kid: {
        id: "kid-1",
        nickname: "Josh - Kid Test",
        avatarId: "gloop",
        ageBand: "4-6",
        ageBandTitle: "Explorers",
        dailyBudgetMinutes: 20,
        allowedSensors: { localMicDSP: false, localVision: false, motionSensors: false },
        paused: false,
      },
      constellation: [],
      thinkingStyle: {
        surpriseResilience: { score: null, summary: "" },
        pauseBeforeLeap: { recentMedianMs: null, deltaMs: 0, summary: "" },
        explorationVsExploitation: { ratio: 0.5, label: "Balanced" },
        curiosityMagnets: [],
      },
      skillHints: {
        subitizingMax: 5,
        readingStage: "partial_alphabetic",
        causalLevel: 1,
        inhibitionLevel: 1,
        empathyLevel: 1,
        logicLevel: 1,
      },
      screenTimeRhythm: {
        activeMinutesToday: 0,
        dailyBudgetMinutes: 20,
        avgDailyMinutes7d: 0,
        activeAgencyRatio: 0,
        tuckInCompleted7d: 0,
        totalSessions7d: 0,
        coPlaySessions7d: 0,
        windDown: {
          phase: "active",
          remainingSeconds: 1200,
          dailyBudgetSeconds: 1200,
          usedSeconds: 0,
          bedtimeWindDownEnabled: true,
        },
        daily: [],
      },
      fieldNote: {
        headline: "Josh - Kid Test",
        day: "2026-12-07",
        activeMinutesToday: 0,
        gamesPlayedToday: [],
        tuckInCompletedToday: false,
        breakthroughMoment: "",
        comicPanels: [],
        dinnerTablePrompts: [],
      },
    });
    vi.spyOn(kidsApi, "listParentBreadcrumbs").mockResolvedValue({ items: [] });

    const hostEl = document.createElement("div");
    document.body.appendChild(hostEl);
    const root = createRoot(hostEl);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/glint/kids"]}>
          <Routes>
            <Route path="/glint/kids/*" element={<KidsApp />} />
          </Routes>
        </MemoryRouter>,
      );
      await new Promise(r => setTimeout(r, 20));
    });

    const parentsBtn = Array.from(hostEl.querySelectorAll("button")).find(b => b.textContent?.includes("Parents"));
    expect(parentsBtn).toBeTruthy();

    await act(async () => {
      parentsBtn!.click();
    });

    const pinInput = hostEl.querySelector<HTMLInputElement>("#exit-pin")!;
    expect(pinInput).toBeTruthy();
    expect(pinInput.type).toBe("text");
    expect(pinInput.getAttribute("inputmode")).toBe("numeric");
    expect(pinInput.getAttribute("autocomplete")).toBe("off");
    expect(pinInput.classList.contains("kids-pin-input")).toBe(true);

    const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      nativeValueSetter.call(pinInput, "2468");
      pinInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const pccBtn = Array.from(hostEl.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Parent Control Center"),
    );
    expect(pccBtn).toBeTruthy();
    expect(pccBtn!.disabled).toBe(false);

    await act(async () => {
      pccBtn!.click();
      await new Promise(r => setTimeout(r, 40));
    });

    expect(verifySpy).toHaveBeenCalledTimes(1);
    expect(verifySpy).toHaveBeenCalledWith("2468");
    expect(hostEl.textContent).toContain("Parent Control Center");
    expect(hostEl.textContent).not.toContain("Unlock Parent Gate");
    expect(hostEl.textContent).not.toContain("Adult Glint");

    act(() => root.unmount());
  });

  it("uses non-password PIN inputs on locked Parent Control Center and household setup", async () => {
    vi.spyOn(kidsApi, "parentStatus").mockResolvedValueOnce({
      configured: true,
      parentGateUnlocked: false,
      kioskLocked: true,
      vpc: null,
      eligibility: null,
      kids: [],
      devices: [],
      activeCoPlayRooms: [],
      oath: [],
      retention: {
        version: "2026.1",
        title: "COPPA",
        zeroPiiGuarantee: "",
        firstPartyOnly: "",
        edgeSensorGuarantee: "",
        rawEventRetentionDays: 90,
        retentionSchedule: "",
      },
    });

    const hostEl = document.createElement("div");
    document.body.appendChild(hostEl);
    const root = createRoot(hostEl);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/glint/kids/parent"]}>
          <ParentControlCenter />
        </MemoryRouter>,
      );
      await new Promise(r => setTimeout(r, 20));
    });

    const gatePin = hostEl.querySelector<HTMLInputElement>("#parent-gate-pin")!;
    expect(gatePin).toBeTruthy();
    expect(gatePin.type).toBe("text");
    expect(gatePin.getAttribute("autocomplete")).toBe("off");
    expect(gatePin.classList.contains("kids-pin-input")).toBe(true);
    expect(hostEl.textContent).not.toContain("Adult Glint");

    act(() => root.unmount());
  });
});
