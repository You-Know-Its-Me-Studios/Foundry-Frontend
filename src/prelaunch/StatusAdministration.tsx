import { useRef, useState } from "react";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field, Pending, PageHead, Empty } from "../components/ui";
import { PageNavigation } from "../components/PageNavigation";
const components = {
  foundry: "Projects and People",
  alloy: "Alloy Workspaces",
  accounts: "Account Access",
  learning: "Learning",
  marketplace: "Marketplace",
  delivery: "File Access",
  assets: "Web Application",
  payments: "Payments",
  providers: "Google and GitHub Sign-In",
  flux: "Flux"
};
type Incident = {
  id: string;
  title: string;
  components: string[];
  state: string;
  revision: number;
  updatedAt: string;
  resolvedAt?: string;
  updates: { id: string; body: string; state: string; at: string }[];
};
type Override = { component: string; state: string; reason: string; expiresAt: string };
type Data = {
  items: Incident[];
  overrides: Override[];
  publication: string;
  total: number;
  page: number;
  pageSize: number;
};
type Monitoring = {
  backend?: {
    checkedAt: string;
    checks: {
      id: string;
      state: string;
      coverage: string;
      sources?: { name: string; state: string; detail: string; checkedAt: string }[];
    }[];
  };
  worker?: {
    unavailable?: boolean;
    message?: string;
    execution?: {
      source?: {
        url: string;
        budgetMs: number;
        status?: number;
        result: string;
        readiness?: { url: string; budgetMs: number; status?: number; result: string };
      };
      phase: string;
      scheduledAt: string;
      startedAt: string;
      completedAt?: string;
      error?: string;
      lastFailure?: { at: string; error: string };
    };
    history?: { startedAt: string; updatedAt: string; throughSlot: number; days: number };
    configuration?: {
      schedule: string;
      apiOriginValid: boolean;
      r2Bound: boolean;
      keyConfigured: boolean;
    };
  };
};
const base = "/administration/status";
function MonitoringReport({ personId }: { personId?: string }) {
  const state = useExpansion(`status-monitoring:${personId}`, () =>
    request<Monitoring>(`${base}/monitoring`)
  );
  return (
    <section className="panel">
      <h2>Production Monitoring</h2>
      <p>
        Scheduled observations drive the public page. Provider metadata checks, upstream reports and
        real integration outcomes are separate sources; none performs a purchase, sign-in or AI
        generation.
      </p>
      <button
        className="button subtle"
        disabled={state.loading}
        onClick={() => void state.refresh()}
      >
        Refresh Monitoring Report
      </button>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {state.data.worker?.unavailable ? (
              <p className="info-box">{state.data.worker.message}</p>
            ) : (
              <>
                <dl>
                  <dt>Latest scheduled execution</dt>
                  <dd>
                    {state.data.worker?.execution
                      ? `${state.data.worker.execution.phase} · scheduled ${state.data.worker.execution.scheduledAt} · completed ${state.data.worker.execution.completedAt || "not yet completed"}`
                      : "No execution report has been retained yet."}
                  </dd>
                  <dt>Monitoring began</dt>
                  <dd>{state.data.worker?.history?.startedAt || "No history recorded yet."}</dd>
                  <dt>History last persisted</dt>
                  <dd>{state.data.worker?.history?.updatedAt || "Not yet recorded"}</dd>
                  <dt>Configuration</dt>
                  <dd>
                    {state.data.worker?.configuration
                      ? `Schedule ${state.data.worker.configuration.schedule}; API origin ${state.data.worker.configuration.apiOriginValid ? "valid" : "invalid"}; R2 ${state.data.worker.configuration.r2Bound ? "bound" : "missing"}; monitoring key ${state.data.worker.configuration.keyConfigured ? "configured" : "missing"}.`
                      : "Unavailable"}
                  </dd>
                </dl>
                {state.data.worker?.execution?.lastFailure && (
                  <p className="info-box">
                    Last execution failure: {state.data.worker.execution.lastFailure.error} at{" "}
                    {state.data.worker.execution.lastFailure.at}. Check Worker logs for storage or
                    runtime failures. A later successful execution does not erase this report.
                  </p>
                )}
              </>
            )}
            {state.data.worker?.execution?.source && (
              <section>
                <h3>Monitoring Source Requests</h3>
                {[state.data.worker.execution.source, state.data.worker.execution.source.readiness]
                  .filter(Boolean)
                  .map(
                    (row, index) =>
                      row && (
                        <p key={index}>
                          <strong>{row.result.replace(/-/g, " ")}</strong> · {row.url}
                          <br />
                          {row.status ? `HTTP ${row.status} · ` : ""}
                          {row.budgetMs / 1000}-second timeout
                        </p>
                      )
                  )}
              </section>
            )}
            <h3>Backend and Integration Coverage</h3>
            {state.data.backend ? (
              <>
                <p>Last source collection: {state.data.backend.checkedAt}</p>
                {state.data.backend.checks.map(check => (
                  <details key={check.id}>
                    <summary>
                      {components[check.id as keyof typeof components] || check.id}: {check.state}
                    </summary>
                    <p>{check.coverage}</p>
                    {check.sources?.map(source => (
                      <p key={source.name}>
                        <strong>
                          {source.name}: {source.state}
                        </strong>{" "}
                        · {source.checkedAt}
                        <br />
                        {source.detail}
                      </p>
                    ))}
                  </details>
                ))}
              </>
            ) : (
              <p>
                No backend source report is available yet. Confirm that the scheduled Worker can
                reach the configured API with its monitoring key.
              </p>
            )}
          </>
        )}
      </DataState>
    </section>
  );
}
export function StatusAdministration() {
  const person = usePerson(),
    task = useTask(),
    [page, setPage] = useState(1);
  const state = useExpansion(`administration-status:${person?.id}:${page}`, () =>
    request<Data>(`${base}?page=${page}`)
  );
  const [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [affected, setAffected] = useState<string[]>([]);
  const createId = useRef(crypto.randomUUID()),
    updateId = useRef(crypto.randomUUID());
  const [selected, setSelected] = useState<Incident>(),
    [update, setUpdate] = useState(""),
    [lifecycle, setLifecycle] = useState("identified");
  const [overrideComponent, setOverrideComponent] = useState("foundry"),
    [overrideState, setOverrideState] = useState("unknown"),
    [reason, setReason] = useState(""),
    [expires, setExpires] = useState("");
  return (
    <>
      <PageHead
        title="Service Status Management"
        body="Publish incident updates and temporary administrative overrides."
        variant="operational"
        actions={
          <a
            className="button subtle"
            href="https://status.joinfoundry.xyz"
            target="_blank"
            rel="noopener noreferrer"
          >
            View Public Status
          </a>
        }
      />
      <p>
        Incident text and override reasons are public. Exclude account details, credentials and
        internal diagnostics. Administrative changes are recorded in the audit history.
      </p>
      <ErrorBox error={task.error} />
      <MonitoringReport personId={person?.id} />
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <p className="info-box">{state.data.publication}</p>
            <section className="panel">
              <h2>Create a Public Incident</h2>
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void task.run(async () => {
                    await request(`${base}/incidents`, "POST", {
                      requestId: createId.current,
                      title,
                      body,
                      components: affected
                    });
                    createId.current = crypto.randomUUID();
                    setTitle("");
                    setBody("");
                    setAffected([]);
                    await state.refresh();
                  }, "Incident published to the next status refresh.");
                }}
              >
                <Field label="Public Title">
                  <input
                    required
                    minLength={5}
                    maxLength={140}
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                  />
                </Field>
                <fieldset className="compact-checkbox-options">
                  <legend>Affected Components</legend>
                  {Object.entries(components).map(([id, name]) => (
                    <label className="choice-chip" key={id}>
                      <input
                        type="checkbox"
                        checked={affected.includes(id)}
                        onChange={event =>
                          setAffected(current =>
                            event.target.checked
                              ? [...current, id]
                              : current.filter(value => value !== id)
                          )
                        }
                      />
                      {name}
                    </label>
                  ))}
                </fieldset>
                <Field label="Public Update">
                  <textarea
                    required
                    rows={4}
                    minLength={10}
                    maxLength={1600}
                    value={body}
                    onChange={event => setBody(event.target.value)}
                  />
                </Field>
                <button className="button" disabled={task.pending || !affected.length}>
                  {task.pending ? <Pending /> : "Create Incident"}
                </button>
              </form>
            </section>
            <section className="panel">
              <h2>Incident History</h2>
              {state.data.items.length ? (
                state.data.items.map(row => (
                  <article className="status-incident" key={row.id}>
                    <h3>{row.title}</h3>
                    <p>
                      {row.state} · Updated{" "}
                      <time dateTime={row.updatedAt}>
                        {new Date(row.updatedAt).toLocaleString()}
                      </time>
                      {row.resolvedAt
                        ? ` · Resolved ${new Date(row.resolvedAt).toLocaleString()}`
                        : ""}
                    </p>
                    <details>
                      <summary>Read Public Updates</summary>
                      {row.updates.map(item => (
                        <div key={item.id}>
                          <time dateTime={item.at}>{new Date(item.at).toLocaleString()}</time>
                          <p>
                            {item.state}: {item.body}
                          </p>
                        </div>
                      ))}
                    </details>
                    <button
                      className="button subtle"
                      disabled={task.pending}
                      onClick={() => {
                        setSelected(row);
                        setUpdate("");
                        setLifecycle(row.state === "resolved" ? "investigating" : "identified");
                        updateId.current = crypto.randomUUID();
                      }}
                    >
                      Add Update
                    </button>
                  </article>
                ))
              ) : (
                <Empty
                  title="No Administrative Incidents"
                  body="Automated monitor incidents appear on the public status page. Create an incident here when an administrator needs to publish an update."
                />
              )}
              {selected && (
                <form
                  className="form-stack"
                  onSubmit={event => {
                    event.preventDefault();
                    void task.run(async () => {
                      await request(
                        `${base}/incidents/${encodeURIComponent(selected.id)}/updates`,
                        "POST",
                        {
                          requestId: updateId.current,
                          revision: selected.revision,
                          state: lifecycle,
                          body: update
                        }
                      );
                      updateId.current = crypto.randomUUID();
                      setSelected(undefined);
                      setUpdate("");
                      await state.refresh();
                    }, "Incident update saved.");
                  }}
                >
                  <h3>Update: {selected.title}</h3>
                  <Field label="Incident State">
                    <select value={lifecycle} onChange={event => setLifecycle(event.target.value)}>
                      {["investigating", "identified", "monitoring", "resolved"].map(value => (
                        <option key={value} value={value}>
                          {value.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Public Update or Resolution">
                    <textarea
                      required
                      rows={4}
                      minLength={10}
                      maxLength={1600}
                      value={update}
                      onChange={event => setUpdate(event.target.value)}
                    />
                  </Field>
                  <div className="actions">
                    <button className="button" disabled={task.pending}>
                      Save Public Update
                    </button>
                    <button
                      className="button subtle"
                      type="button"
                      disabled={task.pending}
                      onClick={() => setSelected(undefined)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />
            </section>
            <section className="panel">
              <h2>Temporary Administrative Override</h2>
              <p>
                Overrides are labeled publicly and expire within 24 hours. Monitored results remain
                visible alongside an override.
              </p>
              {state.data.overrides.map(row => (
                <article key={row.component}>
                  <p>
                    {components[row.component as keyof typeof components]}: {row.state} · Expires{" "}
                    {new Date(row.expiresAt).toLocaleString()}
                  </p>
                  <p>{row.reason}</p>
                  <button
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await request(`${base}/overrides/${row.component}`, "DELETE");
                        await state.refresh();
                      })
                    }
                  >
                    Remove Override
                  </button>
                </article>
              ))}
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void task.run(async () => {
                    await request(`${base}/overrides/${overrideComponent}`, "PUT", {
                      state: overrideState,
                      reason,
                      expiresAt: new Date(expires).toISOString()
                    });
                    setReason("");
                    setExpires("");
                    await state.refresh();
                  }, "Override saved for the next status refresh.");
                }}
              >
                <Field label="Component">
                  <select
                    value={overrideComponent}
                    onChange={event => setOverrideComponent(event.target.value)}
                  >
                    {Object.entries(components).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Temporary State">
                  <select
                    value={overrideState}
                    onChange={event => setOverrideState(event.target.value)}
                  >
                    {["operational", "degraded", "unavailable", "unknown"].map(value => (
                      <option key={value} value={value}>
                        {value.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Public Reason">
                  <textarea
                    value={reason}
                    minLength={10}
                    maxLength={1600}
                    required
                    onChange={event => setReason(event.target.value)}
                  />
                </Field>
                <Field
                  label="Expires At"
                  hint="Choose a time in your current timezone, within the next 24 hours."
                >
                  <input
                    type="datetime-local"
                    value={expires}
                    required
                    onChange={event => setExpires(event.target.value)}
                  />
                </Field>
                <button className="button" disabled={task.pending}>
                  Save Temporary Override
                </button>
              </form>
            </section>
          </>
        )}
      </DataState>
    </>
  );
}
