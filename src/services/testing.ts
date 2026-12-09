import { API_BASE, request } from "./api";

export const TESTING_LIMITS = {
  minPoolCents: 1000,
  minBountyCents: 300,
  maxBountyCents: 50000,
  minSlots: 1,
  maxSlots: 50,
  minScenarios: 2,
  maxScenarios: 6,
  minScenarioNoteChars: 40,
  minGlintSeconds: 180,
  defaultGlintSeconds: 300,
  maxGlintSeconds: 900,
  defaultDurationDays: 14,
  maxDurationDays: 21,
  validClaimTtlHours: [12, 24, 48, 72] as const,
  defaultClaimTtlHours: 24 as const,
  penaltyFreeReleaseMinutes: 30,
  reviewAutoApproveHours: 120,
  appealWindowHours: 48,
  earlyAccessHours: 2,
  earlyAccessMinBountyCents: 1500,
  unprovenMaxPaidBountyCents: 500,
  maxBuildBytes: 100 * 1024 * 1024
} as const;

export type TestTargetKind = "glint" | "web" | "testflight" | "apk" | "desktop_zip";
export type WebDeviceTarget = "mobile" | "desktop" | "either";
export type TestVisibility = "public" | "invite_only";
export type TesterTier = "probation" | "unproven" | "proven" | "trusted" | "top_tier";
export type MinTesterTier = "open" | "proven" | "trusted" | "top_tier";
export type TestRequestStatus =
  | "draft"
  | "pending_funding"
  | "open"
  | "paused_broken_build"
  | "paused_dispute"
  | "closed"
  | "expired"
  | "cancelled";
export type BuildScanState =
  | "not_required"
  | "pending"
  | "inspecting"
  | "passed"
  | "threat_detected"
  | "review_required"
  | "failed";
export type TestEscrowStatus =
  | "pending"
  | "funded"
  | "settling"
  | "settled"
  | "disputed"
  | "failed"
  | "cancelled";
export type TestClaimStatus =
  | "claimed"
  | "released"
  | "expired"
  | "submitted"
  | "approved"
  | "auto_approved"
  | "rejected_pending_appeal"
  | "rejected_upheld"
  | "appeal_overturned";
export type TestRejectionReason =
  | "wrong_app_or_blank_media"
  | "ignored_required_scenarios"
  | "obvious_ai_hallucination"
  | "duplicate_or_copied_submission";
export type TestBugCategory = "bug" | "crash" | "ux" | "performance" | "balance" | "copy";
export type TestBugSeverity = "low" | "medium" | "high" | "critical";
export type ScenarioVerdict = "pass" | "fail" | "blocked";
export type TestPayoutStatus =
  | "pending_hold"
  | "ready"
  | "paid"
  | "transfer_failed"
  | "frozen_dispute"
  | "cancelled";

export type TestingDirectoryFilter =
  | "all"
  | "paid"
  | "free"
  | "glint"
  | "web"
  | "mobile"
  | "desktop"
  | "eligible";
export type TestingDirectorySort = "bounty" | "newest" | "ending_soon" | "open_slots";

export const TESTER_TIER_LABELS: Record<TesterTier, string> = {
  probation: "Probation",
  unproven: "Unproven",
  proven: "Proven",
  trusted: "Trusted",
  top_tier: "Top-Tier"
};

export const MIN_TIER_LABELS: Record<MinTesterTier, string> = {
  open: "Open to All",
  proven: "Proven+",
  trusted: "Trusted+",
  top_tier: "Top-Tier"
};

export const TARGET_KIND_LABELS: Record<TestTargetKind, string> = {
  glint: "Glint Playable",
  web: "Web URL",
  testflight: "TestFlight",
  apk: "Android APK",
  desktop_zip: "Desktop ZIP"
};

export const WEB_DEVICE_TARGET_LABELS: Record<WebDeviceTarget, string> = {
  mobile: "Mobile",
  desktop: "Desktop",
  either: "Either"
};

