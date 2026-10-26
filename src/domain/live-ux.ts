import type {
  CollaborationTerms,
  Compensation,
  ProjectInput,
  RoleInput,
} from "./models";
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
  weeklyCommitment: { flexible: false },
});
export const blankCompensation = (): Compensation => ({
  kinds: [],
  negotiable: false,
  currency: "USD",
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
    opportunities: [],
  };
}
export function liveProjectDraft(input: ProjectInput): ProjectInput {
  return {
    ...input,
    visibility: "private",
    expectations: "",
    terms: blankTerms(),
  };
}
export const editorTitles: Record<CommunityKind, string> = {
  resources: "Create Resource",
  contributions: "Record a Contribution",
  reviews: "Request Feedback",
  submissions: "Submit Practice Work",
  references: "Write an Owner Reference",
  crews: "Create a Crew",
  sessions: "Host a Session",
  rolePlans: "Create Recruitment Plan",
  wrapUps: "Write a Project Wrap-Up",
  products: "Create a Product",
  portfolios: "Design Your Portfolio",
  partners: "Add Tool",
  inventory: "Add Promotional Inventory",
  campaigns: "Promote a Listing",
  sponsorships: "Propose a Sponsorship",
  support: "Add a Project Funding Purpose",
  engagements: "Propose Paid Work",
  alerts: "Create a Matching Alert",
};
const creatorKinds: CommunityKind[] = [
  "resources",
  "products",
  "rolePlans",
  "campaigns",
  "sponsorships",
  "support",
  "alerts",
];
export function editorReturn(kind: CommunityKind): {
  to: string;
  label: string;
} {
  if (kind === "portfolios")
    return { to: "/workspace/publishing", label: "Portfolio Publishing" };
  if (kind === "partners")
    return { to: "/administration?tab=partners", label: "Tools" };
  if (
    [
      "contributions",
      "references",
      "rolePlans",
      "wrapUps",
      "support",
      "engagements",
    ].includes(kind)
  )
    return {
      to: `/workspace/projects?activity=${kind}`,
      label: "Your Projects",
    };
  if (kind === "crews")
    return { to: "/workspace/teams", label: "Crews & Studios" };
  if (kind === "alerts")
    return { to: "/workspace/saved?tab=searches", label: "Saved Searches" };
  const creator = creatorKinds.includes(kind);
  return {
    to: `/workspace/${creator ? "creator" : "learning"}?tab=${kind}`,
    label: creator ? "Your Content" : "Learning Activity",
  };
}
export function safeReturnPath(value: string | null, fallback: string): string {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !/[\\\u0000-\u001f\u007f]/.test(value)
    ? value
    : fallback;
}
export function checklistDestination(message: string): number {
  if (
    message.startsWith("Role ") ||
    message.startsWith("At least one open role")
  )
    return 6;
  if (message.startsWith("A public evidence")) return 2;
  if (message.startsWith("Specific work")) return 1;
  if (message.startsWith("A defined next")) return 3;
  if (message.startsWith("Tools or stack") || message.startsWith("AI tools"))
    return 4;
  return 0;
}
export function interfaceLabel(text: string): string {
  return text.replace(/\b(usd|utc)\b/gi, (word) => word.toUpperCase());
}
