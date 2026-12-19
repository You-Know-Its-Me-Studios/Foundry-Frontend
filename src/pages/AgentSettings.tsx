import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Copy } from "@/components/icons";
import { AccountPage } from "../app/AccountLayout";
import { useApp, useTask } from "../app/state";
import { useResource } from "../app/useResource";
import { Link } from "../components/ApplicationNavigation";
import { SectionLoader } from "../components/loading/Loaders";
import {
  SandboxPreviewBanner,
  SandboxUnlockButton,
  useMembership,
  useUpgradeDraft
} from "../components/MembershipTools";
import { Badge, Confirm, ErrorBox, Field, Modal } from "../components/ui";
import { CodeInput } from "../components/ui/code-input";
import { agentsApi, mcpEndpoint, type AgentArea, type ConnectedApp, type PersonalToken } from "../services/agents";
import { authClient, request } from "../services/api";
import "./agent-settings.css";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import "../styles/toolkit-primitives.css";

const when = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className={`agent-copy-btn${state === "copied" ? " is-copied" : ""}`}
      aria-label={state === "copied" ? "Copied" : label}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => {
            setState("copied");
            window.setTimeout(() => setState("idle"), 2000);
          },
          () => setState("failed")
        )
      }
    >
      {state === "copied" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span>{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </button>
  );
}