export const REJECTION_REASON_LABELS: Record<TestRejectionReason, string> = {
  wrong_app_or_blank_media: "Wrong app, wrong device, blank recording, or unrelated proof",
  ignored_required_scenarios: "Ignored required test scenarios",
  obvious_ai_hallucination: "Obvious AI hallucination or fabricated steps",
  duplicate_or_copied_submission: "Duplicate or copied submission"
};

export const BUG_CATEGORY_LABELS: Record<TestBugCategory, string> = {
  bug: "Bug",
  crash: "Crash",
  ux: "UX / Friction",
  performance: "Performance",
  balance: "Balance",
  copy: "Copy / Text"
};

export const BUG_SEVERITY_LABELS: Record<TestBugSeverity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical"
};

export interface TestScenario {
  id: string;
  title: string;
  instructions: string;
}

export interface TestInviteCode {
  code: string;
  maxUses: number;
  uses: number;
  label?: string;
  createdAt: string;
}

export interface PackageXRayView {
  totalFiles?: number;
  readableSourceFiles?: number;
  binaryFiles?: number;
  otherFiles?: number;
  sourceReadability?: string;
  obfuscationSuspected?: boolean;
  outboundHosts?: string[];
  outboundHostCount?: number;
  touchpoints?: Record<string, boolean>;
}

export interface TestBuildXRaySummary {
  fileId: string;
  filename: string;
  size: number;
  sha256?: string;
  inspectionState: BuildScanState;
  xray?: PackageXRayView;
  validationError?: string;
}

export interface TestCreatorSummary {
  id: string;
  slug?: string;
  name: string;
  handle: string;
  avatar?: string | null;
  reliabilityScore: number | null;
  reviewRate: number | null;
  avgReviewHours: number | null;
  rejectionRate: number | null;
}

export interface PublicTestRequestCard {
  id: string;
  creatorId: string;
  creator: TestCreatorSummary;
  title: string;
  versionLabel: string;
  targetKind: TestTargetKind;
  webDeviceTarget?: WebDeviceTarget;
  gameId?: string;
  targetUrl?: string;
  buildFileId?: string;
  buildFileName?: string;
  buildFileSize?: number;
  buildScanState: BuildScanState;
  xraySummary?: TestBuildXRaySummary;
  instructions: string;
  scenarios: TestScenario[];
  totalSlots: number;
  claimedSlots: number;
  completedSlots: number;
  openSlots: number;
  bountyPerTesterCents: number;
  poolCents: number;
  minTesterTier: MinTesterTier;
  claimTtlHours: 12 | 24 | 48 | 72;
  minGlintSeconds: number;
  visibility: TestVisibility;
  alloyHubId?: string;
  status: TestRequestStatus;
  brokenFlagsCount: number;
  earlyAccessUntil?: string;
  earlyAccessActive: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  viewerClaimId?: string | null;
  eligibleForViewer?: boolean;
  eligibilityReason?: string | null;
}

export interface EscrowSummary {
  id: string;
  status: TestEscrowStatus;
  bountyPoolCents: number;
  processingFeePassThroughCents: number;
  grossChargedCents: number;
  transferredCents: number;
  pendingReviewCents?: number;
  unclaimedCents?: number;
  refundedCents: number;
  disputedCents: number;
  fundedAt?: string;
  clearAfterAt?: string;
  paymentMethodKind?: string;
  cardCountry?: string;
}

