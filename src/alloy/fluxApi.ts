import { request } from "../services/api";

export type FluxQuote = {
  enabled: boolean;
  reason?: string;
  estimateUnits: number;
  maximumUnits: number;
  balanceUnits: number;
  model: string;
  rateVersion: string;
  audience: "private" | "room";
  chargingMode: "paid" | "complimentary";
};
type FluxStatus = {
  message?: import("./api").Message;
  id: string;
  conversationId: string;
  state: string;
  partialText?: string;
  error?: string;
  chargedUnits?: number;
  balanceUnits?: number;
  responseMessageId?: string;
  chargingMode: "paid" | "complimentary";
  accountingState: "pending" | "settled" | "waived" | "platform";
  billingNotice?: string;
};
export const fluxApi = {
  quote: (conversationId: string, body: string, signal: AbortSignal, workContext?: { workId: string; versionId: string }) =>
    request<FluxQuote>(
      "/alloy/flux/quote",
      "POST",
      { conversationId, body, ...(workContext ? { workContext } : {}) },
      { signal },
    ),
  submit: (input: {
    conversationId: string;
    body: string;
    clientId: string;
    maxChargeUnits: number;
    threadId?: string;
    workContext?: { workId: string; versionId: string };
  }) => request<FluxStatus>("/alloy/flux/requests", "POST", input),
  requests: (conversationId: string, signal: AbortSignal) =>
    request<{ requests: FluxStatus[] }>(
      `/alloy/flux/requests?conversationId=${encodeURIComponent(conversationId)}`,
      "GET",
      undefined,
      { signal },
    ),
  cancel: (id: string) =>
    request<FluxStatus>(
      `/alloy/flux/requests/${encodeURIComponent(id)}`,
      "DELETE",
    ),
};
export const fluxCredits = (units: number) =>
  (units / 10000).toLocaleString(undefined, { maximumFractionDigits: 4 });
