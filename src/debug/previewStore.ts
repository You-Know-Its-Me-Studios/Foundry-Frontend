import {
  request,
  setClientPreviewOverrides,
  setPreviewHeaderProvider,
  type ClientPreviewOverrides
} from "../services/api";
import { PERSONA_PRESETS } from "./presets";

export type { ClientPreviewOverrides } from "../services/api";

export const PREVIEW_STORAGE_KEY = "foundry:debug-preview:v1";
export const MAX_PREVIEW_JSON_BYTES = 2048;

export interface ServerPreviewOverrides {
  fullAccess?: boolean;
  tier?: "free" | "complete";
  activeSuites?: ("suite-creator" | "suite-alloy" | "suite-live")[];
  subscriptionStatus?:
    | "none"
    | "active"
    | "cancelAtPeriodEnd"
    | "past_due"
    | "unpaid"
    | "incomplete"
    | "cancelled_funded"
    | "cancelled_ended"
    | "pendingTerms";
  sale?: { active: boolean; percent?: number; tiers?: string[]; periods?: string[] };
  extraStoragePacks?: number;
  glintPass?: "none" | "monthly" | "annual" | "cancelAtPeriodEnd" | "includedVia";
  storageUsagePercent?: 10 | 85 | 100;
  projectBidsRemaining?: "full" | "low" | "zero";
  amity?: {
    enabled?: boolean;
    supportEnabled?: boolean;
    eligible?: boolean;
    allowedModes?: ("fast" | "deep")[];
    creditsState?: "normal" | "low" | "zero";
    capWarning80?: boolean;
    adminDisabled?: boolean;
  };
  featureOverrides?: Record<string, boolean>;
  authState?: "real" | "signed_out" | "unverified_email" | "verified_email";
  identityStatus?:
    | "not-started"
    | "pending"
    | "in-review"
    | "verified"
    | "declined"
    | "expired"
    | "revoked";
  payoutStatus?: "not-started" | "pending" | "ready" | "restricted" | "disconnected";
  payoutSetupState?: string;
  sellerAgreementSigned?: boolean;
  commercialSuspended?: boolean;
  marketRestricted?: boolean;
  restrictions?: Partial<
    Record<"publishing" | "commenting" | "messaging" | "collaboration" | "purchasing", boolean>
  >;
  prooflineEarned?: boolean;
  workspaceAreasMode?: "real" | "empty" | "active_creator";
  onboardingComplete?: boolean;
  perspective?: "default" | "visitor" | "buyer_member" | "staff_manager";
  testingRank?: "probation" | "unproven" | "proven" | "trusted" | "top_tier";
  paidTestingBanned?: boolean;
  creatorUnfairRater?: boolean;
  testingPaidEnabled?: boolean;
  glintMeter?:
    | "pass"
    | "guest_15m"
    | "unverified_15m"
    | "free_5h"
    | "free_low"
    | "free_exhausted"
    | "demo_15m"
    | "demo_exhausted";
  screenMode?: "real" | "desktop" | "tablet" | "mobile" | "mobile_app";
  kidsBeta?: boolean;
  voiceAvailable?: boolean;
  maintenance?: { level: "off" | "info" | "warning" | "critical"; message?: string };
  registrationOpen?: boolean;
  partnerToolsEnabled?: boolean;
  creatorPartnershipsEnabled?: boolean;
  paymentsMode?: "disabled" | "test" | "live";
  marketplacePaidEnabled?: boolean;
  turnstileEnabled?: boolean;
}

export interface PreviewState {
  server: ServerPreviewOverrides;
  client: ClientPreviewOverrides;
  presetId: string | null;
  crossAppSync: boolean;
}

export interface PreviewSnapshot extends PreviewState {
  syncStatus: "idle" | "syncing" | "synced" | "error";
  syncError: string | null;
}

export type AxisSection =
  | "plan"
  | "identity"
  | "perspective"
  | "testing"
  | "glint"
  | "platform";

