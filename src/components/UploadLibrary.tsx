import { useExpansion } from "../app/expansion";
import { readData } from "../services/data";
import { PageNavigation } from "./PageNavigation";
import { ErrorBox } from "./ui";
import { useState } from "react";
import { useApp, usePerson } from "../app/state";
import { Confirm, MediaLink } from "./ui";
import type { MediaAttachment } from "../domain/models";
export function UploadLibrary() {
  const { services } = useApp(),
    person = usePerson();
  const [deleting, setDeleting] = useState<MediaAttachment>(), [page, setPage] = useState(1);
  const state = useExpansion(`uploads:${person?.id}:${page}`, () => readData("profile-edit", { collection: "media", page, pageSize: 20 }), { enabled: !!person });
  const files = state.data?.media || [];
  return (
    <section className="panel">
      <h2>Uploads</h2>
      <ErrorBox error={state.error} />
      {state.error && <button className="text-link" onClick={() => void state.refresh()}>Retry Uploads</button>}
      {state.loading && <p role="status">Loading Uploads...</p>}
      {files.length ? (
        <div className="upload-library">
          {files.map((file) => (
            <article
              className="upload-record"
              key={file.id}
              data-media-id={file.id}
            >
              <div>
                <strong>{file.name}</strong>
                <p className="small muted">
                  {Math.ceil(file.size / 1024)} KB ·{" "}
                  {new Date(file.createdAt).toLocaleString()} ·{" "}
                  {file.scanState === "rejected" ? "Validation failed" : file.scanState === "quarantined" || /application\/(pdf|zip)/.test(file.mime) && file.scanState !== "clean" ? "Validation pending" : file.state === "stored" ? "Stored" : "Pending"}
                </p>
                {file.state === "stored" && (!file.scanState || file.scanState === "clean") && (!/application\/(pdf|zip)/.test(file.mime) || file.scanState === "clean") && (
                  <MediaLink mediaId={file.id} label="Open Attachment" />
                )}
              </div>
              <button
                className="text-link"
                onClick={() => setDeleting(file)}
                aria-label={`Delete ${file.name}`}
              >
                Delete
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="muted">No uploaded files.</p>
      )}
      {state.data?.pages.media && <PageNavigation {...state.data.pages.media} pending={state.loading} onPage={setPage} label="Upload Pages" />}
      {deleting && (
        <Confirm
          title="Delete Attachment?"
          body={`Delete ${deleting.name} from storage? Files still used by a project, portfolio, or message must be removed there first.`}
          confirmLabel="Delete Attachment"
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await services.media.remove(deleting.id);
            await state.refresh({ background: true, reportError: true });
            setDeleting(undefined);
          }}
        />
      )}
    </section>
  );
}