export interface TestClaim {
  id: string;
  requestId: string;
  creatorId: string;
  testerId: string;
  gameId?: string;
  status: TestClaimStatus;
  bountyCents: number;
  claimedAt: string;
  expiresAt: string;
  glintPlaytimeBaselineSeconds: number;
  verifiedGlintSeconds: number;
  glintSessionIds?: string[];
  submissionId?: string;
  reviewDeadlineAt?: string;
  reviewedAt?: string;
  releasedAt?: string;
  penaltyFreeRelease?: boolean;
  brokenFlaggedAt?: string;
  brokenFlagReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScenarioResult {
  scenarioId: string;
  verdict: ScenarioVerdict;
  note: string;
}

export interface SubmissionBug {
  id: string;
  category: TestBugCategory;
  severity: TestBugSeverity;
  summary: string;
  reproSteps: string;
  clipTimestampSec?: number;
  alloyTaskId?: string;
  alloyHubId?: string;
  exportedAt?: string;
}

export interface SubmissionEnvironment {
  os?: string;
  browser?: string;
  viewport?: string;
  gpu?: string;
  device?: "desktop" | "mobile" | "tablet";
  userAgent?: string;
}

export interface CreatorRejection {
  reason: TestRejectionReason;
  note: string;
  rejectedAt: string;
  appealDeadlineAt: string;
  adminHold?: boolean;
}

export interface TesterAppeal {
  note: string;
  appealedAt: string;
  status: "pending" | "overturned" | "upheld";
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export interface TesterCreatorRating {
  stability: number;
  clarity: number;
  fairness: number;
  overall: number;
  note?: string;
  ratedAt: string;
}

export interface SubmissionMediaMeta {
  id: string;
  mime: string;
  name: string;
}

export interface TestSubmission {
  id: string;
  claimId: string;
  requestId: string;
  creatorId: string;
  testerId: string;
  isPaid: boolean;
  visibility: TestVisibility;
  scenarioResults: ScenarioResult[];
  bugs: SubmissionBug[];
  mediaIds: string[];
  media?: SubmissionMediaMeta[];
  environment: SubmissionEnvironment;
  glintSessionIds: string[];
  attachedCrashIds: string[];
  verifiedGlintSeconds: number;
  contentDigest: string;
  creatorRating?: number;
  creatorRatingNote?: string;
  creatorRatedAt?: string;
  autoApproved?: boolean;
  creatorRejection?: CreatorRejection;
  testerAppeal?: TesterAppeal;
  testerCreatorRating?: TesterCreatorRating;
  createdAt: string;
  updatedAt: string;
}

export interface TestPayoutItem {
  id: string;
  escrowId: string;
  requestId: string;
  claimId: string;
  testerId: string;
  destinationAccountId: string;
  destinationCountry: string;
  grossBountyCents: number;
  crossBorderFeeCents: number;
  amountCents: number;
  sourceChargeId: string;
  corridor: "domestic_us" | "cross_border";
  fxMayApply: boolean;
  status: TestPayoutStatus;
  eligibleAt: string;
  stripeTransferId?: string;
  paidAt?: string;
  failureCode?: string;
  failureMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TesterReputation {
  profileId: string;
  tier: TesterTier;
  qualityScore: number;
  weightedMass: number;
  weightedSum: number;
  completionRate: number;
  completedCount: number;
  expiredCount: number;
  uniqueQualifiedCreators: number;
  paidOrDiditCreatorsCount: number;
  paidCreatorsCount: number;
  slopStrikes30d: number;
  consecutiveLowRatings30d: number;
  probationReason?: string;
  probationRecoveryCount: number;
  probationEnteredAt?: string;
  creatorReliabilityScore: number | null;
  creatorReviewRate: number | null;
  creatorAvgReviewHours: number | null;
  creatorRejectionRate: number | null;
  creatorRatingsGivenCount: number;
  creatorAvgRatingGiven: number | null;
  creatorUnfairRater: boolean;
  creatorWageTheftStrikes: number;
  updatedAt: string;
}

export interface TierProgressRequirement {
  label: string;
  met: boolean;
  current: number | string;
  target: number | string;
}

export interface NextTierProgress {
  currentTier: TesterTier;
  nextTier: TesterTier | null;
  requirements: TierProgressRequirement[];
}

export interface CardQuoteBreakdown {
  poolCents: number;
  foundryFeeCents: 0;
  processingFeePassThroughCents: number;
  grossChargedCents: number;
  stripeRatePercent: number;
  stripeFixedFeeCents: number;
  netAfterStripeCents: number;
}

export interface FundingQuote {
  poolCents: number;
  foundryFeeCents: 0;
  cardCountry: string | null;
  paymentMethodKind: "card_us" | "card_intl" | "unknown";
  locked: CardQuoteBreakdown | null;
  domesticUs: CardQuoteBreakdown;
  international: CardQuoteBreakdown;
  nonRefundableFeeNotice: string;
}

export interface TransferBreakdown {
  grossBountyCents: number;
  crossBorderFeeCents: number;
  netTransferCents: number;
  corridor: "domestic_us" | "cross_border";
  country?: string;
  testerCountry?: string;
  fxMayApply: boolean;
  disclosure: string;
}

export interface TesterPayoutReadiness {
  ready: boolean;
  connected: boolean;
  stripeAccountId: string | null;
  status: string;
  transfersEnabled: boolean;
  country: string;
  corridorSupported: boolean;
  corridor: "domestic_us" | "cross_border" | "unsupported";
  reason?: string;
  transferPreview?: TransferBreakdown;
}

export interface CreatorEscrowCap {
  capCents: number;
  activeEscrowedCents: number;
  remainingCapCents: number;
  verifiedTier: boolean;
  reason: string;
}

export interface TestingConfigResponse {
  paidEnabled: boolean;
  stripePublishableKey: string | null;
  supportedCorridors: readonly string[];
  minPoolCents: number;
  minBountyCents: number;
  maxBountyCents: number;
  payoutBatchMode: boolean;
  payoutBatchMinCents: number;
}

export interface TestingCrash {
  id: string;
  message: string;
  stack?: string;
  occurredAt: string;
}

export interface ListTestRequestsParams {
  filter?: TestingDirectoryFilter;
  target?: "glint" | "web" | "testflight" | "apk" | "desktop_zip" | "mobile";
  sort?: TestingDirectorySort;
  q?: string;
  limit?: number;
  cursor?: string;
}

export interface ListTestRequestsResponse {
  items: PublicTestRequestCard[];
  nextCursor: string | null;
  viewerTier: TesterTier | null;
}

export interface TestRequestDetailResponse {
  request: PublicTestRequestCard;
  escrow: EscrowSummary | null;
  viewerClaim: TestClaim | null;
  viewerReputation: TesterReputation | null;
  payoutReadiness: TesterPayoutReadiness | null;
  transferPreview: TransferBreakdown | null;
  quote: FundingQuote | null;
  inviteCodes?: TestInviteCode[];
}

export interface TesterReputationResponse {
  reputation: TesterReputation;
  nextTierProgress: NextTierProgress;
  isProbation: boolean;
  probationRecoveryTarget: number;
}

export interface CreateTestRequestInput {
  title: string;
  versionLabel: string;
  targetKind: TestTargetKind;
  webDeviceTarget?: WebDeviceTarget;
  gameId?: string;
  targetUrl?: string;
  instructions: string;
  scenarios: Array<{ id?: string; title: string; instructions: string }>;
  totalSlots: number;
  bountyPerTesterCents: number;
  minTesterTier: MinTesterTier;
  claimTtlHours: 12 | 24 | 48 | 72;
  durationDays: number;
  minGlintSeconds: number;
  visibility: TestVisibility;
  initialInviteCodeCount?: number;
  allowlistEmails?: string[];
  alloyHubId?: string;
}

export interface CreateTestRequestResponse {
  request: PublicTestRequestCard;
  quote: FundingQuote | null;
  escrowCap: CreatorEscrowCap | null;
}

export interface FundingIntentInput {
  confirmationTokenId?: string;
  cardCountryHint?: string;
  paymentMethodId?: string;
}

export interface FundingIntentResult {
  escrowId: string;
  requestId: string;
  paymentIntentId: string;
  clientSecret: string | null;
  status: string;
  requires3ds: boolean;
  quote: FundingQuote;
}

export interface ClaimWorkbenchResponse {
  claim: TestClaim;
  request: PublicTestRequestCard;
  submission: TestSubmission | null;
  crashes: TestingCrash[];
  canPenaltyFreeRelease: boolean;
  penaltyFreeEndsAt: string;
  transferPreview: TransferBreakdown | null;
}

export interface GlintClaimLaunchResponse {
  url: string;
  renewUrl: string;
  gamesOrigin: string;
  expiresAt: string;
  gameId: string;
  slug: string;
  verifiedGlintSeconds: number;
  minGlintSeconds: number;
  baselineSeconds: number;
}

export interface SubmitClaimInput {
  scenarioResults: ScenarioResult[];
  bugs?: Array<{
    id?: string;
    category: TestBugCategory;
    severity: TestBugSeverity;
    summary: string;
    reproSteps: string;
    clipTimestampSec?: number;
  }>;
  mediaIds?: string[];
  environment?: SubmissionEnvironment;
  glintSessionIds?: string[];
}

export interface ManagedSubmissionItem extends TestSubmission {
  claim: TestClaim;
  tester: { id: string; slug?: string; name: string; handle: string; avatar?: string | null };
  testerReputation: TesterReputation;
  crashes: TestingCrash[];
}

export interface ManageSubmissionsResponse {
  request: PublicTestRequestCard;
  escrow: EscrowSummary | null;
  items: ManagedSubmissionItem[];
  inviteCodes?: TestInviteCode[];
}

export type ReviewSubmissionInput =
  | { decision: "approve"; rating: number; note?: string }
  | { decision: "reject"; reason: TestRejectionReason; note: string };

export interface RateCreatorInput {
  stability: number;
  clarity: number;
  fairness: number;
  note?: string;
}

export interface WorkspaceTestingClaimItem extends TestClaim {
  requestTitle?: string;
  requestVersion?: string;
  targetKind?: TestTargetKind;
  webDeviceTarget?: WebDeviceTarget;
  minGlintSeconds?: number;
  request?: PublicTestRequestCard | null;
}

export interface WorkspaceTestingResponse {
  reputation: TesterReputation;
  nextTierProgress: NextTierProgress;
  diditVerified?: boolean;
  payoutReadiness: TesterPayoutReadiness;
  activeClaims: WorkspaceTestingClaimItem[];
  pastClaims: WorkspaceTestingClaimItem[];
  hostedRequests: Array<
    PublicTestRequestCard & { escrow?: EscrowSummary | null; pendingSubmissionsCount?: number }
  >;
  payouts: TestPayoutItem[];
  escrowCap: CreatorEscrowCap;
}

export interface GlintGameOption {
  id: string;
  title: string;
  slug: string;
  state: string;
}

export interface AlloyHubOption {
  id: string;
  name: string;
}

export function formatCents(cents: number, wholeIfZeroCents = false): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  if (wholeIfZeroCents && safe % 100 === 0) {
    return `$${Math.round(safe / 100)}`;
  }
  return `$${(safe / 100).toFixed(2)}`;
}

export function formatDurationClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatCountdown(iso: string | undefined | null, nowMs = Date.now()): string {
  if (!iso) return "Unavailable";
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return "Unavailable";
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return "Expired";
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

export function formatTargetBadge(
  request: Pick<PublicTestRequestCard, "targetKind" | "buildScanState" | "webDeviceTarget">
): string {
  if (request.targetKind === "web") {
    if (request.webDeviceTarget === "desktop") return "Web · Desktop Only";
    if (request.webDeviceTarget === "mobile") return "Web · Mobile Only";
    return "Web · Mobile or Desktop";
  }
  if (request.targetKind === "apk") {
    return request.buildScanState === "passed" ? "APK · X-Ray Passed" : "APK · X-Ray Pending";
  }
  if (request.targetKind === "desktop_zip") {
    return request.buildScanState === "passed" ? "Desktop ZIP · X-Ray Passed" : "Desktop ZIP";
  }
  return TARGET_KIND_LABELS[request.targetKind];
}

export function hasTesterRatings(rep: Pick<TesterReputation, "weightedMass">): boolean {
  return Number.isFinite(rep.weightedMass) && rep.weightedMass > 0;
}

export function hasTesterClaimHistory(
  rep: Pick<TesterReputation, "completedCount" | "expiredCount">
): boolean {
  return (rep.completedCount || 0) + (rep.expiredCount || 0) > 0;
}

export function formatQualityScore(
  rep: Pick<TesterReputation, "weightedMass" | "qualityScore">,
  empty = "—"
): string {
  if (!hasTesterRatings(rep) || !Number.isFinite(rep.qualityScore)) return empty;
  return rep.qualityScore.toFixed(2);
}

export function formatCompletionRate(
  rep: Pick<TesterReputation, "completedCount" | "expiredCount" | "completionRate">,
  empty = "—"
): string {
  if (!hasTesterClaimHistory(rep) || !Number.isFinite(rep.completionRate)) return empty;
  return `${Math.round(Math.max(0, Math.min(1, rep.completionRate)) * 100)}%`;
}

export function formatCreatorReliability(creator: TestCreatorSummary): string {
  const parts: string[] = [];
  if (creator.reliabilityScore !== null && Number.isFinite(creator.reliabilityScore)) {
    parts.push(`${creator.reliabilityScore.toFixed(1)}*`);
  }
  if (creator.reviewRate !== null && Number.isFinite(creator.reviewRate)) {
    parts.push(`${Math.round(creator.reviewRate * 100)}% review`);
  }
  if (creator.avgReviewHours !== null && Number.isFinite(creator.avgReviewHours)) {
    parts.push(`${Math.round(creator.avgReviewHours)}h avg`);
  }
  return parts.length ? parts.join(" · ") : "New host";
}

export function calculateLocalFundingQuote(poolCents: number): FundingQuote {
  const safePool = Math.max(0, Math.round(poolCents));
  const domesticGross = safePool > 0 ? Math.ceil((safePool + 30) / 0.971) : 0;
  const domesticFee = Math.max(0, domesticGross - safePool);
  const intlGross = safePool > 0 ? Math.ceil((safePool + 30) / 0.956) : 0;
  const intlFee = Math.max(0, intlGross - safePool);
  return {
    poolCents: safePool,
    foundryFeeCents: 0,
    cardCountry: null,
    paymentMethodKind: "unknown",
    locked: null,
    domesticUs: {
      poolCents: safePool,
      foundryFeeCents: 0,
      processingFeePassThroughCents: domesticFee,
      grossChargedCents: domesticGross,
      stripeRatePercent: 2.9,
      stripeFixedFeeCents: 30,
      netAfterStripeCents: safePool
    },
    international: {
      poolCents: safePool,
      foundryFeeCents: 0,
      processingFeePassThroughCents: intlFee,
      grossChargedCents: intlGross,
      stripeRatePercent: 4.4,
      stripeFixedFeeCents: 30,
      netAfterStripeCents: safePool
    },
    nonRefundableFeeNotice:
      "Stripe card processing fees are non-refundable. Closing or expiring a test request refunds 100% of unclaimed bounty principal only."
  };
}

const MOBILE_UA_PATTERN = /Android.*Mobile|iPhone|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile|Mobile Safari/i;
const TABLET_UA_PATTERN = /iPad|Tablet|Android(?!.*Mobile)/i;

function parseViewportWidth(viewport?: string): number | null {
  if (!viewport) return null;
  const match = viewport.trim().match(/^(\d{2,5})\s*[x×]\s*(\d{2,5})$/i);
  if (!match) return null;
  const width = Number(match[1]);
  return Number.isFinite(width) && width > 0 ? width : null;
}

export function detectBrowserEnvironment(): SubmissionEnvironment {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { device: "desktop" };
  }
  const ua = navigator.userAgent || "";
  let os = "Unknown OS";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua) && !/iPhone|iPad/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  const width = window.innerWidth || 0;
  const height = window.innerHeight || 0;
  const device: SubmissionEnvironment["device"] =
    MOBILE_UA_PATTERN.test(ua) || (width > 0 && width < 768)
      ? "mobile"
      : TABLET_UA_PATTERN.test(ua)
        ? "tablet"
        : "desktop";

