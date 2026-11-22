import type { CollaborationTerms, Compensation, Opportunity } from "../domain/models";
import { request } from "./api";

/** The optional Scoped Trial an owner attaches to a role. */
export type RoleTrial = {
  deliverable: string;
  hours: number;
  compensation: Compensation;
  windowDays: number;
  rights: string;
};
export type TrialStatus =
  "offered" | "active" | "result accepted" | "declined" | "ended" | "withdrawn" | "expired";
export type TrialContribution = {
  artifactId: string;
  versionId: string;
  version: number;
  title: string;
  kind: string;
};
export type ScopedTrial = {
  id: string;
  projectId: string;
  roleId: string;
  ownerId: string;
  contributorId: string;
  applicationId?: string;
  invitationId?: string;
  conversationId: string;
  status: TrialStatus;
  terms: RoleTrial;
  roleTitle: string;
  offeredAt: string;
  respondBy: string;
  acceptedAt?: string;
  endsAt?: string;
  closedAt?: string;
  result?: { acceptedAt: string; contributions: TrialContribution[] };
  offerId?: string;
  viewer: "owner" | "contributor";
  project: { id: string; name: string };
  counterpart: { id: string; name: string };
  shared?: TrialContribution[];
  upgrade?: {
    offerId: string;
    status: string;
    revision: number;
    expiresAt: string;
    joined: boolean;
    compensation: Compensation;
    terms: CollaborationTerms;
    opportunities: Opportunity[];
  };
};
type Source = { applicationId: string } | { invitationId: string };

const path = (id: string, action = "") => `/trials/${encodeURIComponent(id)}${action}`;
export const trialsApi = {
  list: (source: Source) =>
    request<{ items: ScopedTrial[] }>(`/trials?${new URLSearchParams(source)}`),
  offer: (source: Source) => request<ScopedTrial>("/trials", "POST", source),
  respond: (id: string, accept: boolean) =>
    request<ScopedTrial>(path(id, "/respond"), "POST", { accept }),
  end: (id: string) => request<ScopedTrial>(path(id, "/end"), "POST"),
  withdraw: (id: string) => request<ScopedTrial>(path(id, "/withdraw"), "POST"),
  acceptResult: (id: string) => request<ScopedTrial>(path(id, "/result"), "POST"),
  upgrade: (id: string) => request<ScopedTrial>(path(id, "/upgrade"), "POST"),
  acceptOffer: (id: string, revision: number) =>
    request<ScopedTrial>(path(id, "/offer/accept"), "POST", { revision })
};

export const DEFAULT_TRIAL_RIGHTS =
  "The contributor keeps all rights to the trial work unless the owner accepts the result. If the result is accepted, this role's contribution ownership terms apply to the accepted work.";

export const isFixedTrialPay = (c: Pick<Compensation, "kinds">) =>
  c.kinds.length === 1 && c.kinds[0] === "cash";

/** "USD 150 fixed" or "Portfolio credit: …", as the trial states it. */
export function trialPayLabel(c: Compensation) {
  return isFixedTrialPay(c)
    ? `${c.currency} ${c.cashMin?.toLocaleString()} fixed`
    : `Portfolio credit${c.unpaidCredit ? `: ${c.unpaidCredit}` : ""}`;
}
