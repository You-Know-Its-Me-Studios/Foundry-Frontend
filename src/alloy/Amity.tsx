import { useEffect } from "react";
import { alloyPath } from "../domain/origins";
import { UsageWarnings } from "../components/MembershipTools";
import { CourseInstruction } from "../courses/CourseInstruction";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useResource } from "./state";
import { AMITY_PROFILE, AmityWordmark, Avatar, ErrorNotice, Loading } from "./ui";
import { useAlloyAccess } from "./access";
import { alloyApi } from "./api";
import "./settings.css";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";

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
  quote: (conversationId: string, body: string, signal: AbortSignal, mode: AmityMode = "fast") =>
    request<AmityQuote>("/alloy/amity/quote", "POST", { conversationId, body, mode }, { signal }),
  submit: (input: {
    conversationId: string;
    body: string;
    clientId: string;
    maxChargeUnits: number;
    threadId?: string;
    mode?: AmityMode;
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
/** Credits to two decimal places; an amount too small to show that way reads as under 0.01. */
const creditAmount = (credits: number) =>
  credits !== 0 && Math.abs(credits) < 0.01
    ? `<${(0.01).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
    : credits.toLocaleString(undefined, { maximumFractionDigits: 2 });
/** Amity AI accounts in units of 1/10,000 of a credit. */
export const amityCredits = (units: number) => creditAmount(units / 10000);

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
      <strong>Verify your email to use Amity AI.</strong>
      <p>
        Verify your account email to get 25 free Amity AI credits each month (Fast mode). Plus includes 400 and Pro 1,000 credits a month, with Fast and Deep modes. Your existing messages are preserved.
      </p>
      <Link className="alloy-text-action" to={access.data.upgradeHref}>
        Compare Plus and Pro
        <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}

/** Amity AI replies still being written in this timeline (the main one, or one thread), shown
 * where the finished reply will appear. */
export function AmityRequestActivity({
  conversationId,
  threadId
}: {
  conversationId: string;
  threadId?: string;
}) {
  const state = useResource(
    signal => amityApi.requests(conversationId, signal),
    `amity-requests:${conversationId}`,
    { roomId: conversationId }
  );
  const action = useAction(state.refresh);
  const requests = (state.data?.requests || []).filter(
    item =>
      !item.responseMessageId &&
      item.state !== "completed" &&
      item.state !== "cancelled" &&
      (item.message?.threadId || undefined) === threadId
  );
  if (!requests.length && !state.error) return null;
  return (
    <>
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {requests.slice(0, 3).map(item => (
        <article className="alloy-message alloy-amity-pending-reply" data-surface="amity" key={item.id}>
          <Avatar person={AMITY_PROFILE} />
          <div className="alloy-message-content">
            <div className="alloy-message-meta">
              <strong>{AMITY_PROFILE.name}</strong>
              {item.state === "failed" ? (
                <small>Could not reply</small>
              ) : (
                <InlineLoader size={16} label="Writing a reply…" />
              )}
            </div>
            {item.partialText && <AmityAnswer body={item.partialText} />}
            {item.error && (
              <p className="alloy-error-text" role="status">
                {item.error}
              </p>
            )}
            {item.state !== "failed" && (
              <div className="alloy-actions">
                <button
                  type="button"
                  className="alloy-secondary"
                  disabled={action.pending}
                  onClick={() => void action.run(() => amityApi.cancel(item.id))}
                >
                  Cancel Request
                </button>
              </div>
            )}
          </div>
        </article>
      ))}
    </>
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

type UsageView = {
  allowedModes?: AmityMode[];
  eligible: boolean;
  upgradeHref: string;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  /** What a typical request usually costs in each mode, and the most it can cost, in credits. */
  requestCredits?: Record<AmityMode, { usual: number; most: number }>;
  enabled: boolean;
  fullAccess: boolean;
  balanceMicroUsd: number;
  balanceCredits: number;
  includedCredits: number;
  packCredits?: number;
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
const creditActivityLabels = {
  grant: "Credits Added",
  reserve: "Set Aside for a Reply",
  spend: "Amity AI Reply",
  release: "Unused Credits Returned",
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
    <div className="alloy-amity-page alloy-amity-intro" data-surface="amity">
      <header className="alloy-amity-heading">
        <div>
          <h1>
            <AmityWordmark className="alloy-amity-heading-wordmark" height={48} />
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
          {amity.pending ? "Opening…" : "Open Amity AI"}
        </button>
        <Link className="alloy-text-action" to={alloyPath("/alloy/amity/usage")}>
          Usage <ArrowRight size={16} />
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

export function AmityUsageScreen() {
  const amity = useAmityConversation();
  useAlloyBreadcrumbs([
    { label: "Amity AI", to: alloyPath("/alloy/amity") },
    { label: "Usage" }
  ]);
  const state = useResource(
    signal => request<UsageView>("/alloy/amity/usage", "GET", undefined, { signal }),
    "amity-usage",
    { maxAge: 15_000 }
  );
  const usage = state.data;
  return (
    <div className="alloy-amity-page" data-surface="amity">
      <header className="alloy-amity-heading">
        <div>
          <h1>Usage</h1>
          <p>Amity AI credits, usage and membership.</p>
        </div>
        <Link className="alloy-primary" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowUpRight size={16} />
        </Link>
      </header>
      <UsageWarnings metric="amity" />
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading && !usage ? (
        <Loading label="Loading Amity AI Usage…" />
      ) : usage ? (
        <>
          <section className="alloy-amity-section">
            <h2>{usage.fullAccess ? "Full Access" : "Available Credits"}</h2>
            {usage.fullAccess ? (
              <p>No credits required.</p>
            ) : (
              <>
                <strong className="amity-balance">{creditAmount(usage.balanceCredits)}</strong>
                <dl className="amity-balance-breakdown">
                  <div>
                    <dt>Included Balance</dt>
                    <dd>{creditAmount(usage.includedCredits)}</dd>
                  </div>
                  {!!usage.packCredits && (
                    <div>
                      <dt>Pack Credits (Never Expire)</dt>
                      <dd>{creditAmount(usage.packCredits)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Set Aside for Replies in Progress</dt>
                    <dd>{creditAmount(usage.reservedCredits)}</dd>
                  </div>
                  {usage.reversalDebtCredits > 0 && (
                    <div>
                      <dt>Owed After a Refund</dt>
                      <dd>{creditAmount(usage.reversalDebtCredits)}</dd>
                    </div>
                  )}
                </dl>
                {usage.balanceCredits === 0 && <p>No credits are currently available.</p>}
                {usage.reservedCredits > 0 && (
                  <p>
                    Credits are set aside while Amity AI writes a reply. Whatever the reply does not
                    use comes back to your balance.
                  </p>
                )}
              </>
            )}
          </section>
          <section className="alloy-amity-section">
            <h2>Membership & Allowance</h2>
            {usage.fullAccess ? (
              <p>Your existing full access includes Amity AI without a monthly credit allowance.</p>
            ) : !usage.eligible ? (
              <>
                <p>
                  Verify your account email to get 25 free Amity AI credits each month (Fast mode). Plus includes 400 and Pro 1,000 credits a month, with Fast and Deep modes.
                </p>
                <Link className="alloy-text-action" to={usage.upgradeHref}>
                  Compare Plus and Pro
                </Link>
              </>
            ) : usage.membership?.tier === "legacy" ? (
              <p>Your previous access keeps its original terms.</p>
            ) : usage.membership ? (
              <>
                <p>
                  {usage.membership.tier === "plus"
                    ? "Plus"
                    : usage.membership.tier === "pro"
                      ? "Pro"
                      : usage.membership.tier === "free"
                        ? "Free"
                        : usage.membership.tier}{" "}
                  · {creditAmount(usage.membership.monthlyCredits)} credits per month ·{" "}
                  {usage.membership.tier === "free" ? "Fast mode" : "Fast and Deep modes"}
                </p>
                <p>Included monthly credits do not roll over.</p>
              </>
            ) : (
              <p>No current monthly allowance is recorded.</p>
            )}
            {usage.renewalAt && (
              <p>
                Current Included Credits Expire:{" "}
                <time dateTime={usage.renewalAt}>
                  {new Date(usage.renewalAt).toLocaleDateString()}
                </time>
              </p>
            )}
            {!usage.enabled && <p role="status">Amity AI requests are currently unavailable.</p>}
          </section>
          {usage.enabled && !usage.fullAccess && usage.requestCredits && (
            <section className="alloy-amity-section" aria-labelledby="amity-charges-heading">
              <h2 id="amity-charges-heading">How Credits Are Charged</h2>
              <p>
                Each reply is charged for what it actually uses, at Anthropic’s per-token prices.
                One credit covers $0.01 of processing.
              </p>
              <ul>
                {(usage.allowedModes || ["fast"]).map(mode => (
                  <li key={mode}>
                    {mode === "deep" ? "Deep" : "Fast"}: usually about{" "}
                    {creditAmount(usage.requestCredits![mode].usual)} credits, never more than{" "}
                    {creditAmount(usage.requestCredits![mode].most)}.
                  </li>
                ))}
              </ul>
              <p>Replies that look things up in Alloy or Foundry cost more than replies that don’t.</p>
              <p>
                To send a request, your available credits need to cover its likely cost. Its
                maximum, or your available credits if that’s less, is set aside while the reply is
                written, and whatever the reply doesn’t use comes back as soon as it finishes.
              </p>
              <p>
                If a reply uses everything set aside before it finishes, it stops and you’re charged
                for what it used. If Amity AI fails or can’t confirm what a reply used, you’re not
                charged.
              </p>
            </section>
          )}
          {!usage.fullAccess && usage.eligible && (
            <section className="alloy-amity-section">
              <h2>Buy Credit Pack</h2>
              <p>
                250 credits for $5 or 600 credits for $10, one-time. Pack credits never expire and
                are used after your monthly credits. Checkout runs in Foundry Billing.
              </p>
              <Link className="alloy-text-action" to="/workspace/billing" target="_blank">
                Buy in Foundry Billing
                <ArrowUpRight size={16} />
              </Link>
            </section>
          )}
          <section className="alloy-amity-section" aria-labelledby="amity-usage-heading">
            <h2 id="amity-usage-heading">Recent Credit Activity</h2>
            {usage.ledger === undefined ? (
              <p>Credit activity is unavailable.</p>
            ) : usage.ledger.length === 0 ? (
              <p>No credit activity is recorded yet.</p>
            ) : (
              <>
                <p>
                  Your latest {usage.ledger.length} credit changes. Credits set aside for a reply
                  are not spent until the reply uses them.
                </p>
                <ol className="amity-credit-activity">
                  {usage.ledger.map(entry => (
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
                            {amityCredits(entry.releasedMicroUsd)} unused credits returned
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
        !state.error && <p role="status">Amity AI usage is unavailable.</p>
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

/** What the next Amity AI request in this mode usually costs and the most it can cost, shown in
 * the composer before sending. Complimentary access is not charged, so it shows nothing. */
export function AmityCostNote({ mode }: { mode: AmityMode }) {
  const usage = useResource(
    signal => request<UsageView>("/alloy/amity/usage", "GET", undefined, { signal }),
    "amity-usage",
    { maxAge: 15_000 }
  );
  const cost = usage.data?.requestCredits?.[mode];
  if (!usage.data?.enabled || usage.data.fullAccess || !cost) return null;
  return (
    <small className="alloy-composer-status">
      Usually about {creditAmount(cost.usual)} credits, never more than {creditAmount(cost.most)}.
      You’re charged only for what the reply uses.
    </small>
  );
}

/** Fast or Deep for the next Amity AI request. With only Fast available there is nothing to
 * choose, so the control stays out of the composer. */
export function AmityModeSelect({ value, onChange }: { value: AmityMode; onChange: (mode: AmityMode) => void }) {
  const usage = useResource(
    signal => request<UsageView>("/alloy/amity/usage", "GET", undefined, { signal }),
    "amity-usage",
    { maxAge: 15_000 }
  );
  const deep = usage.data?.allowedModes?.includes("deep") ?? false;
  useEffect(() => {
    if (value === "deep" && usage.data && !deep) onChange("fast");
  }, [value, deep, usage.data, onChange]);
  if (!deep) return null;
  return (
    <div className="alloy-amity-mode" role="radiogroup" aria-label="Amity AI Mode">
      {(
        [
          ["fast", "Fast"],
          ["deep", "Deep"]
        ] as const
      ).map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          className={value === mode ? "is-selected" : undefined}
          onClick={() => onChange(mode)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
