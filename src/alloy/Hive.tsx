import { useEffect, useRef, useState, type FormEvent } from "react";
import { Package } from "@/components/icons";
import { CopyButton, shortDateTime as when } from "./AgentAccess";
import { alloyApi, type Message } from "./api";
import { amityApi, amityCredits, type AmityQuote, type AmityStatus } from "./Amity";
import { boardApi } from "./boardApi";
import {
  draftAnchor,
  draftTaskTitles,
  hiveApi,
  saveText,
  type SessionCapsule
} from "./hiveApi";
import { errorText, useAction, useResource } from "./state";
import { ErrorNotice, Field, Loading, Modal } from "./ui";
import { ServiceError } from "../domain/models";
import { Link } from "../components/ApplicationNavigation";
import styles from "./Hive.module.css";
import "./alloy.css";
import "./conversations.css";

const CONTEXT_FILE = "HIVE_CONTEXT.md";
const DEFAULT_BOARD_QUERY = { q: "", archived: "false" };
const DEFAULT_BOARD_KEY = JSON.stringify(DEFAULT_BOARD_QUERY);

type AgentContextTab = "context" | "task" | "handoff";

/** Unified Agent Context / MCP popover for a Hub: folds HIVE_CONTEXT.md, TASK.md briefs,
 * quick human-friendly AI Handoff notes, and Foundry MCP management into one plain control. */
