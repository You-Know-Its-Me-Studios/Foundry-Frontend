import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { discordClient } from "../services/discord";
import { discordCategories, type DiscordReport } from "../domain/discord";
import { Badge, DateLabel, ErrorBox, Field, PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { isDemoSite } from "../services/api";
const reportStatuses: Record<string, string> = {
  open: "Open",
  dismissed: "Dismissed",
  resolved: "Resolved",
  suspended: "Suspended",
};
export function DiscordModeration() {
  const person = usePerson(),
    task = useTask(),
    [params, setParams] = useSearchParams(),
    page = Number(params.get("page") || 1),
    caseId = params.get("case");
  const state = useExpansion(
    `discord-moderation:${person?.id}:${page}:${caseId}`,
    async () => ({
      reports: caseId
        ? { items: [await discordClient.case(caseId)], total: 1 }
        : await discordClient.reports(page),
      operations: await discordClient.operations(),
    }),
  );
  const [reason, setReason] = useState<Record<string, string>>({}),
    [subject, setSubject] = useState<Record<string, string>>({}),
    [outcome, setOutcome] = useState<Record<string, string>>({});
  const diagnostics = state.data?.operations.operations.find(
      (x) => x.id === "diagnostics",
    ),
    gateway = state.data?.operations.operations.find((x) => x.id === "gateway");
  return (
    <div className="container section discord-moderation">
      <PageHead
        eyebrow="Moderation"
        title="Discord Reports & Operations"
        actions={
          <Link className="button subtle" to="/moderation">
            Foundry Reports
          </Link>
        }
      />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <section className="panel">
              <div className="section-heading">
                <h2>Bot Status</h2>
                <Badge>
                  {isDemoSite
                    ? "Demo Simulation"
                    : gateway?.connected
                      ? "Gateway Connected"
                      : "Gateway Unavailable"}
                </Badge>
              </div>
              <p>{state.data.operations.pending} queued actions</p>
              {diagnostics?.checks
                ?.filter((c: any) => !c.ok)
                .map((c: any) => (
                  <p key={c.name} className="error-box">
                    {c.name}: {c.message}
                  </p>
                ))}
              <button
                className="button subtle"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await discordClient.reconcile();
                    await state.refresh();
                  })
                }
              >
                Reconcile Discord Access
              </button>
            </section>
            {!state.data.reports.items.length && (
              <section className="panel">
                <h2>No Discord Reports</h2>
              </section>
            )}
            {state.data.reports.items.map((r: DiscordReport) => (
              <article className="panel" key={r.id}>
                <div className="section-heading">
                  <h2>{r.id}</h2>
                  <Badge>{reportStatuses[r.status] || r.status}</Badge>
                </div>
                <p>
                  {discordCategories[
                    r.category as keyof typeof discordCategories
                  ] || r.category}{" "}
                  · <DateLabel value={r.createdAt} />
                </p>
                <p className="preserve-lines">{r.description}</p>
                {r.messageUrl && (
                  <p>
                    <a href={r.messageUrl} target="_blank" rel="noreferrer">
                      Open Reported Discord Message
                    </a>
                  </p>
                )}
                {r.evidence.map((url, i) => (
                  <p key={url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      Evidence {i + 1}
                    </a>
                  </p>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void task.run(async () => {
                      await discordClient.decide(r.id, {
                        outcome: outcome[r.id] || "resolved",
                        reason: reason[r.id] || "",
                        subjectDiscordId: subject[r.id] || r.subjectDiscordId,
                      });
                      await state.refresh();
                    });
                  }}
                >
                  <Field label={`Outcome for ${r.id}`}>
                    <select
                      value={outcome[r.id] || "resolved"}
                      onChange={(e) =>
                        setOutcome({ ...outcome, [r.id]: e.target.value })
                      }
                    >
                      <option value="resolved">Record Resolution</option>
                      <option value="dismissed">Dismiss Report</option>
                      <option value="suspend">Suspend Commercial Access</option>
                      <option value="restore">Restore Commercial Access</option>
                    </select>
                  </Field>
                  <Field label={`Reported Discord User ID for ${r.id}`}>
                    <input
                      value={subject[r.id] ?? r.subjectDiscordId ?? ""}
                      onChange={(e) =>
                        setSubject({ ...subject, [r.id]: e.target.value })
                      }
                    />
                  </Field>
                  <Field label={`Review Reason for ${r.id}`} required>
                    <textarea
                      value={reason[r.id] || ""}
                      onChange={(e) =>
                        setReason({ ...reason, [r.id]: e.target.value })
                      }
                      required
                      minLength={15}
                    />
                  </Field>
                  <button className="button subtle" disabled={task.pending}>
                    Save Reviewed Decision
                  </button>
                </form>
                {r.decisions.length > 0 && (
                  <details>
                    <summary>Decision History</summary>
                    {r.decisions.map((d, i) => (
                      <div className="confirmation-note" key={i}>
                        <strong>
                          {d.outcome} · <DateLabel value={d.at} />
                        </strong>
                        <p>{d.reason}</p>
                      </div>
                    ))}
                  </details>
                )}
              </article>
            ))}
            {caseId ? (
              <Link className="text-link" to="/moderation/discord">
                All Discord Reports
              </Link>
            ) : (
              <div className="pagination">
                <button
                  className="button subtle"
                  disabled={page <= 1}
                  onClick={() => setParams({ page: String(page - 1) })}
                >
                  Previous
                </button>
                <span>Page {page}</span>
                <button
                  className="button subtle"
                  disabled={page * 20 >= state.data.reports.total}
                  onClick={() => setParams({ page: String(page + 1) })}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </DataState>
      <ErrorBox error={task.error} />
    </div>
  );
}
export function DemoDiscordPost() {
  const { reference } = useParams(),
    state = useExpansion(`demo-discord-post:${reference}`, () =>
      discordClient.demoPost(reference!),
    );
  return (
    <div className="container narrow section">
      <PageHead eyebrow="Demo Simulation" title="Discord Listing Preview" />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data ? (
          <section className="panel">
            <Badge>
              {state.data.locked
                ? "Discussion Locked & Archived"
                : "Public Discussion Thread"}
            </Badge>
            <h2>{state.data.card.title}</h2>
            <p>{state.data.card.summary}</p>
            <p>{state.data.card.discipline}</p>
            <p>{state.data.card.compensation}</p>
            <p>{state.data.card.commitment}</p>
            <Link className="button" to={new URL(state.data.card.url).pathname}>
              {state.data.card.action}
            </Link>
            <p className="small muted">
              Simulated post. No production Discord message was sent.
            </p>
          </section>
        ) : (
          <p>No shared demo post was found.</p>
        )}
      </DataState>
    </div>
  );
}
export function DemoDiscordPolicy() {
  return (
    <div className="container narrow section">
      <PageHead eyebrow="Demo Simulation" title="Demo Access Confirmation" />
      <p>
        This is a simulated access-consent step. It does not accept live Foundry
        terms or create a legal agreement.
      </p>
      <Link className="button subtle" to="/workspace/account">
        Return to Account
      </Link>
    </div>
  );
}
