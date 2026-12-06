import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Copy } from "@/components/icons";
import { AccountPage } from "../app/AccountLayout";
import { useApp, useTask } from "../app/state";
import { useResource } from "../app/useResource";
import { Link } from "../components/ApplicationNavigation";
import { SectionLoader } from "../components/loading/Loaders";
import { Confirm, ErrorBox, Field, Modal } from "../components/ui";
import { CodeInput } from "../components/ui/code-input";
import { agentsApi, mcpEndpoint, type AgentActivityEntry, type AgentArea, type ConnectedApp, type PersonalToken } from "../services/agents";
import { authClient } from "../services/api";
import "./agent-settings.css";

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
    <section className="panel form-stack agent-setup-panel" aria-labelledby="agents-setup">
      <div className="agent-setup-head">
        <h2 id="agents-setup">Connect an AI App</h2>
        <p className="muted">
          All supported apps use the same MCP endpoint. Sign in with your Foundry account to choose what each app can read or edit.
        </p>
      </div>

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
        <Link className="text-link" to="/help/developers/mcp">
          How AI agents work with Foundry
        </Link>
      </p>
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
    <section className="panel form-stack" aria-labelledby="agents-apps">
      <h2 id="agents-apps">Connected Apps</h2>
      {apps.error && <ErrorBox error={apps.error} retry={() => void apps.refresh()} />}
      {!apps.data && !apps.error && <SectionLoader label="Loading connected apps…" />}
      {apps.data && !apps.data.items.length && <p className="muted">No apps are connected. Connect one with the instructions above.</p>}
      {!!apps.data?.items.length && (
        <ul className="agent-list">
          {apps.data.items.map(app => (
            <li key={app.grantId}>
              <div>
                <strong>{app.name}</strong>
                <span className="small muted">
                  {app.redirectHost} · {scopeSummary(areas, app.scopes)}
                </span>
                <span className="small muted">
                  Connected {when(app.connectedAt)} · {app.lastUsedAt ? `Last used ${when(app.lastUsedAt)}` : "Not used yet"}
                </span>
              </div>
              <button type="button" className="button subtle small" onClick={() => setEnding(app)}>
                Disconnect
              </button>
            </li>
          ))}
        </ul>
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
    </section>
  );
}

