import { request } from "./api";

/** An accepted Iteration as a public profile, portfolio or resume shows it. */
export type ConfirmedContribution = {
  id: string;
  projectName: string;
  contributionTitle: string;
  version: number;
  role: string;
  aiDisclosure: string;
  acceptedAt: string;
  contentDigest: string;
  digest: string;
  promotedAt?: string;
};
export type ReceiptVerification = ConfirmedContribution & {
  withdrawn: boolean;
  verified: boolean;
  contributor: { id: string; name: string; handle: string; slug?: string };
  acceptedByName?: string;
  publicProjectId?: string;
};
/** The full receipt, for the contributor and the project owner. */
export type ContributionReceipt = ConfirmedContribution & {
  artifactId: string;
  versionId: string;
  conversationId: string;
  projectId: string;
  contributorId: string;
  acceptedBy: string;
  portfolioUse: string;
  publicSharing: boolean;
  revokedAt?: string;
  revokedReason?: string;
  verified: boolean;
};

export const receiptsApi = {
  confirmed: (profileId: string) =>
    request<{ receipts: ConfirmedContribution[] }>(
      `/receipts/people/${encodeURIComponent(profileId)}`
    ),
  verification: (id: string) => request<ReceiptVerification>(`/receipts/${encodeURIComponent(id)}`),
  promote: (id: string, promoted: boolean) =>
    request<ContributionReceipt>(`/receipts/${encodeURIComponent(id)}/promotion`, "POST", {
      promoted
    }),
  withdraw: (id: string, reason: string) =>
    request<{ withdrawn: true }>(`/receipts/${encodeURIComponent(id)}/withdraw`, "POST", {
      reason
    })
};

/** The public page that shows and checks one receipt. */
export const receiptPath = (id: string) => `/receipts/${encodeURIComponent(id)}`;
