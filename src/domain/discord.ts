import type { SigningStatus } from "./signing";
export type DiscordListingKind =
  "role" | "review" | "session" | "product" | "resource";
export type DiscordAccessReason =
  | "disconnected"
  | "account-ineligible"
  | "terms-required"
  | "verification-required"
  | "terms-unpublished"
  | "not-in-server"
  | "screening-pending"
  | "suspended"
  | "eligible"
  | "unavailable";
export interface DiscordPolicy {
  kind?: "commercial-access" | "demo";
  id: string;
  version: string;
  publicVersion?: string;
  title: string;
  url: string;
  digest: string;
  status: "published";
  effectiveAt: string;
  sections?: { id: string; title: string; paragraphs: string[] }[];
  demo?: boolean;
}
export interface DiscordAccountStatus {
  mode: "disabled" | "live" | "mock";
  connected: boolean;
  username?: string;
  reason: DiscordAccessReason;
  desiredAccess: boolean;
  actualAccess: boolean | null;
  sync: "pending" | "complete" | "failed";
  error?: string;
  policy?: DiscordPolicy;
  accepted: boolean;
  staff: boolean;
  available: boolean;
  inServer?: boolean | null;
  screeningComplete?: boolean | null;
  discordUserId?: string;
  desiredLinkedAccess: boolean;
  actualLinkedAccess: boolean | null;
  acceptedAt?: string;
  signing?: SigningStatus;
  agreementSkipped: boolean;
  serverUrl?: string;
  join: {
    state: "not-requested" | "pending" | "complete" | "failed";
    error?: string;
    needsAuthorization: boolean;
  };
}
export interface DiscordShareStatus {
  sync: "not-shared" | "pending" | "complete" | "failed";
  url?: string;
  error?: string;
  closed?: boolean;
}
export interface DiscordReport {
  id: string;
  category: string;
  description: string;
  messageUrl: string;
  evidence: string[];
  subjectDiscordId?: string;
  reporterDiscordId: string;
  status: string;
  createdAt: string;
  decisions: { actorId: string; outcome: string; reason: string; at: string }[];
}
export const discordAccessLabels: Record<DiscordAccessReason, string> = {
  disconnected: "Discord Not Connected",
  "account-ineligible": "Account Not Eligible",
  "terms-required": "Terms Acceptance Required",
  "verification-required": "Identity Verification Required",
  "terms-unpublished": "Commercial Terms Await Publication",
  "not-in-server": "Not in the Foundry Server",
  "screening-pending": "Membership Screening Incomplete",
  suspended: "Commercial Access Suspended",
  eligible: "Commercial Access Eligible",
  unavailable: "Discord Temporarily Unavailable",
};
export const discordCategories = {
  "payment-diversion": "Payment Diversion",
  "unsolicited-commercial-message": "Unsolicited Commercial Messages",
  "suspected-solicitation": "Suspected Solicitation",
  other: "Other",
} as const;
