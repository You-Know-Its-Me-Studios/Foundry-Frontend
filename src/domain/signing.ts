export interface SigningStatus {
  authorization?: string;
  available: boolean;
  reason?: string;
  verification:
    | "not-started"
    | "pending"
    | "approved"
    | "declined"
    | "in-review"
    | "expired"
    | "abandoned"
    | "name-mismatch"
    | "failed";
  providerStatus?: string;
  attemptId?: string;
  typedName?: string;
  verifiedName?: string;
  matches: boolean;
  checkedAt?: string;
  canSign: boolean;
  consentText: string;
  disclosure: {
    version: string;
    text: string;
    privacyUrl: string;
    providerPrivacyUrl: string;
  };
  signed?: {
    id: string;
    signedAt: string;
    publicVersion?: string;
    downloadUrl: string;
  };
  history: {
    id: string;
    signedAt: string;
    publicVersion?: string;
    downloadUrl: string;
  }[];
  legacyAcceptance: boolean;
}
export const verificationLabels: Record<SigningStatus["verification"], string> =
  {
    "not-started": "Not Verified",
    pending: "Verification Pending",
    approved: "Identity Verified",
    declined: "Verification Declined",
    "in-review": "Verification Under Review",
    expired: "Verification Expired",
    abandoned: "Verification Unfinished",
    "name-mismatch": "Name Needs Correction",
    failed: "Verification Unavailable",
  };