export function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeBase64UrlUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function cleanServerOverrides(raw: ServerPreviewOverrides): ServerPreviewOverrides {
  const out: ServerPreviewOverrides = {};
  if (typeof raw.fullAccess === "boolean") out.fullAccess = raw.fullAccess;
  if (raw.tier) out.tier = raw.tier;
  if (Array.isArray(raw.activeSuites) && raw.activeSuites.length > 0) {
    out.activeSuites = [...new Set(raw.activeSuites)];
  }
  if (raw.subscriptionStatus) out.subscriptionStatus = raw.subscriptionStatus;
  if (raw.sale && typeof raw.sale.active === "boolean") {
    out.sale = {
      active: raw.sale.active,
      ...(typeof raw.sale.percent === "number"
        ? { percent: Math.round(Math.min(90, Math.max(0, raw.sale.percent))) }
        : {}),
      ...(raw.sale.tiers?.length ? { tiers: raw.sale.tiers } : {}),
      ...(raw.sale.periods?.length ? { periods: raw.sale.periods } : {})
    };
  }
  if (typeof raw.extraStoragePacks === "number") out.extraStoragePacks = raw.extraStoragePacks;
  if (raw.glintPass) out.glintPass = raw.glintPass;
  if (raw.storageUsagePercent) out.storageUsagePercent = raw.storageUsagePercent;
  if (raw.projectBidsRemaining) out.projectBidsRemaining = raw.projectBidsRemaining;
  if (raw.amity) {
    const amity: NonNullable<ServerPreviewOverrides["amity"]> = {};
    if (typeof raw.amity.enabled === "boolean") amity.enabled = raw.amity.enabled;
    if (typeof raw.amity.supportEnabled === "boolean")
      amity.supportEnabled = raw.amity.supportEnabled;
    if (typeof raw.amity.eligible === "boolean") amity.eligible = raw.amity.eligible;
    if (raw.amity.allowedModes?.length) amity.allowedModes = [...raw.amity.allowedModes];
    if (raw.amity.creditsState) amity.creditsState = raw.amity.creditsState;
    if (typeof raw.amity.capWarning80 === "boolean") amity.capWarning80 = raw.amity.capWarning80;
    if (typeof raw.amity.adminDisabled === "boolean") amity.adminDisabled = raw.amity.adminDisabled;
    if (Object.keys(amity).length > 0) out.amity = amity;
  }
  if (raw.featureOverrides) {
    const features: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(raw.featureOverrides)) {
      if (typeof value === "boolean") features[key] = value;
    }
    if (Object.keys(features).length > 0) out.featureOverrides = features;
  }
  if (raw.authState && raw.authState !== "real") out.authState = raw.authState;
  if (raw.identityStatus) out.identityStatus = raw.identityStatus;
  if (raw.payoutStatus) out.payoutStatus = raw.payoutStatus;
  if (raw.payoutSetupState) out.payoutSetupState = raw.payoutSetupState;
  if (typeof raw.sellerAgreementSigned === "boolean")
    out.sellerAgreementSigned = raw.sellerAgreementSigned;
  if (typeof raw.commercialSuspended === "boolean")
    out.commercialSuspended = raw.commercialSuspended;
  if (typeof raw.marketRestricted === "boolean") out.marketRestricted = raw.marketRestricted;
  if (raw.restrictions) {
    const restrictions: NonNullable<ServerPreviewOverrides["restrictions"]> = {};
    for (const key of [
      "publishing",
      "commenting",
      "messaging",
      "collaboration",
      "purchasing"
    ] as const) {
      if (typeof raw.restrictions[key] === "boolean") {
        restrictions[key] = raw.restrictions[key];
      }
    }
    if (Object.keys(restrictions).length > 0) out.restrictions = restrictions;
  }
  if (typeof raw.prooflineEarned === "boolean") out.prooflineEarned = raw.prooflineEarned;
  if (raw.workspaceAreasMode && raw.workspaceAreasMode !== "real")
    out.workspaceAreasMode = raw.workspaceAreasMode;
  if (typeof raw.onboardingComplete === "boolean") out.onboardingComplete = raw.onboardingComplete;
  if (raw.perspective && raw.perspective !== "default") out.perspective = raw.perspective;
  if (raw.testingRank) out.testingRank = raw.testingRank;
  if (typeof raw.paidTestingBanned === "boolean") out.paidTestingBanned = raw.paidTestingBanned;
  if (typeof raw.creatorUnfairRater === "boolean") out.creatorUnfairRater = raw.creatorUnfairRater;
  if (typeof raw.testingPaidEnabled === "boolean") out.testingPaidEnabled = raw.testingPaidEnabled;
  if (raw.glintMeter) out.glintMeter = raw.glintMeter;
  if (raw.screenMode && raw.screenMode !== "real") out.screenMode = raw.screenMode;
  if (typeof raw.kidsBeta === "boolean") out.kidsBeta = raw.kidsBeta;
  if (typeof raw.voiceAvailable === "boolean") out.voiceAvailable = raw.voiceAvailable;
  if (raw.maintenance) {
    out.maintenance = {
      level: raw.maintenance.level,
      ...(raw.maintenance.message?.trim()
        ? { message: raw.maintenance.message.trim().slice(0, 500) }
        : {})
    };
  }
  if (typeof raw.registrationOpen === "boolean") out.registrationOpen = raw.registrationOpen;
  if (typeof raw.partnerToolsEnabled === "boolean")
    out.partnerToolsEnabled = raw.partnerToolsEnabled;
  if (typeof raw.creatorPartnershipsEnabled === "boolean")
    out.creatorPartnershipsEnabled = raw.creatorPartnershipsEnabled;
  if (raw.paymentsMode) out.paymentsMode = raw.paymentsMode;
  if (typeof raw.marketplacePaidEnabled === "boolean")
    out.marketplacePaidEnabled = raw.marketplacePaidEnabled;
  if (typeof raw.turnstileEnabled === "boolean") out.turnstileEnabled = raw.turnstileEnabled;
  return out;
}

