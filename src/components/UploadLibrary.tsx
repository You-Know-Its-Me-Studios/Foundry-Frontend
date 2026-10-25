import { useState } from "react";
import { useApp, usePerson } from "../app/state";
import { Confirm, MediaLink } from "./ui";
import type { MediaAttachment } from "../domain/models";
export function UploadLibrary() {
  const { data, services } = useApp(),
    person = usePerson();
  const [deleting, setDeleting] = useState<MediaAttachment>();
  const files = data.media.filter((m) => m.ownerId === person?.id);
  return (
    <section className="panel">
      <h2>Uploads</h2>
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
                  {file.state === "stored" ? "Stored" : "Pending"}
                </p>
                {file.state === "stored" && (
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
      {deleting && (
        <Confirm
          title="Delete Attachment?"
          body={`Delete ${deleting.name} from storage? Files still used by a project, portfolio, or message must be removed there first.`}
          confirmLabel="Delete Attachment"
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await services.media.remove(deleting.id);
            setDeleting(undefined);
          }}
        />
      )}
    </section>
  );
}
