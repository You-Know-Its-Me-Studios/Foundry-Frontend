import { exportContents, exportDay, exportsClient, useDataExport } from "../services/exports";
import { ErrorBox } from "./ui";

/** A member's own account export: start it, see it being prepared, and download it until it expires. */
export function AccountExport() {
  const state = useDataExport("account", undefined, exportsClient.account);
  const latest = state.latest;
  return (
    <section className="account-form-section" id="export" aria-labelledby="account-export-title">
      <h2 id="account-export-title">Export Your Data</h2>
      <p>
        Get a ZIP of your account: your profile and settings, your posts, your conversations, what
        you wrote and uploaded in Hubs, your purchases, what you sell, your learning, your
        applications and roles, your Amity AI history and your files. Passwords and other
        people's content are never included.
      </p>
      <ErrorBox error={state.error} retry={state.retry} />
      {state.loading ? null : state.preparing ? (
        <p role="status">
          Your export is being prepared. A large account can take a while. We'll notify you and
          email you when it's ready.
        </p>
      ) : (
        <>
          {latest?.state === "ready" && latest.expiresAt && (
            <p role="status">
              Your export from {exportDay(latest.completedAt || latest.requestedAt)} is ready
              {exportContents(latest) ? `: ${exportContents(latest)}` : ""}. You can download it until{" "}
              {exportDay(latest.expiresAt)}. After that the file is deleted.
            </p>
          )}
          {latest?.state === "failed" && (
            <p role="status">Your last export could not be finished. Nothing was lost. Start it again.</p>
          )}
          {latest?.state === "expired" && <p>Your last export has expired. You can make a new one.</p>}
          <div className="actions">
            {latest?.state === "ready" && (
              <button type="button" className="button" disabled={state.busy} onClick={() => state.download(latest.id)}>
                Download Export
              </button>
            )}
            <button
              type="button"
              className={latest?.state === "ready" ? "button subtle" : "button"}
              disabled={state.busy}
              onClick={state.begin}
            >
              {latest ? "Make a New Export" : "Start Export"}
            </button>
          </div>
          {state.linkDays !== undefined && (
            <p className="small muted">
              A finished export can be downloaded for {state.linkDays} days. It doesn't count
              toward your storage.
            </p>
          )}
        </>
      )}
    </section>
  );
}
