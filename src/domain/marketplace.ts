import type { ContentRatingView } from "./content-rating";
/** What a product's buyer receives (Backend src/marketplace/deliverables.ts holds the same limits). */
export const DELIVERABLES_SUMMARY_LIMIT = 120;
export const DELIVERABLE_NAME_LIMIT = 60;
export const DELIVERABLE_DESCRIPTION_LIMIT = 300;
export const DELIVERABLE_ITEM_LIMIT = 10;
export type DeliverableItem = { name: string; description: string };
export type ProductDeliverables = { summary: string; items: DeliverableItem[] };
export const MARKET_CATEGORIES = [
  { value: "small-games", label: "Small Games" },
  { value: "tools-utilities", label: "Tools & Utilities" },
  { value: "game-assets", label: "Game Assets" },
  { value: "plugins-extensions", label: "Plugins & Extensions" },
  { value: "templates-starters", label: "Templates & Starter Projects" },
  { value: "code-components", label: "Code Components" },
  { value: "ai-workflows", label: "AI Workflows & Automations" },
  { value: "audio", label: "Audio" },
  { value: "style-kits", label: "Style Kits & Pipelines" },
  { value: "coding-assistant-tools", label: "Coding Assistant Tools" }
] as const;
export type MarketCategory = (typeof MARKET_CATEGORIES)[number]["value"];
/** Canonical human-readable label for a Marketplace category across Discover, Marketplace, and the Product Editor. */
export function marketCategoryLabel(category: string): string {
  return MARKET_CATEGORIES.find(entry => entry.value === category)?.label || category;
}
/** Short monogram code used only on text-only fallback covers when a product has no cover image. */
export function marketCategoryCode(category: string): string {
  const codes: Record<string, string> = {
    "small-games": "GAME",
    "tools-utilities": "TOOL",
    "game-assets": "ASST",
    "plugins-extensions": "PLUG",
    "templates-starters": "TMPL",
    "code-components": "CODE",
    "ai-workflows": "FLOW",
    audio: "AUDI",
    "style-kits": "KIT",
    "coding-assistant-tools": "AGENT"
  };
  return codes[category] || "ITEM";
}
/** Playable games sold on Marketplace; the only Marketplace category that carries a content rating. */
export const GAME_MARKET_CATEGORY: MarketCategory = "small-games";
export const isGameMarketCategory = (category?: string | null): boolean =>
  category === GAME_MARKET_CATEGORY;
/** Hooks, skills, agents, MCP configs and similar tools for AI coding assistants. */
export const CODING_ASSISTANT_CATEGORY = "coding-assistant-tools";
export const CODING_AGENTS = [
  { value: "claude-code", label: "Claude Code" },
  { value: "codex", label: "Codex" }
] as const;
export type CodingAgent = (typeof CODING_AGENTS)[number]["value"];
export const WINDOWS_VERSIONS = [
  { value: "windows-10", label: "Windows 10" },
  { value: "windows-11", label: "Windows 11" }
] as const;
export type WindowsVersion = (typeof WINDOWS_VERSIONS)[number]["value"];
/** Worked out by the server from the labeled files of the published release. */
export interface CodingCompatibility {
  agents: CodingAgent[];
  windows: WindowsVersion[];
}
/** Average of a product's published reviews; average is null when it has none. */
export interface MarketRating {
  average: number | null;
  count: number;
}
export const MARKET_DEFAULTS = {
  version: 1,
  currency: "usd" as const,
  downloadLimit: 5 * 1000 ** 3,
  partSize: 16 * 1024 ** 2,
  minimumCharge: 50,
  preorderDays: 180,
  supportDays: 7,
  recoveryDays: 14,
  downloadSeconds: 300,
  discountStacking: "best-single" as const
};
export type MarketState = "draft" | "published" | "delisted" | "hidden";
export type ReleaseState = "finished" | "early-access" | "preorder";
export type PricingMode = "free" | "fixed" | "pay-what-you-want";
export type LicenseKind =
  | "game-personal"
  | "asset-personal"
  | "asset-commercial"
  | "code-commercial"
  | "audio-personal"
  | "audio-commercial"
  | "upstream";