export function cleanClientOverrides(raw: ClientPreviewOverrides): ClientPreviewOverrides {
  const out: ClientPreviewOverrides = {};
  if (raw.mfaPending === true) out.mfaPending = true;
  if (raw.screenMode && raw.screenMode !== "real") out.screenMode = raw.screenMode;
  if (raw.touchEmulation && raw.touchEmulation !== "real") out.touchEmulation = raw.touchEmulation;
  if (raw.kidsSession && raw.kidsSession !== "real") out.kidsSession = raw.kidsSession;
  if (raw.policyNotice && raw.policyNotice !== "real") out.policyNotice = raw.policyNotice;
  if (raw.analyticsConsent && raw.analyticsConsent !== "real")
    out.analyticsConsent = raw.analyticsConsent;
  if (raw.theme && raw.theme !== "real") out.theme = raw.theme;
  if (raw.alloyTextSize && raw.alloyTextSize !== "real") out.alloyTextSize = raw.alloyTextSize;
  if (raw.alloyDensity && raw.alloyDensity !== "real") out.alloyDensity = raw.alloyDensity;
  if (raw.reducedMotion && raw.reducedMotion !== "real") out.reducedMotion = raw.reducedMotion;
  return out;
}

export function encodePreviewHeader(server: ServerPreviewOverrides): string | null {
  const cleaned = cleanServerOverrides(server);
  if (Object.keys(cleaned).length === 0) return null;
  let json = JSON.stringify(cleaned);
  if (new TextEncoder().encode(json).length > MAX_PREVIEW_JSON_BYTES && cleaned.maintenance?.message) {
    cleaned.maintenance = {
      ...cleaned.maintenance,
      message: cleaned.maintenance.message.slice(0, 160)
    };
    json = JSON.stringify(cleaned);
  }
  return encodeBase64UrlUtf8(json);
}

export function decodePreviewHeader(header: string): ServerPreviewOverrides | null {
  if (!header) return null;
  try {
    const raw = header.trim().startsWith("{") ? header : decodeBase64UrlUtf8(header);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return cleanServerOverrides(parsed as ServerPreviewOverrides);
  } catch {
    return null;
  }
}

export function hasActiveServerOverrides(server: ServerPreviewOverrides): boolean {
  return Object.keys(cleanServerOverrides(server)).length > 0;
}

export function hasActiveClientOverrides(client: ClientPreviewOverrides): boolean {
  return Object.keys(cleanClientOverrides(client)).length > 0;
}

export function hasActiveOverrides(state: Pick<PreviewState, "server" | "client">): boolean {
  return hasActiveServerOverrides(state.server) || hasActiveClientOverrides(state.client);
}

