import { useState } from "react";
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

/** Alloy settings: AI agent access is managed in Foundry account settings, for the whole site. */
export function AgentAccessSettings() {
  return (
    <section className="alloy-settings-section" aria-labelledby="agents-heading">
      <h2 id="agents-heading" className="sr-only">
        AI Agents
      </h2>
      <p>
        Connect an AI app such as Claude, ChatGPT, Codex, or Cursor to work with your Hubs and Kanban cards within the areas you choose.
        Manage connected apps, personal tokens, and agent activity in Foundry account settings.
      </p>
      <Link className="alloy-primary" to="/workspace/agents">
        Open AI Agents Settings
      </Link>
    </section>
  );
}
