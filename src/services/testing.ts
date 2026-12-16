import { API_BASE, request } from "./api";
import type { ApkXRaySummary, BinaryXRaySummary, SupplyChainXRaySummary, XRayTrustTier } from "./trust";

export const TESTING_LIMITS = {
  minBountyCents: 300,
  maxBountyCents: 50000,
  minSlots: 1,
  maxSlots: 50,
  minScenarios: 2,
  maxScenarios: 12,
  minTaskCharsFloor: 20,
  defaultTaskMinChars: 60,
  maxTaskCharsCeiling: 4000,
  minScenarioNoteChars: 40,
  validMinTestMinutes: [0, 5, 10, 15, 20, 30] as const,
  defaultMinTestMinutes: 5,
  minGlintSeconds: 180,
  defaultGlintSeconds: 300,
  maxGlintSeconds: 900,
  defaultDurationDays: 14,
  maxDurationDays: 21,
  validClaimTtlHours: [12, 24, 48, 72] as const,
  defaultClaimTtlHours: 24 as const,
  penaltyFreeReleaseMinutes: 30,
  paidReviewDeadlineHours: 72,
  freeReviewAutoApproveHours: 120,
  appealWindowHours: 48,
  earlyAccessHours: 2,
  earlyAccessMinBountyCents: 1500,
  maxBuildBytes: 100 * 1024 * 1024,
  recordingMinPartBytes: 5 * 1024 * 1024,
  recordingTargetPartBytes: 5_767_168,
  recordingMaxBytes: 150 * 1024 * 1024,
  recordingMaxDurationSec: 1800,
  recordingRetentionDays: 30,
  recordingMaxChapters: 60,
  maxScreenerQuestions: 3,
  maxScreenerOptions: 6,
  minLowRatingNoteChars: 20,
  maxKnownIssues: 25,
  maxSlotCredentials: 50,
  maxTranscriptCues: 600,
  minSpeechActivityRatio: 0.03,
  minSpeechCheckDurationSec: 20,
  benchEarlyAccessHours: 24
} as const;

export type TestTargetKind = "glint" | "web" | "testflight" | "apk" | "desktop_zip";
export type WebDeviceTarget = "mobile" | "desktop" | "either";
export type TestVisibility = "public" | "invite_only";
export type TesterTier = "probation" | "trusted" | "verified";
export type MinTesterTier = "open" | "trusted" | "verified";
export type TestRequestStatus =
  | "draft"
  | "open"
  | "paused_broken_build"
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
export type TestClaimStatus =
  | "claimed"
  | "released"
  | "expired"
  | "submitted"
  | "approved"
  | "auto_approved"
  | "rejected_pending_appeal"
  | "rejected_upheld"
  | "appeal_overturned"
  | "payment_refused";
export type SubmissionPaymentStatus =
  | "not_applicable"
  | "awaiting_payment"
  | "checkout_pending"
  | "paid"
  | "refused";
export type TestRejectionReason =
  | "wrong_app_or_blank_media"
  | "ignored_required_scenarios"
  | "obvious_ai_hallucination"
  | "duplicate_or_copied_submission";
export type TestBugCategory = "bug" | "crash" | "ux" | "performance" | "balance" | "copy";
export type TestBugSeverity = "low" | "medium" | "high" | "critical";
export type ScenarioVerdict = "pass" | "fail" | "blocked";
export type ScenarioResponseType = "verdict" | "rating" | "yes_no";
export type ScenarioEvidenceType = "none" | "screenshot" | "clip";
export type TestRecordingRequirement = "optional" | "screen_and_mic" | "screen_only" | "voice_only";
export type TestRecordingMode = "screen_and_mic" | "screen_only" | "voice_only" | "mobile_upload";
export type TestRecordingStatus = "uploading" | "ready" | "aborted" | "expired";
export type TestRecordingMime = "video/webm" | "video/mp4" | "audio/webm" | "audio/mp4" | "audio/ogg";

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
  trusted: "Trusted",
  verified: "Verified"
};