  return {
    os,
    browser,
    viewport: width && height ? `${width}x${height}` : undefined,
    device,
    userAgent: ua.slice(0, 390)
  };
}

export function getWebDeviceMismatch(
  request: Pick<PublicTestRequestCard, "targetKind" | "webDeviceTarget">,
  env: SubmissionEnvironment
): string | null {
  if (request.targetKind !== "web") return null;
  const target = request.webDeviceTarget || "either";
  if (target === "either") return null;

  const vw = parseViewportWidth(env.viewport);
  const isMobileEnv =
    env.device === "mobile" ||
    MOBILE_UA_PATTERN.test(env.userAgent || "") ||
    env.os === "iOS" ||
    env.os === "Android" ||
    (vw !== null && vw < 768);

  if (target === "desktop" && isMobileEnv) {
    return "This web test requires a Desktop browser (viewport 768px or wider). Switch to a desktop computer to claim and submit.";
  }
  if (target === "mobile" && !isMobileEnv) {
    return "This web test requires a Mobile browser (phone or viewport under 768px). Open this test on a mobile device to claim and submit.";
  }
  return null;
}

export const testingApi = {
  config: (signal?: AbortSignal) =>
    request<TestingConfigResponse>("/testing/config", "GET", undefined, { signal }),

  quote: (poolCents: number, cardCountry?: string, signal?: AbortSignal) => {
    const qs = new URLSearchParams({ poolCents: String(Math.round(poolCents)) });
    if (cardCountry) qs.set("cardCountry", cardCountry);
    return request<FundingQuote>(`/testing/quote?${qs.toString()}`, "GET", undefined, { signal });
  },

  list: (params: ListTestRequestsParams = {}, signal?: AbortSignal) => {
    const qs = new URLSearchParams();
    if (params.filter) qs.set("filter", params.filter);
    if (params.target) qs.set("target", params.target);
    if (params.sort) qs.set("sort", params.sort);
    if (params.q?.trim()) qs.set("q", params.q.trim());
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.cursor) qs.set("cursor", params.cursor);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<ListTestRequestsResponse>(`/testing${suffix}`, "GET", undefined, { signal });
  },

