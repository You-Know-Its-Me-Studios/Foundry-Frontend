import type { CollaborationTerms, Compensation, ProjectInput, RoleInput } from "./models";
import type { CommunityKind } from "./expansion";

export const blankTerms = (): CollaborationTerms => ({
  ownership: "",
  portfolioUse: "",
  credit: "",
  access: "",
  departure: "",
  review: "",
  deliverables: "",
  hours: 0,
  duration: "",
  weeklyCommitment: { flexible: false }
});
export const blankCompensation = (): Compensation => ({
  kinds: [],
  negotiable: false,
  currency: "USD"
});
export function blankRole(): RoleInput {
  return {
    title: "",
    discipline: "",
    disciplines: [],
    skills: [],
    description: "",
    responsibilities: "",
    relationship: "scoped contributor",
    status: "open",
    compensation: blankCompensation(),
    terms: blankTerms(),
    ownershipOverride: false,
    seats: 1,
    opportunities: []
  };
}
export type RolePreset = "unpaid" | "revenue-share" | "paid-contract";
export const ROLE_PRESETS: { id: RolePreset; label: string }[] = [
  { id: "unpaid", label: "Hobby / Unpaid Collaboration" },
  { id: "revenue-share", label: "Rev-Share" },
  { id: "paid-contract", label: "Paid Contract" }
];
/** Starting pay and terms for a new role. The creator reviews and completes them (a share
 * percentage or cash range is never guessed), and the server validates every open role
 * before the project can accept applications, bids or offers. */
export function presetRole(preset: RolePreset): Pick<RoleInput, "relationship" | "compensation"> & {
  terms: Pick<CollaborationTerms, "duration" | "review" | "weeklyCommitment">;
} {
  const review = "Written review of each deliverable within five business days of submission.";
  if (preset === "unpaid")
    return {
      relationship: "ongoing collaborator",
      compensation: {
        ...blankCompensation(),
        kinds: ["unpaid"],
        unpaidCredit: "Credit by name in the project credits and on the project page."
      },
      terms: { duration: "Ongoing, with a monthly check-in", review, weeklyCommitment: { flexible: true } }
    };
  if (preset === "revenue-share")
    return {
      relationship: "ongoing collaborator",
      compensation: {
        ...blankCompensation(),
        kinds: ["revenue share"],
        negotiable: true,
        revenueBasis:
          "Net revenue the project receives after platform and payment processing fees.",
        revenueDeductions: "Platform fees, payment processing fees, refunds and collected taxes.",
        revenueDuration: "For as long as the project earns revenue."
      },
      terms: { duration: "Through the next release", review, weeklyCommitment: { flexible: true } }
    };
  return {
    relationship: "contractor",
    compensation: {
      ...blankCompensation(),
      kinds: ["cash"],
      cashBasis: "fixed fee",
      paymentSchedule: "Paid within 14 days of each accepted milestone."
    },
    terms: { duration: "Until the agreed deliverables are accepted", review, weeklyCommitment: { flexible: false } }
  };
}
export function liveProjectDraft(input: ProjectInput): ProjectInput {
  return {
    ...input,
    visibility: "private",
    expectations: "",
    terms: blankTerms()
  };
}
export const editorTitles: Record<CommunityKind, string> = {
  resources: "Create Resource",
  contributions: "Record a Contribution",
  submissions: "Submit Practice Work",
  references: "Write an Owner Reference",
  crews: "Create a Hub",
  sessions: "Host a Session",
  rolePlans: "Create Recruitment Plan",
  wrapUps: "Write a Project Wrap-Up",
  products: "Create a Product",
  portfolios: "Design Your Portfolio",
  partners: "Add Tool",
  inventory: "Add Promotional Inventory",
  campaigns: "Promote a Listing",
  sponsorships: "Propose a Sponsorship",
  support: "Historical Project Payments",
  engagements: "Propose Paid Work",
  alerts: "Create a Matching Alert"
};
const creatorKinds: CommunityKind[] = [
  "resources",
  "products",
  "rolePlans",
  "campaigns",
  "sponsorships",
  "support",
  "alerts"
];
export function editorReturn(kind: CommunityKind): {
  to: string;
  label: string;
} {
  if (kind === "portfolios") return { to: "/workspace/publishing", label: "Portfolio Publishing" };
  if (
    ["contributions", "references", "rolePlans", "wrapUps", "support", "engagements"].includes(kind)
  )
    return {
      to: `/workspace/projects?activity=${kind}`,
      label: "Projects"
    };
  if (kind === "crews") return { to: "/workspace/teams", label: "Hubs" };
  if (kind === "alerts") return { to: "/workspace/saved?tab=searches", label: "Saved Searches" };
  const creator = creatorKinds.includes(kind);
  return {
    to: `/workspace/${creator ? "creator" : "learning"}?tab=${kind}`,
    label: creator ? "Your Content" : "Learning Activity"
  };
}
export function safeReturnPath(value: string | null, fallback: string): string {
  return value?.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(value)
    ? value
    : fallback;
}
export { projectIssueStep as checklistDestination } from "./editor-workflow";
export function interfaceLabel(text: string): string {
  return text.replace(/\b(usd|utc)\b/gi, word => word.toUpperCase());
}
