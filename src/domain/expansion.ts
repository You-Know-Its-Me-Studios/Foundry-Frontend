import type { ViewData } from "./models";
// Shared API types, mirrored in the independent frontend repository.
export type Money = { amount: number; currency: "usd" };
export type RecordState = "draft" | "published" | "withdrawn" | "hidden";
export type PaymentMode = "disabled" | "test" | "live";
export interface CommunityReadOptions {
  page?: number;
  pageSize?: number;
  collection?: string;
  purpose?: "edit";
}
export interface RecordBase {
  imageMediaIds?: string[];
  images?: import("./models").MediaAttachment[];
  listPages?: Record<string, { page: number; pageSize: number; total: number }>;
  related?: Partial<ViewData>;
  listCounts?: Record<string, number>;
  fileCount?: number;
  revision?: number;
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  visibility: "public" | "members" | "private";
  state: RecordState;
  createdAt: string;
  updatedAt: string;
  demo?: boolean;
  demoBatch?: string;
}
export interface FileVersion {
  id: string;
  version: string;
  mediaId: string;
  notes: string;
  createdAt: string;
  name?: string;
  mime?: string;
  size?: number;
}
export interface ScreeningQuestion {
  id: string;
  question: string;
  rationale: string;
  evidence: string;
  strongAnswer: string;
  followUp: string;
  qualification: "required" | "preferred";
}
export interface RubricCriterion {
  id: string;
  label: string;
  weight: number;
  guidance: string;
}
export const RESOURCE_KINDS = ["starter-kit", "template", "guide", "example", "reference"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export interface LearningResource extends RecordBase {
  thumbnailMediaId?: string;
  thumbnail?: import("./models").MediaAttachment;
  taxCode?: string;
  kind: ResourceKind;
  authorKind: "member" | "foundry";
  disciplines: string[];
  categories: string[];
  tools: string[];
  difficulty: "introductory" | "intermediate" | "advanced";
  format: "article" | "template" | "files" | "video" | "course" | "exercise";
  accessGranted?: boolean;
  access: "free" | "paid" | "plus";
  price: Money;
  plusIncluded: boolean;
  contents: string[];
  prerequisites?: string;
  setupInstructions?: string;
  files: FileVersion[];
  sources: string[];
  relatedProjectIds: string[];
  contributorIds: string[];
  objectives: string[];
  constraints: string;
  deliverables: string;
  problem: string;
  approach: string;
  aiInvolvement: string;
  reuseTerms?: string;
  license?: import("./resource-licenses").ResourceLicenseId | "";
  humanDecisions: string;
  failures: string;
  verification: string;
  outcome: string;
}
export interface Contribution extends RecordBase {
  projectId: string;
  memberId: string;
  milestoneId?: string;
  deliverable: string;
  evidenceIds: string[];
  evidenceUrl: string;
  status: "self-reported" | "pending" | "confirmed" | "withdrawn" | "moderated";
  confirmations: { personId: string; note: string; at: string }[];
  confirmationHistory?: {
    personId: string;
    note: string;
    at: string;
    deliverable: string;
    correctedAt: string;
  }[];
  corrections: { personId: string; text: string; at: string }[];
}
export interface Feedback {
  id: string;
  personId: string;
  text: string;
  resourceIds: string[];
  at: string;
}
export interface PracticeSubmission extends RecordBase {
  resourceId: string;
  evidenceUrl: string;
  mediaIds: string[];
  selfAssessment: string;
  status: "submitted" | "completed" | "peer-reviewed";
  feedback: Feedback[];
  portfolioId?: string;
}
export interface OwnerReference extends RecordBase {
  projectId: string;
  subjectId: string;
  communication: string;
  clarity: string;
  feedback: string;
  scope: string;
  response: string;
  reported: boolean;
}
export interface MemberSession extends RecordBase {
  mediaIds?: string[];
  booking?: { state: "open" | "closed" | "full"; reason?: string; availablePlaces?: number };
  cancellationPolicy?: string;
  cancelledAt?: string;
  cancellationRefund?: {
    status: "not-applicable" | "not-eligible" | "pending" | "completed" | "needs-attention";
  };
  taxCode?: string;
  kind: "demonstration" | "workshop" | "troubleshooting";
  projectId?: string;
  resourceId?: string;
  startsAt: string;
  endsAt: string;
  meetingUrl: string;
  capacity: number;
  eligibility: string;
  deliverables: string;
  price: Money;
  sponsorId?: string;
  prize: string;
  sponsorConfirmed: boolean;
  registrations: {
    id?: string;
    orderId?: string;
    cancelledAt?: string;
    personId: string;
    status: "registered" | "cancelled" | "attended";
    at: string;
  }[];
  submissions: {
    personId: string;
    url: string;
    notes: string;
    feedback: string;
    at: string;
  }[];
}
export interface LearningChallenge extends RecordBase {
  kind: "challenge";
  access: "free" | "paid";
  accessGranted?: boolean;
  price: Money;
  taxCode?: string;
  files: FileVersion[];
}
export type LearningSession = MemberSession | LearningChallenge;
export interface WorkingRequirement {
  name: string;
  kind: "tool" | "subscription" | "hardware" | "access";
  provided: boolean;
  costPayer: "owner" | "contributor" | "none";
  details: string;
}
export interface RolePlan extends RecordBase {
  projectId: string;
  roleId: string;
  milestoneId?: string;
  firstDeliverable: string;
  learningIds: string[];
  mentoring: boolean;
  mentorConfirmed?: boolean;
  mentorId?: string;
  startingAbility: string;
  objectives: string[];
  responsibilities: string;
  supportAvailability: string;
  requirements: WorkingRequirement[];
  questions: ScreeningQuestion[];
  rubric: RubricCriterion[];
  reconfirmedAt?: string;
}
export interface ProjectWrapUp extends RecordBase {
  projectId: string;
  outcome: "released" | "paused" | "ended";
  result: string;
  lessons: string;
  remainingWork: string;
  contributionIds: string[];
  evidenceIds: string[];
}
export interface Product extends RecordBase {
  preview?: string;
  portfolioId?: string;
  previewUrl: string;
  price: Money;
  license: string;
  updateTerms: string;
  files: FileVersion[];
  updateAccess: "all-versions" | "purchased-version" | "one-year";
}
export interface PortfolioSite extends RecordBase {
  isActiveDestination?: boolean;
  historical?: boolean;
  editingStep?: number;
  draft?: Pick<
    PortfolioSite,
    | "title"
    | "summary"
    | "visibility"
    | "theme"
    | "selectedWorkIds"
    | "contactUrl"
    | "description"
    | "editingStep"
  >;
  publishingActive?: boolean;
  theme: "editorial" | "compact" | "gallery";
  selectedWorkIds: string[];
  contactUrl: string;
  description: string;
  domain: string;
  domainState: "none" | "pending" | "verified" | "hosting-pending" | "connected";
  domainToken?: string;
  domainExpiresAt?: string;
  hostingId?: string;
}
export interface PartnerOffer extends RecordBase {
  kind: "recommended" | "affiliate" | "sponsored" | "discount";
  tool: string;
  url: string;
  disclosure: string;
  eligibility: string;
  expiresAt?: string;
  plusOnly: boolean;
  resourceIds: string[];
  agreementReference: string;
  confirmed: boolean;
  relatedResources?: LearningResource[];
}
export interface PromotionInventory extends RecordBase {
  placement: "project-discovery" | "learning" | "people" | "marketplace" | "watch";
  billing: "cpc" | "cpm" | "flat";
  unitPrice: number;
  capacity: number;
  availableFrom: string;
  availableUntil: string;
}
export interface Campaign extends RecordBase {
  rate?: { billing: "cpc" | "cpm" | "flat"; unitPrice: number };
  targetKind: "project" | "product" | "portfolio";
  targetId: string;
  inventoryId: string;
  disciplines: string[];
  categories: string[];
  startsAt: string;
  endsAt: string;
  budget: number;
  status: "draft" | "submitted" | "approved" | "running" | "paused" | "complete" | "rejected";
  spent: number;
  funded: number;
  impressions: number;
  clicks: number;
}
export interface Sponsorship extends RecordBase {
  sponsorName: string;
  sponsorUrl: string;
  confirmationReference: string;
  sessionId?: string;
  startsAt: string;
  endsAt: string;
  deliverables: string;
  eligibility: string;
  prize: string;
  price: Money;
  status:
    | "proposal"
    | "approved"
    | "invoiced"
    | "paid"
    | "fulfilled"
    | "refunded"
    | "disputed"
    | "closed";
  confirmed: boolean;
  fulfillment: string;
}
export interface SupportPurpose extends RecordBase {
  taxCode?: string;
  projectId: string;
  milestoneId?: string;
  purpose: string;
  supporterReceives: string;
  target: number;
  refundsPolicy: string;
}
export interface Engagement extends RecordBase {
  taxCode?: string;
  financials?: Pick<
    Quote,
    | "currency"
    | "pricingVersion"
    | "platformFee"
    | "platformFeeBps"
    | "sellerProceeds"
    | "processingEstimate"
    | "connectEstimate"
    | "platformMarginEstimate"
  > & { amount: number; refundPolicy: string; disputePolicy: string };
  projectId?: string;
  offerId?: string;
  offerRevision?: number;
  buyerId: string;
  sellerId: string;
  deliverables: string;
  reviewProcess: string;
  dueAt: string;
  price: Money;
  status:
    | "proposed"
    | "agreed"
    | "funded"
    | "delivered"
    | "accepted"
    | "changes-requested"
    | "disputed"
    | "refunded"
    | "cancelled";
  deliveries: {
    id: string;
    text: string;
    mediaIds: string[];
    url: string;
    at: string;
  }[];
  reviewNotes: string;
  orderId?: string;
}
export interface MatchingAlert extends RecordBase {
  kind: "projects" | "people";
  query: string;
  enabled: boolean;
  lastRunAt?: string;
}
export interface CommunityMap {
  resources: LearningResource;
  contributions: Contribution;
  submissions: PracticeSubmission;
  references: OwnerReference;
  sessions: LearningSession;
  rolePlans: RolePlan;
  wrapUps: ProjectWrapUp;
  products: Product;
  portfolios: PortfolioSite;
  partners: PartnerOffer;
  inventory: PromotionInventory;
  campaigns: Campaign;
  sponsorships: Sponsorship;
  support: SupportPurpose;
  engagements: Engagement;
  alerts: MatchingAlert;
}
export type CommunityKind = keyof CommunityMap;
export type CommunityInput<K extends CommunityKind> = Partial<
  Omit<
    CommunityMap[K],
    | keyof RecordBase
    | "confirmations"
    | "corrections"
    | "members"
    | "registrations"
    | "submissions"
    | "domainState"
    | "domainToken"
    | "domainExpiresAt"
    | "hostingId"
    | "spent"
    | "funded"
    | "impressions"
    | "clicks"
    | "deliveries"
    | "orderId"
    | "lastRunAt"
  >
> &
  Pick<RecordBase, "title" | "summary" | "visibility">;
export interface CommunityFilters {
  sessionGroup?: "sessions" | "challenges";
  scope?: "directory";
  placement?: "home";
  q?: string;
  kind?: string;
  discipline?: string[];
  categories?: string[];
  tools?: string[];
  access?: string[];
  difficulty?: string[];
  ownerId?: string;
  subjectId?: string;
  projectId?: string;
  mine?: boolean;
  upcoming?: boolean;
  page?: number;
  pageSize?: number;
  sort?: "recent" | "title";
}
export interface ListResult<T> {
  related?: Partial<ViewData>;
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export type OptionATier = "free" | "pro" | "studio";
export type PersonaTier = "free" | "solo" | "creator" | "studio";
export type LegacyTier = "plus" | "pro";
export type CatalogTier = OptionATier | PersonaTier | LegacyTier;
export type MembershipTier = CatalogTier | "custom";
export type FeaturePackId = "pack-portfolio" | "pack-storefront" | "pack-gamedev" | "pack-team";
export type RecurringAddonId =
  | "addon-alloy-express"
  | "addon-storage-50"
  | "addon-storage-250"
  | "addon-storage-1000"
  | "addon-amity-400"
  | "addon-amity-1000"
  | "addon-studio-seat";
export type OneTimePassKind =
  | "bid-pack-15"
  | "bid-pack-40"
  | "pass-launch-sprint"
  | "pass-hiring-sprint"
  | "pass-game-jam"
  | "pass-verified-trust"
  | "pass-spotlight-7d";

export interface CustomPlanConfig {
  packs: FeaturePackId[];
  storageTier: "none" | "50" | "250" | "1000";
  amityTier: "none" | "400" | "1000";
  includeAlloyExpress: boolean;
  includeGlintPass: boolean;
}

export interface FeaturePackDefinition {
  id: FeaturePackId;
  name: string;
  tagline: string;
  monthly: number;
  annual: number;
  features: string[];
  introductions?: number;
  paidProducts?: number | null;
  productCommissionBps?: number;
}

export interface RecurringAddonDefinition {
  id: RecurringAddonId;
  name: string;
  category: "alloy" | "storage" | "amity" | "seats";
  summary: string;
  monthly: number;
  annual: number;
  stackable: boolean;
  includedInTiers: string[];
  features: string[];
  storageBytes: number;
  amityCredits: number;
  enablesDeepAmity: boolean;
  requiresStudioOwner?: boolean;
}

export interface OneTimePassDefinition {
  kind: OneTimePassKind;
  name: string;
  category: "bids" | "burst" | "glint" | "trust" | "promotion";
  amount: number;
  summary: string;
  terms: string;
  durationDays?: number;
  permanent?: boolean;
  credits?: number;
  bids?: number;
  amityCredits?: number;
  features: string[];
}

export interface MembershipBenefits {
  purpose?: string;
  features?: string[];
  customConfig?: CustomPlanConfig;
  id: MembershipTier;
  name: string;
  monthly: number;
  annual: number;
  introductions: number;
  amityCredits: number;
  amityActions: number | null;
  storageBytes: number;
  paidProducts: number | null;
  productCommissionBps: number;
  premium: boolean;
}
export type MembershipTerms = { version: string; benefits: MembershipBenefits };
export interface PricingConfig {
  featureMatrix?: {
    id: string;
    minimum: MembershipTier;
    pack?: FeaturePackId;
    category?: string;
    title: string;
    description: string;
  }[];
  memberships?: Partial<Record<CatalogTier, MembershipBenefits>> & {
    free: MembershipBenefits;
  };
  activeTiers?: readonly OptionATier[];
  personaTiers?: readonly (OptionATier | PersonaTier)[];
  featurePacks?: Record<FeaturePackId, FeaturePackDefinition>;
  recurringAddons?: Record<RecurringAddonId, RecurringAddonDefinition>;
  oneTimePasses?: Record<OneTimePassKind, OneTimePassDefinition>;
  customPlanCap?: {
    studioMonthly: number;
    studioAnnual: number;
    nudgeThresholdMonthly: number;
    nudgeThresholdAnnual: number;
  };
  id: string;
  version: number;
  approved: boolean;
  currency: "usd";
  effectiveAt: string;
  freeIntroductions: number;
  plusIntroductions: number;
  plusMonthly: number;
  plusAnnual: number;
  marketplaceFeeBps: number;
  supportFeeBps: number;
  processingBps: number;
  processingFixed: number;
  billingBps: number;
  connectMonthlyActive: number;
  payoutBps: number;
  payoutFixed: number;
  tax: "pending" | "stripe";
  refundPolicy: string;
  disputePolicy: string;
  discounts: {
    recurringDuration?: { kind: "once" | "forever" } | { kind: "repeating"; months: number };
    code: string;
    percent: number;
    expiresAt: string;
    kinds: OrderKind[];
  }[];
}
export type OrderKind =
  | "plus-monthly"
  | "plus-annual"
  | "custom-monthly"
  | "custom-annual"
  | "addon-monthly"
  | "addon-annual"
  | "amity-pack-5"
  | "amity-pack-10"
  | OneTimePassKind
  | "resource"
  | "course"
  | "product"
  | "engagement"
  | "session"
  | "challenge"
  | "campaign"
  | "sponsorship"
  | "support";
export interface Quote {
  /** Present on a membership that renews automatically: what the buyer is told and must agree to. */
  renewal?: { disclosure: string; consent: string; notice: string };
  discountTerms?: {
    code: string;
    percent: number;
    redeemBy: string;
    recurringDuration?: { kind: "once" | "forever" } | { kind: "repeating"; months: number };
  };
  membershipTerms?: {
    pricingVersion: number;
    introductionsPerMonth: number;
    membership?: MembershipTerms;
  };
  customPlan?: CustomPlanConfig;
  addonId?: RecurringAddonId;
  summary?: string;
  taxCode?: string;
  id: string;
  kind: OrderKind;
  targetId?: string;
  title: string;
  currency: "usd";
  subtotal: number;
  discount: number;
  total: number;
  platformFee: number;
  /** Seller fee rate applied at quote time; absent on historical and Foundry-owned quotes. */
  platformFeeBps?: number;
  sellerProceeds: number;
  processingEstimate: number;
  connectEstimate: number;
  platformMarginEstimate: number;
  tax: "pending" | "stripe";
  pricingVersion: number;
  expiresAt: string;
  sellerId?: string;
  terms: string;
  recurring?: "month" | "year";
  fileVersionIds?: string[];
  updateAccess?: "all-versions" | "purchased-version" | "one-year";
}
export interface Order {
  zeroPriceConfirmed?: true;
  membershipFulfillmentHeld?: boolean;
  courseFulfillmentHeld?: boolean;
  id: string;
  buyerId: string;
  sellerId?: string;
  kind: OrderKind;
  targetId?: string;
  quote: Quote;
  status:
    | "pending"
    | "paid"
    | "failed"
    | "expired"
    | "refund-pending"
    | "partially-refunded"
    | "refunded"
    | "disputed";
  providerSessionId?: string;
  providerPaymentId?: string;
  receiptUrl?: string;
  totalPaid: number;
  taxPaid: number;
  refunded: number;
  actualProcessingFee?: number;
  payoutStatus: "not-applicable" | "pending" | "provider-managed" | "paid" | "failed";
  anonymous?: boolean;
  donorName?: string;
  createdAt: string;
  updatedAt: string;
}
export interface CreditEntry {
  id: string;
  profileId: string;
  kind: "included" | "spend";
  amount: number;
  remaining?: number;
  expiresAt?: string;
  source: string;
  reason: string;
  createdAt: string;
  allocations?: { grantId: string; amount: number }[];
}
export interface Subscription {
  orderId?: string;
  unitAmount?: number;
  membershipVersion?: string;
  fundedTerms?: {
    membership?: MembershipTerms;
    pricingVersion: number;
    introductionsPerMonth: number;
    through: string;
    orderId: string;
    renewalPrice?: number;
  };
  pendingTerms?: {
    membership?: MembershipTerms;
    pricingVersion: number;
    introductionsPerMonth: number;
    notifiedAt: string;
    effectiveAfter: string;
    renewalPrice?: number;
    changeId?: string;
    renewalPreparedAt?: string;
    transitionState?: "notified" | "awaiting-acceptance" | "prepared" | "needs-review";
    transitionReason?: string;
  };
  profileId: string;
  providerId: string;
  customerId: string;
  plan: "monthly" | "annual";
  status: "active" | "past_due" | "cancelled" | "incomplete" | "unpaid";
  startsAt: string;
  paidThrough: string;
  cancelAtPeriodEnd: boolean;
  updatedAt: string;
}
export interface Entitlements {
  projectBids?: number;
  projectBidsUnlimited?: boolean;
  fullAccess?: boolean;
  introductionsUnlimited?: boolean;
  plus: boolean;
  introductions: number;
  included: number;
  resetAt: string;
  premiumResources: boolean;
  portfolioPublishing: boolean;
  engagementAnalytics: boolean;
  matchingAlerts: boolean;
}
export interface CommerceAccount {
  storage?: { usedBytes: number; limitBytes: number | null; tier: string };
  pagination?: {
    ordersTotal: number;
    creditsTotal: number;
    refundsTotal: number;
    page: number;
    pageSize: number;
  };
  taxCodeOptions?: { id: string; label: string }[];
  refunds: RefundRequest[];
  pricing: PricingConfig;
  annualIntroOffer?: {
    eligible: boolean;
    percent: number;
    tiers: ("pro" | "studio")[];
    firstPayment: Partial<Record<"pro" | "studio", number>>;
  };
  mode: PaymentMode;
  entitlements: Entitlements;
  subscription: Subscription | null;
  orders: Order[];
  credits: CreditEntry[];
  seller: {
    status: "not-started" | "pending" | "ready" | "restricted";
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    hasHistory?: boolean;
    setupState?: string;
  };
}
export interface RefundRequest {
  order?: Order;
  requestId?: string;
  refundBefore?: number;
  key: string;
  orderId: string;
  actorId: string;
  reason: string;
  amount: number;
  status:
    | "needs-review"
    | "requested"
    | "approved"
    | "provider-pending"
    | "completed"
    | "failed"
    | "declined";
  createdAt: string;
  decision?: string;
}
export interface FitExplanation {
  skills: { skill: string; declared: boolean }[];
  disciplines: string[];
  weeklyOverlap: boolean | null;
  roleHours: { min?: number; max?: number; flexible: boolean };
  personHours: { min?: number; max?: number; flexible: boolean };
  compensation: { kind: string; acceptable: boolean }[];
  conditions: { kind: string; conditions: string }[];
  evidence: { id: string; title: string; url: string }[];
  availability: string;
}
export interface SponsoredPlacement {
  id: string;
  title: string;
  summary: string;
  url: string;
  ticket: string;
  label: string;
  demo?: boolean;
}
export interface DomainInstructions {
  domain: string;
  txtName: string;
  txtValue: string;
  cname: string;
  apexAddress: string;
  expiresAt: string;
}
export interface ExpansionServices {
  bundles: {
    list(page?: number): Promise<ListResult<BundleAgreement>>;
    action(id: string, action: "accept" | "withdraw"): Promise<BundleAgreement>;
  };
  collaboration: {
    fit(roleId: string, personId: string): Promise<FitExplanation>;
    reconfirm(): Promise<void>;
    reconfirmProject(id: string): Promise<void>;
    feedback(id: string): Promise<{ text: string; resourceIds: string[] } | null>;
    saveFeedback(id: string, text: string, resourceIds: string[]): Promise<unknown>;
    breakdown(id: string): Promise<LearningResource>;
  };
  domains: {
    claim(id: string, domain: string): Promise<DomainInstructions>;
    verify(id: string): Promise<{ state: string }>;
    disconnect(id: string): Promise<void>;
  };
  promotion: {
    placements(
      placement: string,
      categories?: string[],
      disciplines?: string[]
    ): Promise<SponsoredPlacement[]>;
    event(
      ticket: string,
      type: "impression" | "click"
    ): Promise<{ billable: boolean; cost: number }>;
    partner(id: string): Promise<{ url: string }>;
  };
  analytics: {
    view(kind: string, targetId: string): Promise<void>;
    read(
      kind: string,
      id: string,
      page?: number
    ): Promise<{
      kind: string;
      targetId: string;
      totalDays: number;
      page: number;
      pageSize: number;
      days: { _id: string; views: number }[];
    }>;
  };
  orders: {
    get(id: string): Promise<Order>;
    reconcile(id: string): Promise<void>;
    resume(id: string): Promise<{ order: Order; url: string }>;
    declineRefund(id: string, reason: string): Promise<void>;
  };
  community: {
    list<K extends CommunityKind>(
      kind: K,
      filters?: CommunityFilters
    ): Promise<ListResult<CommunityMap[K]>>;
    get<K extends CommunityKind>(
      kind: K,
      id: string,
      options?: CommunityReadOptions
    ): Promise<CommunityMap[K]>;
    save<K extends CommunityKind>(
      kind: K,
      input: CommunityInput<K>,
      id?: string
    ): Promise<CommunityMap[K]>;
    action<K extends CommunityKind>(
      kind: K,
      id: string,
      action: string,
      input?: Record<string, unknown>
    ): Promise<CommunityMap[K]>;
    download(
      kind: "resources" | "products" | "sessions",
      id: string,
      versionId: string
    ): Promise<{ url: string; expiresAt: string }>;
  };
  commerce: {
    pricing(): Promise<{
      /** platformFeeBps is the signed-in member's current fee on their own paid sales. */
      membership?: {
        tier: MembershipTier | "legacy";
        name?: string;
        premium: boolean;
        platformFeeBps: number;
        plan?: "monthly" | "annual" | null;
        status?: Subscription["status"] | null;
        customConfig?: CustomPlanConfig;
      } | null;
      pricing: PricingConfig;
      mode: PaymentMode;
      fullAccess?: boolean;
      glintPass?: {
        available: boolean;
        monthly: number;
        annual: number;
        status?: {
          active: boolean;
          includedVia?: string | null;
          standaloneActive?: boolean;
          plan?: string;
          periodEnd?: string;
          cancelAtPeriodEnd?: boolean;
        } | null;
      };
      addons?: {
        activeAddons: {
          id: string;
          addonId: RecurringAddonId;
          plan: "monthly" | "annual";
          status: string;
          paidThrough: string;
          cancelAtPeriodEnd: boolean;
          quantity: number;
        }[];
        activePasses: {
          id: string;
          kind: OneTimePassKind;
          status: string;
          creditsRemaining?: number;
          expiresAt?: string;
        }[];
        assignedStudioSeat?: { id: string; ownerId: string; status: string } | null;
        jamHostCredits: number;
        spotlightCredits: number;
      } | null;
      /** Discounted first payment of a new membership while a discount runs; only the plans and
       * billing periods it covers have a first-payment price. */
      membershipSale?: {
        percent: number;
        tiers: Exclude<CatalogTier, "free">[];
        periods: ("monthly" | "annual")[];
        firstPayment: Partial<
          Record<Exclude<CatalogTier, "free">, Partial<Record<"monthly" | "annual", number>>>
        >;
      } | null;
      /** Always-on 50% off first-year annual intro offer for accounts that have never held a yearly plan. */
      annualIntroOffer?: {
        eligible: boolean;
        percent: number;
        tiers: ("pro" | "studio")[];
        firstPayment: Partial<Record<"pro" | "studio", number>>;
      } | null;
      /** Whether Alloy's Amity AI provider is currently connected and billable. */
      amityAvailable?: boolean;
      /** The one-time Amity AI credit packs: amount in cents and the credits each adds. */
      amityPacks: { kind: Extract<OrderKind, `amity-pack-${string}`>; amount: number; credits: number }[];
      /** The credit pack refund rule, as a pack's purchase terms state it. */
      amityPackRefunds: string;
    }>;
    account(page?: number, history?: boolean): Promise<CommerceAccount>;
    quote(input: {
      kind: OrderKind;
      targetId?: string;
      amount?: number;
      seats?: number;
      discountCode?: string;
      customPlan?: CustomPlanConfig;
    }): Promise<Quote>;
    checkout(
      quoteId: string,
      requestId: string,
      anonymous?: boolean,
      renewalConsent?: boolean,
      purchaseConfirmation?: {
        intentAccepted: true;
        typedConfirmation?: string;
        renewalAccepted?: boolean;
        digitalDeliveryAccepted?: boolean;
        deviceFingerprint?: string;
      }
    ): Promise<{ order: Order; url: string }>;
    portal(): Promise<{ url: string }>;
    cancel(): Promise<void>;
    seller(action: "onboard" | "dashboard" | "refresh"): Promise<{ url?: string; status: string }>;
    refund(orderId: string, requestId: string, reason: string, amount?: number): Promise<Order>;
    projectBids(): Promise<{
      cost: number;
      remaining: number;
      unlimited: boolean;
      fullAccess: boolean;
      resetAt: string;
    }>;
    introduction(recipientId: string): Promise<{
      cost: number;
      remaining: number;
      resetAt: string;
      fullAccess?: boolean;
      unlimited?: boolean;
    }>;
  };
}
export interface BundleAgreement {
  resourceTitle?: string;
  id: string;
  resourceId: string;
  creatorId: string;
  terms: string;
  amount: number;
  currency: "usd";
  startsAt: string;
  endsAt: string;
  status: "proposed" | "accepted" | "funded" | "withdrawn";
  consent: boolean;
  createdAt: string;
  fundingReference?: string;
}
