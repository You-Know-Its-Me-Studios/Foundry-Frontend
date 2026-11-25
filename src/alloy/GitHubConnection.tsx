import { useState } from "react";
import { request } from "../services/api";
import { CopyButton } from "./AgentAccess";
import { useAction, useResource } from "./state";
import { ConfirmDialog, ErrorNotice, Loading } from "./ui";

type Status =
  | { connected: false }
  | {
      connected: true;
      id: string;
      url: string;
      secret: string;
      createdAt: string;
      repository?: string;
      lastDeliveryAt?: string;
    };
const path = (conversationId: string, action = "") =>
  `/integrations/github/rooms/${encodeURIComponent(conversationId)}${action}`;
const githubApi = {
  status: (conversationId: string, signal: AbortSignal) =>
    request<Status>(path(conversationId), "GET", undefined, { signal }),
  connect: (conversationId: string) => request<Status>(path(conversationId), "POST"),
  rotate: (conversationId: string) => request<Status>(path(conversationId, "/rotate"), "POST"),
  disconnect: (conversationId: string) => request<Status>(path(conversationId), "DELETE")
};
const when = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Room Settings for the Hub owner: a read-only GitHub webhook that posts repository activity here. */
export function RoomGitHubSetting({ conversationId }: { conversationId: string }) {
  const status = useResource(
    signal => githubApi.status(conversationId, signal),
    `github-room:${conversationId}`
  );
  const action = useAction(status.refresh);
  const [disconnecting, setDisconnecting] = useState(false);
  const data = status.data;
  return (
    <section className="alloy-settings-group" aria-labelledby={`github-${conversationId}`}>
      <h3 id={`github-${conversationId}`}>GitHub Webhook</h3>
      <p>
        Post a repository&apos;s pushes, pull requests and releases in this Room. Foundry receives
        GitHub&apos;s webhook and never holds a GitHub token, so it cannot change the repository.
        Write a card&apos;s number, such as ALLOY-12, in a branch, commit message or pull request to
        link the event onto that card.
      </p>
      <ErrorNotice error={status.error || action.error} retry={() => void status.refresh()} />
      {!data && !status.error && <Loading label="Checking GitHub…" />}
      {data && !data.connected && (
        <button
          type="button"
          className="alloy-secondary"
          disabled={action.pending}
          onClick={() => void action.run(() => githubApi.connect(conversationId))}
        >
          Connect GitHub
        </button>
      )}
      {data?.connected && (
        <>
          <p>
            {data.repository
              ? `Connected to ${data.repository}.`
              : "Waiting for GitHub's first delivery."}
            {data.lastDeliveryAt ? ` Last delivery ${when(data.lastDeliveryAt)}.` : ""}
          </p>
          <details className="alloy-github-steps">
            <summary>Webhook Setup Steps</summary>
            <ol>
              <li>In the repository on GitHub, open Settings, then Webhooks, then Add webhook.</li>
              <li>
                Payload URL: <code>{data.url}</code> <CopyButton text={data.url} label="Copy URL" />
              </li>
              <li>Content type: application/json.</li>
              <li>
                Secret: <CopyButton text={data.secret} label="Copy Secret" />
              </li>
              <li>
                Choose &quot;Let me select individual events&quot; and select Pushes, Pull requests
                and Releases.
              </li>
            </ol>
          </details>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => void action.run(() => githubApi.rotate(conversationId))}
            >
              Rotate Secret
            </button>
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => setDisconnecting(true)}
            >
              Disconnect GitHub
            </button>
          </div>
          <p className="alloy-muted">
            After rotating, paste the new secret into GitHub. Deliveries signed with the old one are
            refused.
          </p>
        </>
      )}
      {disconnecting && (
        <ConfirmDialog
          title="Disconnect GitHub"
          confirmLabel="Disconnect GitHub"
          pending={action.pending}
          error={action.error}
          close={() => setDisconnecting(false)}
          confirm={() =>
            void action.run(async () => {
              await githubApi.disconnect(conversationId);
              setDisconnecting(false);
            })
          }
        >
          <p>
            Stop posting repository activity in this Room? Connecting again creates a new webhook
            URL and secret to set up in GitHub.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
