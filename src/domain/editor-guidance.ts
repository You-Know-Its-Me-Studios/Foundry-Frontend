import type { CommunityKind } from "./expansion";
export const editorGuidance: Partial<
  Record<CommunityKind, { body: string; action: string }>
> = {
  resources: {
    body: "Publish a guide, reusable template, practice brief or breakdown. Visibility controls who can find it; access controls who can read the full contents and files.",
    action: "Publish Resource",
  },
  reviews: {
    body: "Ask other members a focused question about your work. Share the evidence they need; you can resolve the request after receiving feedback.",
    action: "Request Feedback",
  },
  submissions: {
    body: "Submit your response to the selected practice brief. The work follows your visibility choice; publishing it here does not automatically add it to your profile.",
    action: "Submit Work",
  },
  crews: {
    body: "Create a reusable team identity with a shared description and member permissions. Invitations are sent separately after you create the crew.",
    action: "Create Crew",
  },
  sessions: {
    body: "Describe the session or challenge, who it is for and how to take part. Publishing makes it available for registration; keep private meeting details in the member fields.",
    action: "Publish Session",
  },
  contributions: {
    body: "Record the work you contributed to this project and link its evidence. Collaborator confirmation is requested separately; self-reported work stays clearly labeled.",
    action: "Record Contribution",
  },
  references: {
    body: "Describe your experience collaborating with this project owner. Your reference follows the visibility selected below and can be reported or corrected.",
    action: "Share Reference",
  },
  rolePlans: {
    body: "Prepare a specific opening around a milestone, first deliverable and working setup. This plan supports recruitment; it does not create an open role automatically.",
    action: "Save Recruitment Plan",
  },
  wrapUps: {
    body: "Record the project outcome, contributions and remaining work. Choose what is public; publishing does not automatically reuse private content in Learning.",
    action: "Publish Wrap-Up",
  },
  portfolios: {
    body: "Curate work samples from your profile into a separate public presentation. You can preview a draft before publishing with Plus.",
    action: "Publish Portfolio",
  },
  campaigns: {
    body: "Request a labeled promotional placement for a listing you manage. Saving does not buy exposure; approval and payment are separate steps.",
    action: "Submit Campaign",
  },
  sponsorships: {
    body: "Propose confirmed sponsor deliverables for a session or challenge. Foundry reviews the proposal before any invoice or fulfillment.",
    action: "Send Proposal",
  },
  support: {
    body: "Describe what voluntary funding would support and what, if anything, supporters receive. Publishing a purpose does not enable payments or promise completion.",
    action: "Publish Funding Purpose",
  },
  engagements: {
    body: "Propose cash-paid work for the selected recipient. Review deliverables and the fee together; the engagement is not funded until payment succeeds.",
    action: "Send Work Proposal",
  },
  alerts: {
    body: "Save a private matching alert for your discovery filters. Alerts use your notification preferences.",
    action: "Activate Alert",
  },
};
export const resourceHints: Record<string, string> = {
  contents:
    "List what readers receive, one item per line. This is the preview shown before access.",
  sections:
    "Write the resource itself as titled sections. Paid sections are visible only with access.",
  plusIncluded:
    "Plus inclusion requires a funded creator agreement or Foundry administration approval.",
  access:
    "Free opens the content to eligible readers. Paid requires a purchase. Plus requires approved membership inclusion.",
  confirmationReference:
    "Use the sponsor's confirmation or agreement reference. Do not enter payment credentials or private contract text.",
  selectedWorkIds:
    "Choose the work samples to include in this separate portfolio.",
};