export interface MarketLicense {
  id: string;
  kind: LicenseKind;
  price: number;
  minimum: number;
  upstreamName: string;
  upstreamText: string;
  attribution: string;
  templateVersion?: string;
  /** The seller's Project Team License tier on this option. */
  team?: TeamTier;
}
/** A Project Team License: one price for up to `seats` people on one Foundry project. */
export type TeamTier = { price: number; seats: number };
/** What a Project Team License row in the library means for the person viewing it. */
export type TeamLibraryView = {
  projectId: string;
  projectName: string;
  seats: number;
  seatsInUse: number;
  seat: boolean;
  member: boolean;
  owner: boolean;
  buyer: boolean;
  paid: boolean;
};
export interface UpdatePolicy {
  kind: "purchased-release" | "one-year" | "all-updates" | "major-version";
  majorVersion: string;
}
export type AiComponentLevel = "none" | "assisted" | "generated";
export type AiCatalogFilter = "all" | "no-ai" | "no-shipped-generated" | "includes-ai" | "ai-disclosed";
export interface AiAuthorshipDisclosure {
  visuals: AiComponentLevel;
  audioVoice: AiComponentLevel;
  textCode: AiComponentLevel;
  liveGeneration: boolean;
  devAssistanceOnly: boolean;
  humanReviewScope?: string;
  provenance: "creator-declared";
  updatedAt?: string;
}
export type InteractivePreviewKind = "model" | "audio" | "texture";
export interface MarketInteractivePreview {
  id: string;
  kind: InteractivePreviewKind;
  mediaId: string;
  title: string;
  tileMode?: "tile" | "sprite";
  pixelated?: boolean;
  spriteCols?: number;
  spriteRows?: number;
  spriteFps?: number;
  loop?: boolean;
  media?: import("./models").MediaAttachment;
}
export interface MarketProduct {
  id: string;
  marketplace: true;
  schemaVersion: 1;
  revision: number;
  ownerId: string;
  storefrontId: string;
  title: string;
  summary: string;
  description: string;
  category: MarketCategory;
  state: MarketState;
  releaseState: ReleaseState;
  pricing: PricingMode;
  currency: "usd";
  licenses: MarketLicense[];
  updatePolicy: UpdatePolicy;
  refundPolicyId: string;
  /** Free text remains only on a product whose former text could not be converted. */
  deliverables: ProductDeliverables | string;
  compatibility: string;
  platforms: string[];
  previews: {
    kind: "image" | "video";
    url: string;
    alt: string;
    mediaId?: string;
    media?: import("./models").MediaAttachment;
  }[];
  interactivePreviews?: MarketInteractivePreview[];
  documentationUrl: string;
  dependencies: { name: string; url: string; license: string }[];
  rightsConfirmed: boolean;
  ecosystem: "standalone" | "independent" | "open-source" | "corporate";
  taxCode?: string;
  releaseDate: string | null;
  /** On a store's own product list: the latest published release version. */
  latestVersion?: string;
  releaseDateHistory: { date: string; changedAt: string; reason: string }[];
  bundleProductIds: string[];
  completeCollection?: boolean;
  /** Published Foundry courses shown on the product page as Related Courses. */
  relatedCourseIds?: string[];
  portfolioId?: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  removalReason?: string;
  demo?: boolean;
  demoBatch?: string;
  codingCompatibility?: CodingCompatibility;
  rating?: MarketRating;
  /** Foundry's content rating; absent until the creator picks one. */
  contentRating?: ContentRatingView | null;
  /** Component-level creator-declared AI authorship disclosure. */
  aiDisclosure?: AiAuthorshipDisclosure | null;
}
export type MarketProductInput = Omit<
  MarketProduct,
  | "id"
  | "marketplace"
  | "schemaVersion"
  | "ownerId"
  | "storefrontId"
  | "state"
  | "createdAt"
  | "updatedAt"
  | "releaseDateHistory"
  | "publishedAt"
  | "demo"
  | "demoBatch"
  | "removalReason"
  | "codingCompatibility"
  | "rating"
  | "deliverables"
  | "contentRating"
