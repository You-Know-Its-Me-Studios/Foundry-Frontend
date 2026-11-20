import { request, API_BASE } from "../services/api";
import { applicationUrl } from "../services/application";

export type ApprovalStatus =
  "submitted" | "information-requested" | "provisionally-approved" | "declined";
export type ContentKind = "course" | "resource";
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type ApplicationAnswers = {
  summary: string;
  audience: string;
  plannedContent: string;
  samples: { kind: ContentKind; id: string }[];
};
export type AgreementTerms = {
  term: { startsAt: string; endsAt: string };
  compensation: {
    programVersion: number;
    poolRateBps: number;
    allocation: string;
    formulaVersion: string;
    statementPeriod: string;
    statementHoldDays: number;
  };
  licensing: { exclusive: boolean; ownershipRetained: boolean; independentSalesPermitted: boolean };
  withdrawal: { creatorNoticeDays: number };
  review: { qualityReviewMonths: number; correctionDays: number };
};
export type Partnership = {
  id: string;
  profileId: string;
  approvalStatus: ApprovalStatus;
  agreementStatus: "not-issued" | "issued" | "signed";
  partnershipStatus: "inactive" | "active" | "restricted" | "ended";
  application: ApplicationAnswers;
  applicationRevision: number;
  submittedAt: string;
  feedback?: { kind: "decline" | "information" | "approval"; message: string; at: string };
  restriction?: { reason: string; at: string };
  activatedAt?: string;
  revision: number;
};
export type PartnershipEvent = {
  id: string;
  actor: "creator" | "administrator";
  action: string;
  message?: string;
  at: string;
};
export type CreatorOverview = {
  operational: boolean;
  partnership: Partnership | null;
  identity: { verified: boolean; status: string; required: boolean };
  pendingAgreement: {
    id: string;
    document: { id: string; version: number; title: string; body: string; digest: string };
    terms: AgreementTerms;
    digest: string;
    issuedAt: string;
  } | null;
  activeAgreement: {
    id: string;
    terms: AgreementTerms;
    documentTitle: string;
    documentVersion: number;
    signedAt: string;
  } | null;
  agreements: {
    id: string;
    title: string;
    version: number;
    startsAt: string;
    endsAt: string;
    signedAt?: string;
    signatureId?: string;
  }[];
  events: PartnershipEvent[];
  consent: { signing: string; submission: string };
};
export type QualityReview = {
  id: string;
  submissionId: string;
  reason: string;
  details: string;
  status: string;
  findings?: string;
  correction?: { request: string; dueAt: string };
  response?: { text: string; at: string };
  outcome?: string;
  openedAt: string;
  revision: number;
  overdue?: boolean;
  creator?: Person | null;
  submission?: { id: string; title: string; kind: ContentKind } | null;
};
export type Submission = {
  id: string;
  creatorId: string;
  kind: ContentKind;
  itemId: string;
  title: string;
  status: string;
  note: string;
  feedback?: { message: string; at: string };
  included: boolean;
  includedUntil?: string;
  nextReviewAt?: string;
  withdrawal?: { requestedAt: string; effectiveAt: string };
  withdrawalEffective?: boolean;
  revision: number;
  createdAt: string;
  reviews?: QualityReview[];
  creator?: Person | null;
};
export type EligibleItem = {
  kind: ContentKind;
  id: string;
  title: string;
  submission: string | null;
};
export type Statement = {
  id: string;
  period: string;
  amount: number;
  units: number;
  members: number;
  poolRateBps: number;
  formulaVersion: string;
  status: string;
  payout: string;
  createdAt: string;
};
export type Person = { id: string; name: string; handle: string };
export type AdminApplication = Partnership & { creator: Person | null };
export type AdminApplicationDetail = AdminApplication & {
  samples: { kind: ContentKind; id: string; title: string }[];
  identity: { verified: boolean; status: string };
  agreements: {
    id: string;
    status: string;
    issuedAt: string;
    signedAt?: string;
    signatureId?: string;
    digest: string;
    terms: AgreementTerms;
    document: { id: string; version: number; title: string };
  }[];
  events: PartnershipEvent[];
  submissions: number;
};
export type PartnershipDocument = {
  id: string;
  version: number;
  title: string;
  body: string;
  digest: string;
  createdAt: string;
};
export type Program = {
  id: string;
  version: number;
  poolRateBps: number;
  statementHoldDays: number;
  reason: string;
  createdAt: string;
};
export type RoyaltyRun = {
  id: string;
  kind: "dry-run" | "final";
  period: string;
  complete: boolean;
  missing: { tax: number; processingFee: number };
  heldInvoices: number;
  operational: boolean;
  createdAt: string;
  digest: string;
  outputs: {
    allocated: number;
    qualifyingRevenue: number;
    creators?: {
      creatorId: string;
      agreementId: string;
      poolRateBps: number;
      units: number;
      members: number;
      amount: number;
    }[];
  };
  inputs?: { engagements: { counted: number; excluded: Record<string, number> } };
};