export function ContextPackDialog({ hubId, close }: { hubId: string; close: () => void }) {
  const [tab, setTab] = useState<AgentContextTab>("context");
  const pack = useResource(signal => hiveApi.pack(hubId, signal), `hive-pack:${hubId}`);
  const board = useResource(
    signal => boardApi.list(hubId, DEFAULT_BOARD_QUERY, signal),
    `board:${hubId}:${DEFAULT_BOARD_KEY}`,
    { enabled: tab === "task", hubId }
  );
  const openTasks = board.data
    ? Object.values(board.data.columns).flatMap(col =>
        (col?.items || []).filter(item => !item.archivedAt)
      )
    : [];
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const effectiveTaskId =
    openTasks.some(item => item.id === selectedTaskId) ? selectedTaskId : openTasks[0]?.id || "";
  const taskBrief = useResource(
    signal => hiveApi.taskBrief(hubId, effectiveTaskId, signal),
    `hive-brief:${hubId}:${effectiveTaskId}`,
    { enabled: tab === "task" && Boolean(effectiveTaskId), hubId }
  );
  const [handoffSummary, setHandoffSummary] = useState("");
  const [handoffFiles, setHandoffFiles] = useState("");
  const [handoffDecisions, setHandoffDecisions] = useState("");
  const [handoffVerification, setHandoffVerification] = useState("");
  const [handoffAgent, setHandoffAgent] = useState("");
  const [handoffPending, setHandoffPending] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const [handoffSaved, setHandoffSaved] = useState(false);

  async function submitHandoff(event: FormEvent) {
    event.preventDefault();
    const summary = handoffSummary.trim();
    if (!summary || handoffPending) return;
    setHandoffPending(true);
    setHandoffError("");
    setHandoffSaved(false);
    try {
      await hiveApi.postCapsule(hubId, crypto.randomUUID(), {
        ...(handoffAgent.trim() ? { agentLabel: handoffAgent.trim() } : {}),
        summary,
        filesTouched: listLines(handoffFiles),
        decisions: listLines(handoffDecisions),
        verification: handoffVerification.trim() || "Manual handoff summary",
        nextContext: summary
      });
      setHandoffSummary("");
      setHandoffFiles("");
      setHandoffDecisions("");
      setHandoffVerification("");
      setHandoffAgent("");
      setHandoffSaved(true);
      void pack.refresh();
    } catch (cause) {
      setHandoffError(errorText(cause));
    } finally {
      setHandoffPending(false);
    }
  }

  return (
    <Modal title="Agent Context / MCP" close={close}>
      <div className={`${styles.stack} ${styles.wide}`}>
        <div className={styles.tabs} role="tablist" aria-label="Agent Context Views">
          <button
            type="button"
            role="tab"
            className={tab === "context" ? styles.tabActive : styles.tab}
            aria-selected={tab === "context"}
            onClick={() => setTab("context")}
          >
            {CONTEXT_FILE}
          </button>
          <button
            type="button"
            role="tab"
            className={tab === "task" ? styles.tabActive : styles.tab}
            aria-selected={tab === "task"}
            onClick={() => setTab("task")}
          >
            TASK.md
          </button>
          <button
            type="button"
            role="tab"
            className={tab === "handoff" ? styles.tabActive : styles.tab}
            aria-selected={tab === "handoff"}
            onClick={() => setTab("handoff")}
          >
            AI Handoff
          </button>
        </div>

        {tab === "context" && (
          <>
            <p>
              Snapshot of this Hub&apos;s pinned decisions, open Kanban cards, and Workbench
              feedback. Paste into a coding agent or connect over MCP so it reads live state.
            </p>
            <ErrorNotice error={pack.error} retry={() => void pack.refresh()} />
            {!pack.data && !pack.error && <Loading label="Building Hub Context…" />}
            {pack.data && (
              <>
                <p className={styles.meta}>
                  Version {pack.data.version} · Built {when(pack.data.generatedAt)}
                </p>
                <div className="alloy-actions">
                  <button
                    type="button"
                    className="alloy-primary"
                    onClick={() => saveText(CONTEXT_FILE, pack.data!.markdown)}
                  >
                    Download {CONTEXT_FILE}
                  </button>
                  <CopyButton text={pack.data.markdown} />
                  <button type="button" className="alloy-secondary" onClick={() => void pack.refresh()}>
                    Rebuild
                  </button>
                </div>
                <pre className={styles.preview} tabIndex={0} aria-label={`${CONTEXT_FILE} Preview`}>
                  {pack.data.markdown}
                </pre>
              </>
            )}
          </>
        )}

        {tab === "task" && (
          <>
            <p>
              Export a single Kanban card&apos;s checklist, linked decisions, and Workbench context
              as <code>TASK.md</code>.
            </p>
            <ErrorNotice error={board.error || taskBrief.error} />
            {board.loading && !board.data ? (
              <Loading label="Loading Hub Tasks…" />
            ) : !openTasks.length ? (
              <p className={styles.meta}>
                No open tasks on this Hub&apos;s Kanban Board yet. Add a task to export TASK.md.
              </p>
            ) : (
              <>
                <Field label="Task">
                  <select
                    aria-label="Select task for TASK.md"
                    value={effectiveTaskId}
                    onChange={event => setSelectedTaskId(event.target.value)}
                  >
                    {openTasks.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.number ? `ALLOY-${item.number}: ` : ""}
                        {item.title}
                      </option>
                    ))}
                  </select>
                </Field>
                {!taskBrief.data && !taskBrief.error && <Loading label="Building TASK.md…" />}
                {taskBrief.data && (
                  <>
                    <div className="alloy-actions">
                      <CopyButton text={taskBrief.data.markdown} label="Copy TASK.md" primary />
                      <button
                        type="button"
                        className="alloy-secondary"
                        onClick={() => saveText("TASK.md", taskBrief.data!.markdown)}
                      >
                        Download TASK.md
                      </button>
                    </div>
                    <pre className={styles.preview} tabIndex={0} aria-label="TASK.md Preview">
                      {taskBrief.data.markdown}
                    </pre>
                  </>
                )}
              </>
            )}
          </>
        )}

        {tab === "handoff" && (
          <form className={styles.stack} onSubmit={event => void submitHandoff(event)}>
            <p>
              Leave one plain summary for the next teammate or coding agent. Coding agents over MCP
              can still attach structured metadata automatically.
            </p>
            <Field
              label="Handoff Summary"
              hint="Optional note on what changed and what should happen next. Up to 1,000 characters."
            >
              <textarea
                rows={4}
                maxLength={1000}
                placeholder="Finished auth migration; remaining step is verifying refresh rotation."
                value={handoffSummary}
                onChange={event => {
                  setHandoffSummary(event.target.value);
                  setHandoffSaved(false);
                }}
              />
            </Field>
            <section className={styles.thread}>
              <h3 className={styles.threadHeading}>Optional agent metadata (files, decisions, checks, tool)</h3>
              <div className={styles.stack}>
                <Field label="Files Touched" hint="One path per line.">
                  <textarea
                    rows={3}
                    value={handoffFiles}
                    onChange={event => setHandoffFiles(event.target.value)}
                  />
                </Field>
                <Field label="Decisions" hint="One short decision per line.">
                  <textarea
                    rows={2}
                    value={handoffDecisions}
                    onChange={event => setHandoffDecisions(event.target.value)}
                  />
                </Field>
                <Field label="Verification" hint="Tests or checks run.">
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={handoffVerification}
                    onChange={event => setHandoffVerification(event.target.value)}
                  />
                </Field>
                <Field label="Agent or Tool" hint="Optional. E.g. Claude Code, Codex, or Manual.">
                  <input
                    value={handoffAgent}
                    maxLength={60}
                    onChange={event => setHandoffAgent(event.target.value)}
                  />
                </Field>
              </div>
            </section>
            <ErrorNotice error={handoffError} />
            {handoffSaved && (
              <p role="status" className={styles.meta}>
                Handoff saved to Hub context.
              </p>
            )}
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={handoffPending || !handoffSummary.trim()}
              >
                {handoffPending ? "Saving…" : "Post AI Handoff"}
              </button>
            </div>
          </form>
        )}

        <div className={styles.footerLinks}>
          <Link className="alloy-text-action" to="/workspace/agents">
            Manage MCP Keys &amp; Agents in Foundry
          </Link>
        </div>
      </div>
    </Modal>
  );
}