> & { deliverables: ProductDeliverables };
export interface MarketStore {
  id: string;
  ownerId: string;
  ownerAccountId: string;
  handle: string;
  name: string;
  description: string;
  /** Legacy single branding image; read only, shown where the logo or banner is unset. */
  brandingMediaId?: string;
  logoMediaId?: string;
  bannerMediaId?: string;
  visibility?: "private" | "public";
  publishedAt?: string;
  website: string;
  supportEmail: string;
  supportText: string;
  state: "active" | "suspended";
  staff: {
    profileId: string;
    status: "invited" | "active" | "revoked";
    invitedAt: string;
    acceptedAt?: string;
  }[];
  stripeAccountId?: string;
  paymentStatus: "not-started" | "pending" | "ready" | "restricted" | "disconnected";
  country?: string;
  sellerDisclosure: string;
  taxStatus?: string;
  processingDebt?: number;
  createdAt: string;
  updatedAt: string;
  revision: number;
  demo?: boolean;
}
export interface MarketRelease {
  revision?: number;
  productState?: "finished" | "early-access";
  id: string;
  productId: string;
  storefrontId: string;
  version: string;
  majorVersion: string;
  changelog: string;
  state: "draft" | "scheduled" | "published" | "removed";
  availableAt: string | null;
  publishedAt?: string;
  replacedByReleaseId?: string;
  replacedAt?: string;
  createdAt: string;
  files: string[];
  demoFiles: string[];
  removedReason?: string;
}
export interface MarketFile {
  id: string;
  /** The seller shows this ZIP package's file list and README before purchase. */
  packagePreview?: boolean;
  storefrontId: string;
  productId: string;
  releaseId: string;
  name: string;
  size: number;
  mime: string;
  platform: string;
  purpose: "full" | "demo";
  agent?: CodingAgent;
  windows?: WindowsVersion[];
  objectKey: string;
  uploadId?: string;
  partCount: number;
  state:
    | "uploading"
    | "quarantined"
    | "scanning"
    | "clean"
    | "rejected"
    | "deleted"
    | "inspecting"
    | "inspection_passed"
    | "threat_detected"
    | "review_required"
    | "inspection_failed";
  inspectionState?: import("./file-inspection").InspectionState;
  validationError?: string;
  scan: {
    engine: string;
    signatureVersion?: string;
    checkedAt?: string;
    reason?: string;
    sha256?: string;
  };
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}
export interface MarketDiscount {
  id: string;
  storefrontId: string;
  code: string;
  kind: "code" | "sale";
  percent: number;
  startsAt: string;
  endsAt: string;
  productIds: string[];
  maximumUses: number | null;
  perBuyer: number;
  active: boolean;
  uses: number;
}
export interface MarketOrderLine {
  id: string;
  productId: string;
  title: string;
  licenseId: string;
  gross: number;
  discount: number;
  productAmount: number;
  tax: number;
  commission: number;
  refundedProduct: number;
  refundedTax: number;
  returnedCommission: number;
  license: { id: string; version: string; title: string; text: string };
  bundleSnapshots?: {
    productId: string;
    title: string;
    license: MarketOrderLine["license"];
    updatePolicy: UpdatePolicy;
  }[];
  updatePolicy: UpdatePolicy;
  refundPolicy: { id: string; version: string; title: string; text: string };
  releaseState: ReleaseState;
  releaseDate: string | null;
  /** As agreed: free text on orders from before deliverables were structured. */
  deliverables: ProductDeliverables | string;
  committedReleaseId?: string;
  deliveredReleaseId?: string;
  deliveredAt?: string;
  discountId?: string;
  bundleParentId?: string;
  entitlementProductIds: string[];
  taxCode: string;
}
export interface MarketOrder {
  canCancel?: boolean;
  cancellationRequestedAt?: string;
  cancellationStatus?: "pending" | "refunding" | "completed" | "failed";
  cancellationRefundId?: string;
  id: string;
  buyerId: string;
  storefrontId: string;
  sellerId: string;
  kind: "purchase" | "preorder";
  state:
    | "pending"
    | "awaiting-release"
    | "processing"
    | "requires-action"
    | "paid"
    | "failed"
    | "cancelled"
    | "cancelling"
    | "partially-refunded"
    | "refunded"
    | "disputed";
  currency: "usd";
  lines: MarketOrderLine[];
  subtotal: number;
  discount: number;
  ownedCredit?: number;
  ownedBundleCredits?: MarketOwnedBundleCredit[];
  productAmount: number;
  tax: number;
  total: number;
  commissionRate: number;
  commission: number;
  processingCost: number | null;
  sellerProceeds: number | null;
  debtOffset?: number;
  settlementReservedAt?: string;
  providerAccountId?: string;
  providerSessionId?: string;
  providerPaymentId?: string;
  providerIntentId?: string;
  providerChargeId?: string;
  providerInvoiceId?: string;
  providerSetupId?: string;
  providerCustomerId?: string;
  paymentMethodId?: string;
  checkoutUrl?: string;
  recoveryUntil?: string;
  receiptUrl?: string;
  amountRefunded: number;
  requestId: string;
  consent: {
    text: string;
    acceptedAt: string;
    immediateDelivery: boolean;
    withdrawalAcknowledged: boolean;
    preorder: boolean;
  };
  pricingVersion: number;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  demo?: boolean;
  error?: string;
}
export interface MarketEntitlement {
  id: string;
  buyerId: string;
  productId: string;
  orderId: string;
  lineId: string;
  license: MarketOrderLine["license"];
  updatePolicy: UpdatePolicy;
  acquiredAt: string;
  firstReleaseId: string;
  firstMajorVersion: string;
  updatesUntil?: string;
  state: "active" | "revoked" | "suspended";
  fullAccessAt?: string;
}
export interface MarketDeliveryProof {
  orderId: string;
  channel: "marketplace" | "glint";
  within14Days: boolean;
  bytesStreamed: boolean;
  downloadCount: number;
  firstStreamedAt: string | null;
  meteredPlaySeconds: number;
  eligibleForInstantRefund: boolean;
  reason: string;
  proofDigest: string;
  computedAt: string;
}
export interface MarketSupport {
  id: string;
  buyerId: string;
  storefrontId: string;
  productId: string;
  productTitle?: string;
  orderId?: string;
  reportedReview?: {
    id: string;
    authorId: string;
    rating: number;
    text: string;
  };
  kind: "support" | "refund" | "fraud" | "safety" | "security" | "rights" | "rating";
  subject: string;
  state: "open" | "answered" | "escalated" | "resolved";
  createdAt: string;
  updatedAt: string;
  firstSubstantiveReplyAt?: string;
  deliveryProof?: MarketDeliveryProof;
  decisions: { actorId: string; outcome: string; reason: string; at: string }[];
}
export interface MarketSearch {
  minimumPrice?: number;
  maximumPrice?: number;
  q?: string;
  categories?: MarketCategory[];
  pricing?: PricingMode[];
  platforms?: string[];
  releases?: ReleaseState[];
  storefrontId?: string;
  page?: number;
  pageSize?: number;
  minimumRating?: number;
  agents?: CodingAgent[];
  windows?: WindowsVersion[];
  aiFilter?: AiCatalogFilter;
  xrayClean?: boolean;
  hideSpotlights?: boolean;
  sort?: "recent" | "price-low" | "title" | "rating";
}
export interface MarketPage<T> {
  wishlistedIds?: string[];
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface MarketAllowance {
  membershipTier: "free" | "plus" | "pro";
  fullAccess: boolean;
  unlimitedReleases: boolean;
  commissionBps: number;
  allowance: number | null;
  consumed: number;
  remaining: number | null;
  paidThrough: string | null;
}
export interface MarketOwnedBundleCredit {
  bundleId: string;
  bundleTitle: string;
  originalBundleAmount: number;
  ownedCredit: number;
  remainingAmount: number;
  ownedProducts: {
    productId: string;
    title: string;
    licenseId?: string;
    creditAmount: number;
  }[];
}
export interface MarketCompleteCollectionPreview {
  allOwned: boolean;
  totalCount: number;
  remainingCount: number;
  ownedProducts: { productId: string; title: string }[];
  byLicense: Record<string, { originalAmount: number; ownedCredit: number; remainingAmount: number }>;
}
export interface MarketQuote {
  id: string;
  storefrontId: string;
  buyerId: string;
  kind: MarketOrder["kind"];
  lines: MarketOrderLine[];
  productAmount: number;
  tax: "calculated-at-checkout" | 0;
  subtotal: number;
  discount: number;
  ownedCredit?: number;
  ownedBundleCredits?: MarketOwnedBundleCredit[];
  commission: number;
  commissionRate: number;
  total: number;
  currency: "usd";
  expiresAt: string;
  pricingVersion: number;
  preorderConsent: string;
  acceptanceText: string;
  immediateConsent: string;
}
export interface MarketVerification {
  available: boolean;
  verified: boolean;
  verification: string;
  attemptId?: string;
  providerStatus?: string;
  reason?: string;
  checkedAt?: string;
  disclosure?: {
    version: string;
    text: string;
    privacyUrl: string;
    providerPrivacyUrl: string;
  };
}
export interface PublicMarketStore {
  id: string;
  handle: string;
  name: string;
  description: string;
  /** Legacy single branding image; read only, shown where the logo or banner is unset. */
  brandingMediaId?: string;
  logoMediaId?: string;
  bannerMediaId?: string;
  visibility?: "private" | "public";
  publishedAt?: string;
  website: string;
  supportEmail: string;
  supportText: string;
  sellerDisclosure: string;
  defaultLicenseKind?: string;
  defaultRefundPolicyId?: string;
  defaultUpdatePolicy?: "" | "purchased-release" | "one-year" | "all-updates";
  ownerId: string;
  state: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  demo?: boolean;
  permission: "owner" | "manager" | "visitor";
  staffCount?: number;
  staff?: MarketStore["staff"];
  paymentStatus?: string;
  country?: string;
  allowance?: MarketAllowance;
  processingDebt?: number;
}
export interface MarketConfiguration {
  policyPages?: Record<string, { page: number; pageSize: number; total: number }>;
  taxCodes: { id: string; label: string }[];
  categories: readonly { value: MarketCategory; label: string }[];
  pricing: typeof MARKET_DEFAULTS;
  licenses: { id: string; version: string; title: string; text: string }[];
  refunds: { id: string; version: string; title: string; text: string }[];
  agreement: {
    id: string;
    version: string;
    title: string;
    effectiveAt: string;
    digest: string;
    sections: { title: string; text: string }[];
  };
  consent: string;
  immediateConsent: string;
  paymentMode: string;
  paidAvailable: boolean;
  paymentReason: string;
  uploadAvailable: boolean;
  scannerAvailable: boolean;
  inspectionAvailable?: boolean;
  deliveryAvailable: boolean;
}
export interface MarketAccount extends MarketConfiguration {
  storeSummary?: { owned: number; managed: number; invited: number };
  selectedStore?: PublicMarketStore;
  pages?: Record<string, { page: number; pageSize: number; total: number }>;
  stores: PublicMarketStore[];
  verification: MarketVerification;
  sellerEligibility?: { allowed: boolean; reason?: string };
  signatures: {
    id: string;
    policyId: string;
    digest: string;
    signedAt: string;
    acceptedAt?: string;
    method?: "clickwrap";
    version: string;
  }[];
  agreementSigned: boolean;
}
export interface MarketProductDetail extends MarketConfiguration {
  completeCollectionPreview?: MarketCompleteCollectionPreview;
  ownReview?: MarketReview | null;
  selectedPolicies?: Pick<MarketConfiguration, "licenses" | "refunds">;
  pages?: Record<string, { page: number; pageSize: number; total: number }>;
  selectedRelease?: MarketRelease;
  selectedFiles?: Omit<MarketFile, "objectKey" | "uploadId">[];
  /** Files anyone may download without an account, with the Turnstile site key; null when that does not apply. */
  freeDownload: {
    siteKey: string;
    files: { id: string; name: string; size: number; agent?: CodingAgent; windows?: WindowsVersion[] }[];
    acceptanceText: string;
  } | null;
  /** The latest release's downloadable demos, free to download. Signed-out visitors pass the
   * Turnstile check (siteKey); without a site key they sign in first. */
  demoDownload: {
    siteKey: string | null;
    files: { id: string; name: string; size: number; platform: string }[];
  } | null;
  product: MarketProduct;
  store: PublicMarketStore;
  owner: { id: string; name: string; handle: string; avatar: string; visibility?: "public" | "members" | "private" } | null;
  releases: MarketRelease[];
  reviews: MarketReview[];
  files?: Omit<MarketFile, "objectKey" | "uploadId">[];
  wishlisted: boolean;
  /** Whether the signed-in visitor follows this product's storefront. */
  following?: boolean;
  acquired: boolean;
}
export interface MarketReview {
  id: string;
  buyerId: string;
  productId: string;
  rating: number;
  text: string;
  authorName: string;
  acquisition: string;
  refunded: boolean;
  state: string;
  createdAt: string;
  updatedAt: string;
}
export interface MarketCartLine {
  productId: string;
  licenseId: string;
  amount?: number;
}
export interface MarketCart {
  items: {
    selection: MarketCartLine;
    product: MarketProduct | null;
    store: PublicMarketStore | null;
  }[];
  revision: number;
}
export interface MarketLibrary {
  selectedOrder?: MarketOrder;
  pages?: Record<string, { page: number; pageSize: number; total: number }>;
  items: {
    order?: MarketOrder;
    entitlement: MarketEntitlement;
    product: MarketProduct;
    release: MarketRelease | null;
    archivedReleases?: {
      id: string;
      version: string;
      changelog: string;
      publishedAt?: string;
      files: (Pick<MarketFile, "id" | "name" | "size" | "platform" | "purpose"> & { explorable?: boolean })[];
    }[];
    available: boolean;
    /** `explorable`: a ZIP package whose files can be browsed before downloading it. */
  files: (Pick<MarketFile, "id" | "name" | "size" | "platform" | "purpose"> & { explorable?: boolean })[];
    team?: TeamLibraryView;
  }[];
  orders: MarketOrder[];
  legacyOrders: { id: string; targetId: string; quote?: { title?: string } }[];
}

/** A ZIP package opened for exploring (backend `marketplace/explore.ts`). */
export type MarketPackageEntry = { path: string; size: number; kind: "text" | "image" | "other" };
export type MarketPackageContents = { session: string; expiresAt: string; name: string; entries: MarketPackageEntry[] };
export type MarketPackageText = { kind: "text"; text: string; size: number; truncated: boolean };

/** Storefront logos are square; banners are wide headers. The server applies the same rule. */
export const STORE_IMAGE_RULES = {
  logo: "Store logo must be square (1:1) and at least 256 × 256 px. Recommended: 512 × 512 px.",
  banner:
    "Store banner must be a wide header (3:1 to 4:1) and at least 900 × 300 px. Recommended: 1500 × 500 px."
} as const;
export function storeImageProblem(
  slot: keyof typeof STORE_IMAGE_RULES,
  width: number,
  height: number
) {
  if (!width || !height) return STORE_IMAGE_RULES[slot];
  const ratio = width / height;
  const fits =
    slot === "logo"
      ? Math.abs(ratio - 1) <= 0.02 && width >= 256 && height >= 256
      : ratio >= 2.5 && ratio <= 4.5 && width >= 900 && height >= 300;
  return fits ? undefined : STORE_IMAGE_RULES[slot];
}
/** Up to two initials for a storefront without a logo. */
export function storeInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(word => word[0]?.toUpperCase() || "")
      .join("") || "S"
  );
}