  get: (id: string, signal?: AbortSignal) =>
    request<TestRequestDetailResponse>(`/testing/${encodeURIComponent(id)}`, "GET", undefined, {
      signal
    }),

  reputation: (profileId: string, signal?: AbortSignal) =>
    request<TesterReputationResponse>(
      `/testing/testers/${encodeURIComponent(profileId)}/reputation`,
      "GET",
      undefined,
      { signal }
    ),

  create: (input: CreateTestRequestInput) =>
    request<CreateTestRequestResponse>("/testing", "POST", input),

  uploadBuild: (requestId: string, file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<{
      request: PublicTestRequestCard;
      buildScanState: BuildScanState;
      xraySummary?: TestBuildXRaySummary;
    }>(`/testing/${encodeURIComponent(requestId)}/build-upload`, "POST", body);
  },

  buildDownloadUrl: (requestId: string) =>
    `${API_BASE}/testing/${encodeURIComponent(requestId)}/build-download`,

  createFundingIntent: (requestId: string, input: FundingIntentInput) =>
    request<FundingIntentResult>(
      `/testing/${encodeURIComponent(requestId)}/funding-intent`,
      "POST",
      input
    ),

  generateInviteCodes: (requestId: string, input: { count?: number; maxUses?: number } = {}) =>
    request<{ added: TestInviteCode[]; inviteCodes: TestInviteCode[] }>(
      `/testing/${encodeURIComponent(requestId)}/invite-codes`,
      "POST",
      input
    ),

