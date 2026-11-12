export type IdentityStatus =
  | "not-started"
  | "pending"
  | "verified"
  | "declined"
  | "in-review"
  | "expired"
  | "revoked";
export interface AccountIdentity {
  identityVerified?: boolean;
  identityStatus?: IdentityStatus;
  identityRevision?: number;
  identityUpdatedAt?: string;
  identityPending?: boolean;
  identityError?: string;
}
export const identityLabels: Record<IdentityStatus, string> = {
  "not-started": "Not Verified",
  pending: "Verification Pending",
  verified: "Identity Verified",
  declined: "Verification Declined",
  "in-review": "Identity Under Review",
  expired: "Verification Expired",
  revoked: "Verification Revoked",
};
export function newestIdentity<T extends AccountIdentity>(
  current: T | null | undefined,
  next: T,
): T {
  if (!current || (current.identityRevision || 0) <= (next.identityRevision || 0))
    return next;
  return {
    ...next,
    identityVerified: current.identityVerified,
    identityStatus: current.identityStatus,
    identityRevision: current.identityRevision,
    identityUpdatedAt: current.identityUpdatedAt,
    identityPending: current.identityPending,
  };
}
