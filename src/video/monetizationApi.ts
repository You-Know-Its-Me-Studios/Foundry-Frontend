import { request } from "../services/api";

export type CreatorTipTargetKind = "channel" | "video" | "stream";
export type CreatorChannelMembershipStatus =
  | "pending"
  | "active"
  | "past_due"
  | "cancelled"
  | "expired";

export interface PublicSupportSummary {
  paymentsConfigured: boolean;
  tippingEnabled: boolean;
  creatorPayoutReady: boolean;
  tipLimits: {
    minCents: number;
    maxCents: number;
    maxMessageLength: number;
  };
  membershipPlan: {
    enabled: boolean;
    title: string;
    description: string;
    priceCents: number;
    perks: string[];
    activeMemberCount: number;
  } | null;
  viewerMembership: {
    id: string;
    status: CreatorChannelMembershipStatus;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    planTitle: string;
    priceCents: number;
  } | null;
  recentTips: Array<{
    id: string;
    tipperHandle: string;
    tipperName: string;
    amountCents: number;
    message: string;
    targetKind: CreatorTipTargetKind;
    targetLabel: string;
    paidAt: string;
    isMember: boolean;
  }>;
  tipCount: number;
  tipTotalCents: number;
}

export interface CreatorPayoutReadiness {
  ready: boolean;
  connected: boolean;
  stripeAccountId: string | null;
  status: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  transfersEnabled: boolean;
  country: string;
  commissionBps: number;
  feePercent: number;
  creatorSharePercent: number;
  tierName: string;
  paymentsConfigured: boolean;
  reason?: string;
}

export interface StudioMembershipPlan {
  id: string;
  ownerId: string;
  enabled: boolean;
  title: string;
  description: string;
  priceCents: number;
  perks: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StudioMonetizationResponse {
  payout: CreatorPayoutReadiness;
  membershipPlan: StudioMembershipPlan;
  summary: {
    tipsCount: number;
    tipsGrossCents: number;
    tipsNetBeforeStripeCents: number;
    sprintPledgesCount: number;
    sprintGrossCents: number;
    sprintNetBeforeStripeCents: number;
    activeMemberCount: number;
    estimatedMrrCents: number;
  };
  recentTips: Array<{
    id: string;
    tipperHandle: string;
    tipperName: string;
    amountCents: number;
    applicationFeeCents: number;
    message: string;
    targetKind: CreatorTipTargetKind;
    targetLabel: string;
    paidAt: string;
  }>;
  recentSprintPledges: Array<{
    id: string;
    sprintSlug: string;
    sprintTitle: string;
    backerHandle: string;
    backerName: string;
    amountCents: number;
    applicationFeeCents: number;
    paidAt: string;
  }>;
  members: Array<{
    id: string;
    subscriberHandle: string;
    subscriberName: string;
    planTitle: string;
    priceCents: number;
    status: CreatorChannelMembershipStatus;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    activatedAt: string;
  }>;
}

export function formatSupportDollars(cents: number): string {
  const value = (cents / 100).toFixed(2);
  return value.endsWith(".00") ? `$${value.slice(0, -3)}` : `$${value}`;
}

export function getStudioMonetization() {
  return request<StudioMonetizationResponse>("/creator-monetization/studio");
}

export function updateStudioMembershipPlan(payload: {
  enabled: boolean;
  title: string;
  description: string;
  priceCents: number;
  perks: string[];
}) {
  return request<{ plan: StudioMembershipPlan }>(
    "/creator-monetization/studio/membership-plan",
    "PUT",
    payload,
  );
}

export function startCreatorPayoutOnboarding(returnPath?: string) {
  return request<{ url: string; accountId: string; status: string }>(
    "/creator-monetization/payouts/onboard",
    "POST",
    returnPath ? { returnPath } : {},
  );
}

export function createTipCheckout(payload: {
  targetKind: CreatorTipTargetKind;
  targetId: string;
  amountCents: number;
  message?: string;
}) {
  return request<{
    tipId: string;
    sessionId: string;
    checkoutUrl: string;
    amountCents: number;
  }>("/creator-monetization/tips/checkout", "POST", payload);
}

export function createChannelMembershipCheckout(handle: string) {
  return request<{
    membershipId: string;
    sessionId: string;
    checkoutUrl: string;
    priceCents: number;
  }>(`/creator-monetization/channels/${encodeURIComponent(handle)}/memberships/checkout`, "POST", {});
}

export function cancelChannelMembership(membershipId: string) {
  return request<{
    membership: {
      id: string;
      status: CreatorChannelMembershipStatus;
      cancelAtPeriodEnd: boolean;
      currentPeriodEnd: string | null;
    };
  }>(`/creator-monetization/memberships/${encodeURIComponent(membershipId)}/cancel`, "POST", {});
}

export function confirmMonetizationCheckout(sessionId: string) {
  return request<{
    kind: "tip" | "sprint_pledge" | "channel_membership";
    status: "pending" | "paid" | "active";
    recordId: string;
    amountCents: number;
    alreadyConfirmed: boolean;
  }>("/creator-monetization/checkout/confirm", "POST", { sessionId });
}
