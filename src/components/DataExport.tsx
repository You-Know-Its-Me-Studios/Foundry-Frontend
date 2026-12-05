import { exportContents, exportDay, exportPreparing, useDataExports, type DataExport } from "../services/exports";
import { ErrorBox } from "./ui";

/** One export's status and its two actions: download it while it lasts, or make a new one. */
function ExportControls({
  latest,
  busy,
  begin,
  download
}: {
  latest?: DataExport;
  busy: boolean;
  begin: () => void;
  download: (id: string) => void;
}) {
  if (exportPreparing(latest))
    return (
      <p role="status">
        This export is being prepared. A large one can take a while. We'll notify you and email you
        when it's ready.
      </p>
    );
  return (
    <>
      {latest?.state === "ready" && latest.expiresAt && (
        <p role="status">
          The export from {exportDay(latest.completedAt || latest.requestedAt)} is ready
          {exportContents(latest) ? `: ${exportContents(latest)}` : ""}. You can download it until{" "}
          {exportDay(latest.expiresAt)}. After that the file is deleted.
        </p>
      )}
      {latest?.state === "failed" && (
        <p role="status">The last export could not be finished. Nothing was lost. Start it again.</p>
      )}
      {latest?.state === "expired" && <p>The last export has expired. You can make a new one.</p>}
      <div className="actions">
        {latest?.state === "ready" && (
          <button type="button" className="button" disabled={busy} onClick={() => download(latest.id)}>
            Download Export
          </button>
        )}
        <button
          type="button"
          className={latest?.state === "ready" ? "button subtle" : "button"}
          disabled={busy}
          onClick={begin}
        >
          {latest ? "Make a New Export" : "Start Export"}
        </button>
      </div>
    </>
  );
}

/** A member's own account export, and an export of each Hub they own. Both are here, on a page
 * every plan can open, so they work after a membership has ended. */
export function AccountExport() {
  const exports = useDataExports();
  return (
    <section className="account-form-section" id="export" aria-labelledby="account-export-title">
      <h2 id="account-export-title">Export Your Data</h2>
      <p className="muted">
        Get a ZIP of your account: your profile and settings, your posts, your conversations, what
        you wrote and uploaded in Hubs, your purchases, what you sell, your learning, your
        applications and roles, your Amity AI history and your files. Passwords and other
        people's content are never included.
      </p>
      <ErrorBox error={exports.error} retry={exports.retry} />
      {!exports.loading && (
        <>
          <ExportControls
            latest={exports.latest("account")}
            busy={exports.busy}
            begin={exports.beginAccount}
            download={exports.download}
          />
          {exports.hubs.length > 0 && (
            <>
              <h3>Hubs You Own</h3>
              <p>
                As a Hub's owner you can get a ZIP of the whole Hub: its details, members and
                roles, Rooms with their messages and threads, the board, decisions and pins, the
                Workbench and the files uploaded to it. Direct messages are never included.
              </p>
              {exports.hubs.map(hub => (
                <div key={hub.id} role="group" aria-label={`Export of ${hub.name}`}>
                  <p>
                    <strong>{hub.name}</strong>
                  </p>
                  <ExportControls
                    latest={exports.latest("hub", hub.id)}
                    busy={exports.busy}
                    begin={() => exports.beginHub(hub.id)}
                    download={exports.download}
                  />
                </div>
              ))}
            </>
          )}
          {exports.linkDays !== undefined && (
            <p className="small muted">
              A finished export can be downloaded for {exports.linkDays} days. It doesn't count
              toward your storage.
            </p>
          )}
        </>
      )}
    </section>
  );
}
