import { useEffect, useMemo, useState } from "react";
import { alloyPath } from "../domain/origins";
import { UsageWarnings } from "../components/UsageWarnings";
import { CourseInstruction } from "../courses/CourseInstruction";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import { useAction, useAlloy, useResource } from "./state";
import { watchAmityRequest, type AmityActivity, type AmityProgress } from "./amityStream";
import type { TimelineMessage } from "./delivery";
import { AMITY_PROFILE, AmityWordmark, Avatar, ErrorNotice, Loading } from "./ui";
import { alloyApi, type AmityChange, type Message } from "./api";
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
    request<AmityStatus>(`/alloy/amity/requests/${encodeURIComponent(id)}`, "DELETE"),
  /** Confirms or cancels the change proposed in a request's reply. */
  decide: (id: string, decision: "confirm" | "cancel") =>
    request<AmityChange>(`/alloy/amity/requests/${encodeURIComponent(id)}/change`, "POST", {
      decision
    })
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
        Get 25 free credits a month (Fast mode) once your email is verified. Solo includes 300, Creator includes 400, and Studio includes 1,000 monthly credits with Fast and Deep modes. You won't lose your existing messages.
      </p>
      <Link className="alloy-text-action" to={access.data.upgradeHref}>
        Compare Solo, Creator &amp; Studio
        <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}

/** The member's own Amity AI requests in a conversation, by the message that asked. The last list
 * read stays in use while a newer one loads, so a reply being written never drops off the page. */
export function useAmityRequests(conversationId: string, enabled: boolean) {
  const state = useResource(
    signal => amityApi.requests(conversationId, signal),
    `amity-requests:${conversationId}`,
    { roomId: conversationId, enabled }
  );
  const [kept, setKept] = useState<{ conversationId: string; requests: AmityStatus[] }>();
  const loaded = state.data?.requests;
  useEffect(() => {
    if (loaded) setKept({ conversationId, requests: loaded });
  }, [conversationId, loaded]);
  const requests = loaded || (kept?.conversationId === conversationId ? kept.requests : undefined);
  const byMessage = useMemo(
    () => new Map((requests || []).flatMap(item => (item.message ? [[item.message.id, item]] : []))),
    [requests]
  );
  return { byMessage, refresh: state.refresh };
}

/** The live view of one request, followed while `follow` is set: what Amity AI is doing, and how
 * the request ended. The last view stays after the stream is over. */
function useAmityProgress(id: string | undefined, follow: boolean) {
  const { messaging } = useAlloy();
  const [progress, setProgress] = useState<{ id: string; value: AmityProgress }>();
  useEffect(() => {
    if (!id || !follow) return;
    const stream = watchAmityRequest(id, value => {
      // The delivered answer goes into the conversation in the same step that the status row
      // ends, so the page shows the answer once, the moment it exists. The conversation's own
      // update brings the same message later and changes nothing.
      if (value.message)
        messaging.receive({
          seq: 0,
          type: "message.created",
          conversationId: value.message.conversationId,
          message: value.message
        });
      setProgress({ id, value });
    });
    return () => stream.stop();
  }, [id, follow, messaging]);
  return progress && progress.id === id ? progress.value : undefined;
}

const ACTIVITY_LABELS: Record<AmityActivity, string> = {
  starting: "Thinking…",
  thinking: "Thinking…",
  alloy: "Searching Alloy…",
  foundry: "Searching Foundry…",
  writing: "Writing…",
  finishing: "Writing…"
};
const ENDED_STATES = ["completed", "cancelled", "failed", "unavailable"];
/** A request sent this recently may be running before the request list has caught up with it. */
const JUST_SENT_MS = 5 * 60_000;

/** Amity AI's side of one request while it runs, shown under the message that asked: it appears
 * the moment the message is sent and says what Amity AI is doing. It never shows the answer: the
 * answer appears once, as the delivered message, which takes this row's place. A request that
 * failed says why until its message is deleted. */
