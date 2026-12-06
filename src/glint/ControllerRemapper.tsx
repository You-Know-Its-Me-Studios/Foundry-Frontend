import { useEffect, useMemo, useRef, useState } from "react";
import { CaretDown, CaretUp, GameController, X } from "@/components/icons";
import {
  cleanDeviceName,
  defaultControllerSettings,
  formatBindingLabel,
  formatButtonGlyph,
  formatRawSource,
  GAMEPAD_BUTTON_GROUPS,
  GAMEPAD_BUTTON_IDS,
  getConnectedGamepads,
  GLYPH_STYLE_LABELS,
  readMappedButton,
  readMappedStick,
  resolveGlyphStyle,
  resolveVirtualButtonFromRaw,
  type GlintControllerBinding,
  type GlintControllerDeviceMap,
  type GlintControllerRawButtonOrAxis,
  type GlintControllerSettings,
  type GlintGamepadActionDef,
  type GlintGamepadButton,
  type GlintGamepadGlyphStyle,
  type GlintGamepadStick,
} from "./controller";

type CaptureTarget =
  | { kind: "action"; actionId: string; label: string; actionKind: "button" | "trigger" | "axis2d" }
  | { kind: "device-button"; buttonId: GlintGamepadButton; label: string }
  | { kind: "device-stick"; stickId: GlintGamepadStick; label: string; step: "x" | "y"; xAxis?: number; invertX?: boolean };

type CaptureBaseline = {
  buttons: number[];
  axes: number[];
  startedAt: number;
};

type LivePadState = {
  connected: Array<{ index: number; id: string; mapping: string }>;
  activeId: string | null;
  activeMapping: string;
  buttons: Record<string, number>;
  leftStick: { x: number; y: number };
  rightStick: { x: number; y: number };
};

export type ControllerRemapperProps = {
  mode: "account" | "game";
  slug?: string;
  gameTitle?: string;
  actions?: GlintGamepadActionDef[];
  settings: GlintControllerSettings;
  saving?: boolean;
  signedIn: boolean;
  onChange: (next: GlintControllerSettings) => void;
  onClose?: () => void;
};

function StickPreview({ label, value, deadzone }: { label: string; value: { x: number; y: number }; deadzone: number }) {
  const dotX = 50 + Math.max(-1, Math.min(1, value.x)) * 38;
  const dotY = 50 + Math.max(-1, Math.min(1, value.y)) * 38;
  const dzSize = Math.max(8, Math.min(80, deadzone * 76));
  const active = Math.hypot(value.x, value.y) > 0.05;
  return (
    <div className="glint-ctrl-stick">
      <div className={`glint-ctrl-stick-pad${active ? " is-active" : ""}`} aria-hidden="true">
        <span className="glint-ctrl-stick-dz" style={{ width: `${dzSize}%`, height: `${dzSize}%` }} />
        <span className="glint-ctrl-stick-dot" style={{ left: `${dotX}%`, top: `${dotY}%` }} />
      </div>
      <span className="glint-ctrl-stick-label">{label}</span>
      <span className="glint-muted glint-num glint-ctrl-stick-coords">
        {value.x.toFixed(2)}, {value.y.toFixed(2)}
      </span>
    </div>
  );
}

/**
 * Interactive controller tester, hardware layout remapper, and per-game action rebinder.
 * Used both in Glint Account (`/account`) and inside the in-game Controller modal.
 */
