export interface AgreementPolicy {
  id: string;
  version: string;
  publicVersion?: string;
  title: string;
  url: string;
  digest: string;
  status: "published";
  effectiveAt: string;
}
export interface AgreementAccountStatus {
  policy?: AgreementPolicy;
  signing: SigningStatus;
}
export interface SignedAgreementSummary {
  id: string;
  signedAt: string;
  publicVersion?: string;
  downloadUrl: string;
}
export interface AgreementStatus {
  state:
    | "unsigned"
    | "signed-current"
    | "signed-valid"
    | "signed-older"
    | "unavailable";
  unavailableReason?: "document" | "receipt";
  signed?: SignedAgreementSummary;
}
export interface SigningStatus {
  agreement: AgreementStatus;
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
  history: SignedAgreementSummary[];
}
