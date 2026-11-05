import type { CommunityKind } from "../domain/expansion";
import {
  RESOURCE_TYPES,
  SESSION_TYPES,
  resourceFormats,
} from "../domain/learning";
export type FieldDefinition = {
  key: string;
  label: string;
  type?:
    | "text"
    | "area"
    | "url"
    | "date"
    | "number"
    | "money"
    | "boolean"
    | "list"
    | "select"
    | "tax-classification"
    | "person"
    | "project"
    | "milestone"
    | "role"
    | "resource"
    | "portfolio"
    | "disciplines"
    | "categories"
    | "work"
    | "files"
    | "questions"
    | "rubric"
    | "requirements";
  options?: string[];
  group?: string;
  required?: boolean;
  default?: unknown;
};
const field = (
  key: string,
  label: string,
  type: FieldDefinition["type"] = "text",
  options?: string[],
  group = "Details",
): FieldDefinition => ({ key, label, type, options, group });
const context = [
  field("projectId", "Project", "project"),
  field("milestoneId", "Milestone", "milestone"),
];
export const communityFields: Partial<
  Record<CommunityKind, FieldDefinition[]>
> = {
  resources: [
    field(
      "kind",
      "Resource Type",
      "select",
      RESOURCE_TYPES.map((option) => option.value),
    ),
    field(
      "format",
      "Format",
      "select",
      resourceFormats().map((option) => option.value),
    ),
    field("difficulty", "Difficulty", "select", [
      "introductory",
      "intermediate",
      "advanced",
    ]),
    field("disciplines", "Disciplines", "disciplines"),
    field("categories", "Project Categories", "categories"),
    field("tools", "Tools", "list"),
    field("contents", "What’s Included", "list", undefined, "Content"),
    field("prerequisites", "Prerequisites", "area", undefined, "Content"),
    field("setupInstructions", "Setup Instructions", "area", undefined, "Content"),
    field("objectives", "Learning Objectives", "list", undefined, "Practice"),
    field("constraints", "Constraints", "area", undefined, "Practice"),
    field("deliverables", "Deliverables", "area", undefined, "Practice"),
    ...[
      ["problem", "Problem"],
      ["approach", "Approach"],
      ["humanDecisions", "Human Decisions"],
      ["failures", "Failures and Changes"],
      ["verification", "Verification"],
      ["outcome", "Outcome"],
    ].map(([key, title]) => field(key, title, "area", undefined, "Breakdown")),
    field("aiInvolvement", "AI Involvement", "area", undefined, "Disclosures & Reuse"),
    field("license", "License (Optional)", "select", undefined, "Disclosures & Reuse"),
    field("sources", "Source Links", "list", undefined, "Content"),
    field(
      "relatedProjectIds",
      "Related Projects",
      "work",
      undefined,
      "Content",
    ),
    field(
      "access",
      "Access",
      "select",
      ["free", "paid", "plus"],
      "Access & Files",
    ),
    field("price", "Price (USD)", "money", undefined, "Access & Files"),
    field(
      "plusIncluded",
      "Include in Plus",
      "boolean",
      undefined,
      "Access & Files",
    ),
    field("taxCode", "Tax Classification", "tax-classification", undefined, "Access & Files"),
    field("files", "File Versions", "files", undefined, "Access & Files"),
  ],
  contributions: [
    ...context,
    field("deliverable", "Your Contribution", "area"),
    field("evidenceUrl", "Evidence Link", "url"),
  ],
  reviews: [
    field("targetKind", "Review Topic", "select", [
      "portfolio",
      "prototype",
      "technical-approach",
      "scope",
      "recruitment",
    ]),
    field("question", "Your Question", "area"),
    field("evidenceUrl", "Evidence Link", "url"),
    field("projectId", "Related Project", "project"),
    field("reviewMode", "Review Type", "select", ["community", "professional"]),
    field("expertId", "Reviewer", "person"),
    field("price", "Review Fee (USD)", "money"),
  ],
  submissions: [
    field("resourceId", "Practice Brief", "resource"),
    field("evidenceUrl", "Work Link", "url"),
    field("selfAssessment", "Self-Assessment", "area"),
  ],
  references: [
    field("projectId", "Project", "project"),
    field("subjectId", "Project Owner", "person"),
    field("communication", "Communication", "area"),
    field("clarity", "Clarity", "area"),
    field("feedback", "Feedback", "area"),
    field("scope", "Scope Management", "area"),
  ],
  crews: [
    field("kind", "Hub Type", "select", ["crew", "studio"]),
    field("website", "Website", "url"),
    field("projectIds", "Collective Projects", "work"),
  ],
  sessions: [
    field(
      "kind",
      "Session Type",
      "select",
      SESSION_TYPES.map((option) => option.value),
    ),
    field("projectId", "Related Project", "project"),
    field("resourceId", "Related Resource", "resource"),
    field("startsAt", "Starts At (UTC)", "date"),
    field("endsAt", "Ends At (UTC)", "date"),
    field("meetingUrl", "External Meeting Link", "url"),
    field("capacity", "Places", "number"),
    field("eligibility", "Eligibility", "area"),
    field("deliverables", "Agenda / Deliverables", "area"),
    field("price", "Price Per Place (USD)", "money"),
    field("taxCode", "Tax Classification", "tax-classification"),
  ],
  rolePlans: [
    ...context,
    field("roleId", "Opening", "role"),
    field("firstDeliverable", "First Useful Deliverable", "area"),
    field("responsibilities", "Responsibilities", "area"),
    field("learningIds", "Onboarding Resource IDs", "list"),
    field("mentoring", "Offer Mentoring", "boolean", undefined, "Mentoring"),
    field("mentorId", "Named Mentor", "person", undefined, "Mentoring"),
    field(
      "startingAbility",
      "Expected Starting Ability",
      "area",
      undefined,
      "Mentoring",
    ),
    field("objectives", "Learning Objectives", "list", undefined, "Mentoring"),
    field(
      "supportAvailability",
      "Support & Review Availability",
      "area",
      undefined,
      "Mentoring",
    ),
    field(
      "requirements",
      "Working Setup",
      "requirements",
      undefined,
      "Working Setup",
    ),
    field(
      "questions",
      "Screening Questions",
      "questions",
      undefined,
      "Screening",
    ),
    field("rubric", "Evaluation Rubric", "rubric", undefined, "Screening"),
  ],
  wrapUps: [
    field("projectId", "Project", "project"),
    field("outcome", "Project Outcome", "select", [
      "released",
      "paused",
      "ended",
    ]),
    field("result", "What Was Completed", "area"),
    field("lessons", "Lessons", "area"),
    field("remainingWork", "Remaining Work", "area"),
    field("contributionIds", "Published Contribution IDs", "list"),
  ],
  products: [
    field("preview", "Product Preview", "area"),
    field("portfolioId", "Portfolio Entry", "portfolio"),
    field("previewUrl", "Demonstration Link", "url"),
    field("price", "Price (USD)", "money"),
    field("license", "License / Permitted Use", "area"),
    field("updateTerms", "Update Access & Support Terms", "area"),
    field("updateAccess", "Versions Included", "select", [
      "all-versions",
      "purchased-version",
      "one-year",
    ]),
    field("files", "File Versions", "files"),
  ],
  partners: [
    field("kind", "Link Type", "select", [
      "recommended",
      "affiliate",
      "sponsored",
      "discount",
    ]),
    field("tool", "Tool / Provider"),
    field("url", "Tool / Offer URL", "url"),
    field("disclosure", "Disclosure", "area"),
    field("eligibility", "Access / Discount Details", "area"),
    field("expiresAt", "Expires At (UTC)", "date"),
    field("plusOnly", "Plus Eligibility Required", "boolean"),
    field("resourceIds", "Related Resource IDs", "list"),
    field("agreementReference", "Actual Agreement Reference"),
  ],
  inventory: [
    field("placement", "Placement", "select", [
      "project-discovery",
      "learning",
      "people",
    ]),
    field("billing", "Billing Basis", "select", ["cpc", "cpm", "flat"]),
    field("unitPrice", "Rate (Cents Per Unit)", "number"),
    field("capacity", "Concurrent Campaigns", "number"),
    field("availableFrom", "Available From (UTC)", "date"),
    field("availableUntil", "Available Until (UTC)", "date"),
  ],
  campaigns: [
    field("targetKind", "Promote a", "select", [
      "project",
      "product",
      "portfolio",
    ]),
    field("targetId", "Listing"),
    field("inventoryId", "Placement Inventory"),
    field("disciplines", "Relevant Disciplines", "disciplines"),
    field("categories", "Project Categories", "categories"),
    field("startsAt", "Starts At (UTC)", "date"),
    field("endsAt", "Ends At (UTC)", "date"),
    field("budget", "Budget (Cents)", "number"),
  ],
  sponsorships: [
    field("sponsorName", "Sponsor Name"),
    field("sponsorUrl", "Sponsor Website", "url"),
    field("confirmationReference", "Sponsor Confirmation Reference"),
    field("sessionId", "Session"),
    field("startsAt", "Starts At (UTC)", "date"),
    field("endsAt", "Ends At (UTC)", "date"),
    field("deliverables", "Agreed Deliverables", "area"),
    field("eligibility", "Participant Eligibility", "area"),
    field("prize", "Confirmed Prize / Credits", "area"),
    field("price", "Agreed Fee (USD)", "money"),
  ],
  support: [
    field("taxCode", "Tax Classification", "tax-classification"),
    ...context,
    field("purpose", "Support Purpose", "area"),
    field("supporterReceives", "What Supporters Receive", "area"),
    field("target", "Optional Target (Cents)", "number"),
    field("refundsPolicy", "Refund Policy", "area"),
  ],
  engagements: [
    field("projectId", "Project", "project"),
    field("offerId", "Accepted Offer"),
    field("offerRevision", "Accepted Revision", "number"),
    field("reviewId", "Professional Review Request"),
    field("buyerId", "Buyer", "person"),
    field("sellerId", "Contributor / Expert", "person"),
    field("deliverables", "Agreed Deliverables", "area"),
    field("reviewProcess", "Delivery Review Process", "area"),
    field("dueAt", "Delivery Due (UTC)", "date"),
    field("price", "Cash Fee (USD)", "money"),
    field("taxCode", "Tax Classification", "tax-classification"),
  ],
  alerts: [
    field("kind", "Match", "select", ["projects", "people"]),
    field("query", "Saved Search Query"),
    field("enabled", "Enable Matching Alert", "boolean"),
  ],
};

export const challengeFields: FieldDefinition[] = [
  field("access", "Access", "select", ["free", "paid"], "Access & Files"),
  field("price", "Price (USD)", "money", undefined, "Access & Files"),
  field("taxCode", "Tax Classification", "tax-classification", undefined, "Access & Files"),
  field("files", "File Versions", "files", undefined, "Access & Files"),
];
