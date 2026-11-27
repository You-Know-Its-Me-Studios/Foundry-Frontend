import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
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

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className="button subtle"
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
      {state === "copied" ? "Copied" : state === "failed" ? "Copy Failed. Select and Copy Instead." : label}
    </button>
  );
}

function Snippet({ text, label }: { text: string; label: string }) {
  return (
    <div className="agent-snippet">
      <pre>{text}</pre>
      <CopyButton text={text} label={label} />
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

/** How to connect each AI app to the MCP server. Hosted apps sign in with OAuth; config-file clients
 * can sign in the same way or use a personal token. */
function SetupInstructions({ endpoint }: { endpoint: string }) {
  const cursor = JSON.stringify({ mcpServers: { foundry: { url: endpoint } } }, null, 2);
  return (
    <section className="panel form-stack" aria-labelledby="agents-setup">
      <h2 id="agents-setup">Connect an AI App</h2>
      <p>
        Every app below connects to the same address. You sign in with your Foundry account and choose, area by area, what the app may read and
        change.
      </p>
      <Snippet text={endpoint} label="Copy Address" />
      <div className="agent-clients">
        <div>
          <h3>Claude</h3>
          <p>Add a custom connector with the address above. Claude opens Foundry so you can sign in and choose what it may do.</p>
        </div>
        <div>
          <h3>ChatGPT</h3>
          <p>Add a custom connector (an MCP server) with the address above. ChatGPT opens Foundry so you can sign in and choose what it may do.</p>
        </div>
        <div>
          <h3>Claude Code</h3>
          <Snippet text={`claude mcp add --transport http foundry ${endpoint}`} label="Copy Command" />
          <p>Then sign in:</p>
          <Snippet text="claude mcp login foundry" label="Copy Command" />
        </div>
        <div>
          <h3>Codex</h3>
          <Snippet text={`codex mcp add foundry --url ${endpoint}`} label="Copy Command" />
          <p>Then sign in:</p>
          <Snippet text="codex mcp login foundry" label="Copy Command" />
        </div>
        <div>
          <h3>Cursor</h3>
          <p>Add this to your mcp.json, then sign in when Cursor asks:</p>
          <Snippet text={cursor} label="Copy Config" />
        </div>
      </div>
      <p className="small muted">
        Prefer not to sign in from the app? Create a personal token below and use it instead. <Link to="/help/developers/mcp">How AI agents work with Foundry</Link>
      </p>
    </section>
  );
}

function TokenSetup({ endpoint, token }: { endpoint: string; token: string }) {
  const cursor = JSON.stringify({ mcpServers: { foundry: { url: endpoint, headers: { Authorization: "Bearer ${env:FOUNDRY_TOKEN}" } } } }, null, 2);
  return (
    <div className="form-stack">
      <h3>Use It in Your App</h3>
      <p>Claude Code:</p>
      <Snippet text={`claude mcp add --transport http foundry ${endpoint} --header "Authorization: Bearer ${token}"`} label="Copy Command" />
      <p>Codex, with the token in the FOUNDRY_TOKEN environment variable:</p>
      <Snippet text={`codex mcp add foundry --url ${endpoint} --bearer-token-env-var FOUNDRY_TOKEN`} label="Copy Command" />
      <p>Cursor, with the token in the FOUNDRY_TOKEN environment variable:</p>
      <Snippet text={cursor} label="Copy Config" />
      <p>Any other MCP client: a Streamable HTTP server at the address above with this header:</p>
      <Snippet text={`Authorization: Bearer ${token}`} label="Copy Header" />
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
              <button type="button" className="button subtle" onClick={() => setEnding(app)}>
                Disconnect
              </button>
            </li>
          ))}
        </ul>
      )}
      {ending && (
        <Confirm
          title="Disconnect App"
          body={`Disconnect ${ending.name}? It loses access to your Foundry account at once.`}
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
            <legend>What It May Do</legend>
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
              <button type="button" className="button subtle" onClick={() => setRevoking(item)}>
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
            <Snippet text={created.token} label="Copy Token" />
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
          body={`Revoke ${revoking.name}? Apps using it lose access to your Foundry account at once.`}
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
            className="button subtle"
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
      body="Let AI apps and coding agents use Foundry for you, only within the areas you choose. They can never buy, pay, refund, or change your sign-in or security settings."
      className="agent-settings"
    >
      <SetupInstructions endpoint={endpoint} />
      <ConnectedApps areas={tokens.data?.areas ?? []} />
      <PersonalTokens endpoint={endpoint} />
      <ActivityLog />
    </AccountPage>
  );
}