const active = (status?: AmityStatus) =>
  !!status && !status.message && !["failed", "cancelled", "completed"].includes(status.state);

/**
 * Asks Amity AI, in the member's private Amity conversation, to draft text from records it reads
 * itself through its usual permission checks. The draft fills the form for the member to edit and
 * approve; nothing is created until they do.
 */
function AmityDraft({ prompt, onDraft }: { prompt: string; onDraft: (text: string) => void }) {
  // Nothing is asked of Amity AI, not even a price check, until the member chooses to.
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <section className={styles.amity} aria-label="Amity AI Draft">
        <button type="button" className="alloy-secondary" onClick={() => setOpen(true)}>
          Draft with Amity AI
        </button>
      </section>
    );
  return <AmityDraftPanel prompt={prompt} onDraft={onDraft} />;
}
function AmityDraftPanel({
  prompt,
  onDraft
}: {
  prompt: string;
  onDraft: (text: string) => void;
}) {
  const [quote, setQuote] = useState<AmityQuote>();
  // The button that opened this panel is gone, so focus moves to the panel itself.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const [status, setStatus] = useState<AmityStatus>();
  const conversation = useRef<string>(undefined);
  const action = useAction();
  const delivered = useRef<string>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    void action.run(async () => {
      conversation.current = (await alloyApi.amityConversation()).id;
      setQuote(await amityApi.quote(conversation.current, prompt, controller.signal));
    });
    return () => controller.abort();
    // The quote is checked once per prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt]);
  useEffect(() => {
    if (!active(status)) {
      if (status?.message && delivered.current !== status.id) {
        delivered.current = status.id;
        onDraft(status.message.body);
      }
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => void amityApi.status(status!.id, controller.signal).then(setStatus, () => undefined),
      2000
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [status, onDraft]);
  return (
    <section className={styles.amity} aria-label="Amity AI Draft">
      <h3 ref={heading} tabIndex={-1}>
        Amity AI Draft
      </h3>
      <ErrorNotice error={action.error} />
      {!quote && !action.error && <Loading label="Checking Amity AI…" />}
      {quote && !quote.enabled && (
        <p>
          {quote.reason || "Amity AI is temporarily unavailable."} You can still edit the draft
          yourself.
        </p>
      )}
      {quote?.enabled && !active(status) && (
        <div className={styles.stack}>
          <p className={styles.meta}>
            {quote.chargingMode === "complimentary"
              ? "Included with your account."
              : `Up to ${amityCredits(quote.maximumUnits)} Amity AI credits. Unused credits go back to your Available Credits.`}{" "}
            Amity reads only what you can read and replies in your private Amity conversation.
          </p>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () =>
                  setStatus(
                    await amityApi.submit({
                      conversationId: conversation.current!,
                      body: prompt,
                      clientId: crypto.randomUUID(),
                      maxChargeUnits: quote.maximumUnits
                    })
                  )
                )
              }
            >
              {status?.message ? "Ask Amity Again" : "Ask Amity to Draft"}
            </button>
          </div>
        </div>
      )}
      {active(status) && (
        <p role="status">
          Amity AI is drafting…{status?.partialText ? ` ${status.partialText.slice(-160)}` : ""}
        </p>
      )}
      {status?.state === "failed" && (
        <p role="alert">{status.error || "Amity AI could not draft this. Try again."}</p>
      )}
      {status?.message && (
        <p className={styles.meta}>
          Amity&apos;s draft is in the form above. Review it before you use it.
        </p>
      )}
    </section>
  );
}

