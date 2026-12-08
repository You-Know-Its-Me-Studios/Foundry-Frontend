import { useSyncExternalStore } from "react";
import type { AmityChange, Conversation, Message } from "../alloy/api";
import type { Application } from "../services/application";
import { request } from "../services/api";

export type AmityWidgetSurface = "foundry" | "alloy" | "glint" | "glint-studio";
export const amityWidgetApplication = (surface: AmityWidgetSurface): Application =>
  surface === "alloy" ? "alloy" : "foundry";
export type AmityMode = "fast" | "deep";

export type AmityQuote = {
  mode: AmityMode;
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

export type AmityStatus = {
  message?: Message;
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

export type AmityUsageSummary = {
  allowedModes?: AmityMode[];
  eligible: boolean;
  upgradeHref: string;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  requestCredits?: Record<AmityMode, { usual: number; most: number }>;
  enabled: boolean;
  fullAccess: boolean;
  balanceMicroUsd: number;
  balanceCredits: number;
  includedCredits: number;
  packCredits?: number;
  reservedCredits: number;
  reversalDebtCredits: number;
  monthlyCapCredits?: number | null;
  monthSpentCredits?: number;
  capWarning80?: boolean;
  renewalAt?: string;
};

export type AmityThreadResponse = {
  conversation: Conversation;
  messages: Message[];
  nextBefore: string | null;
  requests: AmityStatus[];
  /** Whether a question may be sent as a support request. Off until support is set up. */
  support?: { enabled: boolean };
};

const DOCK_OPEN_EVENT = "foundry:dock-open";

let openState = false;
const listeners = new Set<() => void>();

const emit = () => {
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

if (typeof window !== "undefined") {
  window.addEventListener(DOCK_OPEN_EVENT, event => {
    const detail = (event as CustomEvent<string>).detail;
    if (detail !== "amity" && openState) {
      openState = false;
      emit();
    }
  });
}

export const openAmityWidget = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DOCK_OPEN_EVENT, { detail: "amity" }));
  }
  if (!openState) {
    openState = true;
    emit();
  }
};

export const closeAmityWidget = () => {
  if (openState) {
    openState = false;
    emit();
  }
};

export const toggleAmityWidget = () => {
  if (openState) closeAmityWidget();
  else openAmityWidget();
};

export const useAmityWidgetOpen = () =>
  useSyncExternalStore(subscribe, () => openState, () => false);

/** Amity AI accounts in units of 1/10,000 of a credit. */
export function formatAmityCredits(units: number) {
  const credits = units / 10000;
  if (credits !== 0 && Math.abs(credits) < 0.01) {
    return `<${(0.01).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
  }
  return credits.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatCreditBalance(credits: number) {
  if (credits > 0 && credits < 0.01) {
    return `<${(0.01).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
  }
  return credits.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Converts Amity microUSD units (10,000 units = 1 credit = $0.01 processing) to a clear USD display. */
export function formatAmityUsd(units: number) {
  const usd = Math.abs(units) / 1_000_000;
  if (usd > 0 && usd < 0.01) return "<$0.01";
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCreditsUsd(credits: number) {
  const usd = Math.abs(credits) * 0.01;
  if (usd > 0 && usd < 0.01) return "<$0.01";
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const amityWidgetApi = {
  usage: (signal?: AbortSignal, application: Application = "foundry") =>
    request<AmityUsageSummary>("/amity/usage", "GET", undefined, { signal, application }),
  messages: (
    query: { before?: string; limit?: number } = {},
    signal?: AbortSignal,
    application: Application = "foundry"
  ) => {
    const params = new URLSearchParams();
    if (query.before) params.set("before", query.before);
    if (query.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<AmityThreadResponse>(
      `/amity/conversation/messages${qs ? `?${qs}` : ""}`,
      "GET",
      undefined,
      { signal, application }
    );
  },
  quote: (
    body: string,
    mode: AmityMode,
    signal?: AbortSignal,
    application: Application = "foundry"
  ) => request<AmityQuote>("/amity/quote", "POST", { body, mode }, { signal, application }),
  submit: (
    input: {
      body: string;
      clientId: string;
      maxChargeUnits: number;
      mode: AmityMode;
      purpose?: "support";
    },
    application: Application = "foundry"
  ) => request<AmityStatus>("/amity/requests", "POST", input, { application }),
  /** Starts a new conversation: Amity AI is no longer given the earlier messages. */
  newConversation: (application: Application = "foundry") =>
    request<Conversation>("/amity/conversation/new", "POST", undefined, { application }),
  requests: (signal?: AbortSignal, application: Application = "foundry") =>
    request<{ requests: AmityStatus[] }>("/amity/requests", "GET", undefined, {
      signal,
      application
    }),
  cancel: (id: string, application: Application = "foundry") =>
    request<AmityStatus>(`/amity/requests/${encodeURIComponent(id)}`, "DELETE", undefined, {
      application
    }),
  decide: (id: string, decision: "confirm" | "cancel", application: Application = "foundry") =>
    request<AmityChange>(
      `/amity/requests/${encodeURIComponent(id)}/change`,
      "POST",
      { decision },
      { application }
    )
};
