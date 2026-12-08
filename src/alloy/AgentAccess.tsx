import { useState } from "react";
import { FileText, LockSimple, Terminal } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";

export const shortDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function CopyButton({
  text,
  label = "Copy",
  primary = false,
  disabled = false
}: {
  text: string;
  label?: string;
  primary?: boolean;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className={primary ? "alloy-primary" : "alloy-secondary"}
      disabled={disabled}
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

/** Alloy settings: practical AI agent workflow onboarding (MCP v2, HIVE_CONTEXT.md, Scope Locks,
 * and Session Capsules) with direct handoff to Foundry account token & client management. */
export function AgentAccessSettings() {
  return (
    <section
      className="alloy-settings-section alloy-agents-onboarding"
      aria-labelledby="agents-heading"
    >
      <div className="alloy-agents-hero">
        <div className="alloy-agents-hero-head">
          <h2 id="agents-heading">Connect Coding Agents to Your Hubs</h2>
          <Link className="alloy-primary" to="/workspace/agents">
            Open AI Agents Settings
          </Link>
        </div>
        <p>
          Pair Claude, ChatGPT, Codex, Cursor, or any MCP v2 client with your active Project Hubs.
          Manage connected OAuth apps, scoped tokens, and audit activity in Foundry account settings.
        </p>
      </div>

      <div className="alloy-agents-grid">
        <article className="alloy-agents-pillar">
          <span className="alloy-agents-pillar-icon" aria-hidden="true">
            <Terminal size={18} />
          </span>
          <h3>MCP v2 Server</h3>
          <p>
            Give coding agents read and write access to specific Hubs, Kanban tasks, and Room
            handoffs using least-privilege scopes managed in Foundry.
          </p>
        </article>

        <article className="alloy-agents-pillar">
          <span className="alloy-agents-pillar-icon" aria-hidden="true">
            <FileText size={18} />
          </span>
          <h3>HIVE_CONTEXT.md Packs</h3>
          <p>
            Click <code>Context Pack</code> in any Hub header to copy a live{" "}
            <code>HIVE_CONTEXT.md</code> snapshot with recent decisions, blockers, and board state.
          </p>
        </article>

        <article className="alloy-agents-pillar">
          <span className="alloy-agents-pillar-icon" aria-hidden="true">
            <LockSimple size={18} />
          </span>
          <h3>Scope Locks &amp; Capsules</h3>
          <p>
            Declare file scope globs on Kanban tasks to flag overlapping edits early, and post
            Session Capsules back to Hub Rooms and task drawers when a run finishes.
          </p>
        </article>
      </div>

      <ol className="alloy-agents-steps" aria-label="Quick setup workflow">
        <li>
          <span className="alloy-agents-step-num" aria-hidden="true">
            1
          </span>
          <span>
            <strong>Connect your MCP client:</strong> Open Foundry AI Agents settings to authorize
            an app or create a scoped personal token.
          </span>
        </li>
        <li>
          <span className="alloy-agents-step-num" aria-hidden="true">
            2
          </span>
          <span>
            <strong>Export Hub context:</strong> Open any active Hub and select Context Pack from
            the top bar to grab <code>HIVE_CONTEXT.md</code>.
          </span>
        </li>
        <li>
          <span className="alloy-agents-step-num" aria-hidden="true">
            3
          </span>
          <span>
            <strong>Coordinate live work:</strong> Track active File Scope Locks on the Kanban
            Board and share Session Capsules directly from Hub Rooms or task cards.
          </span>
        </li>
      </ol>
    </section>
  );
}