export function countAxisChanges(state: Pick<PreviewState, "server" | "client">): Record<AxisSection, number> {
  const s = cleanServerOverrides(state.server);
  const c = cleanClientOverrides(state.client);

  let plan = 0;
  if (s.fullAccess !== undefined) plan++;
  if (s.tier) plan++;
  if (s.activeSuites?.length) plan += s.activeSuites.length;
  if (s.subscriptionStatus) plan++;
  if (s.sale) plan++;
  if (s.extraStoragePacks !== undefined) plan++;
  if (s.glintPass) plan++;
  if (s.storageUsagePercent) plan++;
  if (s.projectBidsRemaining) plan++;
  if (s.amity) plan += Object.keys(s.amity).length;
  if (s.featureOverrides) plan += Object.keys(s.featureOverrides).length;

  let identity = 0;
  if (s.authState) identity++;
  if (c.mfaPending) identity++;
  if (s.identityStatus) identity++;
  if (s.payoutStatus) identity++;
  if (s.payoutSetupState) identity++;
  if (s.sellerAgreementSigned !== undefined) identity++;
  if (s.commercialSuspended !== undefined) identity++;
  if (s.marketRestricted !== undefined) identity++;
  if (s.restrictions) identity += Object.keys(s.restrictions).length;
  if (s.prooflineEarned !== undefined) identity++;
  if (s.workspaceAreasMode) identity++;
  if (s.onboardingComplete !== undefined) identity++;
  if (c.policyNotice) identity++;
  if (c.analyticsConsent) identity++;

  const perspective = s.perspective ? 1 : 0;

  let testing = 0;
  if (s.testingRank) testing++;
  if (s.paidTestingBanned !== undefined) testing++;
  if (s.creatorUnfairRater !== undefined) testing++;
  if (s.testingPaidEnabled !== undefined) testing++;

  let glint = 0;
  if (s.glintMeter) glint++;
  if (s.screenMode || c.screenMode) glint++;
  if (c.touchEmulation) glint++;
  if (s.kidsBeta !== undefined) glint++;
  if (c.kidsSession) glint++;
  if (s.voiceAvailable !== undefined) glint++;

  let platform = 0;
  if (c.theme) platform++;
  if (c.alloyTextSize) platform++;
  if (c.alloyDensity) platform++;
  if (c.reducedMotion) platform++;
  if (s.maintenance) platform++;
  if (s.registrationOpen !== undefined) platform++;
  if (s.partnerToolsEnabled !== undefined) platform++;
  if (s.creatorPartnershipsEnabled !== undefined) platform++;
  if (s.paymentsMode) platform++;
  if (s.marketplacePaidEnabled !== undefined) platform++;
  if (s.turnstileEnabled !== undefined) platform++;

  return { plan, identity, perspective, testing, glint, platform };
}

const TIER_LABELS: Record<NonNullable<ServerPreviewOverrides["tier"]>, string> = {
  free: "Free",
  complete: "Foundry Complete"
};

const SUITE_LABELS: Record<"suite-creator" | "suite-alloy" | "suite-live", string> = {
  "suite-creator": "Creator Suite",
  "suite-alloy": "Alloy Suite",
  "suite-live": "Live Suite"
};

const RANK_LABELS: Record<NonNullable<ServerPreviewOverrides["testingRank"]>, string> = {
  probation: "Unreliable Tester",
  unproven: "Unproven Tester",
  proven: "Proven Tester",
  trusted: "Trusted Tester",
  top_tier: "Top-Tier Tester"
};

const PERSPECTIVE_LABELS: Record<NonNullable<ServerPreviewOverrides["perspective"]>, string> = {
  default: "Default",
  visitor: "Visitor",
  buyer_member: "Buyer / Member",
  staff_manager: "Store Staff"
};

const METER_LABELS: Record<NonNullable<ServerPreviewOverrides["glintMeter"]>, string> = {
  pass: "Player Pass",
  guest_15m: "Guest 15m",
  unverified_15m: "Unverified 15m",
  free_5h: "5h Meter",
  free_low: "Low Meter",
  free_exhausted: "0m Exhausted",
  demo_15m: "Demo 15m",
  demo_exhausted: "Demo 0m"
};

const SCREEN_LABELS: Record<NonNullable<ServerPreviewOverrides["screenMode"]>, string> = {
  real: "Real",
  desktop: "Desktop",
  tablet: "Tablet",
  mobile: "Mobile",
  mobile_app: "Mobile App"
};