export const MIN_TIER_LABELS: Record<MinTesterTier, string> = {
  open: "Open to All",
  trusted: "Trusted",
  verified: "Verified"
};

export function isPenalizedProbation(
  rep?: Pick<TesterReputation, "tier" | "probationEnteredAt" | "probationReason"> | null
): boolean {
  return Boolean(rep && rep.tier === "probation" && (rep.probationEnteredAt || rep.probationReason));
}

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

export const SCENARIO_RESPONSE_TYPE_LABELS: Record<ScenarioResponseType, string> = {
  verdict: "Pass / Fail / Blocked + Notes",
  rating: "1-5 Rating + Why",
  yes_no: "Yes / No + Explanation"
};

export const SCENARIO_EVIDENCE_TYPE_LABELS: Record<ScenarioEvidenceType, string> = {
  none: "No extra task file",
  screenshot: "Screenshot required",
  clip: "Video / Voice clip required"
};

export const RECORDING_REQUIREMENT_LABELS: Record<TestRecordingRequirement, string> = {
  optional: "Optional (clips or screenshots)",
  screen_and_mic: "Screen + Mic Required",
  screen_only: "Screen Recording Required",
  voice_only: "Voice Narration Required"
};

export const RECORDING_MODE_LABELS: Record<TestRecordingMode, string> = {
  screen_and_mic: "Screen + Mic",
  screen_only: "Screen Only",
  voice_only: "Voice Narration",
  mobile_upload: "Uploaded Screen Recording"
};

export const REJECTION_REASON_LABELS: Record<TestRejectionReason, string> = {
  wrong_app_or_blank_media: "Wrong app, wrong device, blank recording, or unrelated proof",
  ignored_required_scenarios: "Ignored required test tasks",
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
  expectedOutcome?: string;
  required: boolean;
  responseType: ScenarioResponseType;
  minChars: number;
  maxChars?: number;
  evidenceType: ScenarioEvidenceType;
}

export interface TestScreenerQuestion {
  id: string;
  prompt: string;
  options: string[];
  acceptedOptionIndexes: number[];
}

export interface PublicScreenerQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface TestRecordingTranscriptCue {
  timeSec: number;
  text: string;
}

export interface CreatorTesterListEntry {
  id: string;
  creatorId: string;
  testerId: string;
  kind: "bench" | "blocked";
  note?: string;
  createdAt: string;
  updatedAt: string;
  tester: { id: string; slug?: string; name: string; handle: string; avatar?: string | null };
  reputation: { tier: TesterTier; qualityScore: number; completedCount: number } | null;
}

export interface CreatorTesterListsResponse {
  bench: CreatorTesterListEntry[];
  blocked: CreatorTesterListEntry[];
}