export function ControllerRemapper({
  mode,
  slug,
  gameTitle,
  actions = [],
  settings,
  saving = false,
  signedIn,
  onChange,
}: ControllerRemapperProps) {
  const hasActions = mode === "game" && actions.length > 0;
  const [tab, setTab] = useState<"actions" | "controller">(hasActions ? "actions" : "controller");
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [capturing, setCapturing] = useState<CaptureTarget | null>(null);
  const [captureNote, setCaptureNote] = useState("");
  const [live, setLive] = useState<LivePadState>({
    connected: [],
    activeId: null,
    activeMapping: "",
    buttons: {},
    leftStick: { x: 0, y: 0 },
    rightStick: { x: 0, y: 0 },
  });

  const baselineRef = useRef<CaptureBaseline | null>(null);
  const capturingRef = useRef<CaptureTarget | null>(null);
  const settingsRef = useRef(settings);
  const onChangeRef = useRef(onChange);
  const selectedSlotRef = useRef(selectedSlot);
  const slugRef = useRef(slug);

  capturingRef.current = capturing;
  settingsRef.current = settings;
  onChangeRef.current = onChange;
  selectedSlotRef.current = selectedSlot;
  slugRef.current = slug;

  useEffect(() => {
    if (!hasActions && tab === "actions") setTab("controller");
  }, [hasActions, tab]);

  // Escape cancels an active button capture without closing parent dialogs.
  useEffect(() => {
    if (!capturing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setCapturing(null);
        baselineRef.current = null;
        setCaptureNote("");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capturing]);

  const activeDeviceId = live.activeId;
  const activeDeviceMap: GlintControllerDeviceMap | undefined = activeDeviceId ? settings.devices[activeDeviceId] : undefined;
  const glyphStyle = useMemo(() => resolveGlyphStyle(settings, activeDeviceId), [settings, activeDeviceId]);
  const gameBindings = (slug ? settings.games[slug] : undefined) || {};

  const updateSettings = (patch: Partial<GlintControllerSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const updateDeviceMap = (deviceId: string, updater: (prev: GlintControllerDeviceMap) => GlintControllerDeviceMap) => {
    const prev = settingsRef.current.devices[deviceId] || { label: cleanDeviceName(deviceId) };
    const nextMap = updater(prev);
    const nextDevices = { ...settingsRef.current.devices, [deviceId]: nextMap };
    onChangeRef.current({ ...settingsRef.current, devices: nextDevices });
  };

  const setActionBinding = (actionId: string, binding: GlintControllerBinding) => {
    const key = slugRef.current;
    if (!key) return;
    const current = settingsRef.current;
    const nextGame = { ...(current.games[key] || {}), [actionId]: binding };
    onChangeRef.current({ ...current, games: { ...current.games, [key]: nextGame } });
  };

  const resetGameBindings = () => {
    if (!slug) return;
    const nextGames = { ...settings.games };
    delete nextGames[slug];
    onChange({ ...settings, games: nextGames });
  };

  const resetDeviceLayout = () => {
    if (!activeDeviceId) return;
    const nextDevices = { ...settings.devices };
    delete nextDevices[activeDeviceId];
    onChange({ ...settings, devices: nextDevices });
  };

  const beginCapture = (target: CaptureTarget) => {
    const pads = getConnectedGamepads();
    const pad = pads[selectedSlot] || pads[0] || null;
    if (!pad) {
      setCaptureNote("Connect a controller and press any button first.");
      return;
    }
    baselineRef.current = {
      buttons: Array.from(pad.buttons, b => (typeof b.value === "number" ? b.value : b.pressed ? 1 : 0)),
      axes: Array.from(pad.axes),
      startedAt: performance.now(),
    };
    setCaptureNote("");
    setCapturing(target);
  };

  const testRumble = () => {
    const pads = getConnectedGamepads();
    const pad = (pads[selectedSlot] || pads[0]) as
      | (Gamepad & { vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> } })
      | undefined;
    if (!pad?.vibrationActuator?.playEffect) {
      setCaptureNote("This browser or controller doesn't support rumble.");
      return;
    }
    setCaptureNote("");
    void pad.vibrationActuator
      .playEffect("dual-rumble", { startDelay: 0, duration: 220, strongMagnitude: 0.65, weakMagnitude: 0.35 })
      .catch(() => setCaptureNote("Could not trigger vibration on this controller."));
  };

  // Live 60 FPS polling loop while the remapper is mounted.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const pads = getConnectedGamepads();
      const idx = Math.min(selectedSlotRef.current, Math.max(0, pads.length - 1));
      const pad = pads[idx] || null;
      const curSettings = settingsRef.current;
      const devMap = pad ? curSettings.devices[pad.id] : undefined;

      // Capture detection
      const cap = capturingRef.current;
      const base = baselineRef.current;
      if (cap && base && pad && performance.now() - base.startedAt > 120) {
        if (cap.kind === "device-stick") {
          for (let ai = 0; ai < pad.axes.length; ai++) {
            const delta = (pad.axes[ai] || 0) - (base.axes[ai] || 0);
            if (Math.abs(delta) > 0.6 && (cap.step === "x" || ai !== cap.xAxis)) {
              if (cap.step === "x") {
                const nextCap: CaptureTarget = { ...cap, step: "y", xAxis: ai, invertX: delta < 0 };
                capturingRef.current = nextCap;
                setCapturing(nextCap);
                baselineRef.current = {
                  buttons: Array.from(pad.buttons, b => (typeof b.value === "number" ? b.value : b.pressed ? 1 : 0)),
                  axes: Array.from(pad.axes),
                  startedAt: performance.now() + 260,
                };
              } else {
                const xAxis = cap.xAxis ?? 0;
                const invertX = !!cap.invertX;
                const invertY = delta < 0;
                updateDeviceMap(pad.id, prev => ({
                  ...prev,
                  label: cleanDeviceName(pad.id),
                  sticks: { ...(prev.sticks || {}), [cap.stickId]: { xAxis, yAxis: ai, invertX, invertY } },
                }));
                capturingRef.current = null;
                baselineRef.current = null;
                setCapturing(null);
              }
              break;
            }
          }
        } else {
          let detected: GlintControllerRawButtonOrAxis | null = null;
          for (let bi = 0; bi < pad.buttons.length; bi++) {
            const v = typeof pad.buttons[bi].value === "number" ? pad.buttons[bi].value : pad.buttons[bi].pressed ? 1 : 0;
            const b0 = base.buttons[bi] || 0;
            if (v > 0.65 && v - b0 > 0.35) {
              detected = { type: "button", index: bi };
              break;
            }
          }
          if (!detected) {
            for (let ai = 0; ai < pad.axes.length; ai++) {
              const v = pad.axes[ai] || 0;
              const b0 = base.axes[ai] || 0;
              const delta = v - b0;
              if (Math.abs(delta) > 0.65) {
                if (cap.kind === "action" && cap.actionKind === "axis2d") {
                  const stickTarget: GlintControllerBinding = ai <= 1 ? "left_stick" : ai <= 3 ? "right_stick" : { type: "stick", xAxis: ai, yAxis: ai + 1 };
                  setActionBinding(cap.actionId, stickTarget);
                  capturingRef.current = null;
                  baselineRef.current = null;
                  setCapturing(null);
                  break;
                }
                detected = { type: "axis", index: ai, dir: delta > 0 ? 1 : -1 };
                break;
              }
            }
          }
          if (detected) {
            if (cap.kind === "device-button") {
              const src = detected;
              updateDeviceMap(pad.id, prev => ({
                ...prev,
                label: cleanDeviceName(pad.id),
                buttons: { ...(prev.buttons || {}), [cap.buttonId]: src },
              }));
            } else if (cap.kind === "action") {
              const virtual = resolveVirtualButtonFromRaw(detected, devMap);
              if (cap.actionKind === "axis2d" && virtual && virtual.startsWith("dpad_")) {
                setActionBinding(cap.actionId, "dpad");
              } else {
                setActionBinding(cap.actionId, virtual || detected);
              }
            }
            capturingRef.current = null;
            baselineRef.current = null;
            setCapturing(null);
          }
        }
      }

      const buttons: Record<string, number> = {};
      if (pad) {
        for (const id of GAMEPAD_BUTTON_IDS) buttons[id] = readMappedButton(pad, id, devMap);
      }
      const leftStick = pad ? readMappedStick(pad, "left_stick", devMap, curSettings.deadzone, curSettings.invertY) : { x: 0, y: 0 };
      const rightStick = pad ? readMappedStick(pad, "right_stick", devMap, curSettings.deadzone, curSettings.invertY) : { x: 0, y: 0 };

      setLive({
        connected: pads.map((p, i) => ({ index: i, id: p.id, mapping: p.mapping || "non-standard" })),
        activeId: pad?.id || null,
        activeMapping: pad?.mapping || "",
        buttons,
        leftStick,
        rightStick,
      });
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const hasDeviceCustom = Boolean(
    activeDeviceMap &&
      (Object.keys(activeDeviceMap.buttons || {}).length > 0 ||
        Object.keys(activeDeviceMap.sticks || {}).length > 0 ||
        (activeDeviceMap.glyphStyle && activeDeviceMap.glyphStyle !== "auto")),
  );
  const hasGameCustom = Object.keys(gameBindings).length > 0;

  return (
    <div className="glint-ctrl">
      <div className="glint-ctrl-status">
        <div className="glint-ctrl-status-main">
          <span className={`glint-ctrl-dot${live.connected.length ? " is-on" : ""}`} aria-hidden="true" />
          {live.connected.length ? (
            live.connected.length === 1 ? (
              <div>
                <strong>{cleanDeviceName(live.connected[0].id)}</strong>
                <span className="glint-muted glint-ctrl-sub">
                  {live.activeMapping === "standard" ? "Standard layout detected" : "Custom layout (remap any button below)"} · {GLYPH_STYLE_LABELS[glyphStyle]}
                </span>
              </div>
            ) : (
              <label className="glint-ctrl-device-select">
                <span className="sr-only">Active controller</span>
                <select value={selectedSlot} onChange={e => setSelectedSlot(Number(e.target.value))}>
                  {live.connected.map(p => (
                    <option key={`${p.index}-${p.id}`} value={p.index}>
                      Controller {p.index + 1}: {cleanDeviceName(p.id)}
                    </option>
                  ))}
                </select>
              </label>
            )
          ) : (
            <div>
              <strong>No controller detected</strong>
              <span className="glint-muted glint-ctrl-sub">Plug in or pair any USB or Bluetooth controller, then press any button to wake it up.</span>
            </div>
          )}
        </div>
        {live.connected.length > 0 && (
          <button type="button" className="glint-button glint-button-small" onClick={testRumble}>
            Test rumble
          </button>
        )}
      </div>

      {capturing && (
        <div className="glint-ctrl-capture" role="status" aria-live="polite">
          <div>
            <strong>
              {capturing.kind === "device-stick"
                ? capturing.step === "x"
                  ? `Push ${capturing.label} to the RIGHT…`
                  : `Now push ${capturing.label} DOWN…`
                : `Press any button${capturing.kind === "action" && capturing.actionKind === "axis2d" ? " or move a stick" : ""} for "${capturing.label}"…`}
            </strong>
            <span className="glint-muted">Press Esc to cancel.</span>
          </div>
          <div className="glint-ctrl-capture-actions">
            {capturing.kind === "action" && capturing.actionKind === "axis2d" && (
              <>
                <button type="button" className="glint-button glint-button-small" onClick={() => { setActionBinding(capturing.actionId, "left_stick"); setCapturing(null); }}>Left Stick</button>
                <button type="button" className="glint-button glint-button-small" onClick={() => { setActionBinding(capturing.actionId, "right_stick"); setCapturing(null); }}>Right Stick</button>
                <button type="button" className="glint-button glint-button-small" onClick={() => { setActionBinding(capturing.actionId, "dpad"); setCapturing(null); }}>D-Pad</button>
              </>
            )}
            <button type="button" className="glint-button glint-button-small" onClick={() => { setCapturing(null); baselineRef.current = null; }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {captureNote && <p className="glint-form-error" role="status">{captureNote}</p>}

      {hasActions && (
        <div className="glint-ctrl-tabs" role="tablist" aria-label="Controller sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "actions"}
            className={`glint-chip${tab === "actions" ? " is-active" : ""}`}
            onClick={() => setTab("actions")}
          >
            {gameTitle ? `${gameTitle} controls` : "Game controls"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "controller"}
            className={`glint-chip${tab === "controller" ? " is-active" : ""}`}
            onClick={() => setTab("controller")}
          >
            Controller layout & settings
          </button>
        </div>
      )}

      {tab === "actions" && hasActions ? (
        <div className="glint-ctrl-section">
          <div className="glint-ctrl-section-head">
            <p className="glint-muted">Click Rebind on any action and press the button or stick you want to use.</p>
            {hasGameCustom && (
              <button type="button" className="glint-link-button" onClick={resetGameBindings}>
                Reset game defaults
              </button>
            )}
          </div>
          <ul className="glint-ctrl-list">
            {actions.map(action => {
              const current = gameBindings[action.id] ?? action.default;
              const isCustom = action.id in gameBindings;
              const isCapturing = capturing?.kind === "action" && capturing.actionId === action.id;
              return (
                <li key={action.id} className={`glint-ctrl-row${isCapturing ? " is-capturing" : ""}`}>
                  <div className="glint-ctrl-row-info">
                    <strong>{action.label}</strong>
                    {action.description && <span className="glint-muted">{action.description}</span>}
                  </div>
                  <div className="glint-ctrl-row-right">
                    <span className={`glint-ctrl-badge${isCustom ? " is-custom" : ""}`}>
                      {formatBindingLabel(current, glyphStyle)}
                    </span>
                    <button
                      type="button"
                      className="glint-button glint-button-small"
                      onClick={() =>
                        beginCapture({
                          kind: "action",
                          actionId: action.id,
                          label: action.label,
                          actionKind: action.kind || "button",
                        })
                      }
                    >
                      {isCapturing ? "Listening…" : "Rebind"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="glint-ctrl-section">
          {mode === "game" && !hasActions && (
            <p className="glint-muted">
              Remap buttons or sticks below for this game. Changes apply right away.
            </p>
          )}
          <div className="glint-ctrl-settings-grid">
            <label className="glint-field">
              <span>Button prompts</span>
              <select
                value={settings.glyphStyle}
                onChange={e => updateSettings({ glyphStyle: e.target.value as GlintGamepadGlyphStyle })}
              >
                {(Object.keys(GLYPH_STYLE_LABELS) as GlintGamepadGlyphStyle[]).map(key => (
                  <option key={key} value={key}>
                    {GLYPH_STYLE_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
            <label className="glint-field">
              <span>Stick deadzone ({Math.round(settings.deadzone * 100)}%)</span>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={Math.round(settings.deadzone * 100)}
                onChange={e => updateSettings({ deadzone: Number(e.target.value) / 100 })}
              />
            </label>
          </div>
          <div className="glint-ctrl-toggles">
            <label className="glint-check">
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={e => updateSettings({ invertY: e.target.checked })}
              />
              <span>Invert stick Y axis</span>
            </label>
            <label className="glint-check">
              <input
                type="checkbox"
                checked={settings.rumble}
                onChange={e => updateSettings({ rumble: e.target.checked })}
              />
              <span>Enable vibration (rumble)</span>
            </label>
          </div>

          <div className="glint-ctrl-sticks-row">
            <StickPreview label="Left Stick" value={live.leftStick} deadzone={settings.deadzone} />
            <StickPreview label="Right Stick" value={live.rightStick} deadzone={settings.deadzone} />
            <div className="glint-ctrl-stick-actions">
              <button
                type="button"
                className="glint-button glint-button-small"
                disabled={!activeDeviceId}
                onClick={() => beginCapture({ kind: "device-stick", stickId: "left_stick", label: "Left Stick", step: "x" })}
              >
                Calibrate Left Stick
              </button>
              <button
                type="button"
                className="glint-button glint-button-small"
                disabled={!activeDeviceId}
                onClick={() => beginCapture({ kind: "device-stick", stickId: "right_stick", label: "Right Stick", step: "x" })}
              >
                Calibrate Right Stick
              </button>
              {hasDeviceCustom && (
                <button type="button" className="glint-link-button" onClick={resetDeviceLayout}>
                  Reset controller layout
                </button>
              )}
            </div>
          </div>

          {mode === "account" && (
            <button
              type="button"
              className="glint-button glint-button-small glint-ctrl-groups-toggle"
              aria-expanded={mobileMapOpen}
              aria-controls="glint-ctrl-button-groups"
              onClick={() => setMobileMapOpen(open => !open)}
            >
              <span>Button remapping ({GAMEPAD_BUTTON_IDS.length} buttons)</span>
              {mobileMapOpen ? <CaretUp size={16} aria-hidden="true" /> : <CaretDown size={16} aria-hidden="true" />}
            </button>
          )}
          <div
            id="glint-ctrl-button-groups"
            className="glint-ctrl-groups"
            data-mobile-collapsed={mode === "account" && !mobileMapOpen ? "true" : undefined}
          >
            {GAMEPAD_BUTTON_GROUPS.map(group => (
              <div key={group.title} className="glint-ctrl-group">
                <h3>{group.title}</h3>
                <ul className="glint-ctrl-list">
                  {group.buttons.map(btn => {
                    const val = live.buttons[btn.id] || 0;
                    const pressed = val > 0.5;
                    const mapped = activeDeviceMap?.buttons?.[btn.id];
                    const isCapturing = capturing?.kind === "device-button" && capturing.buttonId === btn.id;
                    return (
                      <li key={btn.id} className={`glint-ctrl-row${pressed ? " is-pressed" : ""}${isCapturing ? " is-capturing" : ""}`}>
                        <div className="glint-ctrl-row-info">
                          <span className={`glint-ctrl-badge${pressed ? " is-lit" : mapped ? " is-custom" : ""}`}>
                            {formatButtonGlyph(btn.id, glyphStyle)}
                          </span>
                          <span className="glint-muted">{btn.role}</span>
                        </div>
                        <div className="glint-ctrl-row-right">
                          <span className="glint-muted glint-num glint-ctrl-raw">
                            {formatRawSource(mapped, btn.standardIndex)}
                          </span>
                          <button
                            type="button"
                            className="glint-button glint-button-small"
                            disabled={!activeDeviceId}
                            onClick={() =>
                              beginCapture({
                                kind: "device-button",
                                buttonId: btn.id,
                                label: formatButtonGlyph(btn.id, glyphStyle),
                              })
                            }
                          >
                            {isCapturing ? "Listening…" : "Remap"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glint-ctrl-foot">
        <span className="glint-muted">
          {saving
            ? "Saving…"
            : signedIn
              ? "Synced to your Glint account across devices."
              : "Saved in this browser. Sign in to sync controller mappings across devices."}
        </span>
        {mode === "account" && (
          <button
            type="button"
            className="glint-link-button"
            onClick={() => onChange(defaultControllerSettings())}
          >
            Reset all controller settings
          </button>
        )}
      </div>
    </div>
  );
}

/** Full-screen / embedded player modal overlay for live in-game controller remapping. */
export function ControllerModal({
  open,
  slug,
  gameTitle,
  actions,
  settings,
  saving,
  signedIn,
  onChange,
  onClose,
}: {
  open: boolean;
  slug: string;
  gameTitle?: string;
  actions: GlintGamepadActionDef[];
  settings: GlintControllerSettings;
  saving?: boolean;
  signedIn: boolean;
  onChange: (next: GlintControllerSettings) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-label="Controller settings and button mapping" onClick={onClose}>
      <div className="glint-invite-modal glint-ctrl-modal" onClick={e => e.stopPropagation()}>
        <div className="glint-invite-head">
          <h3><GameController size={19} aria-hidden="true" /> Controller</h3>
          <button type="button" className="glint-icon-button" aria-label="Close controller settings" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <ControllerRemapper
          mode="game"
          slug={slug}
          gameTitle={gameTitle}
          actions={actions}
          settings={settings}
          saving={saving}
          signedIn={signedIn}
          onChange={onChange}
          onClose={onClose}
        />
        <div className="glint-actions">
          <button type="button" className="glint-button glint-button-accent" onClick={onClose}>
            Back to game
          </button>
        </div>
      </div>
    </div>
  );
}
