export type Unsubscribe = () => void;

export type PauseReason = "tab_hidden" | "host_overlay" | "demo" | "free-hours";

export type MeterKind = "free" | "demo" | "owned" | "pass" | "preview";

export interface MeterState {
  kind: MeterKind;
  remainingSeconds: number | null;
}

export interface SystemHints {
  device: "desktop" | "mobile" | "tablet";
  inputs: {
    touch: boolean;
    mouse: boolean;
    keyboard: boolean;
    gamepad: boolean;
  };
  reducedMotion: boolean;
  maxDpr: number;
  locale: string;
  environment: "production" | "local_emulator" | "standalone";
  muted: boolean;
}

export interface PlayerIdentity {
  isSignedIn: boolean;
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface SaveSlotMeta {
  slot: string;
  bytes: number;
  updatedAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  entryId?: string;
  playerId: string;
  displayName: string;
  score: number;
  metadata: Record<string, string | number> | null;
  submittedAt: string;
}

export type LeaderboardScope = "all" | "weekly" | "daily";

export interface MultiplayerPlayer {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  role: "player" | "spectator";
  seat: number | null;
  status: "active" | "away" | "reconnecting";
  state: Record<string, unknown>;
}

export interface PublicRoomSummary {
  code: string;
  mode: string;
  bucket: string;
  playerCount: number;
  maxPlayers: number;
  spectatorCount: number;
  createdAt: number;
}

export interface RoomCreateOptions {
  mode?: string;
  bucket?: string;
  maxPlayers?: number;
  visibility?: "public" | "invite_only" | "invite";
  locked?: boolean;
  allowSpectators?: boolean;
  allowJoinInProgress?: boolean;
  initialState?: Record<string, unknown>;
  metadata?: Record<string, string | number | boolean>;
}

export interface QuickJoinOptions {
  mode?: string;
  bucket?: string;
  maxPlayers?: number;
  createIfNone?: boolean;
}

export interface MultiplayerMessage {
  from: string;
  type: string;
  payload: unknown;
  binary: boolean;
}

export interface MultiplayerRoom {
  readonly id: string;
  readonly code: string;
  readonly mode: string;
  readonly maxPlayers: number;
  readonly locked: boolean;
  readonly selfId: string;
  readonly hostId: string;
  readonly isHost: boolean;
  readonly players: ReadonlyArray<MultiplayerPlayer>;
  readonly spectators: ReadonlyArray<MultiplayerPlayer>;
  readonly state: Readonly<Record<string, unknown>>;
  serverNow(): number;
  setRoomState(patch: Record<string, unknown>): void;
  setPlayerState(patch: Record<string, unknown>): void;
  setLocked(locked: boolean): void;
  send(
    target: "all" | "host" | "others" | string,
    type: string,
    payload: unknown | Uint8Array,
    opts?: { reliable?: boolean },
  ): boolean;
  onStateChange(cb: (state: Record<string, unknown>, patch?: Record<string, unknown>) => void): Unsubscribe;
  onPlayerState(cb: (playerId: string, state: Record<string, unknown>) => void): Unsubscribe;
  onMessage(cb: (fromPlayerId: string, type: string, payload: unknown, binary: boolean) => void): Unsubscribe;
  onPlayerJoin(cb: (player: MultiplayerPlayer) => void): Unsubscribe;
  onPlayerLeave(cb: (playerId: string, reason: string) => void): Unsubscribe;
  onPlayerStatus(cb: (playerId: string, status: "active" | "away" | "reconnecting") => void): Unsubscribe;
  onHostChange(cb: (newHostId: string, isSelfHost: boolean) => void): Unsubscribe;
  onError(cb: (err: { code: string; message: string }) => void): Unsubscribe;
  onClose(cb: () => void): Unsubscribe;
  leave(): Promise<void>;
}

export interface LocalMultiplayerHelper {
  getConnectedGamepads(): Gamepad[];
  onGamepadChange(cb: (pads: Gamepad[]) => void): Unsubscribe;
}

export type GamepadButtonId =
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

export type GamepadStickId = "left_stick" | "right_stick";
export type GamepadBindingTarget = GamepadButtonId | GamepadStickId | "dpad";
export type GamepadGlyphStyle = "auto" | "xbox" | "playstation" | "nintendo" | "generic";
export type ResolvedGlyphStyle = Exclude<GamepadGlyphStyle, "auto">;

export type GamepadRawSource =
  | { type: "button"; index: number }
  | { type: "axis"; index: number; dir: 1 | -1 }
  | { type: "stick"; xAxis: number; yAxis: number; invertX?: boolean; invertY?: boolean };

export type GamepadBinding = GamepadBindingTarget | GamepadRawSource;

export interface GamepadActionDef {
  id: string;
  label: string;
  kind?: "button" | "trigger" | "axis2d";
  default: GamepadBindingTarget;
  description?: string;
}

export interface GamepadDeviceMap {
  label?: string;
  glyphStyle?: GamepadGlyphStyle;
  buttons?: Partial<Record<GamepadButtonId, { type: "button"; index: number } | { type: "axis"; index: number; dir: 1 | -1 }>>;
  sticks?: Partial<Record<GamepadStickId, { xAxis: number; yAxis: number; invertX?: boolean; invertY?: boolean }>>;
}

export interface GamepadControllerConfig {
  glyphStyle: GamepadGlyphStyle;
  deadzone: number;
  invertY: boolean;
  rumble: boolean;
  devices: Record<string, GamepadDeviceMap>;
  games: Record<string, Record<string, GamepadBinding>>;
}

export interface GamepadButtonState {
  pressed: boolean;
  justPressed: boolean;
  justReleased: boolean;
  value: number;
}

export interface GamepadStickState {
  x: number;
  y: number;
}

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  glyphStyle: ResolvedGlyphStyle;
}