export function summarizePreview(state: Pick<PreviewState, "server" | "client">): string {
  const s = cleanServerOverrides(state.server);
  const c = cleanClientOverrides(state.client);
  const parts: string[] = [];

  if (s.authState === "signed_out") parts.push("Signed Out");
  else if (s.authState === "unverified_email") parts.push("Unverified Email");
  if (c.mfaPending) parts.push("MFA Pending");

  if (s.tier) parts.push(TIER_LABELS[s.tier]);
  else if (s.fullAccess === false) parts.push("No Full Access");
  if (s.activeSuites?.length) {
    parts.push(...s.activeSuites.map(id => SUITE_LABELS[id]));
  }

  if (s.subscriptionStatus && s.subscriptionStatus !== "active") {
    parts.push(`Sub: ${s.subscriptionStatus}`);
  }
  if (s.workspaceAreasMode === "empty") parts.push("Day-1 Empty");
  else if (s.workspaceAreasMode === "active_creator") parts.push("Active Creator");

  if (s.identityStatus) parts.push(`Didit: ${s.identityStatus}`);
  if (s.payoutStatus) parts.push(`Stripe: ${s.payoutStatus}`);
  if (s.sellerAgreementSigned === false) parts.push("Unsigned Agreement");
  if (s.perspective) parts.push(PERSPECTIVE_LABELS[s.perspective]);
  if (s.testingRank) parts.push(RANK_LABELS[s.testingRank]);
  if (s.paidTestingBanned) parts.push("Paid-Test Banned");
  if (s.glintMeter) parts.push(METER_LABELS[s.glintMeter]);
  const screen = s.screenMode || c.screenMode;
  if (screen) parts.push(SCREEN_LABELS[screen]);
  if (c.touchEmulation) parts.push(`Touch: ${c.touchEmulation}`);
  if (c.kidsSession) parts.push(`Kids: ${c.kidsSession}`);
  if (s.maintenance) parts.push(`Maint: ${s.maintenance.level}`);
  if (c.theme) parts.push(`Theme: ${c.theme}`);
  if (c.policyNotice) parts.push(`Policy: ${c.policyNotice}`);
  if (c.analyticsConsent) parts.push("Analytics Prompt");
  if (c.reducedMotion) parts.push(`Motion: ${c.reducedMotion}`);
  if (c.alloyDensity) parts.push(`Density: ${c.alloyDensity}`);
  if (c.alloyTextSize) parts.push(`Text: ${c.alloyTextSize}`);

  if (parts.length === 0 && hasActiveOverrides({ server: s, client: c })) {
    parts.push("Custom Overrides");
  }
  if (parts.length <= 5) return parts.join(" · ");
  return `${parts.slice(0, 5).join(" · ")} · +${parts.length - 5} more`;
}

export function buildStateDiffJson(state: PreviewState): string {
  const server = cleanServerOverrides(state.server);
  const client = cleanClientOverrides(state.client);
  return JSON.stringify(
    {
      presetId: state.presetId,
      crossAppSync: state.crossAppSync,
      serverOverrides: server,
      clientOverrides: client,
      headerValue: encodePreviewHeader(server)
    },
    null,
    2
  );
}

const EMPTY_SNAPSHOT: PreviewSnapshot = {
  server: {},
  client: {},
  presetId: null,
  crossAppSync: false,
  syncStatus: "idle",
  syncError: null
};

function readStoredState(): PreviewState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREVIEW_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Partial<PreviewState>;
    const server =
      record.server && typeof record.server === "object"
        ? cleanServerOverrides(record.server)
        : {};
    const client =
      record.client && typeof record.client === "object"
        ? cleanClientOverrides(record.client)
        : {};
    if (server.screenMode && !client.screenMode) {
      client.screenMode = server.screenMode;
    }
    return {
      server,
      client,
      presetId: typeof record.presetId === "string" ? record.presetId : null,
      crossAppSync: record.crossAppSync === true
    };
  } catch {
    return null;
  }
}

function writeStoredState(state: PreviewState) {
  if (typeof window === "undefined") return;
  try {
    if (!hasActiveOverrides(state) && !state.crossAppSync) {
      window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(
        PREVIEW_STORAGE_KEY,
        JSON.stringify({
          server: cleanServerOverrides(state.server),
          client: cleanClientOverrides(state.client),
          presetId: state.presetId,
          crossAppSync: state.crossAppSync
        })
      );
    }
  } catch {
    /* sessionStorage may be restricted */
  }
}

let themeOverridden = false;
let originalMatchMedia: typeof window.matchMedia | null = null;

