export type GlintGamepadButton =
  | "south"
  | "east"
  | "west"
  | "north"
  | "lb"
  | "rb"
  | "lt"
  | "rt"
  | "select"
  | "start"
  | "l3"
  | "r3"
  | "dpad_up"
  | "dpad_down"
  | "dpad_left"
  | "dpad_right";

export type GlintGamepadStick = "left_stick" | "right_stick";
export type GlintGamepadBindingTarget = GlintGamepadButton | GlintGamepadStick | "dpad";
export type GlintGamepadGlyphStyle = "auto" | "xbox" | "playstation" | "nintendo" | "generic";
export type ResolvedGlintGlyphStyle = Exclude<GlintGamepadGlyphStyle, "auto">;

export type GlintControllerRawButtonOrAxis =
  | { type: "button"; index: number }
  | { type: "axis"; index: number; dir: 1 | -1 };

export type GlintControllerRawStick = {
  type: "stick";
  xAxis: number;
  yAxis: number;
  invertX?: boolean;
  invertY?: boolean;
};

export type GlintControllerBinding =
  | GlintGamepadBindingTarget
  | GlintControllerRawButtonOrAxis
  | GlintControllerRawStick;

export type GlintGamepadActionDef = {
  id: string;
  label: string;
  kind?: "button" | "trigger" | "axis2d";
  default: GlintGamepadBindingTarget;
  description?: string;
};

export type GlintManifestGamepadConfig = {
  enabled?: boolean;
  deadzone?: number;
  actions?: GlintGamepadActionDef[];
};

export type GlintControllerDeviceMap = {
  label?: string;
  glyphStyle?: GlintGamepadGlyphStyle;
  buttons?: Partial<Record<GlintGamepadButton, GlintControllerRawButtonOrAxis>>;
  sticks?: Partial<Record<GlintGamepadStick, { xAxis: number; yAxis: number; invertX?: boolean; invertY?: boolean }>>;
};

export type GlintControllerSettings = {
  glyphStyle: GlintGamepadGlyphStyle;
  deadzone: number;
  invertY: boolean;
  rumble: boolean;
  devices: Record<string, GlintControllerDeviceMap>;
  games: Record<string, Record<string, GlintControllerBinding>>;
};

export const CONTROLLER_STORAGE_KEY = "glint:controller:v1";

export const GAMEPAD_BUTTON_IDS: readonly GlintGamepadButton[] = [
  "south",
  "east",
  "west",
  "north",
  "lb",
  "rb",
  "lt",
  "rt",
  "select",
  "start",
  "l3",
  "r3",
  "dpad_up",
  "dpad_down",
  "dpad_left",
  "dpad_right",
];

export const GAMEPAD_BUTTON_GROUPS: ReadonlyArray<{
  title: string;
  buttons: ReadonlyArray<{ id: GlintGamepadButton; standardIndex: number; role: string }>;
}> = [
  {
    title: "Face buttons",
    buttons: [
      { id: "south", standardIndex: 0, role: "Bottom face" },
      { id: "east", standardIndex: 1, role: "Right face" },
      { id: "west", standardIndex: 2, role: "Left face" },
      { id: "north", standardIndex: 3, role: "Top face" },
    ],
  },
  {
    title: "Shoulders & triggers",
    buttons: [
      { id: "lb", standardIndex: 4, role: "Left bumper" },
      { id: "rb", standardIndex: 5, role: "Right bumper" },
      { id: "lt", standardIndex: 6, role: "Left trigger" },
      { id: "rt", standardIndex: 7, role: "Right trigger" },
    ],
  },
  {
    title: "D-Pad",
    buttons: [
      { id: "dpad_up", standardIndex: 12, role: "D-Pad up" },
      { id: "dpad_down", standardIndex: 13, role: "D-Pad down" },
      { id: "dpad_left", standardIndex: 14, role: "D-Pad left" },
      { id: "dpad_right", standardIndex: 15, role: "D-Pad right" },
    ],
  },
  {
    title: "Sticks & menu",
    buttons: [
      { id: "l3", standardIndex: 10, role: "Left stick click" },
      { id: "r3", standardIndex: 11, role: "Right stick click" },
      { id: "select", standardIndex: 8, role: "Back / View" },
      { id: "start", standardIndex: 9, role: "Start / Menu" },
    ],
  },
];

