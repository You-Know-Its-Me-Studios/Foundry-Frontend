import type { Stage, Recruitment, WeeklyCommitment } from "./collaboration";
export type { Stage, Recruitment, WeeklyCommitment } from "./collaboration";
import type { OpennessKind, Proficiency, ProjectCategory } from "./labels";
export type Id = string;
export type ISODate = string;
export interface DemoMetadata {
  demo?: boolean;
  demoBatch?: string;
}
export type Category = "game" | "software";
export type Relationship =
  "cofounder" | "ongoing collaborator" | "contractor" | "scoped contributor";
export type CompensationKind =
  | "cash"
  | "revenue share"
  | "profit share"
  | "equity"
  | "deferred cash"
  | "unpaid"
  | "skill exchange";
export type CashBasis =
  "hourly" | "fixed fee" | "milestone" | "retainer" | "salary" | "task bounty";
export interface Compensation {
  kinds: CompensationKind[];
  negotiable: boolean;
  currency: string;
  cashMin?: number;
  cashMax?: number;
  cashBasis?: CashBasis;
  paymentSchedule?: string;
  revenuePercent?: number;
  revenueBasis?: string;
  revenueDeductions?: string;
  revenueDuration?: string;
  profitPercent?: number;
  profitExpenses?: string;
  equityPercent?: number;
  vesting?: string;
  deferredAmount?: number;
  deferredTrigger?: string;
  exchangeScope?: string;
  reciprocalObligations?: string;
  unpaidCredit?: string;
}
export interface CollaborationTerms {
  ownership: string;
  portfolioUse: string;
  credit: string;
  access: string;
  departure: string;
  review: string;
  deliverables: string;
  hours: number;
  weeklyCommitment?: WeeklyCommitment;
  duration: string;
}
export interface PortfolioItem {
  presentation?: "sample" | "case-study";
  id: Id;
  title: string;
  description: string;
  url?: string;
  mediaId?: Id;
  kind?: "code" | "playable" | "demonstration" | "art-design" | "technical-breakdown" | "other";
  aiContribution?: string;
  humanContribution?: string;
  review?: string;
}
export interface TechnologyExperience {
  id: Id;
  name: string;
  kind: "ai-tool" | "technology";
  startedAt: string;
  activeMonths?: number;
  usage: "current" | "recent" | "past";
  proficiency: Proficiency;
  purpose: string;
  portfolioIds: Id[];
}
export interface ProfessionalExperience {
  id: Id;
  role: string;
  organization: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  responsibilities: string;
  accomplishments: string;
  url?: string;
}
export interface ShippedWork {
  id: Id;
  title: string;
  kind: "game" | "application" | "plugin" | "library" | "website" | "other";
  releasedAt: string;
  platforms: string;
  url: string;
  collaboration: "solo" | "team";
  role: string;
  contribution: string;
  tools: string[];
}
export interface EducationRecord {
  id: Id;
  kind: "education" | "certification" | "course" | "independent-study";
  title: string;
  provider: string;
  startDate: string;
  endDate?: string;
  url?: string;
}
export interface ProfileOpenness {
  kind: OpennessKind;
}
export interface Opportunity {
  id: Id;
  kind: OpennessKind;
  timing: "current" | "potential";
  conditions: string;
}
export interface NotificationPreferences {
  /** Saved-search match delivery; creator releases have separate preferences. */
  updates?: boolean;
  recruitment: boolean;
  messages: boolean;
  home?: boolean;
}
export interface Profile extends DemoMetadata {
  shippedWorkCount?: number;
  id: Id;
  /** Public address segment; the id still resolves and redirects to it. */
  slug?: string;
  name: string;
  handle: string;
  headline: string;
  bio: string;
  disciplines: string[];
  skills: string[];
  tools: string[];
  interests: Category[];
  availability: "unset" | "open" | "limited" | "unavailable";
  availabilityConfirmedAt?: ISODate;
  updatedAt?: ISODate;
  createdAt?: ISODate;
  hours: number;
  weeklyCommitment?: WeeklyCommitment;
  timezone: string;
  workingHours: string;
  overlapStart: number;
  overlapEnd: number;
  workingWindow?: { start: string; end: string; timeZone: string };
  compensationPreferences: CompensationKind[];
  aiWorkflow: string[];
  portfolioUrl?: string;
  portfolio: PortfolioItem[];
  /** Bounded, authorized catalog evidence, without full work content or media. */
  workSummary?: { id: string; title: string; kind?: string }[];
  avatar?: string;
  avatarMediaId?: string;
  visibility: "public" | "members" | "private";
  showTimezone: boolean;
  notifications: NotificationPreferences;
  blockedIds: Id[];
  onboardingComplete: boolean;
  intent: "explore" | "contribute" | "recruit" | "both";
  intentions?: ("collaborate" | "recruit" | "learn" | "publish-learning" | "buy" | "sell")[];
  profileSetupVersion?: number;
  visibilityChosenAt?: ISODate;
  moderationHidden?: boolean;
  projectInterests: ProjectCategory[];
  legacyInterests?: Category[];
  technologyExperience: TechnologyExperience[];
  professionalExperience: ProfessionalExperience[];
  shippedWork: ShippedWork[];
  education: EducationRecord[];
  openness: ProfileOpenness[];
}
export interface Evidence {
  id: Id;
  title: string;
  kind:
    | "prototype"
    | "walkthrough"
    | "implemented interface"
    | "completed assets"
    | "technical / design work"
    | "cover";
  description: string;
  visibility: "public" | "private";
  url?: string;
  mediaId?: Id;
}
export interface Project extends DemoMetadata {
  editingRevision?: number;
  openRoleCount?: number;
  /** Bounded actual role titles accompanying the capacity-aware openRoleCount. */
  openRoleTitles?: string[];
  compensationKinds?: string[];
  editingStep?: number;
  id: Id;
  ownerId: Id;
  name: string;
  tagline: string;
  overview: string;
  category: Category;
  stage: Stage;
  recruitment: Recruitment;
  earlyAccess?: boolean;
  recruitmentConfirmedAt?: ISODate;
  interestNeeds?: string;
  applicationAccess?: "open-applications" | "invite-only";
  recruitmentType?: "fixed" | "ongoing";
  funding: "self-funded" | "crowdfunded" | "grant" | "unfunded";
  status: "draft" | "published" | "archived";
  visibility: "public" | "private";
  hidden: boolean;
  stack: string[];
  platforms: string;
  cover: string;
  /** Read-only browse projection of the public cover evidence. */
  coverMediaId?: Id;
  imageMediaIds?: Id[];
  preview: "image" | "product" | "threadline" | "relay" | "software";
  coverAlt?: string;
  /** Retained historical data; no longer an editable or published project field. */
  completed?: string;
  nextMilestone: string;
  aiTools: string;
  aiResponsibilities: string;
  humanReview: string;
  expectations: string;
  evidence: Evidence[];
  /** Marketplace products the project lists as Built With. */
  builtWith?: Id[];
  terms: CollaborationTerms;
  termsHistory: TermsRevision[];
  createdAt: ISODate;
  updatedAt: ISODate;
  categories: ProjectCategory[];
  legacyCategory?: Category;
  /** Live activity from the project's Hub, present on public projects that have one. */
  pulse?: ProjectPulse | null;
}
/** Aggregate Hub activity the server computes for a public project. Counts and times only. */
export interface ProjectPulse {
  lastActiveAt: ISODate | null;
  tasksClosedLast7d: number;
  latestBuildAt: ISODate | null;
  activityTier: "active_today" | "active_this_week" | "active_this_month" | "quiet";
}
export interface TermsRevision {
  revision: number;
  terms: CollaborationTerms;
  createdAt: ISODate;
}
export interface Role {
  id: Id;
  projectId: Id;
  title: string;
  discipline: string;
  disciplines?: string[];
  skills: string[];
  description: string;
  responsibilities: string;
  relationship: Relationship;
  status: "open" | "closed";
  compensation: Compensation;
  terms: CollaborationTerms;
  ownershipOverride?: boolean;
  seats: number;
  opportunities: Opportunity[];
  /** Suggested Prep: up to three published Challenges the owner recommends for this role. */
  suggestedPrepIds?: Id[];
  /** Optional Scoped Trial an applicant or invited person can be offered before a full offer. */
  trial?: import("../services/trials").RoleTrial;
}
export interface SavedSearch {
  id: Id;
  profileId: Id;
  kind: "projects" | "people";
  name: string;
  query: string;
  createdAt: ISODate;
}
export interface ExpressionOfInterest {
  id: Id;
  projectId: Id;
  personId: Id;
  message: string;
  status: "submitted" | "reviewed" | "withdrawn";
  createdAt: ISODate;
}
export interface Application {
  firstOwnerResponseAt?: ISODate;
  withdrawnAt?: ISODate;
  id: Id;
  projectId: Id;
  roleId: Id;
  applicantId: Id;
  message: string;
  portfolioIds: Id[];
  availability: string;
  status: "submitted" | "shortlisted" | "declined" | "withdrawn" | "offered" | "accepted";
  createdAt: ISODate;
}
export interface Invitation {
  id: Id;
  projectId: Id;
  roleId: Id;
  senderId: Id;
  recipientId: Id;
  message: string;
  status: "pending" | "conversation" | "declined";
  createdAt: ISODate;
}
export interface OfferRevision {
  revision: number;
  compensation: Compensation;
  terms: CollaborationTerms;
  note: string;
  createdAt: ISODate;
  opportunities: Opportunity[];
}
export interface Offer {
  id: Id;
  applicationId?: Id;
  invitationId?: Id;
  projectId: Id;
  roleId: Id;
  senderId: Id;
  recipientId: Id;
  status: "pending" | "changes requested" | "accepted" | "declined" | "expired" | "withdrawn";
  revisions: OfferRevision[];
  acceptedRevision?: number;
  expiresAt: ISODate;
  changeRequest?: string;
}
export interface Membership {
  id: Id;
  projectId: Id;
  profileId: Id;
  roleId?: Id;
  permission: "owner" | "member";
  title: string;
  joinedAt: ISODate;
  firstDeliverable?: string;
  onboardingMilestoneId?: Id;
  onboardingResourceIds?: Id[];
  offerId?: Id;
  acceptedRevision?: number;
}
export interface ProgressUpdate {
  id: Id;
  projectId: Id;
  authorId: Id;
  title: string;
  body: string;
  status: "draft" | "published";
  createdAt: ISODate;
}
export interface Milestone {
  id: Id;
  projectId: Id;
  title: string;
  dueAt: string;
  status: "planned" | "in progress" | "complete";
}
export interface Conversation {
  kind: "project" | "dm" | "group" | "room" | "support";
  id: Id;
  projectId: Id;
  roleId?: Id;
  participantIds: Id[];
  subject: string;
  readAt: Record<Id, ISODate>;
}
export interface Message {
  id: Id;
  conversationId: Id;
  senderId: Id;
  body: string;
  createdAt: ISODate;
  mediaIds: Id[];
}
export interface SavedItem {
  id: Id;
  profileId: Id;
  targetId: Id;
  kind: "project" | "person";
}
export interface Notification {
  id: Id;
  recipientId: Id;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: ISODate;
  kind: keyof NotificationPreferences;
}
export interface MediaAttachment {
  id: Id;
  ownerId: Id;
  name: string;
  mime: string;
  size: number;
  state: "pending" | "stored";
  scanState?: "quarantined" | "clean" | "rejected" | "failed";
  inspectionState?: import("./file-inspection").InspectionState;
  validationError?: string;
  image?: {
    version: string;
    width: number;
    height: number;
    variants: { width: number; height: number; bytes: number }[];
  };
  publicPresentation?: boolean;
  createdAt: ISODate;
}
export interface Report {
  id: Id;
  reporterId: Id;
  targetId: Id;
  kind: "project" | "person";
  reason: string;
  details: string;
  status: "open" | "dismissed" | "hidden";
  createdAt: ISODate;
  moderatorId?: Id;
  resolution?: string;
}
export interface DomainData {
  schemaVersion: 6;
  revision: number;
  profiles: Profile[];
  projects: Project[];
  roles: Role[];
  applications: Application[];
  expressionsOfInterest: ExpressionOfInterest[];
  savedSearches: SavedSearch[];
  invitations: Invitation[];
  offers: Offer[];
  memberships: Membership[];
  updates: ProgressUpdate[];
  milestones: Milestone[];
  conversations: Conversation[];
  messages: Message[];
  saved: SavedItem[];
  notifications: Notification[];
  media: MediaAttachment[];
  reports: Report[];
}
export interface Session {
  profileId: Id | null;
}
export type ViewData = Omit<DomainData, "conversations" | "messages"> & {
  shellProjection?: { profileIds: string[]; omittedFields: string[] };
  summaryProjection?: {
    profiles?: { ids: string[]; omittedFields: string[] };
    projects?: { ids: string[]; omittedFields: string[] };
  };
  session: Session;
  blockedPeople: { id: Id; name: string }[];
};
export interface Page<T> {
  related?: Partial<ViewData>;
  legacyDisciplineAvailable?: boolean;
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface ProjectFilters {
  search?: string;
  category?: string;
  categories?: ProjectCategory[];
  discipline?: string;
  disciplines?: string[];
  commitments?: string[];
  stage?: string;
  compensation?: string;
  hours?: string;
  recruitment?: string;
  recruitments?: string[];
  stages?: string[];
  earlyAccess?: string;
  applicationAccess?: string;
  recruitmentType?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}
export interface PeopleFilters {
  publicOnly?: boolean;
  excludeSelf?: boolean;
  search?: string;
  availability?: string;
  hours?: string;
  interest?: string;
  categories?: ProjectCategory[];
  skill?: string;
  discipline?: string;
  disciplines?: string[];
  commitments?: string[];
  technology?: string;
  proficiency?: Proficiency;
  openness?: OpennessKind[];
  compensation?: string;
  overlap?: string;
  workingStart?: string;
  workingEnd?: string;
  workingTimezone?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}
export interface ApplicationInput {
  roleId: Id;
  message: string;
  portfolioIds: Id[];
  availability: string;
}
export interface InvitationInput {
  roleId: Id;
  recipientId: Id;
  message: string;
}
export interface OfferInput {
  applicationId?: Id;
  invitationId?: Id;
  roleId: Id;
  recipientId: Id;
  compensation: Compensation;
  terms: CollaborationTerms;
  note: string;
  opportunities?: Opportunity[];
}
export type ProjectInput = Omit<
  Project,
  | "id"
  | "ownerId"
  | "createdAt"
  | "updatedAt"
  | "hidden"
  | "termsHistory"
  | "editingRevision"
  | "completed"
>;
export type RoleInput = Omit<Role, "id" | "projectId"> & { id?: Id };
export type ErrorCode =
  | "USAGE_LIMIT"
  | "NO_SSO_SESSION"
  | "ONBOARDING_REQUIRED"
  | "MFA_REQUIRED"
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PERMISSION"
  | "UNEXPECTED"
  | "STORAGE";
export class ServiceError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public fields: Record<string, string> = {},
    public usageLimit?: import("./usage-limits").UsageLimit
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
