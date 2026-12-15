import type { ClientPreviewOverrides } from "../services/api";
import type { ServerPreviewOverrides } from "./previewStore";

export interface PersonaPreset {
  id: string;
  label: string;
  summary: string;
  server: ServerPreviewOverrides;
  client: ClientPreviewOverrides;
}

export const PERSONA_PRESETS: readonly PersonaPreset[] = [
  {
    id: "real",
    label: "Real Account (Reset)",
    summary: "Clears every client and server override",
    server: {},
    client: {}
  },
  {
    id: "cold-visitor",
    label: "Cold Visitor",
    summary: "Signed out, Desktop, Guest 15m meter",
    server: {
      authState: "signed_out",
      screenMode: "desktop",
      glintMeter: "guest_15m"
    },
    client: {
      screenMode: "desktop"
    }
  },
  {
    id: "unverified-signup",
    label: "Unverified New Signup",
    summary: "Free, unverified email, 15m meter",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "unverified_email",
      glintMeter: "unverified_15m"
    },
    client: {}
  },
  {
    id: "day1-free",
    label: "Day-1 Free Member",
    summary: "Free, empty workspace, no Didit/Stripe, Probation tester",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      workspaceAreasMode: "empty",
      identityStatus: "not-started",
      payoutStatus: "not-started",
      testingRank: "probation",
      glintMeter: "free_5h"
    },
    client: {}
  },
  {
    id: "creator-suite-no-payouts",
    label: "Creator Suite (Needs Payouts)",
    summary: "Free + Creator Suite, no Didit, no Stripe, unsigned seller agreement",
    server: {
      fullAccess: false,
      tier: "free",
      activeSuites: ["suite-creator"],
      subscriptionStatus: "none",
      authState: "verified_email",
      identityStatus: "not-started",
      payoutStatus: "not-started",
      sellerAgreementSigned: false
    },
    client: {}
  },
  {
    id: "complete-seller-ready",
    label: "Foundry Complete (Ready)",
    summary: "Foundry Complete, Didit verified, Stripe ready, Proofline earned",
    server: {
      fullAccess: false,
      tier: "complete",
      subscriptionStatus: "active",
      authState: "verified_email",
      identityStatus: "verified",
      payoutStatus: "ready",
      payoutSetupState: "ready",
      sellerAgreementSigned: true,
      prooflineEarned: true,
      workspaceAreasMode: "active_creator"
    },
    client: {}
  },
  {
    id: "probation-tester",
    label: "Probation Tester",
    summary: "Free, Probation rank, paid tests locked",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      testingRank: "probation",
      paidTestingBanned: false
    },
    client: {}
  },
  {
    id: "top-tier-tester",
    label: "Verified Paid Tester",
    summary: "Free, Verified rank, paid testing on, Stripe ready",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      testingRank: "verified",
      testingPaidEnabled: true,
      payoutStatus: "ready",
      payoutSetupState: "ready",
      identityStatus: "verified"
    },
    client: {}
  },
  {
    id: "mobile-player-exhausted",
    label: "Mobile Player (0m Exhausted)",
    summary: "Free, mobile screen, coarse touch, 0m meter",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      screenMode: "mobile",
      glintMeter: "free_exhausted"
    },
    client: {
      screenMode: "mobile",
      touchEmulation: "coarse"
    }
  }
];

export type RestrictionKey =
  | "publishing"
  | "commenting"
  | "messaging"
  | "collaboration"
  | "purchasing";

export const RESTRICTION_KEYS: readonly { key: RestrictionKey; label: string }[] = [
  { key: "publishing", label: "Publishing" },
  { key: "commenting", label: "Commenting" },
  { key: "messaging", label: "Messaging" },
  { key: "collaboration", label: "Collaboration" },
  { key: "purchasing", label: "Purchasing" }
];

export interface DebugFeatureItem {
  id: string;
  minimum: "free" | "complete";
  title: string;
}

export const MEMBERSHIP_FEATURES: readonly DebugFeatureItem[] = [
  { id: "participation", minimum: "free", title: "Core Foundry participation" },
  { id: "business-card-studio", minimum: "free", title: "Business Card Studio" },
  { id: "saved-searches", minimum: "free", title: "Saved searches" },
  { id: "amity", minimum: "free", title: "Amity AI" },
  { id: "alloy", minimum: "free", title: "Alloy workspace access" },
  { id: "verified-trust-badge", minimum: "free", title: "Verified Proofline" },
  { id: "link-in-bio-hub", minimum: "free", title: "Link-in-Bio Hub" },
  { id: "project-presskit", minimum: "free", title: "Live project presskit" },
  { id: "private-playtests", minimum: "free", title: "Private Playtest Vaults & Tester Suite" },
  { id: "game-jam-host-unlimited", minimum: "free", title: "Glint Game Jam hosting" },
  { id: "basic-analytics", minimum: "free", title: "Inline basic stats" },
  { id: "glint-pass-included", minimum: "complete", title: "Player Pass included" },
  { id: "portfolio-publishing", minimum: "complete", title: "Dedicated portfolio publishing (Creator Suite)" },
  { id: "white-label-portfolio", minimum: "complete", title: "White-label portfolio & Hire Me (Creator Suite)" },
  { id: "nda-portfolio-vault", minimum: "complete", title: "NDA portfolio vaults (Creator Suite)" },
  { id: "link-hub-analytics", minimum: "complete", title: "Link-in-Bio click analytics (Creator Suite)" },
  { id: "matching-alerts", minimum: "complete", title: "Matching alerts (Creator Suite)" },
  { id: "storefront-promotions", minimum: "complete", title: "Storefront promotions & bundles (Creator Suite)" },
  { id: "license-key-api", minimum: "complete", title: "License Key API & release channels (Creator Suite)" },
  { id: "interactive-previews", minimum: "complete", title: "Try-in-Browser asset previews (Creator Suite)" },
  { id: "outbound-webhooks", minimum: "complete", title: "Signed outbound webhooks (Creator Suite)" },
  { id: "advanced-reporting", minimum: "complete", title: "366-day reports & CSV exports (Creator / Live Suite)" },
  { id: "glint-telemetry", minimum: "complete", title: "Glint game telemetry & crash logs (Creator Suite)" },
  { id: "scheduled-posts", minimum: "complete", title: "Scheduled Pulse posts (Live Suite)" },
  { id: "amity-studio-memory", minimum: "complete", title: "Amity Studio Memory (Alloy Suite)" },
  { id: "mcp-power-tools", minimum: "complete", title: "MCP power tools (Alloy Suite)" },
  { id: "team-radar", minimum: "complete", title: "Team chemistry & timezone radar (Alloy Suite)" },
  { id: "project-clearance", minimum: "complete", title: "License clearance & Studio Credit Rolls (Alloy Suite)" },
  { id: "client-review-portals", minimum: "complete", title: "Client & publisher review portals (Alloy Suite)" }
];
