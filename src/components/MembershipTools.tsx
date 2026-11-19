import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "./ExpansionUI";
import { ErrorBox, Field, Modal } from "./ui";
import { InlineLoader } from "./loading/Loaders";
import "./membership-tools.css";
export type FeatureId =
  | "alloy"
  | "amity"
  | "matching-alerts"
  | "basic-analytics"
  | "portfolio-publishing"
  | "premium-learning"
  | "recruiting-shortlists"
  | "workspace-templates"
  | "advanced-reporting"
  | "storefront-promotions";
export type FeatureDefinition = {
  id: string;
  minimum: "free" | "plus" | "pro";
  title: string;
  description: string;
};
export const tool = <T,>(path: string, method = "GET", body?: unknown) =>
  request<T>(`/membership-tools${path}`, method as "GET" | "POST" | "PATCH" | "DELETE", body);
export function useMembership() {
  const person = usePerson();
  return useExpansion(
    `membership-features:${person?.id || "guest"}`,
    () =>
      tool<{
        tier: string;
        fullAccess: boolean;
        features: Record<string, boolean>;
        definitions: FeatureDefinition[];
      }>("/entitlements"),
    { enabled: !!person }
  );
}
export function safeTaskReturn(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value) ||
    /%2f|%5c|%00/i.test(value)
  )
    return "/workspace";
  try {
    const parsed = new URL(value, window.location.origin);
    return parsed.origin === window.location.origin &&
      !/^\/(pricing|sign-in|register)(?:\/|$)/.test(parsed.pathname)
      ? parsed.pathname + parsed.search + parsed.hash
      : "/workspace";
  } catch {
    return "/workspace";
  }
}
export function UpgradeLink({
  feature,
  children,
  preserve
}: {
  feature: FeatureId | "storage" | "project-bids" | "introductions" | "products";
  children?: ReactNode;
  preserve?: () => void;
}) {
  const location = useLocation(),
    [error, setError] = useState("");
  const tier = [
    "recruiting-shortlists",
    "workspace-templates",
    "advanced-reporting",
    "storefront-promotions"
  ].includes(feature)
    ? "Pro"
    : "Plus";
  return (
    <>
      <Link
        className="button subtle small"
        to={`/pricing?${new URLSearchParams({ feature, returnTo: location.pathname + location.search + location.hash })}`}
        onClick={event => {
          try {
            if (
              !window.dispatchEvent(
                new Event("foundry:preserve-upgrade-draft", { cancelable: true })
              )
            )
              throw new Error(
                "Draft storage is unavailable. Save your work before opening pricing."
              );
            preserve?.();
          } catch (cause) {
            event.preventDefault();
            setError(
              cause instanceof Error ? cause.message : "Save your work before opening pricing."
            );
          }
        }}
      >
        {children || `Explore ${tier}`}
      </Link>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
export function FeatureGate({ feature, children }: { feature: FeatureId; children: ReactNode }) {
  const state = useMembership();
  if (state.data?.features[feature]) return <>{children}</>;
  if (!state.data)
    return (
      <DataState
        loading={state.loading}
        error={state.error}
        hasData={false}
        retry={() => void state.refresh()}
      />
    );
  const definition = state.data.definitions.find(row => row.id === feature);
  return (
    <section className="panel membership-lock">
      <h2>{definition?.title}</h2>
      <p>{definition?.description}</p>
      <p>Your saved work stays in place.</p>
      <UpgradeLink feature={feature} />
    </section>
  );
}
export function UsageWarnings({ metric }: { metric?: string }) {
  const person = usePerson();
  const state = useExpansion(
    `membership-usage:${person?.id}`,
    () =>
      tool<{
        metrics: {
          id: string;
          label: string;
          used: number;
          limit: number | null;
          nearLimit: boolean;
          percent: number | null;
        }[];
      }>("/usage"),
    { enabled: !!person }
  );
  return (
    <>
      {state.data?.metrics
        .filter(row => row.nearLimit && (!metric || metric === row.id))
        .map(row => (
          <p className="info-box" role="status" key={row.id}>
            {row.label}: {Math.min(100, Math.round(row.percent || 0))}% of your included allowance
            used. <Link to="/workspace/billing">View usage</Link> ·{" "}
            <UpgradeLink
              feature={
                row.id === "amity"
                  ? "amity"
                  : row.id === "products"
                    ? "products"
                    : ["introductions", "project-bids"].includes(row.id)
                      ? "project-bids"
                      : "storage"
              }
            >
              Compare memberships
            </UpgradeLink>
          </p>
        ))}
    </>
  );
}
/** Store only this tab's draft on an explicit upgrade action, scoped to account and source revision. */
export function useUpgradeDraft<T>(
  key: string,
  value: T,
  restore: (value: T) => void,
  ready = true
) {
  const person = usePerson(),
    latest = useRef({ value, restore }),
    restored = useRef("");
  latest.current = { value, restore };
  const personId = person?.id;
  const storageKey = `membership-draft:${personId}:${key}`;
  useEffect(() => {
    if (!ready || !personId || restored.current === storageKey) return;
    restored.current = storageKey;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        latest.current.restore(JSON.parse(saved));
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      console.warn(
        "Upgrade draft recovery is unavailable in this tab. Save work before navigating away."
      );
    }
  }, [storageKey, ready, personId]);
  useEffect(() => {
    if (!ready || !personId) return;
    const preserve = (event: Event) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(latest.current.value));
      } catch {
        event.preventDefault();
      }
    };
    window.addEventListener("foundry:preserve-upgrade-draft", preserve);
    return () => window.removeEventListener("foundry:preserve-upgrade-draft", preserve);
  }, [storageKey, ready, personId]);
}
/** Standard Kanban column names. A board template column left blank uses its standard name. */
export const BOARD_COLUMN_TITLES = {
  backlog: "Backlog",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done"
} as const;
export const boardColumnTitle = (column: { key: string; title: string }) =>
  column.title.trim() ||
  BOARD_COLUMN_TITLES[column.key as keyof typeof BOARD_COLUMN_TITLES] ||
  column.key;
