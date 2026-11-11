import "../components/collection-editors.css";
import { PerformanceReport } from "../components/PerformanceReport";
import { TemplateEditor } from "../components/TemplateEditor";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useBlocker, useBeforeUnload } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { useTask } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { PageHead, Field, ErrorBox, Confirm, Pending } from "../components/ui";
import {
  FeatureGate,
  TemplatePreview,
  tool,
  useUpgradeDraft,
  type TemplateContent,
  type WorkspaceTemplate,
} from "../components/MembershipTools";
export function Shortlists() {
  return (
    <>
      <PageHead
        variant="operational"
        title="Recruiting Shortlists"
        body="Compare published information and keep your own private recruiting notes."
      />
      <Link to="/workspace/recruitment">Back to Recruitment</Link>
      <FeatureGate feature="recruiting-shortlists">
        <ShortlistManager />
      </FeatureGate>
    </>
  );
}
function ShortlistManager() {
  const [params, setParams] = useSearchParams(),
    [page, setPage] = useState(1),
    [projectsPage, setProjectsPage] = useState(1),
    [query, setQuery] = useState(""),
    [person, setPerson] = useState(params.get("person") || ""),
    [note, setNote] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    task = useTask();
  const projects = useExpansion(`shortlist-projects:${projectsPage}`, () =>
    tool<{ items: { id: string; name: string }[]; total: number }>(
      `/projects?page=${projectsPage}`,
    ),
  );
  const project = params.get("project") || projects.data?.items[0]?.id || "",
    role = params.get("role") || "";
  const loadShortlists = () =>
    tool<{
      items: any[];
      roles: { id: string; title: string }[];
      total: number;
    }>(
      `/projects/${project}/shortlists?${new URLSearchParams({ page: String(page), ...(role ? { roleId: role } : {}) })}`,
    );
  const state = useExpansion(
    `shortlists:${project}:${role}:${page}`,
    loadShortlists,
    { enabled: !!project },
  );
  const people = useExpansion(
    `shortlist-people:${query}`,
    () =>
      tool<{ items: { id: string; name: string; handle: string }[] }>(
        `/people?q=${encodeURIComponent(query)}`,
      ),
    { enabled: query.trim().length >= 2 },
  );
  useUpgradeDraft(
    `shortlist:${project}:${role}`,
    { person, note },
    (value) => {
      setPerson(value.person);
      setNote(value.note);
    },
    !!project,
  );
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(name, value) : next.delete(name);
    setParams(next);
    setPage(1);
    setNote("");
    setSelected([]);
  };
  const compared =
    state.data?.items.filter((row) => selected.includes(row.id)) || [];
  return (
    <div className="content-stack">
      <div className="membership-report-filters">
        <Field label="Recruiting project">
          <select
            value={project}
            onChange={(e) => update("project", e.target.value)}
          >
            <option value="">Choose a project</option>
            {projects.data?.items.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </Field>
        {projects.data && projects.data.total > 50 && (
          <>
            <button
              type="button"
              disabled={projectsPage === 1}
              onClick={() => setProjectsPage(projectsPage - 1)}
            >
              Previous projects
            </button>
            <button
              type="button"
              disabled={projectsPage * 50 >= projects.data.total}
              onClick={() => setProjectsPage(projectsPage + 1)}
            >
              More projects
            </button>
          </>
        )}
        <Field label="Role">
          <select value={role} onChange={(e) => update("role", e.target.value)}>
            <option value="">Project shortlist</option>
            {state.data?.roles.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <ErrorBox error={projects.error} />
      {!projects.loading && !projects.data?.items.length && (
        <p>
          Create a project before building a recruiting shortlist.{" "}
          <Link to="/projects/new">Post a project</Link>
        </p>
      )}
      {project && (
        <>
          <details className="collection-add">
            <summary>Add a Person</summary>
            <form
              className="panel form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void task.run(async () => {
                  await tool(`/projects/${project}/shortlists`, "POST", {
                    personId: person,
                    ...(role ? { roleId: role } : {}),
                    note,
                  });
                  setNote("");
                  setPerson("");
                  await state.refresh();
                }, "Private recruiting note saved.");
              }}
            >
              <h2>Save a Person</h2>
              <Field label="Find a published profile">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name or handle"
                />
              </Field>
              <ErrorBox error={people.error} />
              <Field label="Person">
                <select
                  required
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                >
                  <option value="">Choose a person</option>
                  {person &&
                    !people.data?.items.some((row) => row.id === person) && (
                      <option value={person}>{person}</option>
                    )}
                  {people.data?.items.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name} (@{row.handle})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Private recruiting note">
                <textarea
                  value={note}
                  maxLength={6000}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <p className="small muted">
                Only you can read these notes. Saving a person does not contact
                them or change their recruitment status.
              </p>
              <ErrorBox error={task.error} />
              <button className="button" disabled={task.pending}>
                Save to shortlist
              </button>
            </form>
          </details>
          <DataState
            loading={state.loading}
            hasData={!!state.data}
            error={state.error}
            retry={() => void state.refresh()}
          >
            {state.data?.items.length ? (
              <>
                <p>
                  Select up to three people to compare their published
                  information.
                </p>
                {state.data.items.map((row) => (
                  <div className="activity-row" key={row.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(row.id)}
                        disabled={
                          !selected.includes(row.id) && selected.length >= 3
                        }
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, row.id]
                              : selected.filter((id) => id !== row.id),
                          )
                        }
                      />{" "}
                      {row.person?.name || "Profile unavailable"}
                    </label>
                    <span>
                      {row.roleId
                        ? state.data?.roles.find((r) => r.id === row.roleId)
                            ?.title
                        : "Project"}
                    </span>
                    <CandidateNote
                      project={project}
                      row={row}
                      saved={async (value) => {
                        state.update(previous => previous && ({ ...previous, items: previous.items.map(item => item.id === row.id ? { ...item, ...value } : item) }));
                        await state.refresh();
                      }}
                      loadSaved={async () => {
                        const next = await loadShortlists();
                        const fresh = next.items.find(
                          (item) => item.id === row.id,
                        );
                        if (!fresh)
                          throw new Error(
                            "This saved note is no longer available. Your edit is retained.",
                          );
                        state.update(next);
                        return fresh;
                      }}
                    />
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await tool(
                            `/projects/${project}/shortlists/${row.id}`,
                            "DELETE",
                          );
                          await state.refresh();
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <div className="candidate-comparison">
                  {compared.map((row) => (
                    <article key={row.id}>
                      <h2>{row.person?.name || "Profile unavailable"}</h2>
                      {row.person && (
                        <>
                          <Link to={`/people/${row.person.id}`}>
                            Published profile
                          </Link>
                          <h3>Skills</h3>
                          <p>
                            {row.person.skills?.join(", ") || "Not disclosed"}
                          </p>
                          <h3>Availability</h3>
                          <p>
                            {typeof row.person.availability === "string"
                              ? row.person.availability
                              : "Not disclosed"}
                            {row.person.hours
                              ? ` · ${row.person.hours} hours`
                              : ""}
                          </p>
                          <h3>Compensation preferences</h3>
                          <p>{readable(row.person.compensationPreferences)}</p>
                        </>
                      )}
                      <h3>Recruitment status</h3>
                      {["applications", "invitations", "offers"].map((kind) => (
                        <div key={kind}>
                          {kind}:{" "}
                          {row[kind]?.length
                            ? row[kind].map((record: any) => (
                                <Link
                                  key={record.id}
                                  to={`/workspace/${kind}/${record.id}`}
                                >
                                  {record.status}{" "}
                                </Link>
                              ))
                            : "No record"}
                        </div>
                      ))}
                      <h3>Your private note</h3>
                      <p>{row.note || "No note"}</p>
                    </article>
                  ))}
                </div>
                <div className="actions">
                  <button
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    disabled={page * 25 >= state.data.total}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <p>No people saved for this project and role yet.</p>
            )}
          </DataState>
        </>
      )}
    </div>
  );
}
function readable(value: unknown): string {
  if (value === undefined || value === null || value === "")
    return "Not disclosed";
  if (Array.isArray(value)) return value.map(readable).join(", ");
  if (typeof value === "object")
    return Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, v]) => `${key.replace(/([A-Z])/g, " $1")}: ${readable(v)}`)
      .join(" · ");
  return String(value);
}
const blankContent = (kind: TemplateContent["kind"]): TemplateContent =>
  kind === "role"
    ? {
        kind,
        title: "New role",
        description: "",
        responsibilities: "",
        skills: [],
      }
    : kind === "screening"
      ? {
          kind,
          questions: [
            {
              question: "",
              rationale: "",
              evidence: "",
              strongAnswer: "",
              followUp: "",
              qualification: "required",
            },
          ],
        }
      : kind === "board"
        ? {
            kind,
            // Blank titles show the standard names as placeholders and save as those names.
            columns: (["backlog", "in-progress", "in-review", "done"] as const).map(
              (key) => ({ key, title: "" }),
            ),
            tasks: [],
          }
        : {
            kind,
            task: {
              title: "New task",
              description: "",
              priority: "medium",
              labels: [],
              checklist: [],
            },
          };
