import "../components/collection-editors.css";
import "./foundry-workspace.css";
import { lazy, Suspense, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { useTask } from "../app/state";
import { DataState, dollars } from "../components/ExpansionUI";
import { ArrowLeft, ArrowRight, Plus } from "@/components/icons";
import { Avatar, PageHead, Field, ErrorBox } from "../components/ui";
import { FeatureGate, tool, useUpgradeDraft } from "../components/MembershipTools";
import { PageLoader } from "../components/loading/Loaders";
import type { Profile } from "../domain/models";
import "../foundry-commerce.css";
import { profilePath } from "../domain/profile-path";

const TeamRadarPanel = lazy(() =>
  import("./ProjectStudioTools").then(module => ({ default: module.TeamRadarPanel }))
);

type ShortlistStatus = { id: string; status: string };
type ShortlistRow = {
  id: string;
  personId: string;
  roleId?: string | null;
  note: string;
  revision: number;
  person?: (Pick<Profile, "name"> & Partial<Profile>) | null;
  applications?: ShortlistStatus[];
  invitations?: ShortlistStatus[];
  offers?: ShortlistStatus[];
};
type SavingsReport = {
  productSales: number;
  note: string;
  comparisons: {
    tier: string;
    feeReduction: number;
    additionalSubscription: number;
    difference: number;
    saves: boolean;
    fullCharge: number;
    annual: boolean;
  }[];
};
export function Shortlists() {
  return (
    <div className="shortlists-page">
      <Link className="back-link" to="/workspace/recruitment">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to Recruitment
      </Link>
      <PageHead
        variant="operational"
        title="Recruiting Shortlists"
        body="Compare public profiles and keep private recruiting notes."
      />
      <FeatureGate feature="recruiting-shortlists">
        <ShortlistManager />
      </FeatureGate>
    </div>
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
    tool<{ items: { id: string; name: string }[]; total: number }>(`/projects?page=${projectsPage}`)
  );
  const project = params.get("project") || projects.data?.items[0]?.id || "",
    role = params.get("role") || "";
  const loadShortlists = () =>
    tool<{
      items: ShortlistRow[];
      roles: { id: string; title: string }[];
      total: number;
    }>(
      `/projects/${project}/shortlists?${new URLSearchParams({ page: String(page), ...(role ? { roleId: role } : {}) })}`
    );
  const state = useExpansion(`shortlists:${project}:${role}:${page}`, loadShortlists, {
    enabled: !!project
  });
  const people = useExpansion(
    `shortlist-people:${query}`,
    () =>
      tool<{ items: { id: string; name: string; handle: string }[] }>(
        `/people?q=${encodeURIComponent(query)}`
      ),
    { enabled: query.trim().length >= 2 }
  );
  useUpgradeDraft(
    `shortlist:${project}:${role}`,
    { person, note },
    value => {
      setPerson(value.person);
      setNote(value.note);
    },
    !!project
  );
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(name, value) : next.delete(name);
    setParams(next);
    setPage(1);
    setNote("");
    setSelected([]);
  };
  const compared = state.data?.items.filter(row => selected.includes(row.id)) || [];
  return (
    <div className="content-stack shortlist-manager">
      <div className="membership-report-filters">
        <Field label="Recruiting project">
          <select value={project} onChange={e => update("project", e.target.value)}>
            <option value="">Choose a project</option>
            {projects.data?.items.map(row => (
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
              className="button subtle small"
              disabled={projectsPage === 1}
              onClick={() => setProjectsPage(projectsPage - 1)}
            >
              Previous projects
            </button>
            <button
              type="button"
              className="button subtle small"
              disabled={projectsPage * 50 >= projects.data.total}
              onClick={() => setProjectsPage(projectsPage + 1)}
            >
              More projects
            </button>
          </>
        )}
        <Field label="Role">
          <select value={role} onChange={e => update("role", e.target.value)}>
            <option value="">Project shortlist</option>
            {state.data?.roles.map(row => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <ErrorBox error={projects.error} />
      {!projects.loading && !projects.data?.items.length && (
        <p className="shortlist-note">
          Create a project before building a recruiting shortlist.{" "}
          <Link className="text-link" to="/projects/new">
            Post a project
          </Link>
        </p>
      )}
      {project && (
        <>
          <details className="collection-add">
            <summary>
              <Plus size={18} aria-hidden="true" />
              Add a Person
            </summary>
            <form
              className="panel form-stack"
              onSubmit={e => {
                e.preventDefault();
                void task.run(async () => {
                  await tool(`/projects/${project}/shortlists`, "POST", {
                    personId: person,
                    ...(role ? { roleId: role } : {}),
                    note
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
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Name or handle"
                />
              </Field>
              <ErrorBox error={people.error} />
              <Field label="Person">
                <select required value={person} onChange={e => setPerson(e.target.value)}>
                  <option value="">Choose a person</option>
                  {person && !people.data?.items.some(row => row.id === person) && (
                    <option value={person}>{person}</option>
                  )}
                  {people.data?.items.map(row => (
                    <option key={row.id} value={row.id}>
                      {row.name} (@{row.handle})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Private recruiting note">
                <textarea value={note} maxLength={6000} onChange={e => setNote(e.target.value)} />
              </Field>
              <p className="small muted">
                Only you can read these notes. Saving a person does not contact them or change their
                recruitment status.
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
                <p className="shortlist-note">Select up to three people to compare their profiles.</p>
                {state.data.items.map(row => (
                  <div className="activity-row shortlist-row" key={row.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(row.id)}
                        disabled={!selected.includes(row.id) && selected.length >= 3}
                        onChange={e =>
                          setSelected(
                            e.target.checked
                              ? [...selected, row.id]
                              : selected.filter(id => id !== row.id)
                          )
                        }
                      />{" "}
                      {row.person?.name || "Profile unavailable"}
                    </label>
                    <span className="shortlist-row-role">
                      {row.roleId
                        ? state.data?.roles.find(r => r.id === row.roleId)?.title
                        : "Project"}
                    </span>
                    <CandidateNote
                      project={project}
                      row={row}
                      saved={async value => {
                        state.update(
                          previous =>
                            previous && {
                              ...previous,
                              items: previous.items.map(item =>
                                item.id === row.id ? { ...item, ...value } : item
                              )
                            }
                        );
                        await state.refresh();
                      }}
                      loadSaved={async () => {
                        const next = await loadShortlists();
                        const fresh = next.items.find(item => item.id === row.id);
                        if (!fresh)
                          throw new Error(
                            "This saved note is no longer available. Your unsaved edits are still here."
                          );
                        state.update(next);
                        return fresh;
                      }}
                    />
                    <button
                      className="text-link quiet-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await tool(`/projects/${project}/shortlists/${row.id}`, "DELETE");
                          await state.refresh();
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <div className="candidate-comparison">
                  {compared.map(row => (
                    <article key={row.id}>
                      <div className="candidate-comparison-person">
                        {row.person && <Avatar person={row.person} />}
                        <div>
                          <h2>{row.person?.name || "Profile unavailable"}</h2>
                          <p>
                            {row.roleId
                              ? state.data?.roles.find(r => r.id === row.roleId)?.title
                              : "Project"}
                          </p>
                        </div>
                      </div>
                      {row.person && (
                        <>
                          <Link
                            className="text-link"
                            to={profilePath({ id: row.person.id || "", slug: row.person.slug })}
                          >
                            Published profile
                            <ArrowRight size={16} aria-hidden="true" />
                          </Link>
                          <h3>Skills</h3>
                          {row.person.skills?.length ? (
                            <div className="candidate-skills">
                              {row.person.skills.map((skill, index) => (
                                <span className="pill" key={`${skill}-${index}`}>
                                  {skill}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p>Not disclosed</p>
                          )}
                          <h3>Availability</h3>
                          <p>
                            {typeof row.person.availability === "string"
                              ? row.person.availability
                              : "Not disclosed"}
                            {row.person.hours ? ` · ${row.person.hours} hours` : ""}
                          </p>
                          <h3>Compensation preferences</h3>
                          <p>{readable(row.person.compensationPreferences)}</p>
                        </>
                      )}
                      <h3>Recruitment status</h3>
                      {(["applications", "invitations", "offers"] as const).map(kind => (
                        <p className="candidate-status" key={kind}>
                          {kind}:{" "}
                          {row[kind]?.length
                            ? row[kind].map(record => (
                                <Link key={record.id} to={`/workspace/${kind}/${record.id}`}>
                                  {record.status}{" "}
                                </Link>
                              ))
                            : "No record"}
                        </p>
                      ))}
                      <h3>Your private note</h3>
                      <p>{row.note || "No note"}</p>
                    </article>
                  ))}
                </div>
                <div className="actions">
                  <button
                    className="button subtle small"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="button subtle small"
                    disabled={page * 25 >= state.data.total}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <p className="shortlist-note">No people saved for this project and role yet.</p>
            )}
          </DataState>
          <Suspense fallback={<PageLoader label="Loading Team Radar…" />}>
            <TeamRadarPanel projectId={project} />
          </Suspense>
        </>
      )}
    </div>
  );
}
function readable(value: unknown): string {
  if (value === undefined || value === null || value === "") return "Not disclosed";
  if (Array.isArray(value)) return value.map(readable).join(", ");
  if (typeof value === "object")
    return Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, v]) => `${key.replace(/([A-Z])/g, " $1")}: ${readable(v)}`)
      .join(" · ");
  return String(value);
}
export function CandidateNote({
  project,
  row,
  saved,
  loadSaved
}: {
  project: string;
  row: ShortlistRow;
  saved: (value: { note: string; revision: number }) => Promise<unknown>;
  loadSaved?: () => Promise<{ note: string; revision: number }>;
}) {
  const [open, setOpen] = useState(false),
    [note, setNote] = useState(row.note || ""),
    [revision, setRevision] = useState(row.revision),
    task = useTask(),
    button = useRef<HTMLButtonElement>(null);
  useUpgradeDraft(`shortlist-note:${row.id}`, { note, revision }, value => {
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
          onSubmit={event => {
            event.preventDefault();
            void task.run(async () => {
              await tool(`/projects/${project}/shortlists`, "POST", {
                personId: row.personId,
                ...(row.roleId ? { roleId: row.roleId } : {}),
                note,
                revision
              });
              await saved({ note, revision: revision + 1 });
              close();
            }, "Private recruiting note saved.");
          }}
        >
          <Field label={`Private Note for ${row.person?.name || "Unavailable Profile"}`}>
            <textarea
              autoFocus
              disabled={task.pending}
              maxLength={6000}
              value={note}
              onChange={e => setNote(e.target.value)}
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
              {"Save Note"}
            </button>
            <button type="button" className="button subtle" disabled={task.pending} onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
const CreatorInsights = lazy(() =>
  import("../creator-insights/CreatorInsights").then(module => ({
    default: module.CreatorAnalytics
  }))
);
export function MembershipAnalytics() {
  // Creator Insights places its Refresh and Export actions in this heading.
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  return (
    <div className="analytics-page">
      <PageHead
        variant="operational"
        title="Analytics"
        actions={<div className="actions" ref={setActions} />}
      />
      <FeatureGate feature="basic-analytics">
        <Suspense fallback={<PageLoader label="Loading creator insights…" />}>
          <CreatorInsights actionsTarget={actions} />
        </Suspense>
      </FeatureGate>
    </div>
  );
}
export function SellerSavings({ annual }: { annual: boolean }) {
  const state = useExpansion(`seller-savings:${annual}`, () =>
    tool<SavingsReport>(`/savings?annual=${annual}`)
  );
  if (!state.data || !state.data.productSales) return null;
  return (
    <section className="commerce-commercial-copy">
      <h2>Your platform fee comparison</h2>
      <p>Last 30 days: {dollars(state.data.productSales)} in paid product sales.</p>
      {state.data.comparisons.map(row => (
        <p key={row.tier}>
          {row.tier.toUpperCase()}: {dollars(row.feeReduction)} less in platform fees on that sales
          volume, minus {dollars(row.additionalSubscription)} additional monthly-equivalent
          membership cost.{" "}
          {row.saves
            ? `Potential net saving: ${dollars(row.difference)}.`
            : "This sales volume does not cover the additional membership cost."}{" "}
          {row.annual
            ? `Annual charge: ${dollars(row.fullCharge)}, paid once.`
            : `Monthly charge: ${dollars(row.fullCharge)}.`}
        </p>
      ))}
      <p className="small muted">{state.data.note}</p>
    </section>
  );
}