  close: (requestId: string) =>
    request<{
      request: PublicTestRequestCard;
      refund: { refundedCents: number; stripeRefundId?: string; escrowStatus: TestEscrowStatus } | null;
    }>(`/testing/${encodeURIComponent(requestId)}/close`, "POST", {}),

  resume: (requestId: string) =>
    request<{ request: PublicTestRequestCard }>(
      `/testing/${encodeURIComponent(requestId)}/resume`,
      "POST",
      {}
    ),

  submissions: (requestId: string, signal?: AbortSignal) =>
    request<ManageSubmissionsResponse>(
      `/testing/${encodeURIComponent(requestId)}/submissions`,
      "GET",
      undefined,
      { signal }
    ),

  reviewSubmission: (submissionId: string, input: ReviewSubmissionInput) =>
    request<{
      submission: TestSubmission;
      claim: TestClaim;
      payoutItem: TestPayoutItem | null;
    }>(`/testing/submissions/${encodeURIComponent(submissionId)}/review`, "POST", input),

  exportBugToKanban: (
    submissionId: string,
    bugId: string,
    input: { alloyHubId?: string; column?: "backlog" | "in-progress" | "in-review" | "done" } = {}
  ) =>
    request<{
      bug: SubmissionBug;
      task?: { id?: string; title?: string; column?: string; communityId?: string };
    }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/bugs/${encodeURIComponent(bugId)}/kanban`,
      "POST",
      input
    ),

  redeemInvite: (code: string) =>
    request<{ requestId: string; title: string; versionLabel: string; targetKind: TestTargetKind }>(
      "/testing/redeem",
      "POST",
      { code }
    ),

  claim: (requestId: string) =>
    request<{
      claim: TestClaim;
      request: PublicTestRequestCard;
      transferPreview: TransferBreakdown | null;
    }>(`/testing/${encodeURIComponent(requestId)}/claim`, "POST", {}),

  getClaim: (claimId: string, signal?: AbortSignal) =>
    request<ClaimWorkbenchResponse>(
      `/testing/claims/${encodeURIComponent(claimId)}`,
      "GET",
      undefined,
      { signal }
    ),

  releaseClaim: (claimId: string, input: { flagBrokenBuild?: boolean; brokenReason?: string } = {}) =>
    request<{ claim: TestClaim; requestPaused: boolean }>(
      `/testing/claims/${encodeURIComponent(claimId)}/release`,
      "POST",
      input
    ),

  glintLaunch: (claimId: string) =>
    request<GlintClaimLaunchResponse>(
      `/testing/claims/${encodeURIComponent(claimId)}/glint-launch`,
      "POST",
      {}
    ),

  submitClaim: (claimId: string, input: SubmitClaimInput) =>
    request<{ submission: TestSubmission; claim: TestClaim }>(
      `/testing/claims/${encodeURIComponent(claimId)}/submit`,
      "POST",
      input
    ),

  appealSubmission: (submissionId: string, note: string) =>
    request<{ submission: TestSubmission; claim: TestClaim }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/appeal`,
      "POST",
      { note }
    ),

  rateCreator: (submissionId: string, input: RateCreatorInput) =>
    request<{ submission: TestSubmission }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/rate-creator`,
      "POST",
      input
    ),

  me: (signal?: AbortSignal) =>
    request<WorkspaceTestingResponse>("/testing/me", "GET", undefined, { signal }),

  payoutSetup: (input: { country?: string; returnUrl?: string; refreshUrl?: string } = {}) =>
    request<{ url: string; accountId: string; status: string }>(
      "/testing/me/payout-setup",
      "POST",
      input
    ),

  listMyGlintGames: (signal?: AbortSignal) =>
    request<{ items: GlintGameOption[] }>("/glint/studio/games", "GET", undefined, { signal })
      .then(res => res.items || [])
      .catch(() => [] as GlintGameOption[]),

  listMyAlloyHubs: (signal?: AbortSignal) =>
    request<{ items?: AlloyHubOption[] }>("/testing/my-hubs", "GET", undefined, {
      signal
    })
      .then(res => res.items || [])
      .catch(() => [] as AlloyHubOption[])
};