export interface GamepadSnapshot {
  readonly index: number;
  readonly connected: boolean;
  readonly id: string;
  readonly glyphStyle: ResolvedGlyphStyle;
  button(id: GamepadButtonId): GamepadButtonState;
  stick(id: GamepadStickId): GamepadStickState;
  pressed(actionId: string): boolean;
  justPressed(actionId: string): boolean;
  justReleased(actionId: string): boolean;
  actionValue(actionId: string): number;
  actionAxis(actionId: string): GamepadStickState;
}

export interface InputModule {
  defineActions(actions: GamepadActionDef[]): void;
  getActions(): GamepadActionDef[];
  getConnected(): ConnectedGamepadInfo[];
  poll(slot?: number): GamepadSnapshot;
  getBinding(actionId: string): GamepadBinding | null;
  getActionLabel(actionId: string, slot?: number): string;
  getButtonLabel(target: GamepadBindingTarget, slot?: number): string;
  rumble(slot?: number, opts?: { durationMs?: number; strong?: number; weak?: number }): boolean;
  openRemapper(): void;
  onConfigChange(cb: () => void): Unsubscribe;
  onGamepadChange(cb: (pads: ConnectedGamepadInfo[]) => void): Unsubscribe;
}

export type KidAgeBand = "2-4" | "4-6" | "6-8";
export type WindDownPhase = "active" | "golden_hour" | "twilight" | "tuck_in";

export interface KidSkillHints {
  subitizingMax: number;
  readingStage: "pre_alphabetic" | "partial_alphabetic" | "full_alphabetic" | "consolidated";
  causalLevel: number;
  inhibitionLevel: number;
  empathyLevel: number;
  logicLevel: number;
}

export interface KidAllowedSensors {
  localMicDSP: boolean;
  localVision: boolean;
  motionSensors: boolean;
}

export interface KidProfileContext {
  kidId: string;
  nickname: string;
  avatarId: string;
  ageBand: KidAgeBand;
  approvedAgeBands: KidAgeBand[];
  skillHints: KidSkillHints;
  allowedSensors: KidAllowedSensors;
}

export interface WindDownState {
  phase: WindDownPhase;
  remainingSeconds: number | null;
}

export interface EcdEvidenceEvent {
  domain: string;
  construct: string;
  outcome: string;
  difficulty: number;
  latencyMs: number;
  scaffoldingLevel: 0 | 1 | 2 | 3;
  strategyTag:
    | "systematic"
    | "exploratory"
    | "impulsive"
    | "persistent_retry"
    | "reflective_pause"
    | "collaborative"
    | "creative_remix";
  channel?:
    | "voice"
    | "music"
    | "physics_building"
    | "storytelling"
    | "pet_teaching"
    | "embodied_motion"
    | "social_coplay";
}