export interface TestingAlertPrefs {
  profileId: string;
  enabled: boolean;
  targetKinds: TestTargetKind[];
  paidOnly: boolean;
  minBountyCents: number;
  updatedAt: string;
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
  version?: "1.0.0" | "2.0.0";
  trustTier?: XRayTrustTier;
  binaryAnalysis?: BinaryXRaySummary;
  apkAnalysis?: ApkXRaySummary;
  supplyChain?: SupplyChainXRaySummary;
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
  projectId?: string;
  draftOnly?: boolean;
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
  sequentialTasks?: boolean;
  knownIssues?: string[];
  screenerQuestions?: PublicScreenerQuestion[];
  hasSlotCredentials?: boolean;
  benchEarlyAccess?: boolean;
  benchEarlyAccessUntil?: string;
  benchEarlyAccessActive?: boolean;
  totalSlots: number;
  claimedSlots: number;
  completedSlots: number;
  openSlots: number;
  bountyPerTesterCents: number;
  poolCents: number;
  minTesterTier: MinTesterTier;
  claimTtlHours: 12 | 24 | 48 | 72;
  minTestMinutes: number;
  minGlintSeconds: number;
  recordingRequirement?: TestRecordingRequirement;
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
  viewerScreenerFailed?: boolean;
  viewerWaitlisted?: boolean;
  eligibleForViewer?: boolean;
  eligibilityReason?: string | null;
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
  sessionRecordingId?: string;
  credentialSlotIndex?: number;
  assignedCredential?: string;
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
  verdict?: ScenarioVerdict;
  rating?: number;
  yesNo?: boolean;
  skipped?: boolean;
  note: string;
  evidenceMediaIds?: string[];
  locked?: boolean;
  charCount?: number;
  evidenceCount?: number;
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
  locked?: boolean;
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

export interface SubmissionPreviewStats {
  totalTasks: number;
  answeredTasks: number;
  revealedTasks: number;
  lockedTasks: number;
  totalWords: number;
  screenshotCount: number;
  clipCount: number;
  bugCount: number;
  passCount: number;
  failCount: number;
  blockedCount: number;
  elapsedSeconds: number;
}

export interface TestRecordingChapter {
  id: string;
  timeSec: number;
  label: string;
  kind: "task" | "bug" | "note";
  scenarioId?: string;
}

export interface PublicTestRecording {
  id: string;
  claimId: string;
  mode: TestRecordingMode;
  mime: TestRecordingMime;
  filename: string;
  status: TestRecordingStatus;
  sizeBytes: number;
  durationSec: number;
  hasVideo: boolean;
  hasMicAudio: boolean;
  hasSystemAudio: boolean;
  speechActivityRatio?: number;
  chapters: TestRecordingChapter[];
  transcript?: TestRecordingTranscriptCue[];
  locked: boolean;
  contentUrl?: string;
  downloadUrl?: string;
  expiresAt: string;
  completedAt?: string;
  expiredAt?: string;
}

export interface InitRecordingResponse {
  recordingId: string;
  uploadId: string;
  minPartBytes: number;
  targetPartBytes: number;
  maxPartBytes: number;
  maxBytes: number;
  maxDurationSec: number;
  retentionDays: number;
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
  sessionRecordingId?: string;
  previewScenarioIds?: string[];
  previewMediaIds?: string[];
  elapsedSeconds?: number;
  environment: SubmissionEnvironment;
  glintSessionIds: string[];
  attachedCrashIds: string[];
  verifiedGlintSeconds: number;
  contentDigest: string;
  paymentStatus?: SubmissionPaymentStatus;
  paidAt?: string;
  paidAmountCents?: number;
  refusedAt?: string;
  refusalReason?: string;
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

export interface DirectPaymentRecord {
  id: string;
  submissionId: string;
  requestId: string;
  requestTitle: string;
  claimId: string;
  amountCents: number;
  paymentStatus: SubmissionPaymentStatus;
  paidAt?: string;
  refusedAt?: string;
  refusalReason?: string;
  stripePaymentIntentId?: string;
  createdAt: string;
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
  current: number | string | boolean;
  target: number | string | boolean;
}

export interface NextTierProgress {
  currentTier: TesterTier;
  nextTier: TesterTier | null;
  requirements: TierProgressRequirement[];
}

export interface TesterPayoutReadiness {
  ready: boolean;
  connected: boolean;
  stripeAccountId: string | null;
  status: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  transfersEnabled: boolean;
  country: string;
  reason?: string;
}

export interface TestingConfigResponse {
  paidEnabled: boolean;
  minBountyCents: number;
  maxBountyCents: number;
  minScenarios: number;
  maxScenarios: number;
  paidReviewDeadlineHours: number;
}

export interface TestingCrash {
  id: string;
  message: string;
  stack?: string;
  occurredAt: string;
  locked?: boolean;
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
  viewerProbationPenalty?: boolean;
}

export interface TestRequestDetailResponse {
  request: PublicTestRequestCard;
  viewerClaim: TestClaim | null;
  viewerReputation: TesterReputation | null;
  payoutReadiness: TesterPayoutReadiness | null;
  inviteCodes?: TestInviteCode[];
  creatorScreenerQuestions?: TestScreenerQuestion[];
  creatorSlotCredentials?: string[];
}

export interface TesterReputationResponse {
  reputation: TesterReputation;
  nextTierProgress: NextTierProgress;
  isProbation: boolean;
  probationRecoveryTarget: number;
}

export interface CreateTestScenarioInput {
  id?: string;
  title: string;
  instructions: string;
  expectedOutcome?: string;
  required: boolean;
  responseType: ScenarioResponseType;
  minChars: number;
  maxChars?: number;
  evidenceType: ScenarioEvidenceType;
}

export interface CreateTestRequestInput {
  title: string;
  versionLabel: string;
  targetKind: TestTargetKind;
  webDeviceTarget?: WebDeviceTarget;
  gameId?: string;
  targetUrl?: string;
  instructions: string;
  scenarios: CreateTestScenarioInput[];
  sequentialTasks?: boolean;
  screenerQuestions?: Array<{
    id?: string;
    prompt: string;
    options: string[];
    acceptedOptionIndexes: number[];
  }>;
  knownIssues?: string[];
  slotCredentials?: string[];
  benchEarlyAccess?: boolean;
  totalSlots: number;
  bountyPerTesterCents: number;
  minTesterTier: MinTesterTier;
  claimTtlHours: 12 | 24 | 48 | 72;
  minTestMinutes: number;
  durationDays: number;
  minGlintSeconds: number;
  recordingRequirement?: TestRecordingRequirement;
  visibility: TestVisibility;
  initialInviteCodeCount?: number;
  allowlistEmails?: string[];
  alloyHubId?: string;
  projectId?: string;
}

export interface SaveDraftTestRequestInput {
  title?: string;
  versionLabel?: string;
  targetKind?: TestTargetKind;
  webDeviceTarget?: WebDeviceTarget;
  gameId?: string;
  targetUrl?: string;
  instructions?: string;
  scenarios?: Array<{
    id?: string;
    title?: string;
    instructions?: string;
    expectedOutcome?: string;
    required?: boolean;
    responseType?: ScenarioResponseType;
    minChars?: number;
    maxChars?: number;
    evidenceType?: ScenarioEvidenceType;
  }>;
  sequentialTasks?: boolean;
  screenerQuestions?: Array<{
    id?: string;
    prompt?: string;
    options?: string[];
    acceptedOptionIndexes?: number[];
  }>;
  knownIssues?: string[];
  slotCredentials?: string[];
  benchEarlyAccess?: boolean;
  totalSlots?: number;
  bountyPerTesterCents?: number;
  minTesterTier?: MinTesterTier;
  claimTtlHours?: 12 | 24 | 48 | 72;
  minTestMinutes?: number;
  durationDays?: number;
  minGlintSeconds?: number;
  recordingRequirement?: TestRecordingRequirement;
  visibility?: TestVisibility;
  initialInviteCodeCount?: number;
  allowlistEmails?: string[];
  alloyHubId?: string;
  projectId?: string;
}

export interface CreateTestRequestResponse {
  request: PublicTestRequestCard;
  inviteCodes?: TestInviteCode[];
}

export interface ClaimWorkbenchResponse {
  claim: TestClaim;
  request: PublicTestRequestCard;
  submission: TestSubmission | null;
  sessionRecording?: PublicTestRecording | null;
  crashes: TestingCrash[];
  canPenaltyFreeRelease: boolean;
  penaltyFreeEndsAt: string;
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
  scenarioResults: Array<{
    scenarioId: string;
    verdict?: ScenarioVerdict;
    rating?: number;
    yesNo?: boolean;
    skipped?: boolean;
    note: string;
    evidenceMediaIds?: string[];
  }>;
  bugs?: Array<{
    id?: string;
    category: TestBugCategory;
    severity: TestBugSeverity;
    summary: string;
    reproSteps: string;
    clipTimestampSec?: number;
  }>;
  mediaIds?: string[];
  sessionRecordingId?: string;
  environment?: SubmissionEnvironment;
  glintSessionIds?: string[];
}

export interface ManagedSubmissionItem extends TestSubmission {
  paymentStatus: SubmissionPaymentStatus;
  redacted: boolean;
  previewStats: SubmissionPreviewStats;
  sessionRecording?: PublicTestRecording | null;
  claim: TestClaim;
  tester: { id: string; slug?: string; name: string; handle: string; avatar?: string | null };
  testerReputation: TesterReputation;
  creatorListStatus?: "bench" | "blocked" | null;
  crashes: TestingCrash[];
}

export interface ManageSubmissionsResponse {
  request: PublicTestRequestCard;
  paidTestingBanned?: boolean;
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
  payoutReadiness: TesterPayoutReadiness;
  paidTestingBanned: boolean;
  paidTestingBannedAt?: string;
  paidTestingBanReason?: string;
  activeClaims: WorkspaceTestingClaimItem[];
  pastClaims: WorkspaceTestingClaimItem[];
  hostedRequests: Array<PublicTestRequestCard & { pendingSubmissionsCount?: number }>;
  directPayments: DirectPaymentRecord[];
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

export interface MyProjectOption {
  id: string;
  name: string;
  tagline: string;
  stage: string;
  nextMilestone: string;
  status: "draft" | "published";
  previewUrl?: string;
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

export function formatElapsedHuman(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "<1m";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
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
  empty = "-"
): string {
  if (!hasTesterRatings(rep) || !Number.isFinite(rep.qualityScore)) return empty;
  return rep.qualityScore.toFixed(2);
}

export function formatCompletionRate(
  rep: Pick<TesterReputation, "completedCount" | "expiredCount" | "completionRate">,
  empty = "-"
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
      signal,
      noStore: true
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

  saveDraft: (input: SaveDraftTestRequestInput) =>
    request<{ request: PublicTestRequestCard }>("/testing/drafts", "POST", input),

  updateDraft: (requestId: string, input: SaveDraftTestRequestInput) =>
    request<{ request: PublicTestRequestCard }>(
      `/testing/${encodeURIComponent(requestId)}/draft`,
      "PUT",
      input
    ),

  publishDraft: (requestId: string, input: CreateTestRequestInput) =>
    request<CreateTestRequestResponse>(
      `/testing/${encodeURIComponent(requestId)}/publish`,
      "POST",
      input
    ),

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

  generateInviteCodes: (requestId: string, input: { count?: number; maxUses?: number } = {}) =>
    request<{ added: TestInviteCode[]; inviteCodes: TestInviteCode[] }>(
      `/testing/${encodeURIComponent(requestId)}/invite-codes`,
      "POST",
      input
    ),

  close: (requestId: string) =>
    request<{ request: PublicTestRequestCard }>(
      `/testing/${encodeURIComponent(requestId)}/close`,
      "POST",
      {}
    ),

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
      { signal, noStore: true }
    ),

