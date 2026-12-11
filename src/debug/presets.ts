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
    summary: "Free, empty workspace, no Didit/Stripe, unproven tester",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      workspaceAreasMode: "empty",
      identityStatus: "not-started",
      payoutStatus: "not-started",
      testingRank: "unproven",
      glintMeter: "free_5h"
    },
    client: {}
  },
  {
    id: "pro-creator-no-payouts",
    label: "Pro Creator (Needs Payouts)",
    summary: "Pro, no Didit, no Stripe, unsigned seller agreement",
    server: {
      fullAccess: false,
      tier: "pro",
      subscriptionStatus: "active",
      authState: "verified_email",
      identityStatus: "not-started",
      payoutStatus: "not-started",
      sellerAgreementSigned: false
    },
    client: {}
  },
  {
    id: "studio-seller-ready",
    label: "Studio Seller (Ready)",
    summary: "Studio, Didit verified, Stripe ready, Proofline earned",
    server: {
      fullAccess: false,
      tier: "studio",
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
    summary: "Free, Unreliable rank, paid tests locked",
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
    label: "Top-Tier Paid Tester",
    summary: "Free, Top-Tier rank, paid testing on, Stripe ready",
    server: {
      fullAccess: false,
      tier: "free",
      authState: "verified_email",
      testingRank: "top_tier",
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
  minimum: "free" | "pro" | "studio";
  title: string;
}

export const MEMBERSHIP_FEATURES: readonly DebugFeatureItem[] = [
  { id: "participation", minimum: "free", title: "Core Foundry participation" },
  { id: "business-card-studio", minimum: "free", title: "Business Card Studio" },
  { id: "saved-searches", minimum: "free", title: "Saved searches" },
  { id: "amity", minimum: "free", title: "Amity AI" },
  { id: "alloy", minimum: "free", title: "Alloy workspace access" },
  { id: "verified-trust-badge", minimum: "free", title: "Verified Proofline (Didit ID check)" },
  { id: "link-in-bio-hub", minimum: "free", title: "Link-in-Bio Hub" },
  { id: "project-presskit", minimum: "free", title: "Live project presskit" },
  { id: "private-playtests", minimum: "free", title: "Private Playtest Vaults & Tester Suite" },
  { id: "game-jam-host-unlimited", minimum: "free", title: "Glint Game Jam hosting" },
  { id: "basic-analytics", minimum: "free", title: "Inline basic stats" },
  { id: "glint-pass-included", minimum: "pro", title: "Glint Pass included" },
  { id: "portfolio-publishing", minimum: "pro", title: "Dedicated portfolio publishing" },
  { id: "white-label-portfolio", minimum: "pro", title: "White-label portfolio & Hire Me" },
  { id: "nda-portfolio-vault", minimum: "pro", title: "NDA portfolio vaults" },
  { id: "link-hub-analytics", minimum: "pro", title: "Link-in-Bio click analytics" },
  { id: "matching-alerts", minimum: "pro", title: "Matching alerts" },
  { id: "storefront-promotions", minimum: "pro", title: "Storefront promotions & bundles" },
  { id: "license-key-api", minimum: "pro", title: "License Key API & release channels" },
  { id: "interactive-previews", minimum: "pro", title: "Try-in-Browser asset previews" },
  { id: "outbound-webhooks", minimum: "pro", title: "Signed outbound webhooks" },
  { id: "advanced-reporting", minimum: "pro", title: "366-day reports & CSV exports" },
  { id: "glint-telemetry", minimum: "pro", title: "Glint game telemetry & crash logs" },
  { id: "scheduled-posts", minimum: "pro", title: "Scheduled Pulse posts" },
  { id: "amity-studio-memory", minimum: "pro", title: "Amity Studio Memory" },
  { id: "mcp-power-tools", minimum: "pro", title: "MCP power tools" },
  { id: "team-radar", minimum: "studio", title: "Team chemistry & timezone radar" },
  { id: "project-clearance", minimum: "studio", title: "License clearance & Studio Credit Rolls" },
  { id: "client-review-portals", minimum: "studio", title: "Client & publisher review portals" }
];
