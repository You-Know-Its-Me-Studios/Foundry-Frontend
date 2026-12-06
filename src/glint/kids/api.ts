import { request } from "../../services/api";
import type { MediaAttachment } from "../../domain/models";
import { isGlintMobileScreen } from "../surface";

export type KidAgeBand = "2-4" | "4-6" | "6-8";
export type WindDownPhase = "active" | "golden_hour" | "twilight" | "tuck_in";

/** Twilight and tuck-in dim a child's screen to the dark palette; other phases follow the theme. */
export const windDownTheme = (phase: WindDownPhase) =>
  phase === "twilight" || phase === "tuck_in" ? "dark" : undefined;
export type GrowthStage = "emerging" | "exploring" | "confident" | "teaching";

export interface KidAllowedSensors {
  localMicDSP: boolean;
  localVision: boolean;
  motionSensors: boolean;
}

export interface KidSkillHints {
  subitizingMax: number;
  readingStage: "pre_alphabetic" | "partial_alphabetic" | "full_alphabetic" | "consolidated";
  causalLevel: number;
  inhibitionLevel: number;
  empathyLevel: number;
  logicLevel: number;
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
  remainingSeconds: number;
  dailyBudgetSeconds: number;
  usedSeconds: number;
  bedtimeWindDownEnabled: boolean;
}