function Snippet({
  text,
  label = "Copy",
  caption,
  inline = false
}: {
  text: string;
  label?: string;
  caption?: string;
  inline?: boolean;
}) {
  if (inline) {
    return (
      <div className="agent-snippet agent-snippet-inline">
        <code>{text}</code>
        <CopyButton text={text} label={label} />
      </div>
    );
  }
  return (
    <div className="agent-snippet">
      <div className="agent-snippet-head">
        <span className="agent-snippet-caption">{caption || "Command"}</span>
        <CopyButton text={text} label={label} />
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

/** "Marketplace and stores: Read and Write; Learning: Read" for a set of scopes. */
function scopeSummary(areas: AgentArea[], scopes: string[]) {
  const granted = areas.flatMap(area => {
    const read = scopes.includes(`${area.id}:read`), write = scopes.includes(`${area.id}:write`);
    return read || write ? [`${area.label}: ${read && write ? "Read and Write" : read ? "Read" : "Write"}`] : [];
  });
  return granted.length ? granted.join("; ") : "No areas";
}

type SetupClient = "claude-code" | "codex" | "cursor" | "claude" | "chatgpt";
const SETUP_CLIENTS: { id: SetupClient; label: string }[] = [
  { id: "claude-code", label: "Claude Code" },
  { id: "codex", label: "Codex" },
  { id: "cursor", label: "Cursor" },
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" }
];

/** How to connect each AI app to the MCP server. Hosted apps sign in with OAuth; config-file clients
 * can sign in the same way or use a personal token. */
function SetupInstructions({ endpoint }: { endpoint: string }) {
  const [client, setClient] = useState<SetupClient>("claude-code");
  const cursor = JSON.stringify({ mcpServers: { foundry: { url: endpoint } } }, null, 2);
  return (
    <section className="settings-band agent-setup-band" aria-labelledby="agents-setup">
      <div className="settings-band-meta">
        <h2 id="agents-setup">Connect an AI App</h2>
        <p className="settings-band-desc">
          One MCP endpoint for Claude Code, Codex, Cursor, Claude, and ChatGPT with per-area OAuth
          permissions.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack agent-setup-panel">
        <div className="agent-endpoint-block">
          <span className="agent-endpoint-label">MCP Server URL</span>
          <Snippet text={endpoint} label="Copy URL" inline />
        </div>

        <div className="agent-client-tabs" role="tablist" aria-label="Choose an AI app">
          {SETUP_CLIENTS.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`agent-tab-${item.id}`}
              aria-selected={client === item.id}
              aria-controls={`agent-panel-${item.id}`}
              className={client === item.id ? "is-active" : undefined}
              onClick={() => setClient(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          className="agent-client-panel"
          role="tabpanel"
          id={`agent-panel-${client}`}
          aria-labelledby={`agent-tab-${client}`}
        >
          {client === "claude-code" && (
            <ol className="agent-steps">
              <li>
                <span className="agent-step-num" aria-hidden="true">1</span>
                <div className="agent-step-body">
                  <strong>Register Foundry in your terminal</strong>
                  <p className="muted">Open PowerShell, Terminal, or bash and add Foundry as an HTTP MCP server:</p>
                  <Snippet text={`claude mcp add --transport http foundry ${endpoint}`} caption="Terminal" />
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">2</span>
                <div className="agent-step-body">
                  <strong>Sign in and choose permissions</strong>
                  <p className="muted">Run the login command below (or run <code>/mcp</code> inside Claude Code and select <code>foundry</code>), then approve access in your browser:</p>
                  <Snippet text="claude mcp login foundry" caption="Terminal" />
                </div>
              </li>
            </ol>
          )}
          {client === "codex" && (
            <ol className="agent-steps">
              <li>
                <span className="agent-step-num" aria-hidden="true">1</span>
                <div className="agent-step-body">
                  <strong>Register Foundry in your terminal</strong>
                  <p className="muted">Open PowerShell, Terminal, or bash and add the Foundry MCP server:</p>
                  <Snippet text={`codex mcp add foundry --url ${endpoint}`} caption="Terminal" />
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">2</span>
                <div className="agent-step-body">
                  <strong>Sign in with your Foundry account</strong>
                  <p className="muted">Run the login command and approve read or write access in the browser window that opens:</p>
                  <Snippet text="codex mcp login foundry" caption="Terminal" />
                </div>
              </li>
            </ol>
          )}
          {client === "cursor" && (
            <ol className="agent-steps">
              <li>
                <span className="agent-step-num" aria-hidden="true">1</span>
                <div className="agent-step-body">
                  <strong>Open Cursor&apos;s MCP configuration</strong>
                  <p className="muted">
                    In Cursor, open <strong>Settings</strong> &rarr; <strong>Tools &amp; MCP</strong> &rarr; <strong>New MCP Server</strong>, or edit{" "}
                    <code>~/.cursor/mcp.json</code> (global) or <code>.cursor/mcp.json</code> (project) directly and add:
                  </p>
                  <Snippet text={cursor} caption="mcp.json" label="Copy JSON" />
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">2</span>
                <div className="agent-step-body">
                  <strong>Save and authenticate</strong>
                  <p className="muted">
                    Save the file and click the Foundry connector in Cursor&apos;s MCP list when prompted to sign in. Approve read or write access area by area in your browser.
                  </p>
                </div>
              </li>
            </ol>
          )}
          {client === "claude" && (
            <ol className="agent-steps">
              <li>
                <span className="agent-step-num" aria-hidden="true">1</span>
                <div className="agent-step-body">
                  <strong>Open Plugins in Claude</strong>
                  <p className="muted">
                    Go to <strong>claude.ai</strong> (or Claude Desktop), click <strong>Plugins</strong> in the left sidebar, then click{" "}
                    <strong>Add</strong> (top-right) &rarr; <strong>Add custom connector</strong>.
                  </p>
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">2</span>
                <div className="agent-step-body">
                  <strong>Add Foundry&apos;s server URL</strong>
                  <p className="muted">
                    Enter <code>Foundry</code> as the <strong>Name</strong>, paste <code>{endpoint}</code> into <strong>Remote MCP server URL</strong>, and click <strong>Add</strong>.
                  </p>
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">3</span>
                <div className="agent-step-body">
                  <strong>Connect and enable tools in chat</strong>
                  <p className="muted">
                    Click <strong>Connect</strong> to sign in with Foundry and choose area-by-area permissions. In any chat, open the tools menu next to the message box and make sure <strong>Foundry</strong> is toggled on.
                  </p>
                </div>
              </li>
            </ol>
          )}
          {client === "chatgpt" && (
            <ol className="agent-steps">
              <li>
                <span className="agent-step-num" aria-hidden="true">1</span>
                <div className="agent-step-body">
                  <strong>Turn on Developer mode in ChatGPT</strong>
                  <p className="muted">
                    On <strong>chatgpt.com</strong>, click your profile avatar (bottom-left) &rarr; <strong>Settings</strong> &rarr;{" "}
                    <strong>Apps &amp; Connectors</strong> (or <strong>Security &amp; login</strong>) &rarr; <strong>Advanced</strong> and toggle <strong>Developer mode</strong> on.
                  </p>
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">2</span>
                <div className="agent-step-body">
                  <strong>Create the Foundry MCP connector</strong>
                  <p className="muted">
                    Under <strong>Settings</strong> &rarr; <strong>Connectors</strong>, click <strong>Create</strong> (or <strong>Add custom MCP server</strong>). Set <strong>Name</strong> to <code>Foundry</code>, paste <code>{endpoint}</code> into <strong>MCP Server URL</strong>, choose <strong>OAuth</strong> authentication, and click <strong>Create</strong>.
                  </p>
                </div>
              </li>
              <li>
                <span className="agent-step-num" aria-hidden="true">3</span>
                <div className="agent-step-body">
                  <strong>Sign in and enable in a chat</strong>
                  <p className="muted">
                    Complete the Foundry sign-in prompt to select which areas ChatGPT may read or change, then enable <strong>Foundry</strong> from the tools menu in a new chat.
                  </p>
                </div>
              </li>
            </ol>
          )}
        </div>

        <p className="small muted agent-setup-foot">
          Prefer not to sign in from the app? Create a personal token below instead.{" "}
          <Link className="agent-quiet-link" to="/help/developers/mcp">
            How AI agents work with Foundry
          </Link>
        </p>
      </div>
    </section>
  );
}

type TokenClient = "claude-code" | "codex" | "cursor" | "other";
const TOKEN_CLIENTS: { id: TokenClient; label: string }[] = [
  { id: "claude-code", label: "Claude Code" },
  { id: "codex", label: "Codex" },
  { id: "cursor", label: "Cursor" },
  { id: "other", label: "Other MCP Client" }
];

function TokenSetup({ endpoint, token }: { endpoint: string; token: string }) {
  const [client, setClient] = useState<TokenClient>("claude-code");
  const cursor = JSON.stringify({ mcpServers: { foundry: { url: endpoint, headers: { Authorization: "Bearer ${env:FOUNDRY_TOKEN}" } } } }, null, 2);
  return (
    <div className="form-stack agent-token-setup">
      <h3>Use It in Your App</h3>
      <div className="agent-client-tabs" role="tablist" aria-label="Choose an app for this token">
        {TOKEN_CLIENTS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={client === item.id}
            className={client === item.id ? "is-active" : undefined}
            onClick={() => setClient(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="agent-client-panel" role="tabpanel">
        {client === "claude-code" && (
          <Snippet
            text={`claude mcp add --transport http foundry ${endpoint} --header "Authorization: Bearer ${token}"`}
            caption="Terminal"
          />
        )}
        {client === "codex" && (
          <div className="form-stack">
            <p className="small muted">Set your token in the <code>FOUNDRY_TOKEN</code> environment variable, then run:</p>
            <Snippet text={`codex mcp add foundry --url ${endpoint} --bearer-token-env-var FOUNDRY_TOKEN`} caption="Terminal" />
          </div>
        )}
        {client === "cursor" && (
          <div className="form-stack">
            <p className="small muted">Set your token in the <code>FOUNDRY_TOKEN</code> environment variable, then add this to <code>mcp.json</code>:</p>
            <Snippet text={cursor} caption="mcp.json" label="Copy JSON" />
          </div>
        )}
        {client === "other" && (
          <div className="form-stack">
            <p className="small muted">Connect any Streamable HTTP MCP client to <code>{endpoint}</code> with this authorization header:</p>
            <Snippet text={`Authorization: Bearer ${token}`} caption="HTTP Header" label="Copy Header" />
          </div>
        )}
      </div>
    </div>
  );
}

function ConnectedApps({ areas }: { areas: AgentArea[] }) {
  const apps = useResource(signal => agentsApi.apps(signal), "agent-apps");
  const [ending, setEnding] = useState<ConnectedApp>();
  return (
    <section className="settings-band" aria-labelledby="agents-apps">
      <div className="settings-band-meta">
        <h2 id="agents-apps">Connected Apps</h2>
        <p className="settings-band-desc">
          OAuth MCP apps authorized on your account. Disconnect any app immediately.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        {apps.error && <ErrorBox error={apps.error} retry={() => void apps.refresh()} />}
        {!apps.data && !apps.error && <SectionLoader label="Loading connected apps…" />}
        {apps.data && !apps.data.items.length && (
          <p className="muted small">No apps are connected. Connect one with the instructions above.</p>
        )}
        {!!apps.data?.items.length && (
          <div className="settings-table-wrap">
            <table className="settings-table agent-mcp-table" aria-label="Connected MCP apps">
              <thead>
                <tr>
                  <th scope="col">App</th>
                  <th scope="col">Scopes</th>
                  <th scope="col">Activity</th>
                  <th scope="col" className="is-actions">Access</th>
                </tr>
              </thead>
              <tbody>
                {apps.data.items.map(app => (
                  <tr key={app.grantId}>
                    <td className="agent-col-primary">
                      <strong>{app.name}</strong>
                      <div className="small muted">{app.redirectHost}</div>
                    </td>
                    <td className="agent-col-scopes small muted">
                      {scopeSummary(areas, app.scopes)}
                    </td>
                    <td className="agent-col-activity small muted settings-tabular">
                      <div>Connected {when(app.connectedAt)}</div>
                      <div>{app.lastUsedAt ? `Last used ${when(app.lastUsedAt)}` : "Not used yet"}</div>
                    </td>
                    <td className="agent-col-actions is-actions">
                      <button type="button" className="button subtle small" onClick={() => setEnding(app)}>
                        Disconnect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ending && (
          <Confirm
            title="Disconnect App"
            body={`Disconnect ${ending.name}? It will immediately lose access to your Foundry account.`}
            confirmLabel="Disconnect"
            onClose={() => setEnding(undefined)}
            onConfirm={async () => {
              await agentsApi.revokeApp(ending.grantId);
              setEnding(undefined);
              await apps.refresh();
            }}
          />
        )}
      </div>
    </section>
  );
}

function PersonalTokens({ endpoint }: { endpoint: string }) {
  const { account, toast } = useApp(),
    [params] = useSearchParams(),
    task = useTask();
  const tokens = useResource(signal => agentsApi.tokens(signal), "agent-tokens");
  const toolkitCtx = useResource(
    signal =>
      request<{ projects: { id: string; name: string }[] }>(
        "/member-tools/toolkit-context",
        "GET",
        undefined,
        { signal }
      ),
    "agent-token-projects"
  );
  // A token outlives this browser session, so creating one needs a sign-in confirmed in the last few minutes.
  const security = useResource(() => authClient.mfa.status(), "agent-sign-in");
  const [name, setName] = useState(""),
    [scopes, setScopes] = useState<Set<string>>(new Set()),
    [dailyWriteLimit, setDailyWriteLimit] = useState(""),
    [allowedProjects, setAllowedProjects] = useState<Set<string>>(new Set()),
    [password, setPassword] = useState(""),
    [code, setCode] = useState(""),
    [created, setCreated] = useState<{ token: string; item: PersonalToken }>(),
    [revoking, setRevoking] = useState<PersonalToken>();
  const areas = tokens.data?.areas ?? [];
  const projects = toolkitCtx.data?.projects ?? [];
  const panicFrozen = Boolean(tokens.data?.panicFrozen);
  const needsSignIn = !!security.data && !security.data.recentPrimaryAuthentication;
  const full = !!tokens.data && tokens.data.items.length >= tokens.data.limit;
  const providers = (account?.providers || []).filter((provider): provider is "google" | "github" => provider === "google" || provider === "github");
  const toggle = (scope: string) =>
    setScopes(previous => {
      const next = new Set(previous);
      if (next.has(scope)) next.delete(scope);
      else next.add(scope);
      return next;
    });
  const confirmSignIn = (event: FormEvent) => {
    event.preventDefault();
    void task.run(async () => {
      try {
        if (account?.hasPassword) await authClient.reauthenticate(password);
        else if (security.data?.emailConfirmation) await authClient.mfa.confirmEmail(security.data.emailConfirmation.confirmationId, code.trim());
      } finally {
        setPassword("");
        setCode("");
        await security.refresh();
      }
    });
  };
  const create = (event: FormEvent) => {
    event.preventDefault();
    void task.run(async () => {
      const parsedCap = dailyWriteLimit.trim() ? Number(dailyWriteLimit.trim()) : undefined;
      try {
        setCreated(
          await agentsApi.createToken(name.trim(), [...scopes], {
            ...(parsedCap && Number.isInteger(parsedCap) && parsedCap > 0
              ? { dailyWriteLimit: parsedCap }
              : {}),
            ...(allowedProjects.size ? { allowedProjectIds: [...allowedProjects] } : {})
          })
        );
      } catch (error) {
        // The sign-in confirmation may have lapsed while this page stayed open.
        void security.refresh();
        throw error;
      }
      setName("");
      setScopes(new Set());
      setDailyWriteLimit("");
      setAllowedProjects(new Set());
      await tokens.refresh();
    });
  };

  return (
    <section className="settings-band" aria-labelledby="agents-tokens">
      <div className="settings-band-meta">
        <div className="settings-band-head">
          <h2 id="agents-tokens">Personal Tokens &amp; Kill-Switch</h2>
          {panicFrozen && <span className="ws-live-badge">Frozen</span>}
        </div>
        <p className="settings-band-desc">
          Scoped <code>fdy_</code> tokens for CLIs and coding agents, with daily write caps and an
          instant freeze switch.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <div className="agent-killswitch-bar">
          <div className="agent-killswitch-copy">
            <strong>Emergency Kill-Switch</strong>
            <p className="small muted">
              {panicFrozen
                ? "All MCP apps and personal tokens are blocked with HTTP 401/403 until unfrozen."
                : "Freeze every connected agent and token in one click if a key leaks."}
            </p>
          </div>
          <div className="actions">
            {panicFrozen ? (
              <button
                type="button"
                className="button small"
                disabled={task.pending || needsSignIn}
                title={needsSignIn ? "Confirm your sign-in below before unfreezing agents" : undefined}
                onClick={() =>
                  void task.run(async () => {
                    await agentsApi.panicUnfreeze();
                    await tokens.refresh();
                    toast("AI agent and personal token access unfrozen.");
                  })
                }
              >
                Unfreeze AI Agents
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await agentsApi.panicFreeze(false);
                      await tokens.refresh();
                      toast("Panic switch active: all MCP apps and personal tokens are frozen.");
                    })
                  }
                >
                  Freeze All AI Agents
                </button>
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      const r = await agentsApi.panicFreeze(true);
                      await tokens.refresh();
                      toast(`Frozen all AI agents and permanently revoked ${r.revokedTokens} token(s).`);
                    })
                  }
                >
                  Freeze &amp; Revoke Tokens
                </button>
              </>
            )}
          </div>
        </div>
        {panicFrozen && (
          <div className="agent-panic-alert" role="status">
            <strong>AI Agent Panic Switch is ACTIVE.</strong> Every <code>fdy_</code> personal token,
            CLI call, and connected OAuth MCP app is blocked with HTTP 401/403 until you confirm
            sign-in and unfreeze.
          </div>
        )}
        {(tokens.error || security.error) && (
          <ErrorBox
            error={tokens.error || security.error}
            retry={() => {
              void tokens.refresh();
              void security.refresh();
            }}
          />
        )}
        {(!tokens.data || !security.data) && !tokens.error && !security.error && <SectionLoader label="Loading personal tokens…" />}
        {!!tokens.data?.items.length && (
          <div className="settings-table-wrap">
            <table className="settings-table agent-mcp-table" aria-label="Personal access tokens">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Scopes &amp; Guardrails</th>
                  <th scope="col">Activity</th>
                  <th scope="col" className="is-actions">Access</th>
                </tr>
              </thead>
              <tbody>
                {tokens.data.items.map(item => (
                  <tr key={item.id}>
                    <td className="agent-col-primary">
                      <strong>{item.name}</strong>
                      <div className="small muted">
                        <code>{item.prefix}…</code>
                      </div>
                    </td>
                    <td className="agent-col-scopes small muted">
                      <div>{scopeSummary(areas, item.scopes)}</div>
                      {(item.dailyWriteLimit || item.allowedProjectIds?.length || item.coordination) && (
                        <div>
                          {[
                            item.dailyWriteLimit ? `Cap: ${item.dailyWriteLimit} writes/day` : null,
                            item.allowedProjectIds?.length
                              ? `Scoped to ${item.allowedProjectIds.length} project(s)`
                              : null,
                            item.coordination ? "Task claims & AI Handoffs" : null
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </td>
                    <td className="agent-col-activity small muted settings-tabular">
                      <div>Created {when(item.createdAt)}</div>
                      <div>{item.lastUsedAt ? `Last used ${when(item.lastUsedAt)}` : "Not used yet"}</div>
                    </td>
                    <td className="agent-col-actions is-actions">
                      <button type="button" className="button subtle small" onClick={() => setRevoking(item)}>
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tokens.data && security.data && needsSignIn && (
          <form className="form-stack agent-subform" onSubmit={confirmSignIn}>
            <p>Confirm your sign-in to create a token. A token keeps working after you close this browser.</p>
            {params.get("reauth") === "failed" && <p className="field-error">Sign-in confirmation did not complete. Try again.</p>}
            {account?.hasPassword ? (
              <Field label="Current Password" required>
                <input type="password" autoComplete="current-password" required value={password} disabled={task.pending} onChange={event => setPassword(event.target.value)} />
              </Field>
            ) : security.data.emailConfirmation ? (
              <Field label="Code Sent to Your Email" required>
                <CodeInput length={6} value={code} onChange={setCode} disabled={task.pending} required />
              </Field>
            ) : (
              <div className="actions">
                {providers.map(provider => (
                  <a className="button subtle" key={provider} href={authClient.reauthenticationURL(provider, "/workspace/agents")}>
                    Confirm with {provider === "google" ? "Google" : "GitHub"}
                  </a>
                ))}
              </div>
            )}
            {(account?.hasPassword || security.data.emailConfirmation) && (
              <div className="actions">
                <button className="button" disabled={task.pending}>
                  Confirm Sign-In
                </button>
              </div>
            )}
            <ErrorBox error={task.error} />
          </form>
        )}
        {tokens.data && security.data && !needsSignIn && (
          <form className="form-stack agent-subform" onSubmit={create}>
            <Field label="Token Name" hint="Name the device or agent, such as Work Laptop." required>
              <input value={name} maxLength={60} required disabled={full || task.pending} onChange={event => setName(event.target.value)} />
            </Field>
            <fieldset className="agent-areas">
              <legend>Permissions</legend>
              {areas.map(area => (
                <div key={area.id} className="agent-area">
                  <strong>{area.label}</strong>
                  {(["read", "write"] as const).map(access => (
                    <label key={access}>
                      <input type="checkbox" checked={scopes.has(`${area.id}:${access}`)} disabled={full || task.pending} onChange={() => toggle(`${area.id}:${access}`)} />
                      <span>
                        {access === "read" ? "Read" : "Write"} <small className="muted">{area[access]}</small>
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </fieldset>
            <div className="toolkit-grid-2">
              <Field
                label="Daily Write Hard Cap (optional)"
                hint="Hard kill-switch per 24h (1-10,000 writes). Requests cleanly stop when reached."
              >
                <input
                  type="number"
                  min={1}
                  max={10000}
                  placeholder="Unlimited (30/min burst cap)"
                  value={dailyWriteLimit}
                  disabled={full || task.pending}
                  onChange={e => setDailyWriteLimit(e.target.value)}
                />
              </Field>
              {projects.length > 0 && (
                <Field
                  label="Restrict to Specific Projects (optional)"
                  hint="Leave unchecked to allow all of your projects."
                >
                  <div className="toolkit-check-row">
                    {projects.slice(0, 12).map(proj => (
                      <label key={proj.id}>
                        <input
                          type="checkbox"
                          checked={allowedProjects.has(proj.id)}
                          disabled={full || task.pending}
                          onChange={e =>
                            setAllowedProjects(prev => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(proj.id);
                              else next.delete(proj.id);
                              return next;
                            })
                          }
                        />
                        {proj.name}
                      </label>
                    ))}
                  </div>
                </Field>
              )}
            </div>
            {full && <p className="small muted">You have {tokens.data.limit} active tokens. Revoke one you no longer use first.</p>}
            <ErrorBox error={task.error} />
            <div className="actions">
              <button className="button" disabled={task.pending || full || !name.trim() || !scopes.size}>
                Create Token
              </button>
            </div>
          </form>
        )}
        {created && (
          <Modal title="Your New Personal Token" onClose={() => setCreated(undefined)} wide>
            <div className="form-stack" role="status">
              <strong>Copy this token now. It will not be shown again.</strong>
              <Snippet text={created.token} label="Copy Token" inline />
              <p className="small muted">{scopeSummary(areas, created.item.scopes)}</p>
              <TokenSetup endpoint={endpoint} token={created.token} />
              <div className="actions">
                <button type="button" className="button" onClick={() => setCreated(undefined)}>
                  Done
                </button>
              </div>
            </div>
          </Modal>
        )}
        {revoking && (
          <Confirm
            title="Revoke Token"
            body={`Revoke ${revoking.name}? Apps using this token will immediately lose access to your Foundry account.`}
            confirmLabel="Revoke Token"
            onClose={() => setRevoking(undefined)}
            onConfirm={async () => {
              await agentsApi.revokeToken(revoking.id);
              setRevoking(undefined);
              await tokens.refresh();
            }}
          />
        )}
      </div>
    </section>
  );
}

function ActivityLog() {
  const [auditCat, setAuditCat] = useState<"all" | "security" | "agents" | "releases" | "portals">("all");
  const audit = useResource(
    signal =>
      request<{
        items: { id: string; at: string; category: string; action: string; summary: string; target?: string }[];
      }>(`/member-tools/security-audit?category=${auditCat}`, "GET", undefined, { signal }),
    `security-audit:${auditCat}`
  );
  return (
    <section className="settings-band" aria-labelledby="agents-activity">
      <div className="settings-band-meta">
        <h2 id="agents-activity">Security, Studio &amp; Agent Audit Log</h2>
        <p className="settings-band-desc">
          Free unified trail across sign-ins, passkeys, MCP/token writes, NDA portals, and store
          releases.
        </p>
        <div className="actions">
          <a className="button subtle small" href="/api/member-tools/security-audit.csv">
            Export CSV
          </a>
        </div>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <div className="sub-filter-pills" role="group" aria-label="Audit log categories">
          {(
            [
              ["all", "All Events"],
              ["security", "Sign-Ins & Security"],
              ["agents", "AI Agents & Tokens"],
              ["portals", "NDA & Review Portals"],
              ["releases", "Releases & Store"]
            ] as const
          ).map(([id, labelText]) => (
            <button
              key={id}
              type="button"
              className={auditCat === id ? "active" : ""}
              aria-pressed={auditCat === id}
              onClick={() => setAuditCat(id)}
            >
              {labelText}
            </button>
          ))}
        </div>
        {audit.error && <ErrorBox error={audit.error} retry={() => void audit.refresh()} />}
        {!audit.data && !audit.error && <SectionLoader label="Loading audit log…" />}
        {audit.data && !audit.data.items.length && <p className="muted small">No matching events recorded yet.</p>}
        {!!audit.data?.items.length && (
          <div className="settings-table-wrap">
            <table className="settings-table agent-audit-table" aria-label="Security and agent audit events">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Category</th>
                  <th scope="col">Action</th>
                  <th scope="col" className="is-num">Time</th>
                </tr>
              </thead>
              <tbody>
                {audit.data.items.map(entry => (
                  <tr key={entry.id}>
                    <td className="audit-col-event">
                      <strong>{entry.summary}</strong>
                      {entry.target && <div className="small muted">{entry.target}</div>}
                    </td>
                    <td className="audit-col-category">
                      <Badge>{entry.category}</Badge>
                    </td>
                    <td className="audit-col-action small muted">
                      <code>{entry.action}</code>
                    </td>
                    <td className="audit-col-time is-num small muted settings-tabular">
                      {when(entry.at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

const WEBHOOK_EVENTS = [
  { id: "order.completed", label: "Order completed" },
  { id: "license.activated", label: "License activated" },
  { id: "playtest.feedback", label: "Playtest feedback" },
  { id: "milestone.shipped", label: "Milestone shipped" }
] as const;

type SavedPrompt = { id: string; title: string; mode: "fast" | "deep"; prompt: string };

function WebhooksSection() {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const webhooksLocked = Boolean(membership.data) && !features["outbound-webhooks"];
  const [webhooks, setWebhooks] = useState<
    { id: string; url: string; events: string[]; enabled: boolean; secretPreview?: string }[]
  >([]);
  const [expandedWh, setExpandedWh] = useState<string | null>(null);
  const [deliveriesByWh, setDeliveriesByWh] = useState<
    Record<
      string,
      {
        id: string;
        event: string;
        statusCode: number | null;
        ok: boolean;
        attempts?: number;
        maxAttempts?: number;
        nextRetryAt?: string | null;
        deliveredAt: string;
      }[]
    >
  >({});
  const [whUrl, setWhUrl] = useState("");
  const [whEvents, setWhEvents] = useState<string[]>([
    "order.completed",
    "license.activated",
    "playtest.feedback",
    "milestone.shipped"
  ]);

  useUpgradeDraft(
    "outbound-webhooks",
    { whUrl, whEvents },
    saved => {
      if (typeof saved?.whUrl === "string") setWhUrl(saved.whUrl);
      if (Array.isArray(saved?.whEvents)) setWhEvents(saved.whEvents);
    },
    Boolean(membership.data)
  );

  useEffect(() => {
    request<{ items: typeof webhooks }>("/webhooks/endpoints")
      .then(r => setWebhooks(r.items || []))
      .catch(() => undefined);
  }, []);

  return (
    <section className="settings-band" aria-labelledby="developers-webhooks-heading">
      <div className="settings-band-meta">
        <h2 id="developers-webhooks-heading">Signed Outbound Webhooks</h2>
        <p className="settings-band-desc">
          HMAC-SHA256 signed HTTPS deliveries for orders, license activations, playtest feedback, and
          milestones.
        </p>
      </div>
      <div className="settings-band-body settings-card toolkit-card">
        {webhooksLocked && <SandboxPreviewBanner feature="outbound-webhooks" />}

        <Field label="Webhook Endpoint URL">
          <input
            placeholder="https://api.yourstudio.com/foundry-webhook"
            value={whUrl}
            onChange={e => setWhUrl(e.target.value)}
          />
        </Field>
        <div className="toolkit-check-row">
          {WEBHOOK_EVENTS.map(ev => (
            <label key={ev.id}>
              <input
                type="checkbox"
                checked={whEvents.includes(ev.id)}
                onChange={e =>
                  setWhEvents(prev =>
                    e.target.checked ? [...prev, ev.id] : prev.filter(x => x !== ev.id)
                  )
                }
              />
              {ev.label}
            </label>
          ))}
        </div>
        <ErrorBox error={task.error} />
        <div className="toolkit-actions">
          {webhooksLocked ? (
            <SandboxUnlockButton feature="outbound-webhooks" verb="Publish" />
          ) : (
            <button
              type="button"
              className="button small"
              disabled={task.pending || membership.loading || !whUrl.trim() || whEvents.length === 0}
              onClick={() =>
                void task.run(async () => {
                  const created = await request<(typeof webhooks)[number]>(
                    "/webhooks/endpoints",
                    "POST",
                    { url: whUrl.trim(), events: whEvents }
                  );
                  setWebhooks(prev => [created, ...prev]);
                  setWhUrl("");
                  toast("Webhook endpoint created with HMAC signing secret.");
                })
              }
            >
              Add Webhook Endpoint
            </button>
          )}
        </div>

        {webhooks.length > 0 && (
          <div className="toolkit-list">
            {webhooks.map(ep => (
              <div key={ep.id} className="toolkit-row">
                <div className="toolkit-row-main">
                  <code>{ep.url}</code>
                  <div className="muted agent-row-sub">
                    Events: {ep.events.join(", ")}
                    {ep.secretPreview ? ` · Secret: ${ep.secretPreview}` : ""}
                  </div>
                </div>
                <div className="toolkit-row-actions">
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        const d = await request<{ ok: boolean; statusCode: number | null }>(
                          `/webhooks/endpoints/${ep.id}/test`,
                          "POST"
                        );
                        toast(
                          d.ok
                            ? `Webhook test passed (HTTP ${d.statusCode}).`
                            : `Webhook test failed (${d.statusCode || "network error"}).`
                        );
                      })
                    }
                  >
                    Send Test Ping
                  </button>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => {
                      if (expandedWh === ep.id) {
                        setExpandedWh(null);
                        return;
                      }
                      setExpandedWh(ep.id);
                      void request<{ items: (typeof deliveriesByWh)[string] }>(
                        `/webhooks/endpoints/${encodeURIComponent(ep.id)}/deliveries`
                      )
                        .then(r => setDeliveriesByWh(prev => ({ ...prev, [ep.id]: r.items || [] })))
                        .catch(() => undefined);
                    }}
                  >
                    {expandedWh === ep.id ? "Hide Deliveries" : "Deliveries & Replay"}
                  </button>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/webhooks/endpoints/${encodeURIComponent(ep.id)}`, "DELETE");
                        setWebhooks(prev => prev.filter(x => x.id !== ep.id));
                        toast("Webhook endpoint removed.");
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
                {expandedWh === ep.id && (
                  <div className="agent-deliveries-panel">
                    {(deliveriesByWh[ep.id] || []).length === 0 ? (
                      <p className="small muted">No deliveries recorded for this endpoint yet.</p>
                    ) : (
                      <ul className="agent-list">
                        {(deliveriesByWh[ep.id] || []).slice(0, 15).map(del => (
                          <li key={del.id}>
                            <div>
                              <strong>{del.event}</strong>{" "}
                              <Badge tone={del.ok ? "ok" : "warn"}>
                                {del.ok ? `HTTP ${del.statusCode}` : `Failed (${del.statusCode || "err"})`}
                              </Badge>
                              <span className="small muted">
                                Attempt {del.attempts || 1}/{del.maxAttempts || 4} · {when(del.deliveredAt)}
                                {del.nextRetryAt ? ` · Next retry ${when(del.nextRetryAt)}` : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="button subtle small"
                              disabled={task.pending}
                              onClick={() =>
                                void task.run(async () => {
                                  const replayed = await request<(typeof deliveriesByWh)[string][number]>(
                                    `/webhooks/endpoints/${encodeURIComponent(ep.id)}/deliveries/${encodeURIComponent(del.id)}/replay`,
                                    "POST"
                                  );
                                  setDeliveriesByWh(prev => ({
                                    ...prev,
                                    [ep.id]: [replayed, ...(prev[ep.id] || [])]
                                  }));
                                  toast(
                                    replayed.ok
                                      ? `Replay succeeded (HTTP ${replayed.statusCode}).`
                                      : "Replay failed; queued for retry."
                                  );
                                })
                              }
                            >
                              Replay
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AmityMemorySection() {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const memoryLocked = Boolean(membership.data) && !features["amity-studio-memory"];
  const [amityMem, setAmityMem] = useState({
    studioName: "",
    brandVoice: "",
    techStackText: "",
    persistentInstructions: "",
    savedPrompts: [] as SavedPrompt[]
  });
  const [newPromptTitle, setNewPromptTitle] = useState("");
  const [newPromptMode, setNewPromptMode] = useState<"fast" | "deep">("deep");
  const [newPromptBody, setNewPromptBody] = useState("");

  useUpgradeDraft("amity-studio-memory", amityMem, setAmityMem, Boolean(membership.data));

  useEffect(() => {
    request<{
      memory: {
        studioName: string;
        brandVoice: string;
        techStack: string[];
        persistentInstructions: string;
        savedPrompts?: SavedPrompt[];
      };
    }>("/amity/studio-memory")
      .then(r => {
        if (r.memory) {
          setAmityMem({
            studioName: r.memory.studioName || "",
            brandVoice: r.memory.brandVoice || "",
            techStackText: (r.memory.techStack || []).join(", "),
            persistentInstructions: r.memory.persistentInstructions || "",
            savedPrompts: Array.isArray(r.memory.savedPrompts) ? r.memory.savedPrompts : []
          });
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <section className="settings-band" aria-labelledby="developers-memory-heading">
      <div className="settings-band-meta">
        <h2 id="developers-memory-heading">Amity AI Studio Memory &amp; Saved Prompts</h2>
        <p className="settings-band-desc">
          Automatically injected into Amity AI and MCP sessions so you never repeat your stack or
          studio guidelines.
        </p>
      </div>
      <div className="settings-band-body settings-card toolkit-card">
        {memoryLocked && <SandboxPreviewBanner feature="amity-studio-memory" />}

        <div className="toolkit-grid-2">
          <Field label="Studio / Brand Name">
            <input
              value={amityMem.studioName}
              onChange={e => setAmityMem(m => ({ ...m, studioName: e.target.value }))}
            />
          </Field>
          <Field label="Brand Voice &amp; Style">
            <input
              value={amityMem.brandVoice}
              onChange={e => setAmityMem(m => ({ ...m, brandVoice: e.target.value }))}
              placeholder="Direct, creator-first, concise"
            />
          </Field>
        </div>
        <Field label="Tech Stack (comma separated)">
          <input
            value={amityMem.techStackText}
            onChange={e => setAmityMem(m => ({ ...m, techStackText: e.target.value }))}
            placeholder="TypeScript, React, Godot 4, Three.js"
          />
        </Field>
        <Field label="Persistent Studio Instructions">
          <textarea
            rows={3}
            value={amityMem.persistentInstructions}
            onChange={e => setAmityMem(m => ({ ...m, persistentInstructions: e.target.value }))}
            placeholder="Keep release notes concise, highlight performance wins, never use filler..."
          />
        </Field>

        <div className="toolkit-divider">
          <strong className="agent-subheading">
            Saved Reusable Prompts ({amityMem.savedPrompts.length}/25)
          </strong>
          {amityMem.savedPrompts.length > 0 && (
            <div className="toolkit-list">
              {amityMem.savedPrompts.map(sp => (
                <div key={sp.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <strong>{sp.title}</strong> <Badge>{sp.mode}</Badge>
                    <p className="muted agent-row-sub">{sp.prompt}</p>
                  </div>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      setAmityMem(m => ({
                        ...m,
                        savedPrompts: m.savedPrompts.filter(x => x.id !== sp.id)
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="toolkit-grid-2">
            <Field label="Prompt Title">
              <input
                placeholder="e.g., Release Notes Drafter"
                value={newPromptTitle}
                onChange={e => setNewPromptTitle(e.target.value)}
              />
            </Field>
            <Field label="Amity Mode">
              <select
                value={newPromptMode}
                onChange={e => setNewPromptMode(e.target.value as "fast" | "deep")}
              >
                <option value="deep">Deep mode</option>
                <option value="fast">Fast mode</option>
              </select>
            </Field>
          </div>
          <Field label="Prompt Template">
            <textarea
              rows={2}
              placeholder="Summarize the latest commits into a crisp changelog for buyers..."
              value={newPromptBody}
              onChange={e => setNewPromptBody(e.target.value)}
            />
          </Field>
          <div className="toolkit-actions">
            <button
              type="button"
              className="button subtle small"
              disabled={
                !newPromptTitle.trim() ||
                newPromptBody.trim().length < 3 ||
                amityMem.savedPrompts.length >= 25
              }
              onClick={() => {
                setAmityMem(m => ({
                  ...m,
                  savedPrompts: [
                    ...m.savedPrompts,
                    {
                      id: `pmt-${Date.now()}`,
                      title: newPromptTitle.trim(),
                      mode: newPromptMode,
                      prompt: newPromptBody.trim()
                    }
                  ]
                }));
                setNewPromptTitle("");
                setNewPromptBody("");
              }}
            >
              Add Saved Prompt
            </button>
          </div>
        </div>

        <ErrorBox error={task.error} />
        <div className="toolkit-divider">
          <div className="toolkit-actions">
            {memoryLocked ? (
              <SandboxUnlockButton feature="amity-studio-memory" verb="Publish" />
            ) : (
              <button
                type="button"
                className="button small"
                disabled={task.pending || membership.loading}
                onClick={() =>
                  void task.run(async () => {
                    await request("/amity/studio-memory", "PUT", {
                      studioName: amityMem.studioName,
                      brandVoice: amityMem.brandVoice,
                      techStack: amityMem.techStackText
                        .split(",")
                        .map(s => s.trim())
                        .filter(Boolean),
                      persistentInstructions: amityMem.persistentInstructions,
                      savedPrompts: amityMem.savedPrompts
                    });
                    toast("Amity Studio Memory & Saved Prompts updated!");
                  })
                }
              >
                Save Amity Studio Memory
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

type DeveloperSection = "tokens" | "webhooks" | "memory" | "activity";

/** Account settings: connect AI apps, coding agents, webhooks, and Amity Studio Memory. */
export function AgentSettings({ embedded = false }: { embedded?: boolean }) {
  const endpoint = mcpEndpoint();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab") || params.get("section");
  const paramTab: DeveloperSection | undefined =
    rawTab === "tokens" || rawTab === "webhooks" || rawTab === "memory" || rawTab === "activity"
      ? rawTab
      : undefined;
  const [embeddedTab, setEmbeddedTab] = useState<DeveloperSection>(paramTab || "tokens");
  useEffect(() => {
    if (embedded && paramTab) setEmbeddedTab(paramTab);
  }, [embedded, paramTab]);
  const activeTab: DeveloperSection = embedded ? embeddedTab : paramTab || "tokens";
  const tokens = useResource(signal => agentsApi.tokens(signal), "agent-tokens");

  const selectTab = (next: DeveloperSection) => {
    if (embedded) {
      setEmbeddedTab(next);
      return;
    }
    const updated = new URLSearchParams(params);
    updated.delete("section");
    if (next === "tokens") updated.delete("tab");
    else updated.set("tab", next);
    setParams(updated, { replace: true, preventScrollReset: true });
  };

  const body = (
    <>
      <div className="sub-filter-pills" role="tablist" aria-label="Developers and AI sections">
        {(
          [
            ["tokens", "Tokens & MCP"],
            ["webhooks", "Webhooks"],
            ["memory", "Amity Memory & Prompts"],
            ["activity", "Activity Log"]
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={activeTab === id ? "active" : ""}
            onClick={() => selectTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "tokens" && (
        <div className="settings-stack">
          <SetupInstructions endpoint={endpoint} />
          <ConnectedApps areas={tokens.data?.areas ?? []} />
          <PersonalTokens endpoint={endpoint} />
          <section className="settings-band" aria-labelledby="headless-parity-heading">
            <div className="settings-band-meta">
              <h2 id="headless-parity-heading">Open Feeds &amp; Lockfile CLI</h2>
              <p className="settings-band-desc">
                Machine-readable <code>.md</code> / <code>.json</code> pages, RSS 2.0 feeds, and
                SHA-256 verified package pulls.
              </p>
            </div>
            <div className="settings-band-body settings-card form-stack">
              <p className="small muted">
                Append <code>.md</code> or <code>.json</code> to any public Foundry project, profile,
                storefront, product, or course URL for clean machine-readable output, or subscribe via RSS
                2.0 and JSON Feed 1.1:
              </p>
              <Snippet
                text={`# Pull licensed Marketplace packages & verify SHA-256 into foundry-lock.json\ncurl -fsSL ${window.location.origin}/cli/foundry-pull.mjs -o foundry-pull.mjs\nFOUNDRY_API_TOKEN=fdy_... node foundry-pull.mjs`}
                caption="Foundry Lockfile CLI"
              />
              <div className="small muted">
                Public feeds: <code>/feeds/roles.rss</code> · <code>/feeds/roles.json</code> ·{" "}
                <code>/feeds/marketplace.rss</code> · <code>/feeds/projects/&lt;id&gt;.rss</code> ·{" "}
                <code>/feeds/stores/&lt;handle&gt;.rss</code>
              </div>
            </div>
          </section>
        </div>
      )}
      {activeTab === "webhooks" && (
        <div className="settings-stack">
          <WebhooksSection />
        </div>
      )}
      {activeTab === "memory" && (
        <div className="settings-stack">
          <AmityMemorySection />
        </div>
      )}
      {activeTab === "activity" && (
        <div className="settings-stack">
          <ActivityLog />
        </div>
      )}
    </>
  );

  if (embedded) {
    return <div className="unified-settings-subpage agent-settings">{body}</div>;
  }

  return (
    <AccountPage
      title="Developers & AI"
      body="Connect coding agents via MCP, configure signed outbound webhooks, and manage persistent Amity AI Studio Memory."
      className="agent-settings"
    >
      {body}
    </AccountPage>
  );
}
