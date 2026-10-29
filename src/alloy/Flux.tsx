import { useState } from "react";
import { Link } from "react-router-dom";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import type { Conversation } from "./api";
import { useAction, useResource } from "./state";
import { ErrorNotice, Loading, PageTitle } from "./ui";

export type FluxQuote = { enabled: boolean; reason?: string; estimateUnits: number; maximumUnits: number; balanceUnits: number; model: string; rateVersion: string; audience: "private" | "room"; chargingMode: "paid" | "complimentary" };
type FluxStatus = { id: string; conversationId: string; state: string; partialText?: string; error?: string; chargedUnits?: number; balanceUnits?: number; responseMessageId?: string; chargingMode: "paid" | "complimentary"; accountingState: "pending" | "settled" | "waived" | "platform"; billingNotice?: string };
export const fluxApi = {
  quote: (conversationId: string, body: string, signal: AbortSignal) => request<FluxQuote>("/alloy/flux/quote", "POST", { conversationId, body }, { signal }),
  submit: (input: { conversationId: string; body: string; clientId: string; maxChargeUnits: number; threadId?: string }) => request<FluxStatus>("/alloy/flux/requests", "POST", input),
  requests: (conversationId: string, signal: AbortSignal) => request<{ requests: FluxStatus[] }>(`/alloy/flux/requests?conversationId=${encodeURIComponent(conversationId)}`, "GET", undefined, { signal }),
  cancel: (id: string) => request<FluxStatus>(`/alloy/flux/requests/${encodeURIComponent(id)}`, "DELETE"),
};
export const fluxCredits = (units: number) => (units / 10000).toLocaleString(undefined, { maximumFractionDigits: 4 });

export function FluxCommandSuggestion({ conversation, body, chooseCommand }: { conversation: Conversation; body: string; chooseCommand: () => void }) {
  return conversation.kind === "room" && conversation.fluxEnabled && (!body || body === "/")
    ? <div className="alloy-flux-hint"><button type="button" onClick={chooseCommand}>/flux <span>Ask Flux AI</span></button></div>
    : null;
}

export function FluxRequestActivity({ conversationId }: { conversationId: string }) {
  const state = useResource(signal => fluxApi.requests(conversationId, signal), conversationId, 3000);
  const action = useAction(state.refresh);
  const requests = (state.data?.requests || []).filter(item => !item.responseMessageId && item.state !== "completed" && item.state !== "cancelled");
  if (!requests.length && !state.error) return null;
  return <section className="alloy-flux-activity" aria-label="Your Flux requests">
    <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
    {requests.slice(0, 3).map(item => <div className="alloy-flux-request" key={item.id}>
      <div className="alloy-actions"><strong>Flux AI</strong><span>{item.state === "failed" ? "Could not reply" : "Working…"}</span>
        {!item.responseMessageId && !["completed", "failed", "cancelled"].includes(item.state) && <button type="button" disabled={action.pending} onClick={() => void action.run(() => fluxApi.cancel(item.id))}>Cancel request</button>}
      </div>
      {item.partialText && !item.responseMessageId && <p className="alloy-flux-partial">{item.partialText}</p>}
      {item.error && <p role="status">{item.error}</p>}
    </div>)}
  </section>;
}

export function FluxAnswer({ body }: { body: string }) {
  const [feedback, setFeedback] = useState("");
  // Only application-owned source destinations become links. Model text is never HTML.
  const pieces = body.split(/(\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\))/g);
  return <div><p className="alloy-message-text">{pieces.map((piece, index) => {
    const link = piece.match(/^\[([^\]]+)\]\(((?:https:\/\/joinfoundry\.xyz)?\/[^\s)]+)\)$/);
    return link ? <Link key={index} to={link[2].replace("https://joinfoundry.xyz", "")}>{link[1]}</Link> : piece;
  })}</p><button type="button" onClick={() => { void navigator.clipboard.writeText(body).then(() => setFeedback("Copied.")).catch(() => setFeedback("Copy was unavailable. Select the answer to copy it.")); }}>Copy answer</button>{feedback && <small role="status">{feedback}</small>}</div>;
}

