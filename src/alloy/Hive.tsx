import { useEffect, useRef, useState } from "react";
import { CopyButton, shortDateTime as when } from "./AgentAccess";
import { alloyApi } from "./api";
import { amityApi, amityCredits, type AmityQuote, type AmityStatus } from "./Amity";
import { boardApi } from "./boardApi";
import { draftAnchor, draftTaskTitles, hiveApi, saveText } from "./hiveApi";
import { useAction, useResource } from "./state";
import { ErrorNotice, Field, Loading, Modal } from "./ui";
import { alloyPath } from "../domain/origins";
import { Link } from "../components/ApplicationNavigation";
import styles from "./Hive.module.css";

const CONTEXT_FILE = "HUB_CONTEXT.md";
/** The Team Context Pack for one Hub: what the viewer can read there, ready to give a coding agent. */
export function ContextPackDialog({ hubId, close }: { hubId: string; close: () => void }) {
  const pack = useResource(signal => hiveApi.pack(hubId, signal), `hive-pack:${hubId}`);
  return (
    <Modal title="Team Context Pack" close={close}>
      <div className={`${styles.stack} ${styles.wide}`}>
        <p>
          {CONTEXT_FILE} lists this Hub&apos;s anchored decisions, references and handoffs, open
          Kanban cards, accepted Iterations and Workbench feedback, limited to what you can read.
          Give it to a coding agent, or connect the agent to Alloy so it reads the latest version
          itself.
        </p>
        <ErrorNotice error={pack.error} retry={() => void pack.refresh()} />
        {!pack.data && !pack.error && <Loading label="Building the Context Pack…" />}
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
            <Link className="alloy-text-action" to={alloyPath("/alloy/settings/agents")}>
              Connect a Coding Agent
            </Link>
          </>
        )}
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
  blockedReason: ""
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
            <details className={styles.thread}>
              <summary>Thread</summary>
              <pre className={styles.preview}>{thread.data.markdown}</pre>
            </details>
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