const q = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && value !== "") params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
};
export const partnershipApi = {
  catalog: () =>
    request<{ courses: number; resources: number; total: number; available: boolean }>(
      "/partnerships/catalog"
    ),
  overview: () => request<CreatorOverview>("/partnerships/me"),
  apply: (answers: ApplicationAnswers, requestId: string) =>
    request<Partnership>("/partnerships/application", "POST", { requestId, answers }),
  sign: (agreementId: string, digest: string, consentText: string) =>
    request<{ id: string; signedAt: string }>(
      `/partnerships/agreements/${encodeURIComponent(agreementId)}/sign`,
      "POST",
      { digest, consentText, accepted: true }
    ),
  signedCopyUrl: (signatureId: string) =>
    applicationUrl(
      `${API_BASE}/partnerships/signatures/${encodeURIComponent(signatureId)}/download`
    ),
  content: (kind: ContentKind, page = 1) =>
    request<Page<EligibleItem>>(`/partnerships/content${q({ kind, page })}`),
  submissions: (page = 1) => request<Page<Submission>>(`/partnerships/submissions${q({ page })}`),
  submit: (
    input: { kind: ContentKind; itemId: string; note: string; consentText: string },
    requestId: string
  ) =>
    request<Submission>("/partnerships/submissions", "POST", {
      requestId,
      ...input,
      accepted: true
    }),
  resubmit: (id: string, note: string, revision: number) =>
    request<Submission>(`/partnerships/submissions/${encodeURIComponent(id)}/resubmit`, "POST", {
      note,
      revision
    }),
  withdraw: (id: string, revision: number) =>
    request<Submission>(`/partnerships/submissions/${encodeURIComponent(id)}/withdraw`, "POST", {
      revision
    }),
  respond: (reviewId: string, response: string, revision: number) =>
    request<QualityReview>(
      `/partnerships/reviews/${encodeURIComponent(reviewId)}/respond`,
      "POST",
      { response, revision }
    ),
  earnings: (page = 1) =>
    request<Page<Statement> & { operational: boolean }>(`/partnerships/earnings${q({ page })}`)
};

export const approvalLabels: Record<ApprovalStatus, string> = {
  submitted: "Awaiting Review",
  "information-requested": "More Information Requested",
  "provisionally-approved": "Provisionally Approved",
  declined: "Declined"
};
export const payoutLabels: Record<string, string> = {
  finalized: "Final, Awaiting Payout Posting",
  "awaiting-payout-setup": "Complete Creator Payments Setup to Receive",
  "awaiting-weekly-payout": "Awaiting Weekly Payout",
  "in-progress": "Payout in Progress",
  "needs-attention": "Payout Needs Attention",
  held: "Held",
  paid: "Paid"
};
export const percent = (bps: number) =>
  `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
