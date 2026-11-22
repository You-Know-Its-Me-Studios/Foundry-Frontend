export type AccountDeletionBlocker = {
  kind: "hub" | "project" | "money";
  id: string;
  title: string;
  /** The Foundry page where it can be settled. A Hub is settled in Alloy. */
  href?: string;
};

export type AccountDeletionStatus = {
  scheduled: {
    deleteAt: string;
    timeZone: string;
    lastDay: string;
    requestedAt: string;
    membershipEndsAt: string | null;
    canKeepMembership: boolean;
  } | null;
  lastBlocked: { blockers: AccountDeletionBlocker[] } | null;
  blockers: AccountDeletionBlocker[];
  membership: { paidThrough: string; renews: boolean } | null;
};