/** "Draft Coding-Agent Prompt" on a Kanban card. */
export function CardPromptDialog({
  hubId,
  taskId,
  close
}: {
  hubId: string;
  taskId: string;
  close: () => void;
}) {
  const brief = useResource(
    signal => hiveApi.taskBrief(hubId, taskId, signal),
    `hive-brief:${hubId}:${taskId}`
  );
  const [draft, setDraft] = useState<string>();
  const text = draft ?? brief.data?.markdown ?? "";
  return (
    <Modal title="Draft Coding-Agent Prompt" close={close}>
      <div className={`${styles.stack} ${styles.wide}`}>
        <p>
          A brief for your coding agent, built from this card&apos;s checklist, linked Anchors,
          Contributions and threads, and the Hub&apos;s decisions. Review it before you paste it.
        </p>
        <ErrorNotice error={brief.error} retry={() => void brief.refresh()} />
        {!brief.data && !brief.error && <Loading label="Building the brief…" />}
        {brief.data && (
          <>
            <Field label="Prompt">
              <textarea
                className={styles.draft}
                rows={16}
                value={text}
                onChange={event => setDraft(event.target.value)}
              />
            </Field>
            <div className="alloy-actions">
              <CopyButton text={text} label="Copy Prompt" />
              <button
                type="button"
                className="alloy-secondary"
                onClick={() => saveText("TASK.md", text)}
              >
                Download TASK.md
              </button>
            </div>
            <AmityDraft
              prompt={`Draft a coding-agent prompt for the Kanban card "${brief.data.task.title}" in the Hub "${brief.data.hub.name}". Use alloy_memory to read the card's checklist, linked Anchors, linked Contributions and Room context. Reply with one Markdown brief a developer can paste into a coding agent: the goal, the acceptance checklist, constraints from the team's decisions, the relevant Iterations, and what to report back. Do not add requirements the records do not support.`}
              onDraft={setDraft}
            />
          </>
        )}
      </div>
    </Modal>
  );
}

const emptyTask = {
  description: "",
  priority: "medium" as const,
  assigneeIds: [],
  dueDate: null,
  labels: [],
  checklist: [],
  blocked: false,
  blockedReason: "",
  scopePaths: []
};

