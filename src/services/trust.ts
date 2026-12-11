import type { MediaAttachment } from "../domain/models";
import type { PricingMode } from "../domain/marketplace";
import { request } from "./api";

export type BuiltWithProduct = { id: string; title: string; summary: string; storefrontId: string };
export type PackageEntry = { path: string; size: number; kind: "text" | "image" | "other" };
export type PackagePreview = {
  fileId: string;
  name: string;
  platform: string;
  size: number;
  version: string;
  generatedAt: string;
  fileCount: number;
  totalSize: number;
  extensions: { extension: string; files: number; size: number }[];
  otherExtensions: number;
  readme: { path: string; truncated: boolean; text?: string } | null;
  /** Setup excerpt from the package's QUICKSTART, INSTALL, README or SKILL file (coding assistant tools only). */
  quickStart?: { path: string; text: string };
  entries?: PackageEntry[];
};
export type Graduate = {
  person: { id: string; name: string; slug?: string; headline?: string; avatarMediaId?: string };
  projects: { id: string; name: string }[];
};
export type RelatedCourse = {
  id: string;
  title: string;
  summary: string;
  pricing: { mode: "free" | "paid"; amount: number };
  href: string;
  thumbnailId?: string;
};
export type RelatedProduct = {
  id: string;
  title: string;
  summary: string;
  /** The lowest price on offer: a fixed price, or the minimum of a pay-what-you-want product. */
  pricing: { mode: PricingMode; amount: number };
  href: string;
  cover?: { mediaId?: string; url?: string; alt: string; media?: MediaAttachment };
};
export type ProductRelated = {
  courses: RelatedCourse[];
  projects: { total: number; items: { id: string; name: string; tagline: string }[] };
};
export type CourseRelated = {
  products: RelatedProduct[];
  graduates: { total: number; items: Graduate[] };
};
/** Proofline: Foundry's approval mark, earned only while all four milestones hold. */
export type ProoflineStatus = {
  earned: boolean;
  completedCount: number;
  totalCount: 4;
  milestones: {
    identityVerified: { met: boolean };
    shippedWork: { met: boolean; count: number; target: 1 };
    communityTraction: { met: boolean; uniqueUsers: number; target: 5; teamRoles: number };
    standingAndPresence: { met: boolean; hasAvatar: boolean; hasBio: boolean; cleanStanding: boolean };
  };
};
export type GlintJamBadge = {
  id: string;
  jamId: string;
  jamSlug: string;
  badgeTitle: string;
  accentColor: string;
  awardedAt: string;
};
/** Proofline proof of work: counts Foundry computes from its own records for a public profile. */
export type ProfileProof = {
  identityVerified: boolean;
  publishedProducts: number;
  totalProductDownloads: number;
  publishedCourses: number;
  courseEnrollments: number;
  completedTeamRoles: number;
  activeAlloyDaysLast30: number;
  recentShipped: {
    kind: "product" | "course";
    id: string;
    title: string;
    href: string;
    publishedAt: string;
  }[];
  glintJamBadges?: GlintJamBadge[];
  /** Public proofs say only whether Proofline is earned; the milestones are the member's own. */
  proofline: { earned: boolean };
};

export type BinaryXRaySummary = {
  inspectedCount: number;
  formats: ("pe" | "macho" | "elf")[];
  signedCount: number;
  unsignedCount: number;
  packedCount: number;
  maxEntropy: number;
  signers: string[];
  suspiciousApis: string[];
  processInjectionSuspected: boolean;
  keyloggingSuspected: boolean;
  stringsScanned: boolean;
};

export type ApkXRaySummary = {
  packageName?: string;
  versionName?: string;
  minSdk?: number;
  targetSdk?: number;
  signed: boolean;
  signerSubject?: string;
  signerSha256?: string;
  debuggable: boolean;
  cleartextTraffic: boolean;
  permissionCount: number;
  dangerousPermissions: string[];
};

export type LockfileAuditXRaySummary = {
  auditedCount: number;
  ecosystems: ("npm" | "PyPI" | "crates.io")[];
  maliciousCount: number;
  maliciousMatches: string[];
  feedState: "fresh" | "stale" | "unavailable";
};

export type SupplyChainXRaySummary = {
  hiddenUnicodeDetected: boolean;
  bidiControlDetected: boolean;
  aiPromptInjectionSuspected: boolean;
  installHooks: string[];
  exfilIndicators: string[];
  deceptiveFilenames: boolean;
  lockfileAudit?: LockfileAuditXRaySummary;
  signatureMatches?: string[];
};

