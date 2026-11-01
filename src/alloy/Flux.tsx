import { BentoPricing } from "@/components/ui/bento-pricing";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useResource, useAlloy } from "./state";
import { ErrorNotice, Loading, PageTitle } from "./ui";

export type FluxQuote = { enabled: boolean; reason?: string; estimateUnits: number; maximumUnits: number; balanceUnits: number; model: string; rateVersion: string; audience: "private" | "room"; chargingMode: "paid" | "complimentary" };
type FluxStatus = { message?: import("./api").Message; id: string; conversationId: string; state: string; partialText?: string; error?: string; chargedUnits?: number; balanceUnits?: number; responseMessageId?: string; chargingMode: "paid" | "complimentary"; accountingState: "pending" | "settled" | "waived" | "platform"; billingNotice?: string };
export const fluxApi = {
  quote: (conversationId: string, body: string, signal: AbortSignal) => request<FluxQuote>("/alloy/flux/quote", "POST", { conversationId, body }, { signal }),
  submit: (input: { conversationId: string; body: string; clientId: string; maxChargeUnits: number; threadId?: string }) => request<FluxStatus>("/alloy/flux/requests", "POST", input),
  requests: (conversationId: string, signal: AbortSignal) => request<{ requests: FluxStatus[] }>(`/alloy/flux/requests?conversationId=${encodeURIComponent(conversationId)}`, "GET", undefined, { signal }),
  cancel: (id: string) => request<FluxStatus>(`/alloy/flux/requests/${encodeURIComponent(id)}`, "DELETE"),
};
export const fluxCredits = (units: number) => (units / 10000).toLocaleString(undefined, { maximumFractionDigits: 4 });

export function FluxRequestActivity({ conversationId }: { conversationId: string }) {
  const state = useResource(signal => fluxApi.requests(conversationId, signal), conversationId);
  const { messaging } = useAlloy();
  useEffect(() => messaging.onEvent(event => {
    if (event.conversationId === conversationId && event.type === "conversation.revoked") { state.invalidate(); return; }
    if (event.type === "reset" || event.type === "sources.changed" || /^(access|membership|community)\./.test(event.type)) { state.invalidate(); void state.refresh(); return; }
    if (event.conversationId === conversationId && (event.type === "flux.changed" || event.type === "message.created")) void state.refresh();
  }), [messaging, conversationId, state.refresh, state.invalidate]);
  const action = useAction(state.refresh);
  const requests = (state.data?.requests || []).filter(item => !item.responseMessageId && item.state !== "completed" && item.state !== "cancelled");
  if (!requests.length && !state.error) return null;
  return <details className="alloy-flux-activity">
    <summary>Flux Requests{requests.length ? ` · ${requests.length} ${requests.some(item => item.state === "failed") ? "Need Attention" : "Active"}` : " · Unavailable"}</summary>
    <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
    {requests.slice(0, 3).map(item => <div className="alloy-flux-request" key={item.id}>
      <div className="alloy-actions"><strong>Flux AI</strong><span>{item.state === "failed" ? "Could not reply" : "Working…"}</span>
        {!item.responseMessageId && !["completed", "failed", "cancelled"].includes(item.state) && <button type="button" disabled={action.pending} onClick={() => void action.run(() => fluxApi.cancel(item.id))}>Cancel Request</button>}
      </div>
      {item.partialText && !item.responseMessageId && <p className="alloy-flux-partial">{item.partialText}</p>}
      {item.error && <p role="status">{item.error}</p>}
    </div>)}
  </details>;
}

