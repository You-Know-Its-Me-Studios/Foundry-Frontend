import { alloyPath } from "../domain/origins";
import { UsageWarnings } from "../components/MembershipTools";
import { CourseInstruction } from "../courses/CourseInstruction";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useResource } from "./state";
import { ErrorNotice, FLUX_AVATAR, Loading } from "./ui";
import { useAlloyAccess } from "./access";
import { alloyApi } from "./api";
import "./settings.css";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";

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
  const access = useResource(
    (signal) =>
      request<{ eligible: boolean; upgradeHref: string }>(
        "/alloy/flux/access",
        "GET",
        undefined,
        { signal },
      ),
    `flux-membership-access:${person?.id}`,
  );
  if (access.error)
    return (
      <ErrorNotice error={access.error} retry={() => void access.refresh()} />
    );
  if (!access.data || access.data.eligible) return null;
  return (
    <div className="alloy-callout" role="status">
      <strong>Flux requires Plus or Pro.</strong>
      <p>
        Free has no included Flux actions or credits. Your existing messages and
        previously purchased access are preserved.
      </p>
      <Link className="alloy-text-action" to={access.data.upgradeHref}>
        Compare Plus and Pro
        <ArrowUpRight size={16} />
      </Link>
    </div>
  );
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
function fluxInline(text: string) {
  return text
    .split(
      /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\))/g,
    )
    .map((piece, index) => {
      if (/^`[^`]+`$/.test(piece))
        return <code key={index}>{piece.slice(1, -1)}</code>;
      if (/^\*\*[^*]+\*\*$/.test(piece))
        return <strong key={index}>{piece.slice(2, -2)}</strong>;
      const link = piece.match(
        /^\[([^\]\n]{1,160})\]\(((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+)\)$/,
      );
      if (link) {
        const target = new URL(link[2], "https://joinfoundry.xyz");
        if (
          target.origin === "https://joinfoundry.xyz" &&
          /^\/(?:alloy|projects|people|marketplace|learning|profiles)\//.test(
            target.pathname,
          ) &&
          !/%(?:2f|5c)/i.test(target.pathname)
        )
          return (
            <Link
              key={index}
              to={`${target.pathname}${target.search}${target.hash}`}
            >
              {link[1]}
            </Link>
          );
      }
      return piece;
    });
}
export function FluxAnswer({ body }: { body: string }) {
  return (
    <CourseInstruction
      text={body}
      renderInline={fluxInline}
      className="alloy-flux-answer"
    />
  );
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
  "payment-adjustment": "Payment Adjustment",
};
/** What Flux does today. Each entry maps to a capability the service actually has. */
const FLUX_USES = [
  { title: "Recall What Was Decided", body: "Ask about earlier discussions and get an answer linked to the messages and contributions it came from. Flux reads only conversations you can open." },
  { title: "Find People, Projects and Listings", body: "Describe who or what you need. Flux searches eligible Foundry profiles, projects and listings and applies the filters you give it." },
  { title: "Prepare a Coding-Agent Handoff", body: "Turn a discussion into a brief you can paste into Codex or Claude Code. Flux writes the brief; it does not run code or change a repository." },
  { title: "Work Through a Development Problem", body: "Get an explanation that separates what was observed from what is still a guess." },
] as const;

/** Opens the member's one Flux conversation, creating it on first use. */
function useFluxConversation() {
  const navigate = useNavigate(), action = useAction(), access = useAlloyAccess();
  const existing = access.data?.fluxConversationId;
  const open = () => {
    if (existing) { navigate(alloyPath(`/alloy/messages/${existing}`)); return; }
    void action.run(async () => {
      const conversation = await alloyApi.fluxConversation();
      navigate(alloyPath(`/alloy/messages/${conversation.id}`));
    });
  };
  return { existing, open, pending: action.pending, error: action.error };
}

export function FluxScreen() {
  const flux = useFluxConversation();
  useAlloyBreadcrumbs([{ label: "Flux AI" }]);
  return (
    <div className="alloy-flux-page alloy-flux-intro">
      <header className="alloy-flux-heading">
        <div>
          <h1><img src={FLUX_AVATAR} alt="" width={36} height={36} />Flux AI</h1>
          <p>Alloy’s assistant for your conversations and for finding work and people on Foundry.</p>
        </div>
      </header>
      <FluxMembershipNotice />
      <div className="alloy-actions alloy-flux-intro-actions">
        <button type="button" className="alloy-primary" disabled={flux.pending} aria-busy={flux.pending || undefined} onClick={flux.open}>
          {flux.pending ? <InlineLoader label="Opening…" /> : "Talk to Flux"}
        </button>
        {flux.existing && (
          <Link className="alloy-secondary" to={alloyPath(`/alloy/messages/${flux.existing}`)}>
            Continue Existing Conversation <ArrowRight size={16} />
          </Link>
        )}
        <Link className="alloy-text-action" to={alloyPath("/alloy/flux/billing")}>
          Usage &amp; Billing <ArrowRight size={16} />
        </Link>
      </div>
      <ErrorNotice error={flux.error} />
      <section className="alloy-flux-section" aria-labelledby="flux-uses-heading">
        <h2 id="flux-uses-heading">What You Can Ask</h2>
        <ul className="alloy-flux-uses">
          {FLUX_USES.map((use) => (
            <li key={use.title}>
              <h3>{use.title}</h3>
              <p>{use.body}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="alloy-flux-section" aria-labelledby="flux-rooms-heading">
        <h2 id="flux-rooms-heading">Flux in Hub Rooms</h2>
        <p>A Hub owner can turn Flux on for a Room. Start a message with <code>/flux</code> to ask there. The reply is shared with the Room and uses the asker’s credits.</p>
      </section>
      <section className="alloy-flux-section" aria-labelledby="flux-limits-heading">
        <h2 id="flux-limits-heading">What Flux Does Not Do</h2>
        <p>Flux does not browse the web, run code, generate images or edit files and repositories.</p>
      </section>
    </div>
  );
}

export function FluxBillingScreen() {
  const flux = useFluxConversation();
  useAlloyBreadcrumbs([
    { label: "Flux AI", to: alloyPath("/alloy/flux") },
    { label: "Usage & Billing" },
  ]);
  const state = useResource(
    (signal) =>
      request<BillingView>("/alloy/flux/billing", "GET", undefined, { signal }),
    "flux-billing",
    { maxAge: 15_000 },
  );
  const billing = state.data;
  return (
    <div className="alloy-flux-page">
      <header className="alloy-flux-heading">
        <div>
          <h1>Usage & Billing</h1>
          <p>Flux credits, usage and membership.</p>
        </div>
        <Link className="alloy-primary" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowUpRight size={16} />
        </Link>
      </header>
      <UsageWarnings metric="flux" />
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading && !billing ? (
        <Loading label="Loading Flux Billing…" />
      ) : billing ? (
        <>
          <section className="alloy-flux-section">
            <h2>{billing.fullAccess ? "Full Access" : "Available Credits"}</h2>
            {billing.fullAccess ? (
              <p>
                No credits required. Recorded purchased credits are preserved.
              </p>
            ) : (
              <>
                <strong className="flux-balance">
                  {creditAmount(billing.balanceCredits)}
                </strong>
                <dl className="flux-balance-breakdown">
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
                {billing.balanceCredits === 0 && (
                  <p>No credits are currently available.</p>
                )}
                {billing.reservedCredits > 0 && (
                  <p>
                    Reserved credits are set aside for requests. Unused reserved
                    credits return to your balance.
                  </p>
                )}
              </>
            )}
          </section>
          <section className="alloy-flux-section">
            <h2>Membership & Allowance</h2>
            {billing.fullAccess ? (
              <p>
                Your existing full access includes Flux without a monthly credit
                allowance.
              </p>
            ) : !billing.eligible ? (
              <>
                <p>
                  Flux requires Plus or Pro. Free has no included Flux actions
                  or credits. Previously purchased access keeps its original
                  terms.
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
                  · {creditAmount(billing.membership.monthlyCredits)} credits
                  per month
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
            {!billing.enabled && (
              <p role="status">Flux requests are currently unavailable.</p>
            )}
            {billing.enabled && !billing.fullAccess && (
              <p>
                Maximum per request:{" "}
                {creditAmount(billing.maximumRequestCredits)} credits
              </p>
            )}
          </section>
          <section
            className="alloy-flux-section"
            aria-labelledby="flux-usage-heading"
          >
            <h2 id="flux-usage-heading">Recent Credit Activity</h2>
            {billing.ledger === undefined ? (
              <p>Credit activity is unavailable.</p>
            ) : billing.ledger.length === 0 ? (
              <p>No credit activity is recorded yet.</p>
            ) : (
              <>
                <p>
                  The latest {billing.ledger.length} recorded events.
                  Reservations are not charges.
                </p>
                <ol className="flux-credit-activity">
                  {billing.ledger.map((entry) => (
                    <li key={entry.id}>
                      <div>
                        <strong>
                          {creditActivityLabels[entry.kind] ||
                            "Credit Adjustment"}
                        </strong>
                        <time dateTime={entry.createdAt}>
                          {new Date(entry.createdAt).toLocaleString()}
                        </time>
                      </div>
                      <span>
                        {fluxCredits(entry.amountMicroUsd)} credits
                        {entry.kind === "spend" && !!entry.releasedMicroUsd && (
                          <small>
                            {fluxCredits(entry.releasedMicroUsd)} unused credits
                            released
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
        !state.error && <p role="status">Flux billing is unavailable.</p>
      )}
      <div className="alloy-flux-chat-link">
        <ErrorNotice error={flux.error} />
        <button
          className="alloy-text-action"
          type="button"
          disabled={flux.pending}
          onClick={flux.open}
        >
          {flux.pending ? <InlineLoader label="Opening…" /> : "Talk to Flux"}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="alloy-flux-legal">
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