export type PublicXRayVerification = {
  trustTier: XRayTrustTier | "pending";
  attestationUrl: string;
  publicKeysUrl: string;
  productUrl: string;
  badgeCardUrl: string;
  badgePillUrl: string;
  markdownPill: string;
  markdownCard: string;
  htmlPill: string;
  htmlCard: string;
};

export type XRayTrustTier = "transparent_source" | "signed_binary" | "unsigned_binary" | "non_code" | "flagged";

export type PublicReleaseXRayDiff = {
  previousVersion: string | null;
  hasChanges: boolean;
  addedHosts: string[];
  addedTouchpoints: string[];
  addedInstallHooks: string[];
  addedExfilIndicators: string[];
  addedDangerousApkPermissions: string[];
  addedBinaryCount: number;
  addedUnsignedBinaryCount: number;
  signerChanged: boolean;
  newlyFlagged: boolean;
};

/** Package X-Ray: an automated static summary of a package file. Counts, flags, public hostnames
 * and extensions only; it never describes or exposes the package's code. */
export type PackageXRay = {
  version: "1.0.0" | "2.0.0";
  totalFiles: number;
  readableSourceFiles: number;
  binaryFiles: number;
  otherFiles: number;
  extensions: Record<string, number>;
  sourceReadability: "all_readable" | "mixed" | "binaries_only" | "non_code";
  obfuscationSuspected: boolean;
  obfuscationSignals: number;
  outboundHosts: string[];
  outboundHostCount: number;
  outboundHostsTruncated: boolean;
  /** Some text went unscanned, so hosts, touchpoints and obfuscation cover only what was read. */
  textTruncated: boolean;
  touchpoints: {
    shellExec: boolean;
    filesystemWrite: boolean;
    registryOrSystemConfig: boolean;
    credentialOrEnvPaths: boolean;
  };
  trustTier?: XRayTrustTier;
  binaryAnalysis?: BinaryXRaySummary;
  apkAnalysis?: ApkXRaySummary;
  supplyChain?: SupplyChainXRaySummary;
  analyzedAt: string;
};
export type PublicFileXRay = {
  fileId: string;
  filename: string;
  size: number;
  sha256?: string;
  inspectionState: "passed" | "pending";
  /** Missing while the summary of a file inspected before X-Ray existed is generated. */
  xray?: PackageXRay;
};
export type ProductXRay = {
  productId: string;
  releaseVersion: string | null;
  releaseDiff?: PublicReleaseXRayDiff;
  files: PublicFileXRay[];
  publisher: { verified: boolean; shippedCount: number; prooflineEarned: boolean };
  verification?: PublicXRayVerification;
};

const segment = encodeURIComponent;
export const trustApi = {
  projectProducts: (projectId: string) =>
    request<{ items: BuiltWithProduct[] }>(`/trust/projects/${segment(projectId)}/built-with`),
  productRelated: (productId: string) =>
    request<ProductRelated>(`/trust/products/${segment(productId)}/related`),
  courseRelated: (courseId: string) =>
    request<CourseRelated>(`/trust/courses/${segment(courseId)}/related`),
  profileProof: (profileId: string) =>
    request<ProfileProof>(`/trust/people/${segment(profileId)}/proof`),
  /** The signed-in member's own Proofline progress, whatever their profile's visibility. */
  ownProofline: () => request<ProoflineStatus>("/trust/me/proofline"),
  graduate: (courseId: string) =>
    request<{ completed: boolean; showAsGraduate: boolean }>(
      `/trust/courses/${segment(courseId)}/graduate`
    ),
  setGraduate: (courseId: string, show: boolean) =>
    request<{ showAsGraduate: boolean }>(`/trust/courses/${segment(courseId)}/graduate`, "PUT", {
      show
    }),
  packagePreviews: (productId: string) =>
    request<{ packages: PackagePreview[] }>(
      `/marketplace/products/${segment(productId)}/package-preview`
    ),
  getProductXRay: (productId: string, signal?: AbortSignal) =>
    request<ProductXRay>(`/marketplace/products/${segment(productId)}/xray`, "GET", undefined, { signal }),
  packageContents: (productId: string, fileId: string) =>
    request<PackagePreview>(
      `/marketplace/products/${segment(productId)}/package-preview/${segment(fileId)}`
    ),
  setPackagePreview: (fileId: string, enabled: boolean) =>
    request<{ fileId: string; enabled: boolean }>(
      `/marketplace/files/${segment(fileId)}/package-preview`,
      "PUT",
      { enabled }
    )
};