export function AmityReply({
  message,
  status,
  answered,
  refresh
}: {
  message: TimelineMessage;
  status?: AmityStatus;
  /** The delivered answer is already in the timeline. */
  answered: boolean;
  refresh: () => Promise<unknown>;
}) {
  const sending = message.delivery === "pending";
  const requestId = message.delivery ? undefined : message.amityRequestId;
  const listedRunning = status
    ? !status.responseMessageId && !ENDED_STATES.includes(status.state)
    : Date.now() - Date.parse(message.createdAt) < JUST_SENT_MS;
  // Stop takes the row away at once; the request is ended behind it.
  const [stopped, setStopped] = useState(false);
  const follow = !!requestId && !answered && listedRunning && !stopped;
  const shown = useAmityProgress(requestId, follow);
  const ended = shown?.ended;
  useEffect(() => {
    if (ended) void refresh();
  }, [ended, refresh]);
  const action = useAction(() => void refresh());
  // Once the request list says the request is over, that is the final word. A request being
  // followed counts as started before its stream has said anything.
  const over =
    status && (ENDED_STATES.includes(status.state) || status.responseMessageId) ? status : undefined;
  const state =
    sending || (follow && !shown && !status)
      ? "queued"
      : over?.state || shown?.state || status?.state;
  if (answered || stopped || (message.delivery && !sending) || !state) return null;
  const delivered = state === "completed" || !!(shown?.responseMessageId || status?.responseMessageId);
  const failed = state === "failed";
  const running = !delivered && !ENDED_STATES.includes(state);
  if ((!running && !failed) || (failed && message.deletedAt)) return null;
  const notice = shown?.error || status?.error;
  const label = running ? notice || ACTIVITY_LABELS[shown?.activity || "starting"] : "";
  return (
    <article
      className="alloy-message alloy-message-group-start alloy-amity-reply"
      aria-busy={running || undefined}
    >
      <Avatar person={AMITY_PROFILE} initials />
      <div className="alloy-message-content">
        <div className="alloy-message-meta">
          <strong>{AMITY_PROFILE.name}</strong>
          {failed ? (
            <small>Could not reply</small>
          ) : (
            label && (
              <small role="status">
                <InlineLoader size={16} label={label} />
              </small>
            )
          )}
        </div>
        {failed && notice && (
          <p className="alloy-error-text" role="status">
            {notice}
          </p>
        )}
        <ErrorNotice error={action.error} />
        {running && requestId && shown?.activity !== "finishing" && (
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              onClick={() => {
                setStopped(true);
                // If the request could not be stopped, the row comes back and says so.
                void action
                  .run(() => amityApi.cancel(requestId))
                  .then(result => {
                    if (!result) setStopped(false);
                  });
              }}
            >
              Stop
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

/** A change Amity AI proposed, under its reply: what it is, the exact data, and Confirm or
 * Cancel. Nothing is changed until the member confirms, and the outcome then shows here. */
export function AmityChangeCard({ message }: { message: Message }) {
  const action = useAction();
  // The member's answer shows at once; the saved state follows from the server.
  const [answered, setAnswered] = useState<AmityChange>();
  const saved = message.amityChange,
    requestId = message.amityRequestId;
  if (!saved || !requestId) return null;
  const change = saved.state === "pending" && answered ? answered : saved;
  const decide = (decision: "confirm" | "cancel") => {
    setAnswered({ ...saved, state: decision === "confirm" ? "running" : "cancelled" });
    void action
      .run(() => amityApi.decide(requestId, decision))
      .then(result => setAnswered(result));
  };
  return (
    <section className="alloy-amity-change" aria-label="Proposed Change">
      <strong>{change.title}</strong>
      {change.summary && <p>{change.summary}</p>}
      {/* The exact data, always in view: it is what the member is agreeing to, not the summary. */}
      <small className="alloy-muted">What Will Be Sent</small>
      <pre>{change.details}</pre>
      {change.state === "pending" ? (
        <>
          {change.destructive && <p className="alloy-error-text">This cannot be undone.</p>}
          <div className="alloy-actions">
            <button type="button" className="alloy-primary" onClick={() => decide("confirm")}>
              Confirm
            </button>
            <button type="button" className="alloy-secondary" onClick={() => decide("cancel")}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <p role="status">
          {change.state === "running" ? (
            <InlineLoader size={16} label="Making This Change…" />
          ) : change.state === "done" ? (
            "Done"
          ) : change.state === "cancelled" ? (
            "Cancelled"
          ) : (
            "Not Made"
          )}
        </p>
      )}
      {change.outcome && <p className="alloy-muted">{change.outcome}</p>}
      <ErrorNotice error={action.error} />
    </section>
  );
}

/** Foundry's own sites: the only places an answer may link to. */
const FOUNDRY_SITES = ["https://joinfoundry.xyz", "https://alloy.joinfoundry.xyz", "https://glint.joinfoundry.xyz"];
/** Assistant output is a small text-markup vocabulary, never HTML or arbitrary URLs. */
function amityInline(text: string) {
  return text
    .split(
      /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles)\/[^\s)]+\)|\[[^\]\n]{1,160}\]\(https:\/\/(?:alloy\.|glint\.)?joinfoundry\.xyz\/[^\s)]*\))/g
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
      // Any other page on Foundry's own sites, such as a game's Glint Studio page, opens in a new tab.
      const site = piece.match(/^\[([^\]\n]{1,160})\]\((https:\/\/[^\s)]+)\)$/);
      if (site && URL.canParse(site[2])) {
        const target = new URL(site[2]);
        if (
          FOUNDRY_SITES.includes(target.origin) &&
          !target.username &&
          !target.password &&
          !/%(?:2f|5c)/i.test(target.pathname)
        )
          return (
            <a key={index} href={target.href} target="_blank" rel="noopener noreferrer">
              {site[1]}
            </a>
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
  monthlyCapCredits?: number | null;
  monthSpentCredits?: number;
  capWarning80?: boolean;
  renewalAt?: string;
  ledger?: {
    id: string;
    requestId?: string;
    operationId?: string;
    kind: "grant" | "reserve" | "spend" | "release" | "payment-adjustment";
    amountMicroUsd: number;
    releasedMicroUsd?: number;
    balanceAfterMicroUsd?: number;
    model?: string;
    rateCardVersion?: string;
    inputTokens?: number;
    outputTokens?: number;
    conversationId?: string;
    audience?: string;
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
    body: "Describe who or what you need, with any filters. Amity AI searches Foundry profiles, projects and listings."
  },
  {
    title: "Prepare a Coding-Agent Handoff",
    body: "Turn a discussion into a brief you can paste into your coding assistant. Amity AI only writes the brief and won't run code or edit repositories."
  },
  {
    title: "Work Through a Development Problem",
    body: "Get troubleshooting help that keeps confirmed facts apart from guesses."
  },
  {
    title: "Ask About Your Own Account",
    body: "In your private Amity AI chat, ask about your games, listings, stores, projects, courses, purchases, sales and inbox across Foundry, Learning and Glint."
  },
  {
    title: "Make Changes With Your OK",
    body: "Ask Amity AI to update a listing, game details, a post, or a Kanban card. You review and confirm every change before it is applied."
  }
] as const;

/** Opens the member's one Amity AI conversation, creating it on first use. */
function useAmityConversation() {
  const navigate = useNavigate(),
    action = useAction(),
    alloy = useAlloy();
  const existing = alloy.home?.conversations.find(item => item.service === "amity")?.id;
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
  // Amity's wordmark is the page title, so the context bar adds no crumb repeating it.
  useAlloyBreadcrumbs([]);
  return (
    <div className="alloy-page alloy-pane-page alloy-amity-page alloy-amity-intro">
      <header className="alloy-page-title alloy-amity-heading">
        <div>
          <h1>
            <AmityWordmark className="alloy-amity-heading-wordmark" height={24} />
          </h1>
          <p className="alloy-page-description">
            Alloy’s assistant for your conversations and for finding work and people on Foundry.
          </p>
        </div>
        <div className="alloy-amity-intro-actions">
          <Link className="alloy-text-action" to={alloyPath("/alloy/amity/usage")}>
            Usage <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="alloy-primary"
            disabled={amity.pending}
            aria-busy={amity.pending || undefined}
            onClick={amity.open}
          >
            {amity.pending ? "Opening…" : "Open Amity AI"}
          </button>
        </div>
      </header>
      <div className="alloy-pane-body">
        <AmityMembershipNotice />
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
            A Hub owner can turn Amity AI on for a Room. Start a message with <code>/amity</code>{" "}
            to ask there. The reply is shared with the Room and uses the asker’s credits.
          </p>
        </section>
        <section className="alloy-amity-section" aria-labelledby="amity-limits-heading">
          <h2 id="amity-limits-heading">What Amity AI Does Not Do</h2>
          <p>
            Amity AI cannot browse the web, run code, generate images, edit repositories, make
            payments, or change security and account settings. Any account edit requires your
            confirmation, and shared Rooms only access that Room and public listings.
          </p>
        </section>
      </div>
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
  const [capInput, setCapInput] = useState("");
  const [capBusy, setCapBusy] = useState(false);
  const [capMessage, setCapMessage] = useState("");
  useEffect(() => {
    if (usage?.monthlyCapCredits !== undefined) {
      setCapInput(usage.monthlyCapCredits === null ? "" : String(usage.monthlyCapCredits));
    }
  }, [usage?.monthlyCapCredits]);
  const saveCap = async (clear = false) => {
    setCapBusy(true);
    setCapMessage("");
    try {
      const value = clear || !capInput.trim() ? null : Number(capInput.trim());
      if (value !== null && (!Number.isFinite(value) || value < 1 || value > 100_000)) {
        setCapMessage("Enter a cap between 1 and 100,000 credits, or leave empty for no cap.");
        return;
      }
      await request<UsageView>("/alloy/amity/spending-cap", "PUT", { monthlyCapCredits: value });
      await state.refresh();
      setCapMessage(value === null ? "Monthly spending cap removed." : `Monthly cap saved (${creditAmount(value)} credits / $${(value * 0.01).toFixed(2)}).`);
    } catch (error) {
      setCapMessage(error instanceof Error ? error.message : "Could not update spending cap.");
    } finally {
      setCapBusy(false);
    }
  };
  const usdLabel = (microUsd: number) => {
    const usd = Math.abs(microUsd) / 1_000_000;
    return usd > 0 && usd < 0.01 ? "<$0.01" : `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  return (
    <div className="alloy-page alloy-pane-page alloy-amity-page">
      <header className="alloy-page-title alloy-amity-heading">
        <div>
          <h1>Amity AI Usage</h1>
          <p className="alloy-page-description">Amity AI credits, usage and membership.</p>
        </div>
        <Link className="alloy-secondary" to="/workspace/billing?tab=plan">
          Manage Membership <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>
      <div className="alloy-pane-body">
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
                  <strong className="amity-balance">
                    {creditAmount(usage.balanceCredits)}{" "}
                    <small>({usdLabel(usage.balanceMicroUsd)} processing value)</small>
                  </strong>
                  {usage.capWarning80 && usage.monthlyCapCredits && (
                    <p role="status">
                      Monthly spending cap notice: {creditAmount(usage.monthSpentCredits || 0)} of{" "}
                      {creditAmount(usage.monthlyCapCredits)} credits ($
                      {((usage.monthSpentCredits || 0) * 0.01).toFixed(2)} of $
                      {(usage.monthlyCapCredits * 0.01).toFixed(2)}) used this month.
                    </p>
                  )}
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
                      Credits are set aside while Amity AI writes a reply. Whatever the reply does
                      not use comes back to your balance.
                    </p>
                  )}
                </>
              )}
            </section>
            <section className="alloy-amity-section">
              <h2>Membership & Allowance</h2>
              {usage.fullAccess ? (
                <p>Your full access plan includes Amity AI with no credit limits.</p>
              ) : !usage.eligible ? (
                <>
                  <p>
                    Verify your account email to get 25 free Amity AI credits each month (Fast mode). Solo includes 300, Creator includes 400, and Studio includes 1,000 monthly credits with Fast and Deep modes.
                  </p>
                  <Link className="alloy-text-action" to={usage.upgradeHref}>
                    Compare Solo, Creator &amp; Studio
                  </Link>
                </>
              ) : usage.membership?.tier === "legacy" ? (
                <p>Your legacy plan remains on its original Amity AI terms.</p>
              ) : usage.membership ? (
                <>
                  <p>
                    {usage.membership.tier === "solo"
                      ? "Solo"
                      : usage.membership.tier === "creator"
                        ? "Creator"
                        : usage.membership.tier === "studio"
                          ? "Studio"
                          : usage.membership.tier === "custom"
                            ? "Custom Plan"
                            : usage.membership.tier === "plus"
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
                <p>You don't have a monthly credit allowance.</p>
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
                  Each reply is charged for what it uses, at Anthropic’s per-token prices.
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
                  You need enough credits to cover a request's estimated cost. We hold up to the
                  request's maximum while Amity AI replies and immediately return any unused
                  credits.
                </p>
                <p>
                  If a reply hits its credit hold before finishing, it stops and you pay only for
                  what was used. You aren't charged if Amity AI fails or usage can't be verified.
                </p>
              </section>
            )}
            {!usage.fullAccess && usage.eligible && (
              <section className="alloy-amity-section">
                <h2>Buy Credit Pack</h2>
                <p>
                  250 credits for $5 or 600 credits for $10 (one-time purchase). Pack credits never
                  expire and are spent after your monthly allowance.
                </p>
                <Link className="alloy-text-action" to="/workspace/billing" target="_blank">
                  Buy in Foundry Billing
                  <ArrowUpRight size={16} />
                </Link>
              </section>
            )}
            {!usage.fullAccess && usage.eligible && (
              <section className="alloy-amity-section" aria-labelledby="amity-cap-heading">
                <h2 id="amity-cap-heading">Monthly Spending Cap</h2>
                <p>
                  Set a monthly credit limit for Amity AI. We'll alert you at 80% and pause new
                  requests at 100% without losing your unsent draft. Spent this month:{" "}
                  <strong>
                    {creditAmount(usage.monthSpentCredits || 0)} credits ($
                    {((usage.monthSpentCredits || 0) * 0.01).toFixed(2)})
                  </strong>
                  .
                </p>
                <div className="actions">
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    value={capInput}
                    placeholder="No monthly cap"
                    aria-label="Monthly spending cap in credits"
                    onChange={e => setCapInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="alloy-secondary"
                    disabled={capBusy}
                    onClick={() => void saveCap(false)}
                  >
                    Save Cap
                  </button>
                  {usage.monthlyCapCredits !== null && usage.monthlyCapCredits !== undefined && (
                    <button
                      type="button"
                      className="alloy-text-action"
                      disabled={capBusy}
                      onClick={() => void saveCap(true)}
                    >
                      Remove Cap
                    </button>
                  )}
                </div>
                {capMessage && <p role="status">{capMessage}</p>}
              </section>
            )}
            <section className="alloy-amity-section" aria-labelledby="amity-usage-heading">
              <h2 id="amity-usage-heading">Recent Credit Activity</h2>
              {usage.ledger === undefined ? (
                <p>Credit activity is unavailable.</p>
              ) : usage.ledger.length === 0 ? (
                <p>No credit activity yet.</p>
              ) : (
                <>
                  <p>Your latest {usage.ledger.length} credit transactions.</p>
                  <ol className="amity-credit-activity">
                    {usage.ledger.map(entry => (
                      <li key={entry.id}>
                        <div>
                          <strong>{creditActivityLabels[entry.kind] || "Credit Adjustment"}</strong>
                          <time dateTime={entry.createdAt}>
                            {new Date(entry.createdAt).toLocaleString()}
                          </time>
                          {entry.kind === "spend" && (
                            <small>
                              {[
                                entry.operationId || entry.requestId
                                  ? `Op ${entry.operationId || entry.requestId}`
                                  : null,
                                entry.model ? `Model ${entry.model}` : null,
                                typeof entry.inputTokens === "number" ||
                                typeof entry.outputTokens === "number"
                                  ? `${entry.inputTokens ?? 0} in / ${entry.outputTokens ?? 0} out tokens`
                                  : null,
                                entry.rateCardVersion ? `Rate ${entry.rateCardVersion}` : null,
                                typeof entry.balanceAfterMicroUsd === "number"
                                  ? `Remaining ${amityCredits(entry.balanceAfterMicroUsd)} cr (${usdLabel(entry.balanceAfterMicroUsd)})`
                                  : null
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </small>
                          )}
                        </div>
                        <span>
                          {amityCredits(entry.amountMicroUsd)} credits (
                          {usdLabel(entry.amountMicroUsd)})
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
