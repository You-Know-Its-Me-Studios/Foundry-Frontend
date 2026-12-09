import { ArrowUp, Plus, Stop, X } from "@/components/icons";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent
} from "react";
import { createPortal } from "react-dom";
import { watchAmityRequest, type AmityActivity, type AmityProgress } from "../alloy/amityStream";
import type { AmityChange, Conversation, Message } from "../alloy/api";
import { useApp } from "../app/state";
import { useTheme } from "../app/theme";
import { Link } from "../components/ApplicationNavigation";
import { InlineLoader } from "../components/loading/Loaders";
import { ALLOY_ORIGIN, FOUNDRY_ORIGIN, alloyPath, glintPath } from "../domain/origins";
import { ServiceError } from "../domain/models";
import type { WorkspaceSummary } from "../services/workspace";
import { AmityAnswerText } from "./AmityAnswerText";
import "./amity-widget.css";
import type { Application } from "../services/application";
import {
  amityWidgetApi,
  amityWidgetApplication,
  closeAmityWidget,
  formatAmityCredits,
  formatAmityUsd,
  formatCreditBalance,
  formatCreditsUsd,
  setAmityAvailabilityUsage,
  type AmityMode,
  type AmityQuote,
  type AmityStatus,
  type AmityUsageSummary,
  type AmityWidgetSurface
} from "./amityWidgetStore";

const AMITY_SENDER_ID = "amity-ai";
const ENDED_STATES = new Set(["completed", "cancelled", "failed", "unavailable"]);
const JUST_SENT_MS = 5 * 60_000;

const ACTIVITY_LABELS: Record<AmityActivity, string> = {
  starting: "Thinking…",
  thinking: "Thinking…",
  alloy: "Searching Alloy…",
  foundry: "Searching Foundry…",
  writing: "Writing…",
  finishing: "Writing…"
};

const FOUNDRY_NEWCOMER_STARTERS: readonly string[] = [
  "Summarize blockers across my active Hubs",
  "Check my latest Package X-Ray warnings",
  "Pull open test reports for my build"
];

const STARTERS: Record<AmityWidgetSurface, readonly string[]> = {
  foundry: [
    "Summarize blockers across my active Hubs",
    "Check my latest Package X-Ray warnings",
    "Pull open test reports for my build"
  ],
  alloy: [
    "Summarize recent activity across my Hubs",
    "Summarize blockers across my active Hubs",
    "Draft a coding-agent handoff brief"
  ],
  glint: [
    "Recommend a free multiplayer browser game",
    "What games are in my Glint library?",
    "Show me top trending games on Glint"
  ],
  "glint-studio": [
    "Summarize my Glint game stats and sales",
    "List my recent Glint game orders",
    "Pull open test reports for my build"
  ]
};

function shortTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ServiceError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function mergeMessages(existing: Message[], incoming: Message[]) {
  const byId = new Map<string, Message>();
  for (const item of existing) byId.set(item.id, item);
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function WidgetChangeCard({
  message,
  application,
  onUpdated
}: {
  message: Message;
  application: Application;
  onUpdated: () => void;
}) {
  const saved = message.amityChange;
  const requestId = message.amityRequestId;
  const [local, setLocal] = useState<AmityChange>();
  const [error, setError] = useState("");
  if (!saved || !requestId) return null;
  const change = saved.state === "pending" && local ? local : saved;

  const decide = async (decision: "confirm" | "cancel") => {
    setError("");
    setLocal({ ...saved, state: decision === "confirm" ? "running" : "cancelled" });
    try {
      const next = await amityWidgetApi.decide(requestId, decision, application);
      setLocal(next);
      onUpdated();
    } catch (failure) {
      setLocal(undefined);
      setError(errorMessage(failure, "Could not complete that action. Try again."));
    }
  };

  return (
    <section className="amity-widget-change" aria-label="Proposed Change">
      <strong>{change.title}</strong>
      {change.summary && <p>{change.summary}</p>}
      <small className="amity-widget-muted">What Will Be Sent</small>
      <pre>{change.details}</pre>
      {change.state === "pending" ? (
        <>
          {change.destructive && (
            <p className="amity-widget-error-text">This cannot be undone.</p>
          )}
          <div className="amity-widget-change-actions">
            <button
              type="button"
              className="amity-widget-btn amity-widget-btn-primary"
              onClick={() => void decide("confirm")}
            >
              Confirm
            </button>
            <button
              type="button"
              className="amity-widget-btn amity-widget-btn-secondary"
              onClick={() => void decide("cancel")}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <p className="amity-widget-change-state" role="status">
          {change.state === "running" ? (
            <InlineLoader size={14} label="Making This Change…" />
          ) : change.state === "done" ? (
            "Done"
          ) : change.state === "cancelled" ? (
            "Cancelled"
          ) : (
            "Not Made"
          )}
        </p>
      )}
      {change.outcome && <p className="amity-widget-muted">{change.outcome}</p>}
      {error && (
        <p className="amity-widget-error-text" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function WidgetReplyRow({
  message,
  status,
  answered,
  application,
  onDelivered,
  onRefresh
}: {
  message: Message;
  status?: AmityStatus;
  answered: boolean;
  application: Application;
  onDelivered: (reply: Message) => void;
  onRefresh: () => void;
}) {
  const requestId = message.amityRequestId;
  const listedRunning = status
    ? !status.responseMessageId && !ENDED_STATES.has(status.state)
    : Date.now() - Date.parse(message.createdAt) < JUST_SENT_MS;

  const [stopped, setStopped] = useState(false);
  const [progress, setProgress] = useState<AmityProgress>();
  const [cancelError, setCancelError] = useState("");
  const follow = Boolean(requestId && !answered && listedRunning && !stopped);

  useEffect(() => {
    if (!requestId || !follow) return;
    const stream = watchAmityRequest(
      requestId,
      value => {
        if (value.message) onDelivered(value.message);
        setProgress(value);
      },
      { application, basePath: "/amity" }
    );
    return () => stream.stop();
  }, [requestId, follow, application, onDelivered]);

  const ended = progress?.ended;
  useEffect(() => {
    if (ended) onRefresh();
  }, [ended, onRefresh]);

  const over =
    status && (ENDED_STATES.has(status.state) || status.responseMessageId) ? status : undefined;
  const state =
    follow && !progress && !status
      ? "queued"
      : over?.state || progress?.state || status?.state;

  if (answered || stopped || !state) return null;
  const delivered =
    state === "completed" || Boolean(progress?.responseMessageId || status?.responseMessageId);
  const failed = state === "failed";
  const running = !delivered && !ENDED_STATES.has(state);
  if ((!running && !failed) || (failed && message.deletedAt)) return null;

  const notice = progress?.error || status?.error;
  const label = running ? notice || ACTIVITY_LABELS[progress?.activity || "starting"] : "";

  const stopRequest = async () => {
    if (!requestId) return;
    setCancelError("");
    setStopped(true);
    try {
      await amityWidgetApi.cancel(requestId, application);
      onRefresh();
    } catch (failure) {
      setStopped(false);
      setCancelError(errorMessage(failure, "Could not stop this reply."));
    }
  };

  return (
    <article className="amity-widget-msg is-amity is-status" aria-busy={running || undefined}>
      <img src="/media/amity-ai.png" alt="" aria-hidden="true" className="amity-widget-msg-avatar" />
      <div className="amity-widget-msg-body">
        <div className="amity-widget-msg-head">
          <strong>Amity AI</strong>
          {failed ? (
            <small className="amity-widget-error-text">Could not reply</small>
          ) : (
            label && (
              <small role="status">
                <InlineLoader size={14} label={label} />
              </small>
            )
          )}
        </div>
        {failed && notice && (
          <p className="amity-widget-error-text" role="status">
            {notice}
          </p>
        )}
        {cancelError && (
          <p className="amity-widget-error-text" role="alert">
            {cancelError}
          </p>
        )}
        {running && requestId && progress?.activity !== "finishing" && (
          <button
            type="button"
            className="amity-widget-btn amity-widget-btn-secondary amity-widget-stop"
            onClick={() => void stopRequest()}
          >
            <Stop size={13} weight="fill" aria-hidden="true" />
            Stop
          </button>
        )}
      </div>
    </article>
  );
}

/** Floating desktop panel / full-screen mobile sheet for Amity AI across Foundry, Alloy, and Glint. */
export function AmityWidgetDialog({ surface }: { surface: AmityWidgetSurface }) {
  const application = amityWidgetApplication(surface);
  const { account, data, resources } = useApp();
  const theme = useTheme();
  const titleId = useId();
  const opener = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const [conversation, setConversation] = useState<Conversation>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [requests, setRequests] = useState<AmityStatus[]>([]);
  const [usage, setUsage] = useState<AmityUsageSummary>();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<AmityMode>("fast");
  const [quote, setQuote] = useState<{ key: string; data: AmityQuote } | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoting, setQuoting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [starting, setStarting] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  // First-line support: the server says whether a question may be sent as a support request.
  const [supportEnabled, setSupportEnabled] = useState(false);
  const [support, setSupport] = useState(false);

  const verified = Boolean(account?.emailVerified);
  const ownerKey = data?.session?.profileId || account?.email || "";
  const resolvedTheme = theme.value === 1 ? "dark" : "light";

  // Restore focus on close and lock background scroll on mobile full-screen sheet.
  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
    return () => opener.current?.focus?.();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia?.("(max-width: 719px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const refreshUsage = useCallback(async (signal?: AbortSignal) => {
    if (!verified) return;
    try {
      const next = await amityWidgetApi.usage(signal, application);
      setUsage(next);
    } catch {
      // Usage badge refreshes opportunistically without disrupting chat.
    }
  }, [verified, application]);

  const loadThread = useCallback(async (signal?: AbortSignal) => {
    if (!verified) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const [thread, usageData] = await Promise.all([
        amityWidgetApi.messages({ limit: 40 }, signal, application),
        amityWidgetApi.usage(signal, application)
      ]);
      setConversation(thread.conversation);
      setMessages(Array.isArray(thread.messages) ? thread.messages : []);
      setNextBefore(thread.nextBefore ?? null);
      setRequests(Array.isArray(thread.requests) ? thread.requests : []);
      setSupportEnabled(Boolean(thread.support?.enabled));
      setUsage(usageData);
      if (ownerKey && usageData) {
        setAmityAvailabilityUsage(ownerKey, application, usageData);
      }
    } catch (failure) {
      if (signal?.aborted) return;
      setLoadError(errorMessage(failure, "Amity AI could not load right now."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [verified, application, ownerKey]);

  const refreshState = useCallback(async () => {
    if (!verified) return;
    try {
      const [thread, usageData] = await Promise.all([
        amityWidgetApi.messages({ limit: 40 }, undefined, application),
        amityWidgetApi.usage(undefined, application)
      ]);
      setConversation(thread.conversation);
      setMessages(prev => mergeMessages(prev, Array.isArray(thread.messages) ? thread.messages : []));
      setRequests(Array.isArray(thread.requests) ? thread.requests : []);
      setSupportEnabled(Boolean(thread.support?.enabled));
      setUsage(usageData);
    } catch {
      // Silent background refresh.
    }
  }, [verified, application]);

  useEffect(() => {
    const controller = new AbortController();
    void loadThread(controller.signal);
    return () => controller.abort();
  }, [loadThread]);

  // Keep Deep mode aligned with server-reported allowed modes.
  const allowedModes = usage?.allowedModes ?? ["fast"];
  const deepAllowed = allowedModes.includes("deep");
  useEffect(() => {
    if (mode === "deep" && !deepAllowed) setMode("fast");
  }, [mode, deepAllowed]);

  // Auto-scroll to bottom on initial load and when new messages arrive.
  const messageCount = messages.length;
  const requestCount = requests.length;
  useEffect(() => {
    const el = listRef.current;
    if (!el || loadingMore) return;
    el.scrollTop = el.scrollHeight;
  }, [messageCount, requestCount, loading, loadingMore]);

  // Debounced credit quote while typing.
  const trimmed = draft.trim();
  const quoteKey = `${mode}:${trimmed}`;
  const amityDisabled = usage ? usage.enabled === false : false;
  const usageIneligible = usage ? !usage.enabled || !usage.eligible : false;
  useEffect(() => {
    if (!verified || !trimmed || usageIneligible) {
      setQuote(null);
      setQuoteError("");
      setQuoting(false);
      return;
    }
    const controller = new AbortController();
    setQuoting(true);
    setQuoteError("");
    const timer = window.setTimeout(() => {
      void amityWidgetApi
        .quote(trimmed, mode, controller.signal, application)
        .then(
          data => {
            if (controller.signal.aborted) return;
            setQuote({ key: quoteKey, data });
            setQuoteError(data.enabled ? "" : data.reason || "Amity AI is temporarily unavailable.");
          },
          failure => {
            if (controller.signal.aborted) return;
            setQuote(null);
            setQuoteError(errorMessage(failure, "Could not estimate credits."));
          }
        )
        .finally(() => {
          if (!controller.signal.aborted) setQuoting(false);
        });
    }, 320);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [verified, trimmed, mode, quoteKey, usageIneligible, application]);

  const loadOlder = async () => {
    if (!nextBefore || loadingMore) return;
    setLoadingMore(true);
    const el = listRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    try {
      const older = await amityWidgetApi.messages({ before: nextBefore, limit: 40 }, undefined, application);
      setMessages(prev => mergeMessages(older.messages, prev));
      setNextBefore(older.nextBefore);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight;
      });
    } catch (failure) {
      setSendError(errorMessage(failure, "Could not load earlier messages."));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDelivered = useCallback(
    (reply: Message) => {
      setMessages(prev => mergeMessages(prev, [reply]));
      void refreshUsage();
    },
    [refreshUsage]
  );

  const handleNavigate = useCallback(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(max-width: 719px)").matches) {
      closeAmityWidget();
    }
  }, []);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!trimmed || sending || !verified) return;
    setSending(true);
    setSendError("");
    try {
      const activeQuote =
        quote && quote.key === quoteKey
          ? quote.data
          : await amityWidgetApi.quote(trimmed, mode, undefined, application);
      if (!activeQuote.enabled) {
        setSendError(activeQuote.reason || "Amity AI is temporarily unavailable.");
        return;
      }
      const status = await amityWidgetApi.submit(
        {
          body: trimmed,
          clientId: crypto.randomUUID(),
          maxChargeUnits: activeQuote.maximumUnits,
          mode,
          ...(supportEnabled && support ? { purpose: "support" as const } : {})
        },
        application
      );
      setDraft("");
      setQuote(null);
      setQuoteError("");
      setRequests(prev => [status, ...prev.filter(item => item.id !== status.id)]);
      if (status.message) {
        setMessages(prev => mergeMessages(prev, [status.message!]));
      }
      void refreshUsage();
    } catch (failure) {
      setSendError(errorMessage(failure, "Your question could not be sent. Try again."));
    } finally {
      setSending(false);
    }
  };

  // A new conversation starts where the member says: earlier messages stay in the thread, out of
  // sight unless asked for, and Amity AI is no longer given them.
  const contextFrom = conversation?.amityContextFrom;
  const currentMessages = useMemo(
    () => (contextFrom ? messages.filter(item => item.createdAt > contextFrom) : messages),
    [messages, contextFrom]
  );
  const listed = showEarlier ? messages : currentMessages;
  const earlierHidden =
    Boolean(contextFrom) &&
    !showEarlier &&
    (messages.length > currentMessages.length || Boolean(nextBefore));
  const replying = requests.some(item => !item.responseMessageId && !ENDED_STATES.has(item.state));
  const startNew = async () => {
    if (starting || replying) return;
    setStarting(true);
    setSendError("");
    try {
      setConversation(await amityWidgetApi.newConversation(application));
      setShowEarlier(false);
      setDraft("");
      setQuote(null);
      setQuoteError("");
      inputRef.current?.focus();
    } catch (failure) {
      setSendError(errorMessage(failure, "Could not start a new conversation. Try again."));
    } finally {
      setStarting(false);
    }
  };

  const onComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      !window.matchMedia?.("(pointer: coarse)").matches
    ) {
      event.preventDefault();
      void submit();
    }
  };

  const requestsByMessage = useMemo(() => {
    const map = new Map<string, AmityStatus>();
    for (const req of requests) {
      if (req.message) map.set(req.message.id, req);
    }
    return map;
  }, [requests]);

  const answeredRequestIds = useMemo(() => {
    const set = new Set<string>();
    for (const msg of messages) {
      if (msg.senderId === AMITY_SENDER_ID && msg.amityRequestId) {
        set.add(msg.amityRequestId);
      }
    }
    return set;
  }, [messages]);

  const verifyHref =
    surface === "foundry"
      ? "/verify-email"
      : surface === "alloy"
        ? "/verify-email?app=alloy"
        : glintPath("/verify-email");
  const pricingHref = surface === "foundry" ? "/pricing" : `${FOUNDRY_ORIGIN}/pricing`;
  const usageHref = verified
    ? surface === "foundry" || surface === "alloy"
      ? alloyPath("/alloy/amity/usage")
      : `${ALLOY_ORIGIN}/amity/usage`
    : surface === "foundry"
      ? "/workspace/billing"
      : `${FOUNDRY_ORIGIN}/workspace/billing`;

  const isFirstUse = messages.length === 0 && !nextBefore;
  const workspaceSummary = resources
    ?.get("workspace-navigation")
    ?.snapshot().data as WorkspaceSummary | undefined;
  const profileId = data?.session?.profileId;
  const hasFoundryRecords = Boolean(
    (workspaceSummary &&
      ((workspaceSummary.counts.projects ?? 0) > 0 ||
        (workspaceSummary.counts.products ?? 0) > 0 ||
        workspaceSummary.ownedProjectIds.length > 0)) ||
      (profileId &&
        (data?.projects?.some(project => project.ownerId === profileId) ||
          data?.memberships?.some(membership => membership.profileId === profileId)))
  );
  const isFoundryNewcomer = surface === "foundry" && isFirstUse && !hasFoundryRecords;
  const starters = isFoundryNewcomer ? FOUNDRY_NEWCOMER_STARTERS : STARTERS[surface];

  const currentQuote = quote && quote.key === quoteKey ? quote.data : null;

  return createPortal(
    <section
      id="amity-widget-dialog"
      className="amity-widget-panel"
      data-surface={surface}
      data-theme={resolvedTheme}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closeAmityWidget();
        }
      }}
    >
      <header className="amity-widget-head">
        <div className="amity-widget-head-brand">
          <img
            src="/media/amity-ai.png"
            alt=""
            aria-hidden="true"
            className="amity-widget-head-avatar"
            width={28}
            height={28}
          />
          <div className="amity-widget-head-titles">
            <h2 id={titleId}>Amity AI</h2>
            {verified && usage && usage.enabled && (
              usageHref.startsWith("http") ? (
                <a
                  className="amity-widget-credits-link"
                  href={usageHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {usage.fullAccess
                    ? "Unlimited credits"
                    : `${formatCreditBalance(usage.balanceCredits)} credits`}
                </a>
              ) : (
                <Link className="amity-widget-credits-link" to={usageHref} onClick={handleNavigate}>
                  {usage.fullAccess
                    ? "Unlimited credits"
                    : `${formatCreditBalance(usage.balanceCredits)} credits`}
                </Link>
              )
            )}
          </div>
        </div>

        <div className="amity-widget-head-actions">
          {verified && currentMessages.length > 0 && (
            <button
              type="button"
              className="amity-widget-open-alloy amity-widget-new"
              disabled={starting || replying}
              title={replying ? "Wait for the reply, or stop it, first" : undefined}
              onClick={() => void startNew()}
            >
              <Plus size={13} aria-hidden="true" /> New Chat
            </button>
          )}
          <button
            type="button"
            className="amity-widget-close"
            aria-label="Close Amity AI"
            onClick={closeAmityWidget}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      {!verified ? (
        <div className="amity-widget-gate">
          <img
            src="/media/amity-ai.png"
            alt=""
            aria-hidden="true"
            className="amity-widget-gate-avatar"
            width={44}
            height={44}
          />
          <h3>Verify your email to use Amity AI</h3>
          <p className="amity-widget-muted">
            Verify your email address to chat with Amity AI across Foundry, Alloy, and Glint.
          </p>
          <div className="amity-widget-gate-actions">
            <Link
              className="amity-widget-btn amity-widget-btn-primary"
              to={verifyHref}
              onClick={closeAmityWidget}
            >
              Verify Email
            </Link>
            {pricingHref.startsWith("http") ? (
              <a
                className="amity-widget-btn amity-widget-btn-secondary"
                href={pricingHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Compare Plans
              </a>
            ) : (
              <Link
                className="amity-widget-btn amity-widget-btn-secondary"
                to={pricingHref}
                onClick={closeAmityWidget}
              >
                Compare Plans
              </Link>
            )}
          </div>
        </div>
      ) : loading ? (
        <div className="amity-widget-loading">
          <InlineLoader label="Loading Amity AI…" />
        </div>
      ) : loadError ? (
        <div className="amity-widget-gate">
          <h3>Could not open Amity AI</h3>
          <p className="amity-widget-error-text" role="alert">
            {loadError}
          </p>
          <button
            type="button"
            className="amity-widget-btn amity-widget-btn-secondary"
            onClick={() => void loadThread()}
          >
            Try Again
          </button>
        </div>
      ) : amityDisabled ? (
        <div className="amity-widget-gate">
          <img
            src="/media/amity-ai.png"
            alt=""
            aria-hidden="true"
            className="amity-widget-gate-avatar"
            width={44}
            height={44}
          />
          <h3>Amity AI is currently unavailable</h3>
          <p className="amity-widget-muted">
            Amity AI is offline right now while we transition to our in-house Foundry assistant.
          </p>
        </div>
      ) : (
        <>
          <div className="amity-widget-messages" ref={listRef}>
            {earlierHidden && (
              <div className="amity-widget-older">
                <button
                  type="button"
                  className="amity-widget-btn amity-widget-btn-secondary"
                  onClick={() => setShowEarlier(true)}
                >
                  Show Earlier Messages
                </button>
              </div>
            )}
            {nextBefore && !earlierHidden && (
              <div className="amity-widget-older">
                <button
                  type="button"
                  className="amity-widget-btn amity-widget-btn-secondary"
                  disabled={loadingMore}
                  onClick={() => void loadOlder()}
                >
                  {loadingMore ? "Loading…" : "Load earlier messages"}
                </button>
              </div>
            )}

            {listed.length === 0 ? (
              <div className="amity-widget-welcome">
                <p className="amity-widget-welcome-copy">
                  {surface === "alloy"
                    ? "Ask Amity AI about your Hubs, conversations, projects, or account."
                    : isFoundryNewcomer
                      ? "New to Foundry? Ask Amity AI to help draft your bio, plan a project pitch, or show what you can build for free."
                      : "Ask Amity AI about your projects, Glint games, library, sales, or account."}
                </p>
                <div className="amity-widget-starters">
                  {starters.map(starter => (
                    <button
                      key={starter}
                      type="button"
                      className="amity-widget-starter"
                      onClick={() => {
                        setDraft(starter);
                        inputRef.current?.focus();
                      }}
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              listed.map((msg, index) => {
                if (msg.deletedAt && msg.senderId === AMITY_SENDER_ID) return null;
                // Where the current conversation begins, when earlier messages are showing.
                const begins =
                  Boolean(contextFrom) &&
                  msg.createdAt > contextFrom! &&
                  index > 0 &&
                  listed[index - 1].createdAt <= contextFrom!;
                const isAmity = msg.senderId === AMITY_SENDER_ID;
                const reqStatus = !isAmity ? requestsByMessage.get(msg.id) : undefined;
                const answered = Boolean(
                  msg.amityRequestId && answeredRequestIds.has(msg.amityRequestId)
                );
                return (
                  <div key={msg.id} className="amity-widget-turn">
                    {begins && (
                      <p className="amity-widget-divider" role="separator">
                        New Conversation
                      </p>
                    )}
                    <article className={`amity-widget-msg ${isAmity ? "is-amity" : "is-self"}`}>
                      {isAmity && (
                        <img
                          src="/media/amity-ai.png"
                          alt=""
                          aria-hidden="true"
                          className="amity-widget-msg-avatar"
                        />
                      )}
                      <div className="amity-widget-msg-body">
                        <div className="amity-widget-msg-head">
                          <strong>{isAmity ? "Amity AI" : "You"}</strong>
                          <small className="amity-widget-muted">{shortTime(msg.createdAt)}</small>
                        </div>
                        {isAmity ? (
                          <AmityAnswerText
                            body={msg.body}
                            surface={surface}
                            onNavigate={handleNavigate}
                          />
                        ) : (
                          <p className="amity-widget-self-text">{msg.body}</p>
                        )}
                        {isAmity && msg.amityChange && (
                          <WidgetChangeCard
                            message={msg}
                            application={application}
                            onUpdated={() => void refreshState()}
                          />
                        )}
                      </div>
                    </article>
                    {!isAmity && msg.amityRequestId && (
                      <WidgetReplyRow
                        message={msg}
                        status={reqStatus}
                        answered={answered}
                        application={application}
                        onDelivered={handleDelivered}
                        onRefresh={() => void refreshState()}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>

          <form className="amity-widget-composer" onSubmit={e => void submit(e)}>
            {usage && !usage.eligible && (
              <div className="amity-widget-notice" role="status">
                <span>Amity AI credits are unavailable on this account.</span>
              </div>
            )}
            {usage?.capWarning80 && usage.monthlyCapCredits && (
              <div className="amity-widget-notice" role="status">
                <span>
                  Monthly spending cap notice: {formatCreditBalance(usage.monthSpentCredits || 0)} of{" "}
                  {formatCreditBalance(usage.monthlyCapCredits)} cr (
                  {formatCreditsUsd(usage.monthSpentCredits || 0)} /{" "}
                  {formatCreditsUsd(usage.monthlyCapCredits)}) used this month.
                </span>
              </div>
            )}

            <div className="amity-widget-composer-meta">
              {supportEnabled && (
                <div className="amity-widget-modes" role="radiogroup" aria-label="What you are sending">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!support}
                    className={!support ? "is-active" : undefined}
                    onClick={() => setSupport(false)}
                  >
                    Ask
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={support}
                    className={support ? "is-active" : undefined}
                    onClick={() => setSupport(true)}
                  >
                    Support
                  </button>
                </div>
              )}
              <div className="amity-widget-modes" role="radiogroup" aria-label="Amity AI mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "fast"}
                  className={mode === "fast" ? "is-active" : undefined}
                  onClick={() => setMode("fast")}
                >
                  Fast
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "deep"}
                  className={mode === "deep" ? "is-active" : undefined}
                  disabled={!deepAllowed}
                  title={
                    deepAllowed
                      ? "Deep reasoning mode"
                      : "Deep mode requires Solo, Creator, Studio, or an Amity AI add-on"
                  }
                  onClick={() => deepAllowed && setMode("deep")}
                >
                  Deep{!deepAllowed ? " (Paid)" : ""}
                </button>
              </div>

              <span className="amity-widget-estimate" role="status">
                {quoting
                  ? "Estimating…"
                  : currentQuote
                    ? currentQuote.chargingMode === "complimentary"
                      ? `Complimentary · ${currentQuote.model}`
                      : `Up to ${formatAmityCredits(currentQuote.maximumUnits)} cr (${formatAmityUsd(currentQuote.maximumUnits)}) · est. ~${formatAmityCredits(currentQuote.estimateUnits)} cr · ${currentQuote.model}${usage && !usage.fullAccess ? ` · ${formatCreditBalance(usage.balanceCredits)} cr (${formatCreditsUsd(usage.balanceCredits)}) left` : ""}`
                    : usage?.requestCredits?.[mode]
                      ? `Up to ${formatCreditBalance(usage.requestCredits[mode].most)} cr (${formatCreditsUsd(usage.requestCredits[mode].most)}) · ~${formatCreditBalance(usage.requestCredits[mode].usual)} cr typical`
                      : ""}
              </span>
            </div>

            {(sendError || quoteError) && (
              <p className="amity-widget-error-text amity-widget-composer-error" role="alert">
                {sendError || quoteError}
              </p>
            )}

            <div className="amity-widget-input-row">
              <textarea
                ref={inputRef}
                rows={1}
                value={draft}
                maxLength={10000}
                placeholder={supportEnabled && support ? "Describe what you need help with…" : "Ask Amity AI…"}
                aria-label="Ask Amity AI"
                disabled={sending || (usage ? !usage.eligible : false)}
                onKeyDown={onComposerKeyDown}
                onChange={event => {
                  setDraft(event.target.value);
                  setSendError("");
                }}
              />
              <button
                type="submit"
                className="amity-widget-send"
                aria-label="Send to Amity AI"
                disabled={!trimmed || sending || (usage ? !usage.eligible : false)}
              >
                <ArrowUp size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </form>
        </>
      )}
    </section>,
    document.body
  );
}