/** "Draft Decision Anchor" and "Extract Tasks from Thread" on a Room thread. */
export function ThreadDraftDialog({
  kind,
  conversationId,
  threadId,
  close
}: {
  kind: "decision" | "tasks";
  conversationId: string;
  threadId: string;
  close: () => void;
}) {
  const thread = useResource(
    signal => hiveApi.thread(conversationId, threadId, signal),
    `hive-thread:${conversationId}:${threadId}`
  );
  const action = useAction();
  const [title, setTitle] = useState<string>();
  const [body, setBody] = useState("");
  const [tasks, setTasks] = useState<string>();
  const [done, setDone] = useState("");
  const root = thread.data?.root;
  const decisionTitle = title ?? root?.excerpt.slice(0, 100) ?? "";
  const taskText = tasks ?? (root ? `- ${root.excerpt}` : "");
  const titles = draftTaskTitles(taskText);
  const located = root
    ? `in the Room thread whose first message begins "${root.excerpt.slice(0, 80)}"`
    : "";
  return (
    <Modal
      title={kind === "decision" ? "Draft Decision Anchor" : "Extract Tasks from Thread"}
      close={close}
    >
      <div className={`${styles.stack} ${styles.wide}`}>
        <ErrorNotice error={thread.error} retry={() => void thread.refresh()} />
        {!thread.data && !thread.error && <Loading label="Reading the thread…" />}
        {done && <p role="status">{done}</p>}
        {thread.data && !done && (
          <>
            <section className={styles.thread}>
              <h3 className={styles.threadHeading}>Thread</h3>
              <pre className={styles.preview}>{thread.data.markdown}</pre>
            </section>
            {kind === "decision" ? (
              <form
                className={styles.stack}
                onSubmit={event => {
                  event.preventDefault();
                  void action.run(async () => {
                    await alloyApi.pin(conversationId, {
                      kind: "decision",
                      title: decisionTitle.trim(),
                      body,
                      messageId: threadId
                    });
                    setDone("Decision Anchor created on this thread.");
                  });
                }}
              >
                <Field label="Decision" required hint="Up to 100 characters.">
                  <input
                    value={decisionTitle}
                    maxLength={100}
                    required
                    onChange={event => setTitle(event.target.value)}
                  />
                </Field>
                <Field label="Reason and Effect">
                  <textarea
                    rows={5}
                    maxLength={10000}
                    value={body}
                    onChange={event => setBody(event.target.value)}
                  />
                </Field>
                <ErrorNotice error={action.error} />
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending || !decisionTitle.trim()}
                  >
                    Create Decision Anchor
                  </button>
                </div>
              </form>
            ) : (
              <form
                className={styles.stack}
                onSubmit={event => {
                  event.preventDefault();
                  const hub = thread.data?.communityId;
                  if (!hub) return;
                  void action.run(async () => {
                    for (const item of titles)
                      await boardApi.create(hub, crypto.randomUUID(), "backlog", {
                        ...emptyTask,
                        title: item,
                        sources: [{ kind: "message", id: threadId }]
                      });
                    setDone(
                      `${titles.length} ${titles.length === 1 ? "task" : "tasks"} added to the Backlog, each linked to this thread.`
                    );
                  });
                }}
              >
                <Field
                  label="Tasks"
                  hint="One task per line. Each becomes a Backlog card linked to this thread."
                >
                  <textarea
                    rows={8}
                    value={taskText}
                    onChange={event => setTasks(event.target.value)}
                  />
                </Field>
                <ErrorNotice error={action.error} />
                <div className="alloy-actions">
                  <button className="alloy-primary" disabled={action.pending || !titles.length}>
                    {titles.length
                      ? `Add ${titles.length} ${titles.length === 1 ? "Task" : "Tasks"} to Backlog`
                      : "Add Tasks to Backlog"}
                  </button>
                </div>
              </form>
            )}
            <AmityDraft
              prompt={
                kind === "decision"
                  ? `Draft a Decision Anchor ${located}. Use alloy_memory to read the thread. Reply with the decision as a title of at most 100 characters on the first line, then two or three sentences on its reason and effect. Do not state a decision the thread did not reach.`
                  : `Extract Kanban tasks ${located}. Use alloy_memory to read the thread. Reply with one task per line, each starting with "- " and under 160 characters, listing only work the thread agreed on.`
              }
              onDraft={text => {
                if (kind === "decision") {
                  const draft = draftAnchor(text);
                  setTitle(draft.title);
                  setBody(draft.body);
                } else setTasks(text);
              }}
            />
          </>
        )}
      </div>
    </Modal>
  );
}

/** One entry per line, without list bullets or numbers. */
const listLines = (text: string) =>
  text
    .split("\n")
    .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

