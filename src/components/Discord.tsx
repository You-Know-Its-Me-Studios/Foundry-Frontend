import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePerson, useTask, useApp } from "../app/state";
import { useExpansion } from "../app/expansion";
import { useIdentitySync } from "../app/identity";
import { discordClient } from "../services/discord";
import { isDemoSite, isDemoMode, isLocalMockMode } from "../services/api";
import { DiscordEntry } from "./DiscordEntry";
import {
  discordAccessLabels,
  discordCategories,
  type DiscordListingKind,
  type DiscordAccountStatus,
} from "../domain/discord";
import { Badge, Confirm, ErrorBox, Field, Modal, Pending } from "./ui";
import { DataState } from "./ExpansionUI";
export function DiscordAccount() {
  if (isDemoMode) return null;
  const identitySync = useIdentitySync();
  const person = usePerson(),
    task = useTask(),
    [params, setParams] = useSearchParams(),
    state = useExpansion(`discord-account:${person?.id}`, () =>
      discordClient.account(),
    );
  const [disconnect, setDisconnect] = useState(false),
    [accepted, setAccepted] = useState(false),
    [report, setReport] = useState(false),
    [category, setCategory] = useState("payment-diversion"),
    [description, setDescription] = useState(""),
    [messageUrl, setMessageUrl] = useState(""),
    [evidence, setEvidence] = useState(""),
    [caseId, setCaseId] = useState<string>();
  const value = state.data,
    demoConfirm = isDemoSite && params.get("discord") === "demo-confirm",
    flow = params.get("discord");
  useEffect(() => {
    if (value && params.get("connect") === "discord")
      document.getElementById("discord")?.scrollIntoView({ block: "start" });
  }, [!!value]);
  const syncing = useRef(false),
    lastSync = useRef(0);
  useEffect(() => {
    let active = true;
    lastSync.current = 0;
    const refreshAccess = async () => {
      if (
        document.visibilityState === "hidden" ||
        syncing.current ||
        Date.now() - lastSync.current < 15000
      )
        return;
      syncing.current = true;
      lastSync.current = Date.now();
      const requestGeneration = state.requestGeneration();
      try {
        const next = await discordClient.sync();
        if (active) state.update(next, requestGeneration);
      } catch {
        // Read status without discarding the last known receipt or form values.
        if (active)
          await state.refresh({ background: true, reportError: true });
      } finally {
        syncing.current = false;
      }
    };
    void refreshAccess();
    window.addEventListener("focus", refreshAccess);
    document.addEventListener("visibilitychange", refreshAccess);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshAccess);
      document.removeEventListener("visibilitychange", refreshAccess);
    };
  }, [person?.id, state.update, state.refresh]);
  useEffect(() => {
    if (
      !value ||
      (!value.connected && !value.actualAccess && !value.actualLinkedAccess)
    )
      return;
    if (
      value.sync !== "pending" &&
      value.join.state !== "pending" &&
      value.available &&
      value.reason !== "screening-pending"
    )
      return;
    let count = 0;
    const t = setInterval(() => {
      if (++count > 24) clearInterval(t);
      else if (document.visibilityState !== "hidden")
        void state.refresh({ background: true, reportError: true });
    }, 5000);
    return () => clearInterval(t);
  }, [
    value?.sync,
    value?.connected,
    value?.available,
    value?.reason,
    value?.join?.state,
    state.refresh,
  ]);
  const finish = async (denied = false) => {
    await discordClient.demoComplete(params.get("state") || "", denied);
    const p = new URLSearchParams(params);
    p.delete("state");
    p.set("discord", denied ? "denied" : "connected");
    setParams(p, { replace: true });
    await state.refresh();
  };
  return (
    <section
      id="discord"
      className="panel discord-account form-stack"
      aria-label="Discord Connection"
    >
      <div className="section-heading">
        <h2>Discord</h2>
        {value?.mode === "mock" && <Badge>Demo Simulation</Badge>}
      </div>
      {flow &&
        (isDemoMode
          ? ["denied", "expired", "failed", "connected"]
          : ["denied", "expired", "failed"]
        ).includes(flow) && (
          <p
            role={flow === "connected" ? "status" : "alert"}
            className={flow === "connected" ? "info-box" : "error-box"}
          >
            {
              (
                {
                  denied:
                    "Discord connection canceled. Your existing account is unchanged.",
                  expired:
                    "This connection request expired. Connect Discord again.",
                  failed:
                    "Discord could not be connected. Retry from this account.",
                  connected: isDemoMode
                    ? "Discord connected. Commercial access is checked separately."
                    : "Discord connected.",
                } as Record<string, string>
              )[flow]
            }
          </p>
        )}
      {identitySync.error && (
        <p className="error-box" role="alert">
          {identitySync.error}{" "}
          <button
            className="text-link"
            onClick={() => void identitySync.retry()}
          >
            Retry Status Update
          </button>
        </p>
      )}
      <DataState
        loading={!value && state.loading}
        error={!value ? state.error : undefined}
        retry={() => void state.refresh()}
      >
        {value &&
          (!isDemoMode ? (
            <DiscordEntry
              value={value}
              pending={task.pending}
              onAction={(action) => {
                void task.run(async () => {
                  try {
                    const result = await action();
                    if (
                      result &&
                      typeof result === "object" &&
                      "connected" in result
                    )
                      state.update(result as DiscordAccountStatus);
                    else
                      await state.refresh({
                        background: true,
                        reportError: true,
                      });
                  } catch (error) {
                    await state.refresh({ background: true });
                    throw error;
                  }
                });
              }}
              onRetry={() =>
                void task.run(async () => {
                  state.update(await discordClient.sync());
                })
              }
              onRefresh={() =>
                void state.refresh({ background: true, reportError: true })
              }
              onDisconnect={() => setDisconnect(true)}
              onReport={() => setReport(true)}
            />
          ) : (
            <>
              <div className="setting-row">
                <strong>
                  {value.connected ? value.username : "Not Connected"}
                </strong>
                <Badge>
                  {value.sync === "pending" && value.connected
                    ? "Role Sync Pending"
                    : value.sync === "failed"
                      ? "Role Sync Failed"
                      : discordAccessLabels[value.reason]}
                </Badge>
              </div>
              {value.connected && (
                <dl className="compact-definition">
                  <div>
                    <dt>Server Membership</dt>
                    <dd>
                      {value.inServer === true
                        ? "Joined"
                        : value.inServer === false
                          ? "Not Joined"
                          : "Checking"}
                    </dd>
                  </div>
                  {value.screeningComplete !== null &&
                    value.screeningComplete !== undefined && (
                      <div>
                        <dt>Membership Screening</dt>
                        <dd>
                          {value.screeningComplete ? "Complete" : "Incomplete"}
                        </dd>
                      </div>
                    )}
                  <div>
                    <dt>Commercial Role</dt>
                    <dd>
                      {value.actualAccess === true
                        ? "Assigned"
                        : value.sync === "pending"
                          ? "Pending"
                          : "Not Assigned"}
                    </dd>
                  </div>
                </dl>
              )}
              {!value.policy && value.connected && (
                <p className="info-box">
                  Commercial access requires approved, published terms. The
                  current terms are a draft.
                </p>
              )}
              {value.connected && value.policy && !value.accepted && (
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (accepted)
                      void task.run(async () => {
                        await discordClient.consent(value.policy!);
                        await state.refresh();
                      });
                  }}
                >
                  <p>
                    <a
                      className="text-link"
                      href={value.policy.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {value.policy.title} · {value.policy.version}
                    </a>
                  </p>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={accepted}
                      onChange={(e) => setAccepted(e.target.checked)}
                      required
                    />
                    {value.policy.demo
                      ? "Confirm the Demo Access Step"
                      : "I Accept These Published Terms"}
                  </label>
                  <button
                    className="button subtle"
                    disabled={!accepted || task.pending}
                  >
                    Save Acceptance
                  </button>
                </form>
              )}
              {value.reason === "screening-pending" && (
                <p className="small muted">
                  Complete the server's membership screening in Discord, then
                  check access.
                </p>
              )}
              {value.reason === "suspended" && (
                <p className="info-box">
                  Commercial access remains suspended when accounts are
                  disconnected or relinked. Staff review is required.
                </p>
              )}
              {value.error && (
                <p role="alert" className="error-box">
                  {value.error}
                </p>
              )}
              {!value.available && value.mode !== "mock" && (
                <p className="small muted">
                  Discord is temporarily unavailable. Saved connections and
                  requests are retained.
                </p>
              )}
              <div className="actions">
                {value.connected ? (
                  <>
                    <button
                      className="button subtle"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await discordClient.sync();
                          await state.refresh();
                        })
                      }
                    >
                      Check Access
                    </button>
                    <button
                      className="button subtle"
                      onClick={() => setDisconnect(true)}
                    >
                      Disconnect Discord
                    </button>
                  </>
                ) : (
                  <button
                    className="button subtle"
                    disabled={task.pending || value.mode === "disabled"}
                    onClick={() =>
                      void task.run(async () =>
                        window.location.assign(
                          (await discordClient.connect()).url,
                        ),
                      )
                    }
                  >
                    {task.pending ? <Pending /> : "Connect Discord"}
                  </button>
                )}
                {value.connected && (
                  <button className="text-link" onClick={() => setReport(true)}>
                    Report a Discord Issue
                  </button>
                )}
                {value.staff && (
                  <Link className="text-link" to="/moderation/discord">
                    Discord Reports & Operations
                  </Link>
                )}
              </div>
              {caseId && <p role="status">Report {caseId} saved privately.</p>}
            </>
          ))}
      </DataState>
      {value && state.error && (
        <div role="alert" className="error-box">
          Access status could not be refreshed. Your saved agreement is
          unchanged.{" "}
          <button
            className="text-link"
            onClick={() =>
              void state.refresh({ background: true, reportError: true })
            }
          >
            Retry Status Update
          </button>
        </div>
      )}
      <ErrorBox error={task.error} />
      {disconnect && (
        <Confirm
          title="Disconnect Discord?"
          body={
            isDemoMode
              ? "Commercial Discord access will be removed. Any moderation suspension remains in place."
              : "Both Foundry roles will be removed. Server membership, recorded acceptance, and any moderation suspension remain."
          }
          confirmLabel="Disconnect Discord"
          onClose={() => setDisconnect(false)}
          onConfirm={async () => {
            state.update(await discordClient.disconnect());
          }}
        />
      )}
      {demoConfirm && (
        <Modal
          title="Connect Demo Discord"
          onClose={() => void task.run(() => finish(true))}
        >
          <p>
            This connects a simulated Discord identity. Production Discord is
            not contacted.
          </p>
          <ErrorBox error={task.error} />
          <div className="actions">
            <button
              className="button"
              disabled={task.pending}
              onClick={() => void task.run(() => finish())}
            >
              Confirm Demo Connection
            </button>
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() => void task.run(() => finish(true))}
            >
              Decline
            </button>
          </div>
        </Modal>
      )}
      {report && (
        <Modal title="Private Discord Report" onClose={() => setReport(false)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                const r = await discordClient.report({
                  category,
                  description,
                  messageUrl,
                  evidence: evidence.split(/\s+/).filter(Boolean),
                });
                setCaseId(r.id);
                setReport(false);
              });
            }}
          >
            <Field label="Concern">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {Object.entries(discordCategories)
                  .filter(([k]) => k !== "suspected-solicitation")
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Description" required>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                minLength={15}
                maxLength={4000}
                required
              />
            </Field>
            <Field label="Discord Message Link">
              <input
                value={messageUrl}
                onChange={(e) => setMessageUrl(e.target.value)}
                type="url"
              />
            </Field>
            <Field label="Evidence Links">
              <textarea
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
              />
            </Field>
            <p className="small muted">
              The bot cannot read private DMs. Include only evidence you choose
              to share with staff.
            </p>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              Submit Private Report
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
export function DiscordShare({
  kind,
  id,
  owner,
  eligible = true,
}: {
  kind: DiscordListingKind;
  id: string;
  owner: boolean;
  eligible?: boolean;
}) {
  if (isDemoMode) return null;
  const { data } = useApp(),
    task = useTask(),
    state = useExpansion(
      `discord-share:${kind}:${id}:${owner}:${data.revision}`,
      () =>
        owner && !isLocalMockMode
          ? discordClient.shareStatus(kind, id)
          : Promise.resolve(undefined),
    );
  useEffect(() => {
    if (state.data?.sync !== "pending") return;
    let n = 0;
    const t = setInterval(() => {
      if (++n > 24) clearInterval(t);
      else void state.refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [state.data?.sync]);
  if (!owner || !eligible || isLocalMockMode) return null;
  return (
    <section className="discord-share">
      <div className="actions">
        <button
          className="button subtle"
          disabled={task.pending || state.data?.sync === "pending"}
          onClick={() =>
            void task.run(async () => {
              await discordClient.share(kind, id);
              await state.refresh();
            })
          }
        >
          {task.pending ? (
            <Pending />
          ) : state.data?.sync === "pending" ? (
            "Discord Share Pending"
          ) : state.data?.sync === "complete" ? (
            "Update Discord Post"
          ) : (
            "Share to Discord"
          )}
        </button>
        {state.data?.url && (
          <a
            className="text-link"
            href={state.data.url}
            target="_blank"
            rel="noreferrer"
          >
            {isDemoSite ? "View Demo Discussion" : "Open Discord Discussion"}
          </a>
        )}
        <Link className="text-link small" to="/workspace/account">
          Discord Connection
        </Link>
      </div>
      {state.data?.error && (
        <p role="alert" className="error-box">
          {state.data.error}
        </p>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}
export function DiscordDemoControls() {
  const task = useTask(),
    [result, setResult] = useState<string>();
  if (!isDemoSite) return null;
  return (
    <section className="panel">
      <h2>Discord Simulation</h2>
      <p className="small muted">
        These controls affect only this demo account.
      </p>
      <div className="actions">
        {Object.entries({
          join: "Join Server",
          leave: "Leave Server",
          "screening-pending": "Require Membership Screening",
          "screening-complete": "Complete Membership Screening",
          unavailable: "Simulate Outage",
          available: "Restore Availability",
          revoke: "Revoke Demo Authorization",
        }).map(([k, v]) => (
          <button
            key={k}
            className="button subtle"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () =>
                setResult(
                  discordAccessLabels[
                    (await discordClient.demoScenario(k)).reason
                  ],
                ),
              )
            }
          >
            {v}
          </button>
        ))}
      </div>
      {result && <p role="status">{result}</p>}
      <ErrorBox error={task.error} />
      <Link className="text-link" to="/workspace/account">
        Discord Account Settings
      </Link>
    </section>
  );
}