  paySubmission: (submissionId: string, input: { rating: number; note?: string }) =>
    request<{ url: string; sessionId: string; submissionId: string }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/pay`,
      "POST",
      input
    ),

  confirmSubmissionPayment: (submissionId: string) =>
    request<{ paid: boolean; status?: string; submission?: TestSubmission; claim?: TestClaim }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/confirm-payment`,
      "POST",
      {}
    ),

  refuseSubmissionPayment: (
    submissionId: string,
    input: { confirmPermanentBan: true; note?: string }
  ) =>
    request<{ banned: boolean; submission: TestSubmission; claim: TestClaim }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/refuse-payment`,
      "POST",
      input
    ),

  reviewSubmission: (submissionId: string, input: ReviewSubmissionInput) =>
    request<{ submission: TestSubmission; claim: TestClaim }>(
      `/testing/submissions/${encodeURIComponent(submissionId)}/review`,
      "POST",
      input
    ),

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

  claim: (requestId: string, input: { screenerAnswers?: Record<string, number> } = {}) =>
    request<{ claim: TestClaim; request: PublicTestRequestCard }>(
      `/testing/${encodeURIComponent(requestId)}/claim`,
      "POST",
      input
    ),

  addKnownIssue: (requestId: string, issue: string) =>
    request<{ knownIssues: string[] }>(
      `/testing/${encodeURIComponent(requestId)}/known-issues`,
      "POST",
      { issue }
    ),

  toggleWaitlist: (requestId: string, notify: boolean) =>
    request<{ waitlisted: boolean }>(
      `/testing/${encodeURIComponent(requestId)}/waitlist`,
      "POST",
      { notify }
    ),

  getLists: (signal?: AbortSignal) =>
    request<CreatorTesterListsResponse>("/testing/me/lists", "GET", undefined, { signal }),

  updateList: (input: { testerId: string; action: "bench" | "block" | "remove"; note?: string }) =>
    request<CreatorTesterListsResponse>("/testing/me/lists", "POST", input),

  getAlerts: (signal?: AbortSignal) =>
    request<TestingAlertPrefs>("/testing/me/alerts", "GET", undefined, { signal }),

  updateAlerts: (input: {
    enabled: boolean;
    targetKinds: TestTargetKind[];
    paidOnly: boolean;
    minBountyCents: number;
  }) => request<TestingAlertPrefs>("/testing/me/alerts", "PUT", input),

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

  initRecording: (
    claimId: string,
    input: { mode: TestRecordingMode; mime: TestRecordingMime; filename: string }
  ) =>
    request<InitRecordingResponse>(
      `/testing/claims/${encodeURIComponent(claimId)}/recordings/init`,
      "POST",
      input
    ),

  presignRecordingPart: (
    claimId: string,
    recordingId: string,
    input: { partNumber: number; sizeBytes: number }
  ) =>
    request<{ url: string; partNumber: number }>(
      `/testing/claims/${encodeURIComponent(claimId)}/recordings/${encodeURIComponent(recordingId)}/parts`,
      "POST",
      input
    ),

  completeRecording: (
    claimId: string,
    recordingId: string,
    input: {
      parts: Array<{ number: number; etag: string }>;
      sizeBytes: number;
      durationSec: number;
      hasVideo: boolean;
      hasMicAudio: boolean;
      hasSystemAudio?: boolean;
      speechActivityRatio?: number;
      chapters: Array<{
        id?: string;
        timeSec: number;
        label: string;
        kind: "task" | "bug" | "note";
        scenarioId?: string;
      }>;
      transcript?: TestRecordingTranscriptCue[];
    }
  ) =>
    request<{ recording: PublicTestRecording }>(
      `/testing/claims/${encodeURIComponent(claimId)}/recordings/${encodeURIComponent(recordingId)}/complete`,
      "POST",
      input
    ),

  abortRecording: (claimId: string, recordingId: string) =>
    request<{ aborted: boolean }>(
      `/testing/claims/${encodeURIComponent(claimId)}/recordings/${encodeURIComponent(recordingId)}/abort`,
      "POST",
      {}
    ),

  recordingContentUrl: (recordingId: string, download = false) =>
    `${API_BASE}/testing/recordings/${encodeURIComponent(recordingId)}/content${download ? "?download=1" : ""}`,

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
      .catch(() => [] as AlloyHubOption[]),

  listMyProjects: (signal?: AbortSignal) =>
    request<{ items?: MyProjectOption[] }>("/testing/my-projects", "GET", undefined, {
      signal
    })
      .then(res => res.items || [])
      .catch(() => [] as MyProjectOption[])
};