const GLYPH_TABLES: Record<ResolvedGlintGlyphStyle, Record<GlintGamepadButton, string>> = {
  xbox: {
    south: "A",
    east: "B",
    west: "X",
    north: "Y",
    lb: "LB",
    rb: "RB",
    lt: "LT",
    rt: "RT",
    select: "View",
    start: "Menu",
    l3: "LS",
    r3: "RS",
    dpad_up: "D-Up",
    dpad_down: "D-Down",
    dpad_left: "D-Left",
    dpad_right: "D-Right",
  },
  playstation: {
    south: "Cross (✕)",
    east: "Circle (○)",
    west: "Square (□)",
    north: "Triangle (△)",
    lb: "L1",
    rb: "R1",
    lt: "L2",
    rt: "R2",
    select: "Create",
    start: "Options",
    l3: "L3",
    r3: "R3",
    dpad_up: "D-Up",
    dpad_down: "D-Down",
    dpad_left: "D-Left",
    dpad_right: "D-Right",
  },
  nintendo: {
    south: "B",
    east: "A",
    west: "Y",
    north: "X",
    lb: "L",
    rb: "R",
    lt: "ZL",
    rt: "ZR",
    select: "Minus (-)",
    start: "Plus (+)",
    l3: "LS",
    r3: "RS",
    dpad_up: "D-Up",
    dpad_down: "D-Down",
    dpad_left: "D-Left",
    dpad_right: "D-Right",
  },
  generic: {
    south: "Btn 1",
    east: "Btn 2",
    west: "Btn 3",
    north: "Btn 4",
    lb: "L1",
    rb: "R1",
    lt: "L2",
    rt: "R2",
    select: "Select",
    start: "Start",
    l3: "L3",
    r3: "R3",
    dpad_up: "D-Up",
    dpad_down: "D-Down",
    dpad_left: "D-Left",
    dpad_right: "D-Right",
  },
};

export const GLYPH_STYLE_LABELS: Record<GlintGamepadGlyphStyle, string> = {
  auto: "Auto-detect",
  xbox: "Xbox (A / B / X / Y)",
  playstation: "PlayStation (✕ / ○ / □ / △)",
  nintendo: "Nintendo (B / A / Y / X)",
  generic: "Generic (Btn 1-4)",
};

export function detectGlyphStyle(gamepadId?: string | null): ResolvedGlintGlyphStyle {
  const s = (gamepadId || "").toLowerCase();
  if (/dualsense|dualshock|playstation|sony|054c/.test(s)) return "playstation";
  if (/nintendo|switch|joy-con|pro controller|057e/.test(s)) return "nintendo";
  if (/xbox|xinput|microsoft|045e/.test(s)) return "xbox";
  return "generic";
}

export function resolveGlyphStyle(
  settings: GlintControllerSettings,
  gamepadId?: string | null,
): ResolvedGlintGlyphStyle {
  const devPref = gamepadId ? settings.devices?.[gamepadId]?.glyphStyle : undefined;
  if (devPref && devPref !== "auto") return devPref;
  if (settings.glyphStyle && settings.glyphStyle !== "auto") return settings.glyphStyle;
  return gamepadId ? detectGlyphStyle(gamepadId) : "xbox";
}

export function formatButtonGlyph(id: GlintGamepadButton, style: ResolvedGlintGlyphStyle): string {
  return GLYPH_TABLES[style][id] || id;
}

export function formatBindingLabel(
  binding: GlintControllerBinding | null | undefined,
  style: ResolvedGlintGlyphStyle,
): string {
  if (!binding) return "Unbound";
  if (typeof binding === "string") {
    if (binding === "left_stick") return "Left Stick";
    if (binding === "right_stick") return "Right Stick";
    if (binding === "dpad") return "D-Pad";
    return formatButtonGlyph(binding, style);
  }
  if (binding.type === "button") return `Button ${binding.index + 1}`;
  if (binding.type === "axis") return `Axis ${binding.index} ${binding.dir > 0 ? "+" : "-"}`;
  return `Axes ${binding.xAxis} / ${binding.yAxis}`;
}

export function formatRawSource(source: GlintControllerRawButtonOrAxis | undefined, standardIndex: number): string {
  if (!source) return `Standard Btn ${standardIndex + 1}`;
  if (source.type === "button") return `Btn ${source.index + 1}`;
  return `Axis ${source.index} ${source.dir > 0 ? "+" : "-"}`;
}

export function defaultControllerSettings(): GlintControllerSettings {
  return {
    glyphStyle: "auto",
    deadzone: 0.15,
    invertY: false,
    rumble: true,
    devices: {},
    games: {},
  };
}

export function normalizeControllerSettings(raw?: Partial<GlintControllerSettings> | null): GlintControllerSettings {
  const base = defaultControllerSettings();
  if (!raw || typeof raw !== "object") return base;
  return {
    glyphStyle:
      raw.glyphStyle === "xbox" ||
      raw.glyphStyle === "playstation" ||
      raw.glyphStyle === "nintendo" ||
      raw.glyphStyle === "generic"
        ? raw.glyphStyle
        : "auto",
    deadzone: typeof raw.deadzone === "number" && Number.isFinite(raw.deadzone) ? Math.max(0, Math.min(0.5, raw.deadzone)) : 0.15,
    invertY: Boolean(raw.invertY),
    rumble: raw.rumble !== false,
    devices: raw.devices && typeof raw.devices === "object" ? { ...raw.devices } : {},
    games: raw.games && typeof raw.games === "object" ? { ...raw.games } : {},
  };
}