function PersonalTokens({ endpoint }: { endpoint: string }) {
  const { account } = useApp(),
    [params] = useSearchParams(),
    task = useTask();
  const tokens = useResource(signal => agentsApi.tokens(signal), "agent-tokens");
  // A token outlives this browser session, so creating one needs a sign-in confirmed in the last few minutes.
  const security = useResource(() => authClient.mfa.status(), "agent-sign-in");
  const [name, setName] = useState(""),
    [scopes, setScopes] = useState<Set<string>>(new Set()),
    [password, setPassword] = useState(""),
    [code, setCode] = useState(""),
    [created, setCreated] = useState<{ token: string; item: PersonalToken }>(),
    [revoking, setRevoking] = useState<PersonalToken>();
  const areas = tokens.data?.areas ?? [];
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
      try {
        setCreated(await agentsApi.createToken(name.trim(), [...scopes]));
      } catch (error) {
        // The sign-in confirmation may have lapsed while this page stayed open.
        void security.refresh();
        throw error;
      }
      setName("");
      setScopes(new Set());
      await tokens.refresh();
    });
  };

  return (
    <section className="panel form-stack" aria-labelledby="agents-tokens">
      <h2 id="agents-tokens">Personal Tokens</h2>
      <p>For apps you set up with a config file, such as Claude Code, Codex and Cursor. Choose what each token may read and change.</p>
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
      {tokens.data && security.data && needsSignIn && (
        <form className="form-stack" onSubmit={confirmSignIn}>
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
        <form className="form-stack" onSubmit={create}>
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
          {full && <p className="small muted">You have {tokens.data.limit} active tokens. Revoke one you no longer use first.</p>}
          <ErrorBox error={task.error} />
          <div className="actions">
            <button className="button" disabled={task.pending || full || !name.trim() || !scopes.size}>
              Create Token
            </button>
          </div>
        </form>
      )}
      {!!tokens.data?.items.length && (
        <ul className="agent-list">
          {tokens.data.items.map(item => (
            <li key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <span className="small muted">
                  {item.prefix}… · {scopeSummary(areas, item.scopes)}
                  {item.coordination ? " · May claim card file scope and post Session Capsules" : ""}
                </span>
                <span className="small muted">
                  Created {when(item.createdAt)} · {item.lastUsedAt ? `Last used ${when(item.lastUsedAt)}` : "Not used yet"}
                </span>
              </div>
              <button type="button" className="button subtle small" onClick={() => setRevoking(item)}>
                Revoke
              </button>
            </li>
          ))}
        </ul>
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
    </section>
  );
}

function ActivityLog() {
  const first = useResource(signal => agentsApi.activity(1, signal), "agent-activity");
  const [more, setMore] = useState<{ items: AgentActivityEntry[]; next?: number }>();
  const task = useTask();
  // Pages are counted from the newest entry, so a change made between pages can repeat one; each shows once.
  const shown = new Set<string>();
  const items = [...(first.data?.items ?? []), ...(more?.items ?? [])].filter(entry => !shown.has(entry.id) && !!shown.add(entry.id));
  const next = more ? more.next : first.data?.next;
  return (
    <section className="panel form-stack" aria-labelledby="agents-activity">
      <h2 id="agents-activity">Agent Activity</h2>
      <p className="small muted">
        Every change an AI agent made for you{first.data ? `, kept for ${first.data.keepDays} days` : ""}.
      </p>
      {first.error && <ErrorBox error={first.error} retry={() => void first.refresh()} />}
      {!first.data && !first.error && <SectionLoader label="Loading agent activity…" />}
      {first.data && !items.length && <p className="muted">No changes yet.</p>}
      {!!items.length && (
        <ul className="agent-list agent-activity">
          {items.map(entry => (
            <li key={entry.id}>
              <div>
                <strong>
                  <code>{entry.tool}</code>
                  {entry.failed ? " · Did not complete" : ""}
                </strong>
                <span className="small muted">
                  {entry.via.kind === "app" ? "App" : "Token"}: {entry.via.name}
                  {entry.target ? ` · ${entry.target.kind} ${entry.target.id}` : ""} · {when(entry.at)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ErrorBox error={task.error} />
      {next && (
        <div className="actions">
          <button
            type="button"
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                const page = await agentsApi.activity(next);
                setMore(previous => ({ items: [...(previous?.items ?? []), ...page.items], next: page.next }));
              })
            }
          >
            Show More
          </button>
        </div>
      )}
    </section>
  );
}

/** Account settings: connect AI apps and agents to Foundry, and see and end their access. */
export function AgentSettings() {
  const endpoint = mcpEndpoint();
  const tokens = useResource(signal => agentsApi.tokens(signal), "agent-tokens");
  return (
    <AccountPage
      title="AI Agents"
      body="Connect AI apps and coding agents with permissions you choose. They can never make purchases, issue refunds, or change your sign-in or security settings."
      className="agent-settings"
    >
      <section
        className="panel"
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16
        }}
      >
        <div style={{ flex: "1 1 320px", minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>Amity Studio Memory &amp; Saved Prompts</h2>
          <p className="small muted" style={{ margin: "4px 0 0" }}>
            Configure persistent studio voice, tech stack context, and reusable prompts injected automatically into Amity AI and MCP power tools.
          </p>
        </div>
        <Link className="button subtle small" to="/workspace/toolkit?tab=studio">
          Manage Studio Memory
        </Link>
      </section>
      <SetupInstructions endpoint={endpoint} />
      <ConnectedApps areas={tokens.data?.areas ?? []} />
      <PersonalTokens endpoint={endpoint} />
      <ActivityLog />
    </AccountPage>
  );
}