type BillingView = {
  maximumRequestCredits: number; enabled: boolean; purchaseAvailable: boolean; managementAvailable: boolean; reason?: string; fullAccess: boolean;
  offers: { id: "monthly" | "yearly" | "pack"; title: string; amount: number; credits: number; interval: "month" | "year" | null; currency: string }[];
  balanceMicroUsd: number; balanceCredits: number; includedCredits: number; purchasedCredits: number; reservedCredits: number; reversalDebtCredits: number; renewalAt?: string;
  subscription?: { status: string; plan?: string; paidThrough?: string; cancelAtPeriodEnd?: boolean } | null;
};
export function FluxBillingScreen() {
  const person = usePerson()!;
  const checkoutKey = `alloy:flux:checkout:${person.id}`;
  const [feedback, setFeedback] = useState("");
  const state = useResource(() => request<BillingView>("/alloy/flux/billing"), "flux-billing", 15000);
  const action = useAction();
  const [checkoutIds] = useState<Record<string, string>>(() => {
    try { return JSON.parse(sessionStorage.getItem(checkoutKey) || "{}"); } catch { return {}; }
  });
  const offers = (state.data?.offers || []).map(offer => ({
    ...offer, name: offer.title,
    price: new Intl.NumberFormat(undefined, { style: "currency", currency: offer.currency }).format(offer.amount / 100) + (offer.interval ? `/${offer.interval}` : " once"),
    detail: offer.id === "pack" ? `${offer.credits} credits. No subscription required. Pack credits carry forward without scheduled expiry.` : `${offer.credits} credits each month${offer.id === "yearly" ? ", with annual billing" : ""}. Unused allowance credits expire at the next monthly renewal.`,
  }));
  function checkout(offer: string) {
    void action.run(async () => {
      const clientId = checkoutIds[offer] || (checkoutIds[offer] = crypto.randomUUID());
      sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
      const result = await request<{ url?: string; completed?: boolean; expired?: boolean }>("/alloy/flux/checkout", "POST", { offer, clientId });
      if (result.expired) {
        delete checkoutIds[offer]; sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
        setFeedback("Checkout expired. Select an offer again to start a new purchase.");
        return;
      }
      if (result.completed) {
        delete checkoutIds[offer]; sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
        setFeedback("Your previous purchase is confirmed. Select Buy credits again for a new pack.");
        await state.refresh(); return;
      }
      if (!result.url) throw new Error("Checkout could not be opened. Please retry.");
      window.location.assign(result.url);
    });
  }
  return <div className="alloy-page alloy-flux-page">
    <PageTitle title="Flux AI" eyebrow="ALLOY" />
    <p>Get coding-agent handoffs, explore project memory, discover people and resources, and work through development questions. Every Flux option includes all four capabilities.</p>
    <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
    {feedback && <p role="status">{feedback}</p>}
    {state.loading ? <Loading /> : state.data && <>
      {!state.data.enabled && <p className="alloy-flux-notice" role="status">{state.data.reason || "Flux is temporarily unavailable. No credits will be charged."}</p>}
      {state.data.fullAccess && <section className="alloy-flux-wallet"><h2>Full access</h2><p>Use Flux without a subscription or credit purchase. Your existing credits and billing history are preserved.</p></section>}
      <section className="alloy-flux-wallet"><h2>Your Flux wallet</h2><strong>{fluxCredits(state.data.balanceMicroUsd)} credits available</strong><p>{state.data.includedCredits.toLocaleString()} monthly · {state.data.purchasedCredits.toLocaleString()} purchased · {state.data.reservedCredits.toLocaleString()} reserved</p>{state.data.renewalAt && <p>Next monthly allowance: {new Date(state.data.renewalAt).toLocaleDateString()}</p>}</section>
      {!state.data.fullAccess && <><div className="alloy-flux-offers">{offers.map(offer => <section key={offer.id}><h2>{offer.name}</h2><strong>{offer.price}</strong><p>{offer.detail}</p><button className="alloy-primary" disabled={!state.data!.purchaseAvailable || action.pending || (offer.id !== "pack" && !!state.data!.subscription && ["active", "trialing", "past_due"].includes(state.data!.subscription.status))} onClick={() => checkout(offer.id)}>{offer.id === "pack" ? "Buy credits" : "Subscribe"}</button></section>)}</div>
      <p>Tax is calculated at checkout. Subscription credits are used before pack credits. Cancel before renewal; benefits continue through your paid-through term. Pack credits remain after cancellation.</p></>}
      {state.data.reversalDebtCredits > 0 && <p role="status">{state.data.reversalDebtCredits.toLocaleString()} credits from reversed payments offset your available balance.</p>}
      <p>1 Flux credit represents $0.01 of metered AI processing at normal provider rates. Each paid request reserves up to {state.data.maximumRequestCredits} credits. Charges stay within that limit, and unused reservations return to your wallet. Unitemized provider expenses are covered by the platform. Flux is separate from Foundry Plus and introduction credits.</p>
      {state.data.managementAvailable && <section><h2>Flux billing</h2>{state.data.subscription && <p>{state.data.subscription.status}{state.data.subscription.paidThrough ? ` · Paid through ${new Date(state.data.subscription.paidThrough).toLocaleDateString()}` : ""}{state.data.subscription.cancelAtPeriodEnd ? " · Ends after the paid term" : ""}</p>}<button className="alloy-secondary" disabled={action.pending} onClick={() => void action.run(async () => { const result = await request<{ url: string }>("/alloy/flux/portal", "POST", {}); window.location.assign(result.url); })}>Manage Flux billing</button></section>}
      <div className="alloy-actions"><Link to="/terms" target="_blank" rel="noopener noreferrer">Terms of Service ↗</Link><Link to="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy ↗</Link></div>
    </>}
  </div>;
}