export interface KidProfileSummary {
  id: string;
  nickname: string;
  avatarId: string;
  ageBand: KidAgeBand;
  approvedAgeBands: KidAgeBand[];
  hasPasscode: boolean;
  dailyBudgetMinutes: number;
  bedtimeWindDownEnabled: boolean;
  allowedSensors: KidAllowedSensors;
  paused: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KidDeviceSession {
  id: string;
  kidId: string;
  kidNickname: string;
  kidAvatarId: string;
  deviceKind: "kiosk" | "paired";
  deviceLabel: string;
  status: "active" | "paused" | "revoked";
  lastSeenAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface ActiveCoPlayRoom {
  code: string;
  gameId: string;
  slug: string;
  playerCount: number;
  maxPlayers: number;
  kidNickname: string | null;
  createdAt: number;
}

export interface KidsOathItem {
  number: number;
  title: string;
  summary: string;
}

export interface CoppaRetentionPolicy {
  version: string;
  title: string;
  zeroPiiGuarantee: string;
  firstPartyOnly: string;
  edgeSensorGuarantee: string;
  rawEventRetentionDays: number;
  retentionSchedule: string;
}

export interface KidsMetaResponse {
  oath: KidsOathItem[];
  retention: CoppaRetentionPolicy;
  avatars: Array<{ id: string; label: string; accent: string }>;
  passcodeIcons: Array<{ id: string; label: string }>;
  pairIcons: Array<{ id: string; label: string }>;
}

export interface ParentStatusResponse {
  configured: boolean;
  parentGateUnlocked: boolean;
  kioskLocked: boolean;
  vpc: {
    method: "verified_billing" | "identity_verified" | "parent_attestation";
    verifiedAt: string;
    coppaNoticeVersion: string;
    oathAcknowledgedAt: string;
  } | null;
  eligibility: {
    hasVerifiedBilling: boolean;
    hasVerifiedIdentity: boolean;
    recommendedMethod: string;
  } | null;
  kids: KidProfileSummary[];
  devices: KidDeviceSession[];
  activeCoPlayRooms: ActiveCoPlayRoom[];
  oath: KidsOathItem[];
  retention: CoppaRetentionPolicy;
}

export interface ConstellationPetal {
  id: string;
  label: string;
  color: string;
  stage: GrowthStage;
  momentum: number;
  evidenceCount: number;
  recentDomains: string[];
}

export interface FieldComicPanel {
  panelIndex: number;
  gameTitle: string;
  imageDataUrl: string;
  momentTag: string;
  domain: string;
  subjectTag: string;
  caption: string;
  createdAt: string;
}

export interface KidParentDashboard {
  kid: {
    id: string;
    nickname: string;
    avatarId: string;
    ageBand: KidAgeBand;
    ageBandTitle: string;
    dailyBudgetMinutes: number;
    allowedSensors: KidAllowedSensors;
    paused: boolean;
  };
  constellation: ConstellationPetal[];
  thinkingStyle: {
    surpriseResilience: { score: number | null; summary: string };
    pauseBeforeLeap: { recentMedianMs: number | null; deltaMs: number; summary: string };
    explorationVsExploitation: { ratio: number; label: string };
    curiosityMagnets: Array<{ channel: string; label: string; count: number }>;
  };
  skillHints: KidSkillHints;
  screenTimeRhythm: {
    activeMinutesToday: number;
    dailyBudgetMinutes: number;
    avgDailyMinutes7d: number;
    activeAgencyRatio: number;
    tuckInCompleted7d: number;
    totalSessions7d: number;
    coPlaySessions7d: number;
    windDown: WindDownState;
    daily: Array<{ day: string; minutes: number; tuckInCompleted: number; coPlaySessions: number }>;
  };
  fieldNote: {
    headline: string;
    day: string;
    activeMinutesToday: number;
    gamesPlayedToday: Array<{ title: string; slug: string; minutes: number }>;
    tuckInCompletedToday: boolean;
    breakthroughMoment: string;
    comicPanels: FieldComicPanel[];
    dinnerTablePrompts: string[];
  };
}

export type KidSessionResponse =
  | { state: "none" }
  | {
      state: "paused";
      deviceKind: "kiosk" | "paired";
      kid: { kidId: string; nickname: string; avatarId: string; ageBand: KidAgeBand };
    }
  | {
      state: "active";
      sessionId: string;
      deviceKind: "kiosk" | "paired";
      profile: KidProfileContext;
      windDown: WindDownState;
    };

export interface KidCatalogGame {
  id: string;
  slug: string;
  title: string;
  description: string;
  cover: MediaAttachment | null;
  orientation: "landscape" | "portrait" | "any";
  controls: string[];
  ageBands: KidAgeBand[];
  readingRequired: string;
  stimulationProfile: string;
  parentCoPlay: string;
  learningDomains: string[];
  capabilities: KidAllowedSensors;
}

export interface KidGameLaunch {
  gameId: string;
  slug: string;
  gameTitle: string;
  advanced: boolean;
  parentCoPlay: string;
  sensorFallbacks: Record<string, string>;
  kidProfile: KidProfileContext;
  windDown: WindDownState;
  url: string;
  renewUrl: string;
  gamesOrigin: string;
  expiresAt: string;
}

export interface ParentBreadcrumb {
  id: string;
  kidId?: string;
  gameSlug?: string;
  clueKind: "treasure" | "riddle" | "cheer" | "challenge";
  clueIcon: string;
  clueText: string;
  deliveredAt?: string | null;
  createdAt: string;
  expiresAt?: string;
}

const enc = (value: string) => encodeURIComponent(value);

export const kidsApi = {
  oath: () => request<KidsMetaResponse>("/glint/kids/oath"),

  // Parent Control Center
  parentStatus: () => request<ParentStatusResponse>("/glint/kids/parent/status"),
  setupHousehold: (input: { coppaNoticeAccepted: true; oathAcknowledged: true; parentGatePin: string }) =>
    request<ParentStatusResponse>("/glint/kids/parent/setup", "POST", input),
  verifyParentGate: (pin: string) => request<{ unlocked: boolean; expiresAt: string }>("/glint/kids/parent/gate/verify", "POST", { pin }),
  createKid: (input: {
    nickname: string;
    avatarId: string;
    ageBand: KidAgeBand;
    approvedAgeBands?: KidAgeBand[];
    picturePasscode?: string[] | null;
    dailyBudgetMinutes?: number;
    bedtimeWindDownEnabled?: boolean;
    allowedSensors?: KidAllowedSensors;
  }) => request<{ kid: KidProfileSummary }>("/glint/kids/parent/kids", "POST", input),
  updateKid: (
    kidId: string,
    input: Partial<{
      nickname: string;
      avatarId: string;
      ageBand: KidAgeBand;
      approvedAgeBands: KidAgeBand[];
      picturePasscode: string[] | null;
      dailyBudgetMinutes: number;
      bedtimeWindDownEnabled: boolean;
      allowedSensors: Partial<KidAllowedSensors>;
      paused: boolean;
    }>,
  ) => request<{ kid: KidProfileSummary }>(`/glint/kids/parent/kids/${enc(kidId)}`, "PATCH", input),
  kidDashboard: (kidId: string) => request<KidParentDashboard>(`/glint/kids/parent/kids/${enc(kidId)}/dashboard`),
  exportKidData: (kidId: string) => request<Record<string, unknown>>(`/glint/kids/parent/kids/${enc(kidId)}/export`),
  deleteKidData: (kidId: string) => request<{ deleted: boolean; kidId: string }>(`/glint/kids/parent/kids/${enc(kidId)}`, "DELETE"),
  createPairToken: (kidId: string, deviceLabel: string) =>
    request<{ pairId: string; kidId: string; kidNickname: string; icons: string[]; code: string; pairUrl: string; expiresAt: string }>(
      "/glint/kids/parent/pair",
      "POST",
      { kidId, deviceLabel },
    ),
  setDeviceStatus: (sessionId: string, status: "active" | "paused" | "revoked") =>
    request<{ id: string; status: string }>(`/glint/kids/parent/devices/${enc(sessionId)}`, "PATCH", { status }),
  parentCreateCoPlayRoom: (slug: string, kidId?: string) =>
    request<{ code: string; roomId: string; wsUrl: string; role: string }>(
      `/glint/kids/parent/coplay/rooms/${enc(slug)}`,
      "POST",
      kidId ? { kidId } : {},
    ),
  parentJoinCoPlayRoom: (slug: string, code: string) =>
    request<{ code: string; roomId: string; wsUrl: string; role: string }>(
      `/glint/kids/parent/coplay/rooms/${enc(slug)}/${enc(code)}/join`,
      "POST",
      {},
    ),
  listParentBreadcrumbs: (kidId?: string) =>
    request<{ items: ParentBreadcrumb[] }>(`/glint/kids/parent/breadcrumbs${kidId ? `?kidId=${enc(kidId)}` : ""}`),
  createBreadcrumb: (input: {
    kidId: string;
    gameSlug: string;
    clueKind: "treasure" | "riddle" | "cheer" | "challenge";
    clueIcon: string;
    clueText: string;
    expiresInDays?: number;
  }) => request<{ breadcrumb: ParentBreadcrumb }>("/glint/kids/parent/breadcrumbs", "POST", input),
  deleteBreadcrumb: (id: string) => request<{ deleted: boolean }>(`/glint/kids/parent/breadcrumbs/${enc(id)}`, "DELETE"),

  // Kiosk & Magic Pair
  kioskProfiles: () =>
    request<{ configured: boolean; kids: Array<{ id: string; nickname: string; avatarId: string; ageBand: KidAgeBand; hasPasscode: boolean; paused: boolean }> }>(
      "/glint/kids/kiosk/profiles",
    ),
  enterKiosk: (kidId: string, picturePasscode?: string[]) =>
    request<{ sessionId: string; deviceKind: "kiosk"; kid: KidProfileSummary }>(
      "/glint/kids/kiosk/enter",
      "POST",
      { kidId, ...(picturePasscode ? { picturePasscode } : {}) },
    ),
  redeemPairToken: (icons: string[], deviceLabel?: string) =>
    request<{ paired: boolean; sessionId: string; deviceKind: "paired"; kid: KidProfileSummary }>(
      "/glint/kids/pair/redeem",
      "POST",
      { icons, ...(deviceLabel ? { deviceLabel } : {}) },
    ),

  // Active Kid Session
  session: () => request<KidSessionResponse>("/glint/kids/session"),
  exitSession: (pin?: string) => request<{ exited: boolean }>("/glint/kids/session/exit", "POST", pin ? { pin } : {}),
  catalog: () => request<{ items: KidCatalogGame[] }>(`/glint/kids/catalog${isGlintMobileScreen() ? "?screen=mobile" : ""}`),
  launchGame: (slug: string) =>
    request<KidGameLaunch>(
      `/glint/kids/games/${enc(slug)}/launch`,
      "POST",
      isGlintMobileScreen() ? { screen: "mobile" } : {},
    ),
  heartbeat: (
    slug: string,
    input: { sessionId: string; seconds: number; activeAgencySeconds?: number; tuckInCompleted?: boolean },
    keepalive = false,
  ) =>
    request<{ windDown: WindDownState; allowedSensors?: KidAllowedSensors; tuckInRecorded: boolean }>(
      `/glint/kids/games/${enc(slug)}/heartbeat`,
      "POST",
      input,
      keepalive ? { keepalive: true } : {},
    ),
  emitEvidence: (slug: string, payload: Record<string, unknown>) =>
    request<{ accepted: boolean; petal: string; skillHints: KidSkillHints }>(`/glint/kids/games/${enc(slug)}/evidence`, "POST", payload),
  publishPanel: (slug: string, payload: Record<string, unknown>) =>
    request<{ ok: boolean; panelIndex: number; bytes: number }>(`/glint/kids/games/${enc(slug)}/panels`, "POST", payload),
  sessionComic: (sessionId: string) =>
    request<{ sessionId: string; kidNickname: string; panels: FieldComicPanel[] }>(`/glint/kids/sessions/${enc(sessionId)}/comic`),
  kidCreateCoPlayRoom: (slug: string, initialState?: Record<string, unknown>) =>
    request<{ code: string; roomId: string; wsUrl: string; role: string }>(
      `/glint/kids/games/${enc(slug)}/coplay/rooms`,
      "POST",
      initialState ? { initialState } : {},
    ),
  kidJoinCoPlayRoom: (slug: string, code: string) =>
    request<{ code: string; roomId: string; wsUrl: string; role: string }>(
      `/glint/kids/games/${enc(slug)}/coplay/rooms/${enc(code)}/join`,
      "POST",
      {},
    ),
  kidBreadcrumbs: (slug: string) => request<{ items: ParentBreadcrumb[] }>(`/glint/kids/games/${enc(slug)}/coplay/breadcrumbs`),
  ackKidBreadcrumb: (id: string) => request<{ acknowledged: boolean }>(`/glint/kids/coplay/breadcrumbs/${enc(id)}/ack`, "POST", {}),
};