/** "Post AI Handoff" from a Kanban card's Task Actions or a Room's + menu.
 * Humans fill one plain summary box, with optional agent metadata fields below. */
export function SessionCapsuleDialog({
  hubId,
  taskId,
  conversationId,
  close,
  posted
}: {
  hubId: string;
  taskId?: string;
  conversationId?: string;
  close: () => void;
  posted: (capsule: SessionCapsule) => void;
}) {
  const attempt = useRef<{ clientId: string; payload: string }>(undefined);
  const [agentLabel, setAgentLabel] = useState(""),
    [summary, setSummary] = useState(""),
    [files, setFiles] = useState(""),
    [decisions, setDecisions] = useState(""),
    [verification, setVerification] = useState(""),
    [nextContext, setNextContext] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [fields, setFields] = useState<Record<string, string>>({});
  const fieldError = (name: string) =>
    Object.entries(fields).find(([key]) => key === name || key.startsWith(`${name}.`))?.[1];
  const filesTouched = listLines(files),
    decisionList = listLines(decisions);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const trimmedSummary = summary.trim();
    if (!trimmedSummary) return;
    setPending(true);
    setError("");
    setFields({});
    const input = {
      ...(taskId ? { taskId } : {}),
      ...(conversationId ? { conversationId } : {}),
      ...(agentLabel.trim() ? { agentLabel: agentLabel.trim() } : {}),
      summary: trimmedSummary,
      filesTouched,
      decisions: decisionList,
      verification: verification.trim() || "Manual handoff summary",
      nextContext: nextContext.trim() || trimmedSummary
    };
    const payload = JSON.stringify(input);
    if (attempt.current?.payload !== payload) attempt.current = { clientId: crypto.randomUUID(), payload };
    try {
      posted(await hiveApi.postCapsule(hubId, attempt.current.clientId, input));
    } catch (cause) {
      setError(errorText(cause));
      if (cause instanceof ServiceError) setFields(cause.fields);
    } finally {
      setPending(false);
    }
  }
  const problem = (name: string) => {
    const text = fieldError(name);
    return text ? <p className="alloy-error-text">{text}</p> : null;
  };
  return (
    <Modal title="Post AI Handoff" close={close}>
      <form className={`${styles.stack} ${styles.wide}`} onSubmit={event => void submit(event)}>
        <p>
          {taskId
            ? "Save a handoff note on this card. A teammate can copy it into their coding agent in one click."
            : "Share a handoff note in this Room. A teammate can copy it into their coding agent in one click."}
        </p>
        <Field label="Handoff Summary" required hint="What changed and what the next person or agent needs. Up to 1,000 characters.">
          <textarea
            rows={4}
            maxLength={1000}
            required
            value={summary}
            onChange={event => setSummary(event.target.value)}
          />
        </Field>
        {problem("summary")}
        <section className={styles.thread}>
          <h3 className={styles.threadHeading}>Optional agent metadata (files, decisions, checks, next context)</h3>
          <div className={styles.stack}>
            <Field
              label="Files Touched"
              hint={`One repository path per line, such as src/auth/login.ts. ${filesTouched.length} of 50.`}
            >
              <textarea rows={3} value={files} onChange={event => setFiles(event.target.value)} />
            </Field>
            {problem("filesTouched")}
            <Field
              label="Decisions"
              hint={`One short decision per line. ${decisionList.length} of 20.`}
            >
              <textarea
                rows={2}
                value={decisions}
                onChange={event => setDecisions(event.target.value)}
              />
            </Field>
            {problem("decisions")}
            <Field
              label="Verification"
              hint="Optional. What you ran and what passed."
            >
              <textarea
                rows={2}
                maxLength={1000}
                value={verification}
                onChange={event => setVerification(event.target.value)}
              />
            </Field>
            {problem("verification")}
            <Field
              label="Extended Handoff Context"
              hint="Optional extra context for the next agent. Defaults to your summary."
            >
              <textarea
                rows={4}
                maxLength={4000}
                value={nextContext}
                onChange={event => setNextContext(event.target.value)}
              />
            </Field>
            {problem("nextContext")}
            <Field label="Agent or Tool" hint="Optional. The coding agent or tool you used, or Manual.">
              <input
                value={agentLabel}
                maxLength={60}
                onChange={event => setAgentLabel(event.target.value)}
              />
            </Field>
            {problem("agentLabel")}
          </div>
        </section>
        <ErrorNotice error={error} />
        <div className="alloy-actions">
          <button
            className="alloy-primary"
            disabled={pending || !summary.trim()}
          >
            Post AI Handoff
          </button>
          <button type="button" className="alloy-secondary" disabled={pending} onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** A Session Capsule on its card: who handed off, what changed, how it was checked, and the
 * handoff block to copy into a coding agent. All of it is shown as plain text. */
export function SessionCapsuleCard({ capsule }: { capsule: SessionCapsule }) {
  return (
    <article className={styles.capsule}>
      <header>
        <Package size={18} aria-hidden="true" />
        <span>
          <strong>{capsule.authorName}</strong>
          {capsule.agentLabel && <> with {capsule.agentLabel}</>}
        </span>
        <time dateTime={capsule.createdAt}>{when(capsule.createdAt)}</time>
      </header>
      <p className={styles.capsuleText}>{capsule.summary}</p>
      {capsule.filesTouched.length > 0 && (
        <div className={styles.capsuleGroup}>
          <span className={styles.capsuleLabel}>
            {capsule.filesTouched.length === 1
              ? "1 File Touched"
              : `${capsule.filesTouched.length} Files Touched`}
          </span>
          <ul className={styles.capsuleFiles}>
            {capsule.filesTouched.map(path => (
              <li key={path}>
                <code>{path}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
      {capsule.decisions.length > 0 && (
        <div className={styles.capsuleGroup}>
          <span className={styles.capsuleLabel}>Decisions</span>
          <ul className={styles.capsuleDecisions}>
            {capsule.decisions.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.capsuleGroup}>
        <span className={styles.capsuleLabel}>Verification</span>
        <p className={styles.capsuleText}>{capsule.verification}</p>
      </div>
      <div className="alloy-actions">
        <CopyButton text={capsule.handoff} label="Copy Context for Agent" primary />
        {capsule.room && capsule.messageId && (
          <Link
            className="alloy-text-action"
            to={`/alloy/messages/${encodeURIComponent(capsule.room.id)}?${new URLSearchParams({ message: capsule.messageId })}`}
          >
            Open in #{capsule.room.subject}
          </Link>
        )}
      </div>
    </article>
  );
}

/** The Room message that shares a Session Capsule: its plain-text summary, with the handoff block
 * ready to copy and a link to its card. */
export function CapsuleMessage({ hubId, message }: { hubId?: string; message: Message }) {
  const capsuleId = message.capsule?.id || "";
  const capsule = useResource(
    signal => hiveApi.capsule(hubId!, capsuleId, signal),
    `hive-capsule:${hubId}:${capsuleId}`,
    { enabled: !!hubId && !!capsuleId, hubId }
  );
  const [title, ...rest] = message.body.split("\n");
  const taskId = message.capsule?.taskId;
  return (
    <div className={styles.capsuleMessage}>
      <strong className={styles.capsuleTitle}>
        <Package size={18} aria-hidden="true" />
        {title}
      </strong>
      {rest.length > 0 && <p className="alloy-message-text">{rest.join("\n")}</p>}
      <ErrorNotice error={capsule.error} retry={() => void capsule.refresh()} />
      <div className="alloy-actions">
        <CopyButton
          text={capsule.data?.handoff || ""}
          label={capsule.data ? "Copy Context for Agent" : "Loading Context…"}
          primary
          disabled={!capsule.data}
        />
        {hubId && taskId && (
          <Link
            className="alloy-text-action"
            to={`/alloy/communities/${encodeURIComponent(hubId)}?${new URLSearchParams({ view: "board", task: taskId })}`}
          >
            {capsule.data?.task?.number ? `Open ALLOY-${capsule.data.task.number}` : "Open Card"}
          </Link>
        )}
      </div>
    </div>
  );
}
