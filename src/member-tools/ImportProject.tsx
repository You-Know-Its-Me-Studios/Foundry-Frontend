import { useRef, useState } from "react";
import { useTask } from "../app/state";
import { request } from "../services/api";
import { ErrorBox, Field, Modal, Pending } from "../components/ui";
import "./member-tools.css";
export type ProjectImport = {
  id: string;
  name: string;
  tagline: string;
  overview: string;
  source: string;
  links: { title: string; url: string }[];
  attribution: string;
  truncated: boolean;
};
export function ImportExistingProject({
  create,
  initiallyOpen = false
}: {
  create: (value: ProjectImport) => Promise<void>;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen),
    [mode, setMode] = useState("repository"),
    [repository, setRepository] = useState(""),
    [markdown, setMarkdown] = useState(""),
    [preview, setPreview] = useState<ProjectImport>();
  const requestId = useRef(crypto.randomUUID()),
    task = useTask();
  return (
    <>
      <button type="button" className="button subtle" onClick={() => setOpen(true)}>
        Import Existing Project
      </button>
      {open && (
        <Modal title="Import Existing Project" onClose={() => setOpen(false)}>
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                setPreview(
                  await request<ProjectImport>("/member-tools/imports", "POST", {
                    requestId: requestId.current,
                    ...(mode === "repository" ? { repository } : { markdown })
                  })
                );
              });
            }}
          >
            <p>
              Import a public GitHub description and README, or paste Markdown. This uses no AI and
              copies no repository files. Imported content is text; source links retain attribution.
              Ownership and rights are not verified.
            </p>
            <Field label="Import Source">
              <select
                disabled={task.pending}
                value={mode}
                onChange={event => {
                  setMode(event.target.value);
                  setPreview(undefined);
                  requestId.current = crypto.randomUUID();
                }}
              >
                <option value="repository">Public GitHub Repository</option>
                <option value="markdown">Pasted Markdown</option>
              </select>
            </Field>
            {mode === "repository" ? (
              <Field label="Repository URL" hint="https://github.com/owner/repository">
                <input
                  disabled={task.pending}
                  type="url"
                  required
                  maxLength={2048}
                  value={repository}
                  onChange={event => {
                    setRepository(event.target.value);
                    setPreview(undefined);
                    requestId.current = crypto.randomUUID();
                  }}
                />
              </Field>
            ) : (
              <Field
                label="Markdown"
                hint="Up to 64,000 characters. The editable draft includes up to 10,000 characters of cleaned text."
              >
                <textarea
                  disabled={task.pending}
                  rows={10}
                  required
                  maxLength={64000}
                  value={markdown}
                  onChange={event => {
                    setMarkdown(event.target.value);
                    setPreview(undefined);
                    requestId.current = crypto.randomUUID();
                  }}
                />
              </Field>
            )}
            <button className="button subtle" disabled={task.pending}>
              {task.pending ? <Pending /> : "Preview Import"}
            </button>
          </form>
          {preview && (
            <section className="content-stack">
              <Field
                label="Draft Project Name"
                hint="Review the imported name: 3 to 80 characters."
              >
                <input
                  disabled={task.pending}
                  value={preview.name}
                  minLength={3}
                  maxLength={80}
                  onChange={event => setPreview({ ...preview, name: event.target.value })}
                />
              </Field>
              <p>{preview.tagline}</p>
              <pre className="import-preview">{preview.overview}</pre>
              <ul>
                {preview.links.map(link => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      {link.title}
                    </a>
                  </li>
                ))}
              </ul>
              <p>
                Review this private draft, complete the existing evidence, roles, compensation and
                publication requirements, and confirm your rights before publishing.
              </p>
              <button
                type="button"
                className="button"
                disabled={
                  task.pending || preview.name.trim().length < 3 || preview.name.length > 80
                }
                onClick={() =>
                  void task.run(async () => {
                    await create(preview);
                    setOpen(false);
                  })
                }
              >
                Create Private Editable Draft
              </button>
            </section>
          )}
          <ErrorBox error={task.error} />
        </Modal>
      )}
    </>
  );
}
