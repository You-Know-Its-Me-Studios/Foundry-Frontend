import { alloyPath } from "../domain/origins";
import { UsageWarnings } from "../components/MembershipTools";
import { CourseInstruction } from "../courses/CourseInstruction";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useResource } from "./state";
import { AMITY_PROFILE, Avatar, ErrorNotice, Loading } from "./ui";
import { useAlloyAccess } from "./access";
import { alloyApi } from "./api";
import "./settings.css";
import { useAlloyBreadcrumbs } from "./PageContext";

export type AmityQuote = {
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
export const amityApi = {
  quote: (conversationId: string, body: string, signal: AbortSignal) =>
    request<AmityQuote>("/alloy/amity/quote", "POST", { conversationId, body }, { signal }),
  submit: (input: {
    conversationId: string;
    body: string;
    clientId: string;
    maxChargeUnits: number;
    threadId?: string;
  }) => request<AmityStatus>("/alloy/amity/requests", "POST", input),
  requests: (conversationId: string, signal: AbortSignal) =>
    request<{ requests: AmityStatus[] }>(
      `/alloy/amity/requests?conversationId=${encodeURIComponent(conversationId)}`,
      "GET",
      undefined,
      { signal }
    ),
  status: (id: string, signal?: AbortSignal) =>
    request<AmityStatus>(`/alloy/amity/requests/${encodeURIComponent(id)}`, "GET", undefined, {
      signal
    }),
  cancel: (id: string) =>
    request<AmityStatus>(`/alloy/amity/requests/${encodeURIComponent(id)}`, "DELETE")
};
export const amityCredits = (units: number) =>
  (units / 10000).toLocaleString(undefined, { maximumFractionDigits: 4 });

export function AmityMembershipNotice() {
  const person = usePerson();
  const access = useResource(
    signal =>
      request<{ eligible: boolean; upgradeHref: string }>("/alloy/amity/access", "GET", undefined, {
        signal
      }),
    `amity-membership-access:${person?.id}`
  );
  if (access.error) return <ErrorNotice error={access.error} retry={() => void access.refresh()} />;
  if (!access.data || access.data.eligible) return null;
  return (
    <div className="alloy-callout" role="status">
      <strong>Amity AI requires Plus or Pro.</strong>
      <p>
        Free has no included Amity AI actions or credits. Your existing messages and previously
        purchased access are preserved.
      </p>
      <Link className="alloy-text-action" to={access.data.upgradeHref}>
        Compare Plus and Pro
        <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}

export function AmityRequestActivity({ conversationId }: { conversationId: string }) {
  const state = useResource(
    signal => amityApi.requests(conversationId, signal),
    `amity-requests:${conversationId}`,
    { roomId: conversationId }
  );
  const action = useAction(state.refresh);
  const requests = (state.data?.requests || []).filter(
    item => !item.responseMessageId && item.state !== "completed" && item.state !== "cancelled"
  );
  if (!requests.length && !state.error) return null;
  return (
    <details className="alloy-amity-activity">
      <summary>
        Amity AI Requests
        {requests.length
          ? ` · ${requests.length} ${requests.some(item => item.state === "failed") ? "Need Attention" : "Active"}`
          : " · Unavailable"}
      </summary>
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {requests.slice(0, 3).map(item => (
        <div className="alloy-amity-request" key={item.id}>
          <div className="alloy-actions">
            <strong>Amity AI</strong>
            <span>{item.state === "failed" ? "Could not reply" : "Working…"}</span>
            {!item.responseMessageId &&
              !["completed", "failed", "cancelled"].includes(item.state) && (
                <button
                  type="button"
                  disabled={action.pending}
                  onClick={() => void action.run(() => amityApi.cancel(item.id))}
                >
                  Cancel Request
                </button>
              )}
          </div>
          {item.partialText && !item.responseMessageId && (
            <p className="alloy-amity-partial">{item.partialText}</p>
          )}
          {item.error && <p role="status">{item.error}</p>}
        </div>
      ))}
    </details>
  );
}

/** Assistant output is a small text-markup vocabulary, never HTML or arbitrary URLs. */
function amityInline(text: string) {
  return text
    .split(
      /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\))/g
    )
    .map((piece, index) => {
      if (/^`[^`]+`$/.test(piece)) return <code key={index}>{piece.slice(1, -1)}</code>;
      if (/^\*\*[^*]+\*\*$/.test(piece)) return <strong key={index}>{piece.slice(2, -2)}</strong>;
      const link = piece.match(
        /^\[([^\]\n]{1,160})\]\(((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+)\)$/
      );
      if (link) {
        const target = new URL(link[2], "https://joinfoundry.xyz");
        if (
          target.origin === "https://joinfoundry.xyz" &&
          /^\/(?:alloy|projects|people|marketplace|learning|profiles)\//.test(target.pathname) &&
          !/%(?:2f|5c)/i.test(target.pathname)
        )
          return (
            <Link key={index} to={`${target.pathname}${target.search}${target.hash}`}>
              {link[1]}
            </Link>
          );
      }
      return piece;
    });
}
export function AmityAnswer({ body }: { body: string }) {
  return <CourseInstruction text={body} renderInline={amityInline} className="alloy-amity-answer" />;
}

type BillingView = {
  eligible: boolean;
  upgradeHref: string;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  maximumRequestCredits: number;
  enabled: boolean;
  fullAccess: boolean;
  balanceMicroUsd: number;
  balanceCredits: number;
  includedCredits: number;
  purchasedCredits: number;
  reservedCredits: number;
  reversalDebtCredits: number;
  renewalAt?: string;
  ledger?: {
    id: string;
    kind: "grant" | "reserve" | "spend" | "release" | "payment-adjustment";
    amountMicroUsd: number;
    releasedMicroUsd?: number;
    createdAt: string;
  }[];
};
const creditAmount = (credits: number) =>
  credits.toLocaleString(undefined, { maximumFractionDigits: 4 });
const creditActivityLabels = {
  grant: "Credits Added",
  reserve: "Credits Reserved",
  spend: "Request Usage",
  release: "Reservation Released",
  "payment-adjustment": "Payment Adjustment"
};
/** What Amity AI does today. Each entry maps to a capability the service actually has. */
const AMITY_USES = [
  {
    title: "Recall What Was Decided",
    body: "Ask about earlier discussions and get an answer linked to the messages and contributions it came from. Amity AI reads only conversations you can open."
  },
  {
    title: "Find People, Projects and Listings",
    body: "Describe who or what you need. Amity AI searches eligible Foundry profiles, projects and listings and applies the filters you give it."
  },
  {
    title: "Prepare a Coding-Agent Handoff",
    body: "Turn a discussion into a brief you can paste into your coding assistant. Amity AI writes the brief; it does not run code or change a repository."
  },
  {
    title: "Work Through a Development Problem",
    body: "Get an explanation that separates what was observed from what is still a guess."
  }
] as const;

/** Opens the member's one Amity AI conversation, creating it on first use. */
function useAmityConversation() {
  const navigate = useNavigate(),
    action = useAction(),
    access = useAlloyAccess();
  const existing = access.data?.amityConversationId;
  const open = () => {
    if (existing) {
      navigate(alloyPath(`/alloy/messages/${existing}`));
      return;
    }
    void action.run(async () => {
      const conversation = await alloyApi.amityConversation();
      navigate(alloyPath(`/alloy/messages/${conversation.id}`));
    });
  };
  return { existing, open, pending: action.pending, error: action.error };
}

export function AmityScreen() {
  const amity = useAmityConversation();
  useAlloyBreadcrumbs([{ label: "Amity AI" }]);
  return (
    <div className="alloy-amity-page alloy-amity-intro">
      <header className="alloy-amity-heading">
        <div>
          <h1>
            <Avatar person={AMITY_PROFILE} />
            {AMITY_PROFILE.name}
          </h1>
          <p>
            Alloy’s assistant for your conversations and for finding work and people on Foundry.
          </p>
        </div>
      </header>
      <AmityMembershipNotice />
      <div className="alloy-actions alloy-amity-intro-actions">
        <button
          type="button"
          className="alloy-primary"
          disabled={amity.pending}
          aria-busy={amity.pending || undefined}
          onClick={amity.open}
        >
          {amity.pending ? "Opening…" : "Talk to Amity AI"}
        </button>
        {amity.existing && (
          <Link className="alloy-secondary" to={alloyPath(`/alloy/messages/${amity.existing}`)}>
            Continue Existing Conversation <ArrowRight size={16} />
          </Link>
        )}
        <Link className="alloy-text-action" to={alloyPath("/alloy/amity/billing")}>
          Usage &amp; Billing <ArrowRight size={16} />
        </Link>
      </div>
      <ErrorNotice error={amity.error} />
      <section className="alloy-amity-section" aria-labelledby="amity-uses-heading">
        <h2 id="amity-uses-heading">What You Can Ask</h2>
        <ul className="alloy-amity-uses">
          {AMITY_USES.map(use => (
            <li key={use.title}>
              <h3>{use.title}</h3>
              <p>{use.body}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="alloy-amity-section" aria-labelledby="amity-rooms-heading">
        <h2 id="amity-rooms-heading">Amity AI in Hub Rooms</h2>
        <p>
          A Hub owner can turn Amity AI on for a Room. Start a message with <code>/amity</code> to
          ask there. The reply is shared with the Room and uses the asker’s credits.
        </p>
      </section>
      <section className="alloy-amity-section" aria-labelledby="amity-limits-heading">
        <h2 id="amity-limits-heading">What Amity AI Does Not Do</h2>
        <p>
          Amity AI does not browse the web, run code, generate images or edit files and
          repositories.
        </p>
      </section>
    </div>
  );
}

export function AmityBillingScreen() {
  const amity = useAmityConversation();
  useAlloyBreadcrumbs([
    { label: "Amity AI", to: alloyPath("/alloy/amity") },
    { label: "Usage & Billing" }
  ]);
  const state = useResource(
    signal => request<BillingView>("/alloy/amity/billing", "GET", undefined, { signal }),
    "amity-billing",
    { maxAge: 15_000 }
  );
  const billing = state.data;
  return (
    <div className="alloy-amity-page">
      <header className="alloy-amity-heading">
        <div>
          <h1>Usage & Billing</h1>
          <p>Amity AI credits, usage and membership.</p>
        </div>
        <Link className="alloy-primary" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowUpRight size={16} />
        </Link>
      </header>
      <UsageWarnings metric="amity" />
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading && !billing ? (
        <Loading label="Loading Amity AI Billing…" />
      ) : billing ? (
        <>
          <section className="alloy-amity-section">
            <h2>{billing.fullAccess ? "Full Access" : "Available Credits"}</h2>
            {billing.fullAccess ? (
              <p>No credits required. Recorded purchased credits are preserved.</p>
            ) : (
              <>
                <strong className="amity-balance">{creditAmount(billing.balanceCredits)}</strong>
                <dl className="amity-balance-breakdown">
                  <div>
                    <dt>Included Balance</dt>
                    <dd>{creditAmount(billing.includedCredits)}</dd>
                  </div>
                  <div>
                    <dt>Purchased Balance</dt>
                    <dd>{creditAmount(billing.purchasedCredits)}</dd>
                  </div>
                  <div>
                    <dt>Reserved for Requests</dt>
                    <dd>{creditAmount(billing.reservedCredits)}</dd>
                  </div>
                  {billing.reversalDebtCredits > 0 && (
                    <div>
                      <dt>Reversal Adjustment Due</dt>
                      <dd>{creditAmount(billing.reversalDebtCredits)}</dd>
                    </div>
                  )}
                </dl>
                {billing.balanceCredits === 0 && <p>No credits are currently available.</p>}
                {billing.reservedCredits > 0 && (
                  <p>
                    Reserved credits are set aside for requests. Unused reserved credits return to
                    your balance.
                  </p>
                )}
              </>
            )}
          </section>
          <section className="alloy-amity-section">
            <h2>Membership & Allowance</h2>
            {billing.fullAccess ? (
              <p>Your existing full access includes Amity AI without a monthly credit allowance.</p>
            ) : !billing.eligible ? (
              <>
                <p>
                  Amity AI requires Plus or Pro. Free has no included Amity AI actions or credits.
                  Previously purchased access keeps its original terms.
                </p>
                <Link className="alloy-text-action" to={billing.upgradeHref}>
                  Compare Plus and Pro
                </Link>
              </>
            ) : billing.membership?.tier === "legacy" ? (
              <p>Your previous access keeps its original terms.</p>
            ) : billing.membership ? (
              <>
                <p>
                  {billing.membership.tier === "plus"
                    ? "Plus"
                    : billing.membership.tier === "pro"
                      ? "Pro"
                      : billing.membership.tier}{" "}
                  · {creditAmount(billing.membership.monthlyCredits)} credits per month
                </p>
                <p>Included monthly credits do not roll over.</p>
              </>
            ) : (
              <p>No current monthly allowance is recorded.</p>
            )}
            {billing.renewalAt && (
              <p>
                Current Included Credits Expire:{" "}
                <time dateTime={billing.renewalAt}>
                  {new Date(billing.renewalAt).toLocaleDateString()}
                </time>
              </p>
            )}
            {!billing.enabled && <p role="status">Amity AI requests are currently unavailable.</p>}
            {billing.enabled && !billing.fullAccess && (
              <p>Maximum per request: {creditAmount(billing.maximumRequestCredits)} credits</p>
            )}
          </section>
          <section className="alloy-amity-section" aria-labelledby="amity-usage-heading">
            <h2 id="amity-usage-heading">Recent Credit Activity</h2>
            {billing.ledger === undefined ? (
              <p>Credit activity is unavailable.</p>
            ) : billing.ledger.length === 0 ? (
              <p>No credit activity is recorded yet.</p>
            ) : (
              <>
                <p>
                  The latest {billing.ledger.length} recorded events. Reservations are not charges.
                </p>
                <ol className="amity-credit-activity">
                  {billing.ledger.map(entry => (
                    <li key={entry.id}>
                      <div>
                        <strong>{creditActivityLabels[entry.kind] || "Credit Adjustment"}</strong>
                        <time dateTime={entry.createdAt}>
                          {new Date(entry.createdAt).toLocaleString()}
                        </time>
                      </div>
                      <span>
                        {amityCredits(entry.amountMicroUsd)} credits
                        {entry.kind === "spend" && !!entry.releasedMicroUsd && (
                          <small>
                            {amityCredits(entry.releasedMicroUsd)} unused credits released
                          </small>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </>
      ) : (
        !state.error && <p role="status">Amity AI billing is unavailable.</p>
      )}
      <div className="alloy-amity-chat-link">
        <ErrorNotice error={amity.error} />
        <button
          className="alloy-text-action"
          type="button"
          disabled={amity.pending}
          onClick={amity.open}
        >
          {amity.pending ? "Opening…" : "Talk to Amity AI"} <ArrowRight size={16} />
        </button>
      </div>
      <div className="alloy-amity-legal">
        <Link to="/terms" target="_blank" rel="noopener noreferrer">
          Terms of Service <ArrowUpRight size={16} />
        </Link>
        <Link to="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy Policy <ArrowUpRight size={16} />
        </Link>
      </div>
    </div>
  );
}