function applyDomEffects(client: ClientPreviewOverrides) {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const root = document.documentElement;

  // Theme preview without mutating the user's shared theme cookie.
  if (client.theme && client.theme !== "real") {
    themeOverridden = true;
    const dark = client.theme === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    root.style.colorScheme = dark ? "dark" : "light";
  } else if (themeOverridden) {
    themeOverridden = false;
    const realSnapshot = window.foundryTheme?.getSnapshot?.();
    if (realSnapshot) {
      const dark = realSnapshot.value === 1;
      root.dataset.theme = dark ? "dark" : "light";
      root.style.colorScheme = dark ? "dark" : "light";
    }
  }

  // Reduced motion preview via attribute + reversible matchMedia wrapper.
  if (client.reducedMotion && client.reducedMotion !== "real") {
    root.dataset.debugReducedMotion = client.reducedMotion;
    if (!originalMatchMedia && typeof window.matchMedia === "function") {
      originalMatchMedia = window.matchMedia.bind(window);
      const modeRef = () => snapshot.client.reducedMotion;
      window.matchMedia = ((query: string) => {
        const base = originalMatchMedia!(query);
        const mode = modeRef();
        if (!mode || mode === "real" || !/prefers-reduced-motion/i.test(query)) {
          return base;
        }
        const wantsReduce = /prefers-reduced-motion\s*:\s*reduce/i.test(query);
        const matches = wantsReduce ? mode === "reduce" : mode === "no-preference";
        return {
          ...base,
          media: query,
          matches,
          onchange: null,
          addEventListener: base.addEventListener.bind(base),
          removeEventListener: base.removeEventListener.bind(base),
          addListener: base.addListener?.bind(base) ?? (() => {}),
          removeListener: base.removeListener?.bind(base) ?? (() => {}),
          dispatchEvent: base.dispatchEvent.bind(base)
        } as MediaQueryList;
      }) as typeof window.matchMedia;
    }
  } else {
    delete root.dataset.debugReducedMotion;
    if (originalMatchMedia) {
      window.matchMedia = originalMatchMedia;
      originalMatchMedia = null;
    }
  }
}

let snapshot: PreviewSnapshot = EMPTY_SNAPSHOT;
const listeners = new Set<() => void>();
let initialized = false;
let localRevision = 0;

function emit() {
  listeners.forEach(listener => listener());
}

function setSnapshot(next: PreviewSnapshot) {
  snapshot = next;
  emit();
}

function dispatchPreviewChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("foundry:preview-changed"));
}

function registerProvider() {
  setPreviewHeaderProvider(() => {
    const server = cleanServerOverrides(snapshot.server);
    const screenMode = server.screenMode || null;
    return {
      previewHeader: encodePreviewHeader(server),
      screenMode,
      clientMode: screenMode === "mobile_app" ? "mobile" : null
    };
  });
}

async function pushCrossAppSync(server: ServerPreviewOverrides) {
  const cleaned = cleanServerOverrides(server);
  setSnapshot({ ...snapshot, syncStatus: "syncing", syncError: null });
  try {
    if (Object.keys(cleaned).length === 0) {
      await request("/debug/preview", "DELETE");
    } else {
      await request("/debug/preview", "PUT", { overrides: cleaned });
    }
    setSnapshot({ ...snapshot, syncStatus: "synced", syncError: null });
  } catch (error) {
    setSnapshot({
      ...snapshot,
      syncStatus: "error",
      syncError: error instanceof Error ? error.message : "Could not sync preview state."
    });
  }
}

async function clearRemoteCrossAppSync() {
  try {
    await request("/debug/preview", "DELETE");
  } catch {
    /* Non-fatal: tab-local state is already cleared. */
  }
}

