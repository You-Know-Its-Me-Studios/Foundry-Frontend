import { alloyPath } from "../domain/origins";
import { UsageWarnings } from "../components/MembershipTools";
import { BentoPricing } from "@/components/ui/bento-pricing";
import { useState } from "react";
import { CourseInstruction } from "../courses/CourseInstruction";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CaretDown,
  CheckCircle,
  FileText,
} from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useAlloy, useResource } from "./state";
import { ErrorNotice, Loading, FLUX_AVATAR } from "./ui";
import { alloyApi } from "./api";
import "./settings.css";
import { useAlloyBreadcrumbs } from "./PageContext";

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
  quote: (conversationId: string, body: string, signal: AbortSignal) =>
    request<FluxQuote>(
      "/alloy/flux/quote",
      "POST",
      { conversationId, body },
      { signal },
    ),
  submit: (input: {
    conversationId: string;
    body: string;
    clientId: string;
    maxChargeUnits: number;
    threadId?: string;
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

export function FluxMembershipNotice() {
  const person = usePerson();
  const access = useResource(signal => request<{ eligible: boolean; upgradeHref: string }>("/alloy/flux/access", "GET", undefined, { signal }), `flux-membership-access:${person?.id}`);
  if (access.error) return <ErrorNotice error={access.error} retry={() => void access.refresh()} />;
  if (!access.data || access.data.eligible) return null;
  return <div className="alloy-callout" role="status"><strong>Flux requires Plus or Pro.</strong><p>Free has no included Flux actions or credits. Your existing messages and previously purchased access are preserved.</p><Link className="alloy-text-action" to={access.data.upgradeHref}>Compare Plus and Pro<ArrowUpRight size={16} /></Link></div>;
}

export function FluxRequestActivity({
  conversationId,
}: {
  conversationId: string;
}) {
  const state = useResource(
    (signal) => fluxApi.requests(conversationId, signal),
    `flux-requests:${conversationId}`,
    { roomId: conversationId },
  );
  const action = useAction(state.refresh);
  const requests = (state.data?.requests || []).filter(
    (item) =>
      !item.responseMessageId &&
      item.state !== "completed" &&
      item.state !== "cancelled",
  );
  if (!requests.length && !state.error) return null;
  return (
    <details className="alloy-flux-activity">
      <summary>
        Flux Requests
        {requests.length
          ? ` · ${requests.length} ${requests.some((item) => item.state === "failed") ? "Need Attention" : "Active"}`
          : " · Unavailable"}
      </summary>
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {requests.slice(0, 3).map((item) => (
        <div className="alloy-flux-request" key={item.id}>
          <div className="alloy-actions">
            <strong>Flux AI</strong>
            <span>
              {item.state === "failed" ? "Could not reply" : "Working…"}
            </span>
            {!item.responseMessageId &&
              !["completed", "failed", "cancelled"].includes(item.state) && (
                <button
                  type="button"
                  disabled={action.pending}
                  onClick={() => void action.run(() => fluxApi.cancel(item.id))}
                >
                  Cancel Request
                </button>
              )}
          </div>
          {item.partialText && !item.responseMessageId && (
            <p className="alloy-flux-partial">{item.partialText}</p>
          )}
          {item.error && <p role="status">{item.error}</p>}
        </div>
      ))}
    </details>
  );
}

/** Assistant output is a small text-markup vocabulary, never HTML or arbitrary URLs. */
function fluxInline(text:string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\))/g).map((piece,index)=>{
    if(/^`[^`]+`$/.test(piece))return <code key={index}>{piece.slice(1,-1)}</code>;
    if(/^\*\*[^*]+\*\*$/.test(piece))return <strong key={index}>{piece.slice(2,-2)}</strong>;
    const link=piece.match(/^\[([^\]\n]{1,160})\]\(((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+)\)$/);
    if(link) {
      const target=new URL(link[2],"https://joinfoundry.xyz");
      if(target.origin==="https://joinfoundry.xyz" && /^\/(?:alloy|projects|people|marketplace|learning|profiles)\//.test(target.pathname) && !/%(?:2f|5c)/i.test(target.pathname)) return <Link key={index} to={`${target.pathname}${target.search}${target.hash}`}>{link[1]}</Link>;
    }
    return piece;
  });
}
export function FluxAnswer({ body }: { body: string }) {
  return <CourseInstruction text={body} renderInline={fluxInline} className="alloy-flux-answer" />;
}

type BillingView = {
  eligible: boolean;
  upgradeHref: string;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  maximumRequestCredits: number;
  enabled: boolean;
  purchaseAvailable: boolean;
  managementAvailable: boolean;
  reason?: string;
  fullAccess: boolean;
  offers: {
    id: "monthly" | "yearly" | "pack";
    title: string;
    amount: number;
    credits: number;
    interval: "month" | "year" | null;
    currency: string;
  }[];
  balanceMicroUsd: number;
  balanceCredits: number;
  includedCredits: number;
  purchasedCredits: number;
  reservedCredits: number;
  reversalDebtCredits: number;
  renewalAt?: string;
  subscription?: {
    status: string;
    plan?: string;
    paidThrough?: string;
    cancelAtPeriodEnd?: boolean;
  } | null;
};
export function FluxBillingScreen() {
  const person = usePerson()!;
  const navigate = useNavigate(),
    { home } = useAlloy();
  const canonicalChat = home?.conversations.find(
    (conversation) => conversation.service === "flux",
  );
  useAlloyBreadcrumbs([
    {
      label: "Flux AI",
      to: canonicalChat
        ? alloyPath(`/alloy/messages/${canonicalChat.id}`)
        : alloyPath("/alloy/messages/new?to=flux-ai"),
    },
    { label: "Usage & Billing" },
  ]);
  const checkoutKey = `alloy:flux:checkout:${person.id}`;
  const [feedback, setFeedback] = useState("");
  const state = useResource(
    () => request<BillingView>("/alloy/flux/billing"),
    "flux-billing",
    { maxAge: 15_000 },
  );
  const action = useAction();
  const openChat = () =>
    void action.run(async () => {
      const conversation = await alloyApi.fluxConversation();
      navigate(alloyPath(`/alloy/messages/${conversation.id}`));
    });
  const [checkoutIds] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(checkoutKey) || "{}");
    } catch {
      return {};
    }
  });
  const offers = (state.data?.offers || []).map((offer) => ({
    ...offer,
    name:
      offer.id === "pack"
        ? "Credit Pack"
        : offer.id === "yearly"
          ? "Yearly"
          : "Monthly",
    price: new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: offer.currency,
    }).format(offer.amount / 100),
    intervalLabel:
      offer.interval === "year"
        ? "Billed yearly"
        : offer.interval === "month"
          ? "Billed monthly"
          : "One-time purchase",
  }));
  function checkout(offer: string) {
    void action.run(async () => {
      const clientId =
        checkoutIds[offer] || (checkoutIds[offer] = crypto.randomUUID());
      sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
      const result = await request<{
        url?: string;
        completed?: boolean;
        expired?: boolean;
      }>("/alloy/flux/checkout", "POST", { offer, clientId });
      if (result.expired) {
        delete checkoutIds[offer];
        sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
        setFeedback(
          "Checkout expired. Select an offer again to start a new purchase.",
        );
        return;
      }
      if (result.completed) {
        delete checkoutIds[offer];
        sessionStorage.setItem(checkoutKey, JSON.stringify(checkoutIds));
        setFeedback(
          "Your previous purchase is confirmed. Select Buy credits again for a new pack.",
        );
        await state.refresh();
        return;
      }
      if (!result.url)
        throw new Error("Checkout could not be opened. Please retry.");
      window.location.assign(result.url);
    });
  }
  return (
    <div className="alloy-flux-page">
      <button
        type="button"
        className="alloy-flux-back alloy-text-action"
        disabled={action.pending}
        onClick={openChat}
      >
        <ArrowLeft size={18} />
        Back to Flux Chat
      </button>
      <header className="alloy-flux-heading">
        <img src={FLUX_AVATAR} alt="" width={52} height={52} />
        <div>
          <h1>Flux AI</h1>
          <UsageWarnings metric="flux" />
          <p>
            Use Flux in a direct conversation or with /flux in an enabled Room.
          </p>
        </div>
        <button
          type="button"
          className="alloy-primary"
          disabled={action.pending}
          onClick={openChat}
        >
          Open Flux Chat
        </button>
      </header>
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {feedback && <p role="status">{feedback}</p>}
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <>
            {!state.data.eligible && <section className="alloy-flux-section"><h2>Flux is included with Plus and Pro</h2><p>Free includes recruitment and support conversations, plus access to active project collaborations after an offer is accepted and project membership is confirmed. Full Alloy access requires Plus or Pro. Free includes no Flux actions or credits. Previously purchased access keeps its original terms.</p><Link className="alloy-primary button" to={state.data.upgradeHref}>Compare Plus and Pro<ArrowUpRight size={17} /></Link></section>}
            {state.data.fullAccess && (
              <section className="alloy-flux-section">
                <h2>Your Access</h2>
                <div className="alloy-flux-wallet">
                  <CheckCircle size={30} weight="fill" />
                  <div>
                    <h3>Full Access</h3>
                    <p>No credits required.</p>
                  </div>
                </div>
              </section>
            )}
            {!state.data.fullAccess && (
              <>
                <section className="alloy-flux-section">
                  <h2>Your Access</h2>
                  <p>Flux is included with Foundry + Alloy Plus and Pro. <Link to="/pricing">View memberships</Link>. Existing Flux subscriptions keep their agreed terms.</p>
                  {state.data.membership && state.data.membership.tier !== "legacy" && <p>{state.data.membership.monthlyCredits.toLocaleString()} included Flux credits per month. Included monthly credits do not roll over.</p>}
                  <div className="alloy-flux-wallet">
                    <div>
                      <h3>Your Flux Wallet</h3>
                      <strong>
                        {fluxCredits(state.data.balanceMicroUsd)} credits
                        available
                      </strong>
                      <p>
                        {state.data.includedCredits.toLocaleString()} monthly ·{" "}
                        {state.data.purchasedCredits.toLocaleString()} purchased
                        · {state.data.reservedCredits.toLocaleString()} reserved
                      </p>
                      {state.data.renewalAt && (
                        <p>
                          Next allowance:{" "}
                          {new Date(state.data.renewalAt).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  {!state.data.purchaseAvailable && (
                    <p className="alloy-flux-notice" role="status">
                      {state.data.reason ||
                        "Flux purchases are temporarily unavailable."}
                    </p>
                  )}
                  <BentoPricing
                    className="alloy-flux-pricing"
                    plans={offers.map((offer, index) => ({
                      id: offer.id,
                      titleBadge: offer.name,
                      priceLabel: offer.price,
                      priceSuffix:
                        offer.interval === "month"
                          ? "/month"
                          : offer.interval === "year"
                            ? "/year"
                            : "once",
                      featured: index === 0,
                      description: offer.intervalLabel,
                      features: [
                        `${offer.credits.toLocaleString()} credits${offer.id === "pack" ? "" : " each month"}`,
                        offer.id === "pack"
                          ? "No subscription required"
                          : "All four Flux capabilities",
                        offer.id === "pack"
                          ? "Credits do not expire"
                          : "Unused monthly credits expire at renewal",
                      ],
                      cta: offer.id === "pack" ? "Buy Credits" : "Subscribe",
                      onAction: () => checkout(offer.id),
                      disabled:
                        !state.data!.purchaseAvailable ||
                        action.pending ||
                        (offer.id !== "pack" &&
                          !!state.data!.subscription &&
                          ["active", "trialing", "past_due"].includes(
                            state.data!.subscription.status,
                          )),
                    }))}
                  />
                </section>
              </>
            )}
            <section className="alloy-flux-section">
              <header className="alloy-flux-billing-heading">
                <div>
                  <h2>Billing</h2>
                  <p>Manage any existing Flux billing arrangements.</p>
                </div>
                {state.data.managementAvailable && (
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(async () => {
                        const result = await request<{ url: string }>(
                          "/alloy/flux/portal",
                          "POST",
                          {},
                        );
                        window.location.assign(result.url);
                      })
                    }
                  >
                    Manage Flux Billing
                  </button>
                )}
              </header>
              {state.data.subscription && (
                <p className="alloy-flux-subscription-status">
                  {state.data.subscription.status}
                  {state.data.subscription.paidThrough
                    ? ` · Paid through ${new Date(state.data.subscription.paidThrough).toLocaleDateString()}`
                    : ""}
                  {state.data.subscription.cancelAtPeriodEnd
                    ? " · Ends after the paid term"
                    : ""}
                </p>
              )}
              <details className="alloy-flux-details">
                <summary>
                  <FileText size={25} />
                  Billing Details
                  <CaretDown size={20} />
                </summary>
                <div className="alloy-flux-details-content">
                  <ul>
                    <li>
                      Plans renew automatically. Monthly credits expire when the
                      next monthly allowance arrives, including on yearly plans.
                    </li>
                    <li>
                      Pack credits do not expire. Subscription credits are used
                      first.
                    </li>
                    <li>
                      Cancel before renewal. Your plan stays active through its
                      paid term; pack credits remain available afterward.
                    </li>
                    <li>
                      Paid usage costs 1 credit per $0.01 of processing, up to{" "}
                      {state.data.maximumRequestCredits} credits per request.
                      Your balance must cover that limit; unused reserved
                      credits return to your wallet.
                    </li>
                    <li>Tax is calculated at checkout.</li>
                  </ul>
                  {state.data.fullAccess &&
                    (state.data.balanceMicroUsd > 0 ||
                      state.data.reservedCredits > 0) && (
                      <p>
                        Purchased balance:{" "}
                        {state.data.purchasedCredits.toLocaleString()} credits ·
                        Plan balance:{" "}
                        {state.data.includedCredits.toLocaleString()} credits ·
                        Reserved: {state.data.reservedCredits.toLocaleString()}{" "}
                        credits
                      </p>
                    )}
                  {state.data.reversalDebtCredits > 0 && (
                    <p role="status">
                      {state.data.reversalDebtCredits.toLocaleString()} credits
                      from reversed payments offset your available balance.
                    </p>
                  )}
                </div>
              </details>
            </section>
            <div className="alloy-flux-legal">
              <Link to="/terms" target="_blank" rel="noopener noreferrer">
                Terms of Service <ArrowUpRight size={16} />
              </Link>
              <Link to="/privacy" target="_blank" rel="noopener noreferrer">
                Privacy Policy <ArrowUpRight size={16} />
              </Link>
            </div>
          </>
        )
      )}
    </div>
  );
}
