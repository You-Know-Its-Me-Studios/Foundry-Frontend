import { request } from "../services/api";

export type CreatorTipTargetKind = "channel" | "video" | "stream";
export type CreatorChannelMembershipStatus =
  | "pending"
  | "active"
  | "past_due"
  | "cancelled"
  | "expired";
export type SpotlightPlacement = "project-discovery" | "marketplace" | "watch" | "learning";
export type SpotlightBoostTierId = "3d" | "7d" | "14d";
export type SpotlightTargetKind = "project" | "product" | "glint" | "video";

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
    giftedByHandle?: string | null;
  } | null;
  giftSupported?: boolean;
  giftQuantities?: readonly number[];
  recentGifts?: Array<{
    id: string;
    gifterHandle: string;
    gifterName: string;
    quantity: number;
    totalCents: number;
    recipientHandles: string[];
    paidAt: string;
  }>;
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
    giftsCount?: number;
    giftsGrossCents?: number;
    giftsNetBeforeStripeCents?: number;
    liveInteractionsCount?: number;
    liveInteractionsGrossCents?: number;
    liveInteractionsNetBeforeStripeCents?: number;
    ticketsCount?: number;
    ticketsGrossCents?: number;
    ticketsNetBeforeStripeCents?: number;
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
  recentGifts?: Array<{
    id: string;
    gifterHandle: string;
    gifterName: string;
    quantity: number;
    totalCents: number;
    applicationFeeCents: number;
    recipientHandles: string[];
    paidAt: string;
  }>;
  recentTickets?: Array<{
    id: string;
    videoId: string;
    videoTitle: string;
    buyerHandle: string;
    buyerName: string;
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
    giftedByHandle?: string | null;
    activatedAt: string;
  }>;
}

export interface SpotlightBoostItem {
  id: string;
  targetKind: SpotlightTargetKind;
  targetId: string;
  targetUrl: string;
  title: string;
  summary: string;
  placement: SpotlightPlacement;
  tierId: SpotlightBoostTierId;
  durationDays: number;
  amountCents: number;
  status: "pending" | "active" | "ended" | "expired" | "refunded";
  impressions: number;
  clicks: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface BoostableItem {
  targetKind: SpotlightTargetKind;
  targetId: string;
  title: string;
  summary: string;
  defaultPlacement: SpotlightPlacement;
}

export interface MySpotlightsResponse {
  paymentsConfigured: boolean;
  tiers: Record<
    SpotlightBoostTierId,
    { id: SpotlightBoostTierId; label: string; durationDays: number; amountCents: number }
  >;
  boosts: SpotlightBoostItem[];
  boostable: BoostableItem[];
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

export function createChannelGiftCheckout(
  handle: string,
  payload: {
    quantity: 1 | 5 | 10;
    recipientHandle?: string;
    streamSlug?: string;
    showdownSlug?: string;
  },
) {
  return request<{
    batchId: string;
    sessionId: string;
    checkoutUrl: string;
    quantity: number;
    totalCents: number;
  }>(`/creator-monetization/channels/${encodeURIComponent(handle)}/gifts/checkout`, "POST", payload);
}

export function createPitchBoostCheckout(
  streamSlug: string,
  payload: { pitchId?: string; body?: string; amountCents: number },
) {
  return request<{
    boostId: string;
    sessionId: string;
    checkoutUrl: string;
    amountCents: number;
  }>(`/creator-monetization/streams/${encodeURIComponent(streamSlug)}/pitches/boost-checkout`, "POST", payload);
}

export function createShowdownInteractionCheckout(
  showdownSlug: string,
  payload:
    | { mode: "twist_pitch"; body: string; amountCents: number }
    | { mode: "station_back"; slot: 1 | 2 | 3 | 4; body?: string; amountCents: number },
) {
  return request<{
    interactionId: string;
    sessionId: string;
    checkoutUrl: string;
    amountCents: number;
  }>(`/creator-monetization/showdowns/${encodeURIComponent(showdownSlug)}/interactions/checkout`, "POST", payload);
}

export function createVideoTicketCheckout(videoId: string) {
  return request<{
    ticketId: string;
    sessionId: string;
    checkoutUrl: string;
    amountCents: number;
  }>(`/creator-monetization/videos/${encodeURIComponent(videoId)}/ticket/checkout`, "POST", {});
}

export function getMySpotlightBoosts() {
  return request<MySpotlightsResponse>("/creator-monetization/spotlights/mine");
}

export function createSpotlightBoostCheckout(payload: {
  targetKind: SpotlightTargetKind;
  targetId: string;
  placement: SpotlightPlacement;
  tierId: SpotlightBoostTierId;
  summary?: string;
}) {
  return request<{
    boostId: string;
    sessionId: string;
    checkoutUrl: string;
    amountCents: number;
  }>("/creator-monetization/spotlights/checkout", "POST", payload);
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
    kind:
      | "tip"
      | "sprint_pledge"
      | "channel_membership"
      | "channel_gift"
      | "pitch_boost"
      | "showdown_interaction"
      | "video_ticket"
      | "spotlight_boost";
    status: "pending" | "paid" | "active";
    recordId: string;
    amountCents: number;
    alreadyConfirmed: boolean;
  }>("/creator-monetization/checkout/confirm", "POST", { sessionId });
}
