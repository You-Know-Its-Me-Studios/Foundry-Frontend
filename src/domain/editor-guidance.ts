import type { CommunityKind } from "./expansion";
export const editorGuidance: Partial<Record<CommunityKind, { body: string; action: string }>> = {
  resources: {
    body: "Publish a starter kit, template, guide, example, or reference. Visibility sets who can find it, and access sets who can open the full content and files.",
    action: "Publish Resource"
  },
  submissions: {
    body: "Submit your work for this challenge. It uses the visibility you choose and won't be added to your profile automatically.",
    action: "Submit Work"
  },
  sessions: {
    body: "Describe the session, who it's for, and how to join. Once published, people can register. Put private meeting links in the member-only fields.",
    action: "Publish Session"
  },
  contributions: {
    body: "Add what you contributed to this project and link supporting work. Collaborators confirm it separately, and unconfirmed entries are labeled as self-reported.",
    action: "Record Contribution"
  },
  references: {
    body: "Share what it was like working with this project owner. Your reference uses the visibility below and can be updated or reported later.",
    action: "Share Reference"
  },
  rolePlans: {
    body: "Outline a role around a milestone, first deliverable, and schedule. Saving a plan helps you prepare to recruit without publishing an open role.",
    action: "Save Recruitment Plan"
  },
  wrapUps: {
    body: "Summarize how the project turned out, who contributed, and what's left. You control what's public, and private details aren't shared in Learning.",
    action: "Publish Wrap-Up"
  },
  portfolios: {
    body: "Pick work samples from your profile to build a standalone portfolio page. You can preview a draft before publishing with Solo and above.",
    action: "Publish Portfolio"
  },
  campaigns: {
    body: "Request a sponsored placement for one of your listings. Saving a draft won't charge you. Approval and payment happen separately.",
    action: "Submit Campaign"
  },
  sponsorships: {
    body: "Submit the agreed sponsor deliverables for a session. Foundry reviews the proposal before billing or running it.",
    action: "Send Proposal"
  },
  engagements: {
    body: "Send a paid work proposal with deliverables and a fee. Nothing is funded until payment goes through.",
    action: "Send Work Proposal"
  },
  alerts: {
    body: "Save an alert for these search filters. We'll notify you based on your notification preferences.",
    action: "Activate Alert"
  }
};
export const resourceHints: Record<string, string> = {
  contents:
    "List what's included, one item per line (up to 100 items, 200 characters per line). People see this preview before opening or buying it.",
  tools: "List tools used, one item per line (up to 100 items, 200 characters per line).",
  objectives:
    "List learning objectives, one item per line (up to 100 items, 200 characters per line).",
  sources: "Enter full HTTP or HTTPS links, one per line (up to 30 links).",
  plusIncluded:
    "Adding this to Plus requires a funded creator agreement.",
  access:
    "Free is open to eligible readers, Paid requires a purchase, and Plus requires approval for Plus membership.",
  confirmationReference:
    "Enter the sponsor's confirmation or agreement reference. Don't include payment details or private contract text.",
  selectedWorkIds: "Choose the work samples to include in this portfolio."
};