export interface FieldComicPanelInput {
  panelIndex: 0 | 1 | 2 | 3;
  imageDataUrl: string;
  momentTag: "breakthrough" | "surprise_clue" | "creation" | "teamwork" | "calm_tuck_in" | "discovery" | "counterexample";
  domain: string;
  subjectTag: string;
}

export interface ParentBreadcrumb {
  id: string;
  clueKind: "treasure" | "riddle" | "cheer" | "challenge";
  clueIcon: string;
  clueText: string;
  createdAt: string;
}

export interface FoundryPlaySdk {
  readonly protocol: 1;
  readonly protocolVersion: 2;
  readonly slug: string;
  readonly lifecycle: {
    loadingProgress(progress: number): void;
    ready(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    onPause(cb: (reason: PauseReason) => void): Unsubscribe;
    onResume(cb: () => void): Unsubscribe;
  };
  readonly meter: {
    getState(): MeterState;
    onUpdate(cb: (state: MeterState) => void): Unsubscribe;
  };
  readonly demo: {
    isDemo(): boolean;
    getRemainingSeconds(): number | null;
    triggerDemoEnd(): void;
    openPurchaseModal(): Promise<{ purchased: boolean; blockedByKidGuard?: boolean }>;
  };
  readonly system: {
    getHints(): SystemHints;
    isMuted(): boolean;
    onMuteChange(cb: (muted: boolean) => void): Unsubscribe;
  };
  readonly player: {
    get(): PlayerIdentity;
  };
  readonly saves: {
    list(): Promise<SaveSlotMeta[]>;
    load<T = unknown>(slot: string): Promise<{ data: T; updatedAt: number; bytes: number } | null>;
    save<T = unknown>(slot: string, data: T, opts?: { immediate?: boolean }): Promise<{ ok: boolean; bytesUsed: number }>;
    delete(slot: string): Promise<void>;
    flush(): Promise<void>;
  };
  readonly achievements: {
    listUnlocked(): Promise<string[]>;
    unlock(key: string): Promise<{ newlyUnlocked: boolean }>;
  };
  readonly leaderboards: {
    submit(
      boardKey: string,
      score: number,
      metadata?: Record<string, string | number>,
    ): Promise<{ accepted: boolean; rank?: number }>;
    getTop(boardKey: string, opts?: { scope?: LeaderboardScope; limit?: number }): Promise<LeaderboardEntry[]>;
    getPlayerRank(boardKey: string, opts?: { scope?: LeaderboardScope }): Promise<LeaderboardEntry | null>;
  };
  readonly multiplayer: {
    getPendingInviteCode(): string | null;
    listRooms(opts?: { mode?: string; bucket?: string }): Promise<{ rooms: PublicRoomSummary[]; waitingPlayers: number }>;
    createRoom(opts?: RoomCreateOptions): Promise<MultiplayerRoom>;
    joinRoom(code: string, opts?: { asSpectator?: boolean }): Promise<MultiplayerRoom>;
    quickJoin(opts?: QuickJoinOptions): Promise<MultiplayerRoom>;
    openInviteDialog(): Promise<{ code: string; url: string }>;
    readonly local: LocalMultiplayerHelper;
  };
  readonly kids: {
    isKidSession(): boolean;
    getProfile(): KidProfileContext | null;
  };
  readonly windDown: {
    getPhase(): WindDownState;
    onPhase(cb: (state: WindDownState) => void): Unsubscribe;
    completeTuckIn(): Promise<{ saved: boolean }>;
  };
  readonly metrics: {
    emitEvidence(evt: EcdEvidenceEvent): void;
  };
  readonly artifacts: {
    publishPanel(panel: FieldComicPanelInput): Promise<{ ok: boolean; panelIndex: number }>;
  };
  readonly coPlay: {
    createHouseholdRoom(opts?: { initialState?: Record<string, unknown> }): Promise<MultiplayerRoom>;
    joinHouseholdRoom(code: string): Promise<MultiplayerRoom>;
    getBreadcrumbs(): Promise<ParentBreadcrumb[]>;
    ackBreadcrumb(id: string): Promise<void>;
  };
  readonly input: InputModule;
}
