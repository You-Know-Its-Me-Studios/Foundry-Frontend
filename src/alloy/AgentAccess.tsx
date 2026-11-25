import { useState, type FormEvent } from "react";
import { hiveApi, mcpEndpoint, type AgentToken } from "./hiveApi";
import { useAction, useResource } from "./state";
import { ConfirmDialog, ErrorNotice, Field, Modal } from "./ui";
import styles from "./Hive.module.css";

export const shortDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const when = shortDateTime;

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className="alloy-secondary"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => {
            setFailed(false);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          },
          () => setFailed(true)
        )
      }
    >
      {copied ? "Copied" : failed ? "Copy Failed. Select and Copy Instead." : label}
    </button>
  );
}

/** Alloy settings: personal tokens for the read-only MCP endpoint. */
export function AgentAccessSettings() {
  const tokens = useResource(signal => hiveApi.tokens(signal), "hive-tokens");
  const action = useAction(tokens.refresh);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{ token: string; item: AgentToken }>();
  const [revoking, setRevoking] = useState<AgentToken>();
  const endpoint = mcpEndpoint();
  const create = (event: FormEvent) => {
    event.preventDefault();
    void action.run(async () => {
      setCreated(await hiveApi.createToken(name.trim()));
      setName("");
    });
  };
  const full = !!tokens.data && tokens.data.items.length >= tokens.data.limit;
  return (
    <section className="alloy-settings-section" aria-labelledby="agents-heading">
      <h2 id="agents-heading" className="sr-only">
        AI Agent Access
      </h2>
      <p>
        Connect your coding agent or any other MCP client so it can read your Hubs&apos; Team Context
        Packs, card briefs and threads. Access is read-only and limited to what you can read in
        Alloy. Foundry runs no AI for this, so it uses no Amity AI credits.
      </p>
      {/* A new token opens over the page so the list below never jumps. */}
      {created && (
        <Modal title="Your New Agent Token" close={() => setCreated(undefined)}>
          <div className={styles.created} role="status">
            <strong>Copy this token now. It will not be shown again.</strong>
            <code className={styles.secret}>{created.token}</code>
            <div className="alloy-actions">
              <CopyButton text={created.token} label="Copy Token" />
              <button
                type="button"
                className="alloy-secondary"
                onClick={() => setCreated(undefined)}
              >
                Done
              </button>
            </div>
            <h3>Connect Your MCP Client</h3>
            <p>
              In your coding agent or MCP client, add a Streamable HTTP server with this endpoint
              and header.
            </p>
            <pre className={styles.command}>{endpoint}</pre>
            <CopyButton text={endpoint} label="Copy Endpoint" />
            <pre className={styles.command}>{`Authorization: Bearer ${created.token}`}</pre>
            <CopyButton text={`Authorization: Bearer ${created.token}`} label="Copy Header" />
          </div>
        </Modal>
      )}
      <form className={styles.tokenForm} onSubmit={create}>
        <Field label="Token Name" hint="Name the device or agent, such as Work Laptop.">
          <input
            value={name}
            maxLength={60}
            required
            disabled={full}
            onChange={event => setName(event.target.value)}
          />
        </Field>
        <button className="alloy-primary" disabled={action.pending || full || !name.trim()}>
          Create Token
        </button>
      </form>
      {full && (
        <p className={styles.meta}>
          You have {tokens.data!.limit} active tokens. Revoke one you no longer use first.
        </p>
      )}
      <ErrorNotice error={tokens.error || action.error} retry={() => void tokens.refresh()} />
      {tokens.data && tokens.data.items.length > 0 && (
        <ul className={styles.tokens}>
          {tokens.data.items.map(item => (
            <li key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <span className={styles.meta}>
                  {item.prefix}… · Created {when(item.createdAt)} ·{" "}
                  {item.lastUsedAt ? `Last used ${when(item.lastUsedAt)}` : "Not used yet"}
                </span>
              </div>
              <button
                type="button"
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() => setRevoking(item)}
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
      {revoking && (
        <ConfirmDialog
          title="Revoke Token"
          confirmLabel="Revoke Token"
          pending={action.pending}
          error={action.error}
          close={() => setRevoking(undefined)}
          confirm={() =>
            void action.run(async () => {
              await hiveApi.revokeToken(revoking.id);
              setRevoking(undefined);
            })
          }
        >
          <p>Revoke {revoking.name}? Agents using this token will no longer be able to read Alloy.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