export const previewStore = {
  getSnapshot: (): PreviewSnapshot => snapshot,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  init(): void {
    if (initialized) return;
    initialized = true;
    registerProvider();
    const stored = readStoredState();
    if (stored) {
      const next: PreviewSnapshot = {
        ...stored,
        syncStatus: stored.crossAppSync ? "synced" : "idle",
        syncError: null
      };
      setSnapshot(next);
      setClientPreviewOverrides(next.client);
      applyDomEffects(next.client);
      if (hasActiveOverrides(next)) {
        dispatchPreviewChanged();
      }
      return;
    }
    const bootRevision = localRevision;
    void request<{ active?: boolean; overrides?: ServerPreviewOverrides | null }>("/debug/preview")
      .then(result => {
        if (!initialized || localRevision !== bootRevision) return;
        const remote =
          result?.overrides && typeof result.overrides === "object"
            ? cleanServerOverrides(result.overrides)
            : null;
        if (!remote || Object.keys(remote).length === 0) return;
        const client: ClientPreviewOverrides = remote.screenMode
          ? { screenMode: remote.screenMode }
          : {};
        const next: PreviewSnapshot = {
          server: remote,
          client,
          presetId: null,
          crossAppSync: true,
          syncStatus: "synced",
          syncError: null
        };
        setSnapshot(next);
        writeStoredState(next);
        setClientPreviewOverrides(client);
        applyDomEffects(client);
        dispatchPreviewChanged();
      })
      .catch(() => {
        /* Sync mirror is optional and may be absent or empty. */
      });
  },
  teardown(): void {
    initialized = false;
    setPreviewHeaderProvider(null);
    setClientPreviewOverrides(null);
    applyDomEffects({});
    setSnapshot(EMPTY_SNAPSHOT);
  },
  updateServer(
    updater:
      | Partial<ServerPreviewOverrides>
      | ((prev: ServerPreviewOverrides) => ServerPreviewOverrides)
  ): void {
    localRevision++;
    const nextRaw =
      typeof updater === "function" ? updater(snapshot.server) : { ...snapshot.server, ...updater };
    const server = cleanServerOverrides(nextRaw);
    const client = cleanClientOverrides({
      ...snapshot.client,
      screenMode: server.screenMode
    });
    const next: PreviewSnapshot = {
      ...snapshot,
      server,
      client,
      presetId: null
    };
    setSnapshot(next);
    writeStoredState(next);
    setClientPreviewOverrides(client);
    applyDomEffects(client);
    dispatchPreviewChanged();
    if (next.crossAppSync) {
      void pushCrossAppSync(server);
    }
  },
  updateClient(
    updater:
      | Partial<ClientPreviewOverrides>
      | ((prev: ClientPreviewOverrides) => ClientPreviewOverrides)
  ): void {
    localRevision++;
    const prevKids = snapshot.client.kidsSession;
    const nextRaw =
      typeof updater === "function" ? updater(snapshot.client) : { ...snapshot.client, ...updater };
    const client = cleanClientOverrides(nextRaw);
    const server =
      nextRaw.screenMode !== snapshot.client.screenMode
        ? cleanServerOverrides({ ...snapshot.server, screenMode: nextRaw.screenMode })
        : snapshot.server;
    const next: PreviewSnapshot = {
      ...snapshot,
      server,
      client,
      presetId: null
    };
    setSnapshot(next);
    writeStoredState(next);
    setClientPreviewOverrides(client);
    applyDomEffects(client);
    if (prevKids !== client.kidsSession || server !== snapshot.server) {
      dispatchPreviewChanged();
      if (next.crossAppSync && server !== snapshot.server) {
        void pushCrossAppSync(server);
      }
    }
  },
  applyPreset(presetId: string): void {
    const preset = PERSONA_PRESETS.find(item => item.id === presetId);
    if (!preset) return;
    if (preset.id === "real") {
      this.reset();
      return;
    }
    localRevision++;
    const server = cleanServerOverrides(preset.server);
    const client = cleanClientOverrides({
      ...preset.client,
      ...(server.screenMode ? { screenMode: server.screenMode } : {})
    });
    const next: PreviewSnapshot = {
      ...snapshot,
      server,
      client,
      presetId: preset.id
    };
    setSnapshot(next);
    writeStoredState(next);
    setClientPreviewOverrides(client);
    applyDomEffects(client);
    dispatchPreviewChanged();
    if (next.crossAppSync) {
      void pushCrossAppSync(server);
    }
  },
  setCrossAppSync(enabled: boolean): void {
    localRevision++;
    const next: PreviewSnapshot = {
      ...snapshot,
      crossAppSync: enabled,
      syncStatus: enabled ? "syncing" : "idle",
      syncError: null
    };
    setSnapshot(next);
    writeStoredState(next);
    if (enabled) {
      void pushCrossAppSync(next.server);
    } else {
      void clearRemoteCrossAppSync();
    }
  },
  reset(): void {
    localRevision++;
    const next: PreviewSnapshot = {
      ...EMPTY_SNAPSHOT,
      crossAppSync: false
    };
    setSnapshot(next);
    writeStoredState(next);
    setClientPreviewOverrides(null);
    applyDomEffects({});
    dispatchPreviewChanged();
    void clearRemoteCrossAppSync();
  }
};