export function Templates() {
  return (
    <>
      <PageHead
        variant="operational"
        title="Workspace Templates"
        body="Reuse roles, screening questions, board structures and task checklists."
      />
      <FeatureGate feature="workspace-templates">
        <TemplateLibrary />
      </FeatureGate>
    </>
  );
}
export function TemplateLibrary() {
  const [page, setPage] = useState(1),
    [editing, setEditing] = useState<WorkspaceTemplate>(),
    [open, setOpen] = useState(false),
    [title, setTitle] = useState(""),
    [content, setContent] = useState<TemplateContent>(blankContent("role")),
    [initial, setInitial] = useState(""),
    [requested, setRequested] = useState<
      WorkspaceTemplate | null | "close" | undefined
    >(),
    [deleting, setDeleting] = useState<WorkspaceTemplate>();
  const task = useTask(),
    focus = useRef<HTMLHeadingElement>(null),
    create = useRef<HTMLButtonElement>(null),
    choices = useRef(new Map<string, HTMLButtonElement>());
  const state = useExpansion(`templates:${page}`, () =>
    tool<{ items: WorkspaceTemplate[]; total: number }>(
      `/templates?page=${page}`,
    ),
  );
  const dirty = open && JSON.stringify({ title, content }) !== initial;
  const blocker = useBlocker(dirty || task.pending);
  useBeforeUnload((event) => {
    if (dirty || task.pending) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  useUpgradeDraft("template-library", { title, content, editing }, (value) => {
    setTitle(value.title);
    setContent(value.content);
    setEditing(value.editing);
    setInitial("");
    setOpen(true);
  });
  function choose(row: WorkspaceTemplate | null) {
    setEditing(row || undefined);
    const next = {
      title: row?.title || "",
      content: row?.content || blankContent("role"),
    };
    setTitle(next.title);
    setContent(next.content);
    setInitial(JSON.stringify(next));
    setOpen(true);
    task.clearError();
  }
  function select(row: WorkspaceTemplate | null) {
    if (dirty) {
      setRequested(row);
      return;
    }
    choose(row);
  }
  function close(returnId = editing?.id) {
    setOpen(false);
    setEditing(undefined);
    task.clearError();
    requestAnimationFrame(() =>
      (returnId && choices.current.get(returnId) || create.current)?.focus({ preventScroll: true }),
    );
  }
  useEffect(() => {
    if (open) focus.current?.focus({ preventScroll: true });
  }, [open, editing?.id]);
  return (
    <div className={`template-workspace${open ? " is-editing" : ""}`}>
      <section className="template-library" aria-label="Template Library">
        <div className="section-heading">
          <h2>Your Templates</h2>
          <button
            ref={create}
            className="button"
            disabled={task.pending}
            onClick={() => select(null)}
          >
            Create Template
          </button>
        </div>
        <DataState
          loadingLabel="Loading Templates…"
          loading={state.loading}
          hasData={!!state.data}
          error={state.error}
          retry={() => void state.refresh()}
        >
          {state.data?.items.length ? (
            <ul className="template-list">
              {state.data.items.map((row) => (
                <li key={row.id}>
                  <button
                    ref={(element) => { if (element) choices.current.set(row.id, element); else choices.current.delete(row.id); }}
                    className="template-choice"
                    aria-current={
                      open && editing?.id === row.id ? "true" : undefined
                    }
                    disabled={task.pending}
                    onClick={() => select(row)}
                  >
                    <strong>{row.title}</strong>
                    <span>
                      {
                        {
                          role: "Project Role",
                          screening: "Screening Questions",
                          task: "Task and Checklist",
                          board: "Board Structure",
                        }[row.content.kind]
                      }{" "}
                      · Revision {row.revision}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>No saved templates yet.</p>
          )}
          {state.data && state.data.total > 25 && (
            <div className="actions">
              <button
                disabled={page === 1 || task.pending}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <button
                disabled={page * 25 >= state.data!.total || task.pending}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </DataState>
      </section>
      {open ? (
        <section
          className="template-edit-region"
          aria-labelledby="template-editor-title"
        >
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void task.run(async () => {
                const saved = await tool<WorkspaceTemplate>(
                  editing ? `/templates/${editing.id}` : "/templates",
                  editing ? "PATCH" : "POST",
                  {
                    title,
                    content,
                    ...(editing ? { revision: editing.revision } : {}),
                  },
                );
                setEditing(saved);
                setTitle(saved.title);
                setContent(saved.content);
                setInitial(JSON.stringify({ title: saved.title, content: saved.content }));
                state.update(previous => previous && ({
                  ...previous,
                  items: [saved, ...previous.items.filter(row => row.id !== saved.id)].slice(0, 25),
                  total: previous.total + (editing ? 0 : 1),
                }));
                await state.refresh();
              }, "Template saved.");
            }}
          >
            <div className="section-heading">
              <h2 ref={focus} tabIndex={-1} id="template-editor-title">
                {editing ? editing.title : "Create a Template"}
              </h2>
              <button
                type="button"
                className="text-link"
                disabled={task.pending}
                onClick={() => (dirty ? setRequested("close") : close())}
              >
                Back to Library
              </button>
            </div>
            <fieldset className="collection-editor-fields" disabled={task.pending}>
            <Field label="Template Name">
              <input
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="Template Type">
              <select
                value={content.kind}
                onChange={(e) =>
                  setContent(
                    blankContent(e.target.value as TemplateContent["kind"]),
                  )
                }
              >
                <option value="role">Project role</option>
                <option value="screening">Screening questions</option>
                <option value="task">Task and checklist</option>
                <option value="board">Board structure</option>
              </select>
            </Field>
            <TemplateEditor content={content} update={setContent} />
            </fieldset>
            <details className="template-preview">
              <summary>Application Preview</summary>
              <TemplatePreview content={content} />
            </details>
            <p className="small muted">
              People, messages, files, contracts, and financial records are
              never copied.
            </p>
            <ErrorBox error={task.error} />
            {task.error?.code === "CONFLICT" && editing && (
              <button type="button" className="button subtle" disabled={task.pending} onClick={() => void task.run(async () => {
                const fresh = await tool<WorkspaceTemplate>(`/templates/${editing.id}`);
                choose(fresh);
                state.update(previous => previous && ({ ...previous, items: previous.items.map(row => row.id === fresh.id ? fresh : row) }));
              })}>Reload Saved Template</button>
            )}
            <div className="actions">
              <button className="button" disabled={task.pending}>
                {task.pending ? <Pending /> : "Save Template"}
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() => {
                  if (editing) choose(editing);
                  else close();
                }}
              >
                Cancel
              </button>
              {editing && (
                <button
                  type="button"
                  className="text-link"
                  disabled={task.pending}
                  onClick={() => setDeleting(editing)}
                >
                  Delete Template
                </button>
              )}
            </div>
          </form>
        </section>
      ) : (
        <div className="template-selection-empty">
          <p>Select a template to inspect or edit it.</p>
        </div>
      )}
      {requested !== undefined && (
        <Confirm
          title="Discard Unsaved Template Changes?"
          body="Your saved template is unchanged."
          confirmLabel="Discard Changes"
          onClose={() => setRequested(undefined)}
          onConfirm={async () => {
            const next = requested;
            setRequested(undefined);
            if (next === "close") close();
            else choose(next);
          }}
        />
      )}
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Template?"
          body="Your changes have not been saved."
          confirmLabel="Leave"
          onClose={() => blocker.reset()}
          onConfirm={async () => blocker.proceed()}
        />
      )}
      {deleting && (
        <Confirm
          title="Delete Template?"
          body={deleting.title}
          confirmLabel="Delete Template"
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await tool(`/templates/${deleting.id}`, "DELETE");
            state.update(previous => previous && ({ ...previous, items: previous.items.filter(row => row.id !== deleting.id), total: previous.total - 1 }));
            setDeleting(undefined);
            close();
            if (page > 1 && state.data?.items.length === 1) setPage(page - 1);
            else await state.refresh();
          }}
        />
      )}
    </div>
  );
}
export function CandidateNote({
  project,
  row,
  saved,
  loadSaved,
}: {
  project: string;
  row: any;
  saved: (value: { note: string; revision: number }) => Promise<unknown>;
  loadSaved?: () => Promise<{ note: string; revision: number }>;
}) {
  const [open, setOpen] = useState(false),
    [note, setNote] = useState(row.note || ""),
    [revision, setRevision] = useState(row.revision),
    task = useTask(),
    button = useRef<HTMLButtonElement>(null);
  useUpgradeDraft(`shortlist-note:${row.id}`, { note, revision }, (value) => {
    setRevision(value.revision);
    setNote(value.note);
    setOpen(true);
  });

  function close() {
    setOpen(false);
    task.clearError();
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }
  return (
    <div className="candidate-note">
      <button
        ref={button}
        className="text-link"
        aria-expanded={open}
        onClick={() => {
          if (!open) {
            setNote(row.note || "");
            setRevision(row.revision);
            setOpen(true);
          }
        }}
      >
        Edit private note
      </button>
      {open && (
        <form
          className="form-stack"
          aria-label={`Private Note for ${row.person?.name || "Unavailable Profile"}`}
          onSubmit={(event) => {
            event.preventDefault();
            void task.run(async () => {
              await tool(`/projects/${project}/shortlists`, "POST", {
                personId: row.personId,
                ...(row.roleId ? { roleId: row.roleId } : {}),
                note,
                revision,
              });
              await saved({ note, revision: revision + 1 });
              close();
            }, "Private recruiting note saved.");
          }}
        >
          <Field
            label={`Private Note — ${row.person?.name || "Unavailable Profile"}`}
          >
            <textarea
              autoFocus
              disabled={task.pending}
              maxLength={6000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <small>Only you can read this note.</small>
          <ErrorBox error={task.error} />
          {task.error?.code === "CONFLICT" && loadSaved && (
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  const fresh = await loadSaved();
                  setNote(fresh.note);
                  setRevision(fresh.revision);
                })
              }
            >
              Reload Saved Note
            </button>
          )}
          <div className="actions">
            <button className="button" disabled={task.pending}>
              {task.pending ? <Pending /> : "Save Note"}
            </button>
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={close}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
export function MembershipAnalytics() { return <><PageHead variant="operational" title="Analytics" body="Actual activity for your profile, projects and storefront." /><FeatureGate feature="basic-analytics"><BasicAnalytics /></FeatureGate><h2 className="pro-report-heading">Pro Reporting and Exports</h2><FeatureGate feature="advanced-reporting"><AdvancedReports /></FeatureGate></>; }
function BasicAnalytics() {
  const state = useExpansion("membership-basic-analytics", () => tool<any>("/basic-analytics"));
  return <DataState loadingLabel="Loading Performance Overview…" loading={state.loading} hasData={!!state.data} error={state.error} retry={() => void state.refresh()}>{state.data && <section className="content-stack"><h2>Performance Overview</h2><p>Recorded Totals · All Available History</p><div className="membership-summary"><div><span>Recorded Profile Views</span><strong>{state.data.profileViews}</strong></div><div><span>Recorded Project Views</span><strong>{state.data.projectViews}</strong></div></div><h3>Your Projects · Recorded Views</h3>{state.data.projects.length ? state.data.projects.map((row: any) => <div className="activity-row" key={row.id}><Link to={`/projects/${row.id}`}>{row.name}</Link><span>{row.views} views</span></div>) : <p>No owned projects yet.</p>}{state.data.overview && <><h3>Recent Activity · Last 30 Days</h3><PerformanceReport value={state.data.overview} /></>}</section>}</DataState>;
}
function AdvancedReports() {
  const today = new Date().toISOString().slice(0, 10), ago = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10), [from, setFrom] = useState(ago), [to, setTo] = useState(today), [range, setRange] = useState({ from: ago, to: today }), task = useTask();
  const query = new URLSearchParams(range).toString(), state = useExpansion(`membership-report:${query}`, () => tool<any>(`/reports?${query}`));
  return <section className="panel content-stack"><form className="membership-report-filters" onSubmit={e => { e.preventDefault(); setRange({ from, to }); }}><Field label="From (UTC)"><input required type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></Field><Field label="Through (UTC)"><input required type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} /></Field><button className="button">Show Report</button><button type="button" className="button subtle" disabled={task.pending || !state.data} onClick={() => void task.run(async () => { const result = await tool<{ csv: string }>(`/report-export?${query}`); const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" })), link = document.createElement("a"); link.href = url; link.download = "foundry-report.csv"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })}>Export CSV</button></form><ErrorBox error={task.error} /><DataState loading={state.loading} error={state.error} hasData={!!state.data} retry={() => void state.refresh()}>{state.data && <><p>Compared with {state.data.period.previousFrom.slice(0, 10)} to {new Date(Date.parse(state.data.period.previousTo) - 1).toISOString().slice(0, 10)}.</p>{state.data.rows.length ? <><div className="membership-table-scroll"><table><caption>Current and preceding equivalent period</caption><thead><tr><th>Metric</th><th>Current</th><th>Previous</th><th>Change</th></tr></thead><tbody>{[...new Set<string>([...Object.keys(state.data.current), ...Object.keys(state.data.previous)])].map(metric => { const current = state.data.current[metric], previous = state.data.previous[metric], money = ["paid-product-sales", "net-proceeds"].includes(metric), a = current ? money ? current.amount : current.count : 0, b = previous ? money ? previous.amount : previous.count : 0; const show = (value: number | null) => value === null ? "History unavailable" : money ? dollars(value) : value.toLocaleString(); return <tr key={metric}><th>{metric.replace(/[.-]/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</th><td>{show(a)}</td><td>{show(b)}</td><td>{a === null || b === null ? "Unavailable" : show(a - b)}</td></tr>; })}</tbody></table></div><div className="membership-table-scroll"><table><caption>Recorded Daily Trends</caption><thead><tr><th>Date</th><th>Period</th><th>Activity</th><th>Total</th><th>Amount</th></tr></thead><tbody>{state.data.rows.map((row: any) => <tr key={`${row.period}:${row.day}:${row.metric}`}><td>{row.day}</td><td>{row.period}</td><td>{row.metric.replace(/[.-]/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())}</td><td>{row.count}</td><td>{row.amount === null ? "—" : dollars(row.amount)}</td></tr>)}</tbody></table></div></> : <p>No recorded activity is available for these periods. Change the dates or return after activity is recorded.</p>}<PerformanceReport value={state.data.breakdown} previous={state.data.previousBreakdown} detailed /></>}</DataState></section>;
}
export function SellerSavings({ annual }: { annual: boolean }) {
  const state = useExpansion(`seller-savings:${annual}`, () => tool<any>(`/savings?annual=${annual}`));
  if (!state.data || !state.data.productSales) return null;
  return <section className="commerce-commercial-copy"><h2>Your platform fee comparison</h2><p>Last 30 days: {dollars(state.data.productSales)} in recorded paid product sales.</p>{state.data.comparisons.map((row: any) => <p key={row.tier}>{row.tier.toUpperCase()}: {dollars(row.feeReduction)} less in platform fees on that sales volume, minus {dollars(row.additionalSubscription)} additional monthly-equivalent membership cost. {row.saves ? `Potential net saving: ${dollars(row.difference)}.` : "This sales volume does not cover the additional membership cost."} {row.annual ? `Annual charge: ${dollars(row.fullCharge)}, paid once.` : `Monthly charge: ${dollars(row.fullCharge)}.`}</p>)}<p className="small muted">{state.data.note}</p></section>;
}
