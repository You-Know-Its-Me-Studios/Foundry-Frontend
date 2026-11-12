import { applicationUrl } from "./application";
import { request, API_BASE } from "./api";
import type { AgreementAccountStatus, AgreementPolicy } from "../domain/signing";

export const agreementClient = {
  account: () => request<AgreementAccountStatus>("/agreements/account"),
  consent: (
    policy: AgreementPolicy,
    signing: {
      attemptId: string;
      consentText: string;
      authorization?: string;
    }
  ) =>
    request<AgreementAccountStatus>("/agreements/sign", "POST", {
      policyId: policy.id,
      version: policy.version,
      digest: policy.digest,
      accepted: true,
      ...signing
    }),
  agreementDownloadUrl: (digest: string) =>
    applicationUrl(`${API_BASE}/agreements/document/download?digest=${encodeURIComponent(digest)}`),
  signedDownloadUrl: (id: string) =>
    applicationUrl(`${API_BASE}/agreements/signatures/${encodeURIComponent(id)}/download`)
};