export type TemplateContent =
  | { kind: "role"; title: string; description: string; responsibilities: string; skills: string[] }
  | {
      kind: "screening";
      questions: {
        question: string;
        rationale: string;
        evidence: string;
        strongAnswer: string;
        followUp: string;
        qualification: "required" | "preferred";
      }[];
    }
  | { kind: "task"; task: TemplateTask }
  | { kind: "board"; columns: { key: string; title: string }[]; tasks: TemplateTask[] };
type TemplateTask = {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  labels: string[];
  checklist: string[];
};
export type WorkspaceTemplate = {
  id: string;
  title: string;
  revision: number;
  content: TemplateContent;
};
export function TemplateControls({
  content,
  apply,
  hubId,
  taskId,
  refreshed
}: {
  content?: TemplateContent;
  apply?: (value: TemplateContent) => void;
  hubId?: string;
  taskId?: string;
  refreshed?: () => void;
}) {
  const membership = useMembership(),
    [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    [title, setTitle] = useState(""),
    [selected, setSelected] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>(),
    [notice, setNotice] = useState("");
  const records = useExpansion(
    `template-choices:${content?.kind || "board"}:${open}:${page}`,
    () => tool<{ items: WorkspaceTemplate[]; total: number }>(`/templates?page=${page}`),
    { enabled: open && !!membership.data?.features["workspace-templates"] }
  );
  const clientId = useRef(crypto.randomUUID());
  const chosen = records.data?.items.find(row => row.id === selected);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("The template could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  if (membership.loading && !membership.data)
    return (
      <p className="small muted">
        <InlineLoader status label="Loading template access…" />
      </p>
    );
  if (membership.error && !membership.data)
    return <ErrorBox error={membership.error} retry={() => void membership.refresh()} />;
  if (!membership.data?.features["workspace-templates"])
    return (
      <div className="template-controls">
        <span>Reuse roles, questions, boards and checklists.</span>
        <UpgradeLink feature="workspace-templates" />
      </div>
    );
  return (
    <div className="template-controls">
      <button
        type="button"
        className="button subtle small"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        Save as Template / Use Template
      </button>
      {open && (
        <div className="form-stack">
          <Field label="Template name">
            <input value={title} maxLength={160} onChange={e => setTitle(e.target.value)} />
          </Field>
          <button
            type="button"
            className="button small"
            disabled={busy || !title.trim()}
            onClick={() =>
              void run(async () => {
                if (content) await tool("/templates", "POST", { title, content });
                else
                  await tool("/template-captures", "POST", {
                    title,
                    hubId,
                    ...(taskId ? { taskId } : {})
                  });
                setNotice("Template saved to your private library.");
                await records.refresh();
              })
            }
          >
            Save as Template
          </button>
          <DataState
            loading={records.loading}
            error={records.error}
            retry={() => void records.refresh()}
            hasData={!!records.data}
          >
            <Field label="Use a saved template">
              <select
                value={selected}
                onChange={e => {
                  setSelected(e.target.value);
                  clientId.current = crypto.randomUUID();
                }}
              >
                <option value="">Choose a template</option>
                {records.data?.items
                  .filter(row =>
                    content
                      ? row.content.kind === content.kind
                      : ["board", "task"].includes(row.content.kind)
                  )
                  .map(row => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
              </select>
            </Field>
            {chosen && (
              <>
                <TemplatePreview content={chosen.content} />
                <p>
                  Only structure and content are copied. People, messages, files, contracts and
                  financial records stay separate. Board tasks start in Backlog with unchecked
                  checklists.
                </p>
                <button
                  type="button"
                  className="button small"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (apply) apply(chosen.content);
                      else {
                        await tool(`/templates/${chosen.id}/apply`, "POST", {
                          hubId,
                          clientId: clientId.current,
                          revision: chosen.revision
                        });
                        clientId.current = crypto.randomUUID();
                        refreshed?.();
                      }
                      setNotice("Template applied. Review the result before continuing.");
                    })
                  }
                >
                  Use Template
                </button>
              </>
            )}
          </DataState>
          <div className="actions">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous templates
            </button>
            <button
              type="button"
              disabled={!records.data || page * 25 >= records.data.total}
              onClick={() => setPage(page + 1)}
            >
              More templates
            </button>
          </div>
          <Link to="/workspace/templates">Open Templates · all saved templates</Link>
          <ErrorBox error={error} />
          {notice && <p role="status">{notice}</p>}
        </div>
      )}
    </div>
  );
}
export function TemplatePreview({ content }: { content: TemplateContent }) {
  if (content.kind === "role")
    return (
      <div>
        <h3>{content.title || "Role Title"}</h3>
        <p>{content.description}</p>
        <ul>
          {content.responsibilities
            .split("\n")
            .filter(Boolean)
            .map((text, i) => (
              <li key={i}>{text}</li>
            ))}
        </ul>
        <p>Skills: {content.skills.join(", ") || "None Selected"}</p>
      </div>
    );
  if (content.kind === "screening")
    return (
      <ol>
        {content.questions.map((row, index) => (
          <li key={index}>
            <strong>{row.question || "Question"}</strong>
            <p>{row.qualification === "required" ? "Required" : "Preferred"}</p>
            {[
              ["Reason", row.rationale],
              ["Evidence", row.evidence],
              ["Strong Answer", row.strongAnswer],
              ["Follow-up", row.followUp]
            ]
              .filter(([, text]) => !!text)
              .map(([name, text]) => (
                <p key={name}>
                  {name}: {text}
                </p>
              ))}
          </li>
        ))}
      </ol>
    );
  const tasks = content.kind === "task" ? [content.task] : content.tasks;
  return (
    <div>
      {content.kind === "board" && (
        <p>Columns: {content.columns.map(boardColumnTitle).join(" · ")}</p>
      )}
      {tasks.map((row, index) => (
        <div key={index}>
          <h3>{row.title || "Task Title"}</h3>
          <p>{row.description}</p>
          <p>
            Priority: {row.priority}
            {row.labels.length ? ` · Labels: ${row.labels.join(", ")}` : ""}
          </p>
          <ul>
            {row.checklist.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function MembershipChangeButton({
  tier,
  returnTo
}: {
  tier: "plus" | "pro";
  returnTo: string;
}) {
  const [preview, setPreview] = useState<{
      amount: number;
      effectiveAt: string;
      plan: string;
      prepared: boolean;
    }>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    client = useRef(crypto.randomUUID()),
    person = usePerson();
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("The membership change could not be completed.")
      );
    } finally {
      setBusy(false);
    }
  };
  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
  return (
    <>
      <button
        className="button subtle"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const value = await request<NonNullable<typeof preview>>(
              `/commerce/membership-change?tier=${tier}`
            );
            setPreview(value);
          })
        }
      >
        Review {tier.toUpperCase()} change
      </button>
      <ErrorBox error={error} />
      {preview && (
        <Modal
          title={`Change to ${tier.toUpperCase()} at renewal`}
          onClose={() => setPreview(undefined)}
        >
          <p>
            Your current paid benefits remain through{" "}
            {new Date(preview.effectiveAt).toLocaleDateString()}. The next{" "}
            {preview.plan === "annual" ? "annual" : "monthly"} charge will be{" "}
            {money(preview.amount)} before applicable tax.{" "}
            {preview.plan === "annual"
              ? "The full year is charged once; allowances are issued monthly."
              : "Allowances are issued monthly."}
          </p>
          <p>
            No immediate charge or second subscription. New benefits begin only after the next
            renewal payment is confirmed.
          </p>
          {preview.prepared ? (
            <p role="status">
              Your requested change is prepared for renewal.{" "}
              <Link to={safeTaskReturn(returnTo)}>Return to your task</Link> ·{" "}
              <Link to="/workspace/billing?tab=plan">Billing and cancellation</Link>
            </p>
          ) : (
            <button
              className="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const value = await request<NonNullable<typeof preview>>(
                    "/commerce/membership-change",
                    "POST",
                    {
                      tier,
                      clientId: client.current,
                      amount: preview.amount,
                      through: preview.effectiveAt
                    }
                  );
                  sessionStorage.setItem(
                    `membership-return:${person?.id}`,
                    JSON.stringify({ path: safeTaskReturn(returnTo), tier })
                  );
                  setPreview(value);
                })
              }
            >
              Confirm {money(preview.amount)} {preview.plan === "annual" ? "annual" : "monthly"}{" "}
              renewal
            </button>
          )}
          <ErrorBox error={error} />
        </Modal>
      )}
    </>
  );
}
