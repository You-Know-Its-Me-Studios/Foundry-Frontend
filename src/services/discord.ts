import { request, API_BASE } from "./api";
import type {
  DiscordAccountStatus,
  DiscordListingKind,
  DiscordPolicy,
  DiscordReport,
  DiscordShareStatus,
} from "../domain/discord";
export const discordClient = {
  account: () => request<DiscordAccountStatus>("/discord/account"),
  connect: () => request<{ url: string }>("/discord/connect", "POST"),
  join: () =>
    request<{ url?: string; queued?: boolean }>("/discord/join", "POST"),
  skip: () => request<DiscordAccountStatus>("/discord/skip", "POST"),
  disconnect: () =>
    request<DiscordAccountStatus>("/discord/disconnect", "POST"),
  sync: () => request<DiscordAccountStatus>("/discord/sync", "POST"),
  consent: (
    p: DiscordPolicy,
    discordUserId?: string,
    signing?: {
      attemptId: string;
      legalName: string;
      consentText: string;
      authorization?: string;
    },
  ) =>
    request<DiscordAccountStatus>("/discord/consent", "POST", {
      policyId: p.id,
      version: p.version,
      digest: p.digest,
      accepted: true,
      discordUserId,
      ...signing,
    }),
  startIdentity: (legalName: string, disclosureVersion: string) =>
    request<{ attemptId: string; url?: string }>(
      "/discord/identity/start",
      "POST",
      { legalName, disclosureVersion, disclosureAccepted: true },
    ),
  checkIdentity: () =>
    request<DiscordAccountStatus>("/discord/identity/check", "POST"),
  agreementDownloadUrl: (digest: string) =>
    `${API_BASE}/discord/agreement/download?digest=${encodeURIComponent(digest)}`,
  signedDownloadUrl: (id: string) =>
    `${API_BASE}/discord/signatures/${encodeURIComponent(id)}/download`,
  share: (kind: DiscordListingKind, id: string) =>
    request<DiscordShareStatus>(`/discord/shares/${kind}/${id}`, "POST"),
  shareStatus: (kind: DiscordListingKind, id: string) =>
    request<DiscordShareStatus>(`/discord/shares/${kind}/${id}`),
  report: (input: {
    category: string;
    description: string;
    messageUrl: string;
    evidence: string[];
  }) => request<{ id: string }>("/discord/reports", "POST", input),
  reports: (page = 1) =>
    request<{ items: DiscordReport[]; total: number }>(
      `/discord/moderation?page=${page}`,
    ),
  case: (id: string) => request<DiscordReport>(`/discord/moderation/${id}`),
  decide: (
    id: string,
    input: { outcome: string; reason: string; subjectDiscordId?: string },
  ) => request(`/discord/moderation/${id}`, "POST", input),
  operations: () =>
    request<{ operations: any[]; pending: number }>("/discord/operations"),
  reconcile: () => request<{ queued: number }>("/discord/reconcile", "POST"),
  demoComplete: (state: string, denied = false) =>
    request<{ outcome: string }>("/discord/demo/link", "POST", {
      state,
      denied,
    }),
  demoScenario: (action: string) =>
    request<DiscordAccountStatus>("/discord/demo/scenario", "POST", { action }),
  demoPost: (ref: string) => request<any>(`/discord/demo/post/${ref}`),
};