export function FluxAnswer({ body }: { body: string }) {
  // Only application-owned source destinations become links. Model text is never HTML.
  const pieces = body.split(/(\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\))/g);
  return <p className="alloy-message-text">{pieces.map((piece, index) => {
    const link = piece.match(/^\[([^\]]+)\]\(((?:https:\/\/joinfoundry\.xyz)?\/[^\s)]+)\)$/);
    return link ? <Link key={index} to={link[2].replace("https://joinfoundry.xyz", "")}>{link[1]}</Link> : piece;
  })}</p>;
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
    ...offer,
    name: offer.id === "pack" ? "Credit Pack" : offer.id === "yearly" ? "Yearly" : "Monthly",
    price: new Intl.NumberFormat(undefined, { style: "currency", currency: offer.currency }).format(offer.amount / 100),
    intervalLabel: offer.interval === "year" ? "Billed yearly" : offer.interval === "month" ? "Billed monthly" : "One-time purchase",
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
    <PageTitle title="Flux AI" />
    <p>Use Flux in a DM or with /flux in an enabled Room.</p>
    <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
    {feedback && <p role="status">{feedback}</p>}
    {state.loading ? <Loading /> : state.data && <>
      {!state.data.enabled && <p className="alloy-flux-notice" role="status">{state.data.reason || "Flux is temporarily unavailable. No credits will be charged."}</p>}
      {state.data.fullAccess && <section className="alloy-flux-wallet"><h2>Full Access</h2><p>No credits required.</p></section>}
      {!state.data.fullAccess && <>
        <section className="alloy-flux-wallet"><h2>Your Flux Wallet</h2><strong>{fluxCredits(state.data.balanceMicroUsd)} credits available</strong><p>{state.data.includedCredits.toLocaleString()} monthly · {state.data.purchasedCredits.toLocaleString()} purchased · {state.data.reservedCredits.toLocaleString()} reserved</p>{state.data.renewalAt && <p>Next allowance: {new Date(state.data.renewalAt).toLocaleDateString()}</p>}</section>
        <BentoPricing plans={offers.map((offer, index) => ({
          id: offer.id, titleBadge: offer.name, priceLabel: offer.price,
          priceSuffix: offer.interval === "month" ? "/month" : offer.interval === "year" ? "/year" : "once",
          featured: index === 0, description: offer.intervalLabel,
          features: [
            `${offer.credits.toLocaleString()} credits${offer.id === "pack" ? "" : " each month"}`,
            offer.id === "pack" ? "No subscription required" : "All four Flux capabilities",
            offer.id === "pack" ? "Credits do not expire" : "Unused monthly credits expire at renewal",
          ],
          cta: offer.id === "pack" ? "Buy Credits" : "Subscribe",
          onAction: () => checkout(offer.id),
          disabled: !state.data!.purchaseAvailable || action.pending || (offer.id !== "pack" && !!state.data!.subscription && ["active", "trialing", "past_due"].includes(state.data!.subscription.status)),
        }))} />
      </>}
      <section className="alloy-flux-details"><h2>Billing Details</h2>
        <ul>
          <li>Plans renew automatically. Monthly credits expire when the next monthly allowance arrives, including on yearly plans.</li>
          <li>Pack credits do not expire. Subscription credits are used first.</li>
          <li>Cancel before renewal. Your plan stays active through its paid term; pack credits remain available afterward.</li>
          <li>Paid usage costs 1 credit per $0.01 of processing, up to {state.data.maximumRequestCredits} credits per request. Your balance must cover that limit; unused reserved credits return to your wallet.</li>
          <li>Tax is calculated at checkout.</li>
        </ul>
        {state.data.fullAccess && (state.data.balanceMicroUsd > 0 || state.data.reservedCredits > 0) && <p>Purchased balance: {state.data.purchasedCredits.toLocaleString()} credits · Plan balance: {state.data.includedCredits.toLocaleString()} credits · Reserved: {state.data.reservedCredits.toLocaleString()} credits</p>}
        {state.data.reversalDebtCredits > 0 && <p role="status">{state.data.reversalDebtCredits.toLocaleString()} credits from reversed payments offset your available balance.</p>}
      </section>
      {state.data.managementAvailable && <section><h2>Flux Billing</h2>{state.data.subscription && <p>{state.data.subscription.status}{state.data.subscription.paidThrough ? ` · Paid through ${new Date(state.data.subscription.paidThrough).toLocaleDateString()}` : ""}{state.data.subscription.cancelAtPeriodEnd ? " · Ends after the paid term" : ""}</p>}<button className="alloy-secondary" disabled={action.pending} onClick={() => void action.run(async () => { const result = await request<{ url: string }>("/alloy/flux/portal", "POST", {}); window.location.assign(result.url); })}>Manage Flux Billing</button></section>}
      <div className="alloy-actions"><Link to="/terms" target="_blank" rel="noopener noreferrer">Terms of Service ↗</Link><Link to="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy ↗</Link></div>
    </>}
  </div>;
}