export function loadLocalControllerSettings(): GlintControllerSettings {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(CONTROLLER_STORAGE_KEY) : null;
    if (!raw) return defaultControllerSettings();
    return normalizeControllerSettings(JSON.parse(raw) as Partial<GlintControllerSettings>);
  } catch {
    return defaultControllerSettings();
  }
}

export function saveLocalControllerSettings(settings: GlintControllerSettings): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CONTROLLER_STORAGE_KEY, JSON.stringify(normalizeControllerSettings(settings)));
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

/** Merges saved cloud controller preferences with local device/game maps cleanly. */
export function mergeControllerSettings(
  local: GlintControllerSettings,
  cloud?: GlintControllerSettings | null,
): GlintControllerSettings {
  if (!cloud) return normalizeControllerSettings(local);
  const normCloud = normalizeControllerSettings(cloud);
  const normLocal = normalizeControllerSettings(local);
  const cloudHasCustom =
    Object.keys(normCloud.devices).length > 0 ||
    Object.keys(normCloud.games).length > 0 ||
    normCloud.glyphStyle !== "auto" ||
    normCloud.deadzone !== 0.15 ||
    normCloud.invertY ||
    !normCloud.rumble;
  if (cloudHasCustom) return normCloud;
  return {
    ...normLocal,
    devices: { ...normLocal.devices, ...normCloud.devices },
    games: { ...normLocal.games, ...normCloud.games },
  };
}

export function getConnectedGamepads(): Gamepad[] {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return [];
  return Array.from(navigator.getGamepads()).filter((g): g is Gamepad => g !== null && g.connected !== false);
}

export function readRawButtonOrAxis(pad: Gamepad, src: GlintControllerRawButtonOrAxis): number {
  if (src.type === "button") {
    const btn = pad.buttons?.[src.index];
    return btn ? (typeof btn.value === "number" ? btn.value : btn.pressed ? 1 : 0) : 0;
  }
  const v = (pad.axes?.[src.index] || 0) * src.dir;
  return v > 0 ? Math.min(1, v) : 0;
}

export function readMappedButton(pad: Gamepad, id: GlintGamepadButton, device?: GlintControllerDeviceMap): number {
  const mapped = device?.buttons?.[id];
  if (mapped) return readRawButtonOrAxis(pad, mapped);
  const idx = GAMEPAD_BUTTON_IDS.indexOf(id);
  const btn = idx >= 0 ? pad.buttons?.[idx] : undefined;
  return btn ? (typeof btn.value === "number" ? btn.value : btn.pressed ? 1 : 0) : 0;
}

export function readMappedStick(
  pad: Gamepad,
  stick: GlintGamepadStick,
  device: GlintControllerDeviceMap | undefined,
  deadzone: number,
  invertY: boolean,
): { x: number; y: number } {
  const map = device?.sticks?.[stick];
  const xIdx = map ? map.xAxis : stick === "left_stick" ? 0 : 2;
  const yIdx = map ? map.yAxis : stick === "left_stick" ? 1 : 3;
  const x = (pad.axes?.[xIdx] || 0) * (map?.invertX ? -1 : 1);
  const y = (pad.axes?.[yIdx] || 0) * (map?.invertY ? -1 : 1) * (invertY ? -1 : 1);
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const scale = Math.min(1, (mag - deadzone) / Math.max(0.01, 1 - deadzone)) / mag;
  return { x: x * scale, y: y * scale };
}

/** Finds which standard virtual button matches a raw button/axis on a device map, if any. */
export function resolveVirtualButtonFromRaw(
  raw: GlintControllerRawButtonOrAxis,
  device?: GlintControllerDeviceMap,
): GlintGamepadButton | null {
  if (device?.buttons) {
    for (const btnId of GAMEPAD_BUTTON_IDS) {
      const m = device.buttons[btnId];
      if (!m) continue;
      if (m.type === raw.type && m.index === raw.index && (m.type === "button" || (raw.type === "axis" && m.dir === raw.dir))) {
        return btnId;
      }
    }
  }
  if (raw.type === "button" && raw.index >= 0 && raw.index < GAMEPAD_BUTTON_IDS.length) {
    const candidate = GAMEPAD_BUTTON_IDS[raw.index];
    if (!device?.buttons?.[candidate]) return candidate;
  }
  return null;
}

export function cleanDeviceName(rawId: string): string {
  return rawId.replace(/\s*\(STANDARD GAMEPAD.*?\)/i, "").replace(/\s*\(Vendor:.*?\)/i, "").trim() || rawId;
}
