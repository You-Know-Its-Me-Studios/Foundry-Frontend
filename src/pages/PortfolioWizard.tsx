import { FeatureGate } from "../components/MembershipTools";
import { AccountPage } from "../app/AccountLayout";
import { ArrowDown, ArrowUp } from "@/components/icons";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import {
  availableStep,
  portfolioWorkflowIssues,
  prerequisiteIssues
} from "../domain/editor-workflow";
import { WorkSampleMedia } from "../components/ProfileWorkSamples";
import { useEffect, useRef, useState } from "react";
import { Link, useBeforeUnload, useBlocker, useNavigate, useParams } from "react-router-dom";
import { useApp, usePerson, useTask } from "../app/state";
import { expansionServices, useExpansion } from "../app/expansion";
import type { PortfolioItem } from "../domain/models";
import type { PortfolioSite } from "../domain/expansion";
import { WorkSampleFields } from "../components/ProfileWorkSamples";
import { DataState } from "../components/ExpansionUI";
import { Badge, ErrorBox, Field, Modal } from "../components/ui";
import { LoadingIcon, PublishingOverlay } from "../components/loading/Loaders";
import { portfolioPath } from "../domain/profile-path";

type Draft = Pick<
  PortfolioSite,
  | "title"
  | "summary"
  | "visibility"
  | "theme"
  | "selectedWorkIds"
  | "contactUrl"
  | "description"
  | "editingStep"
>;
const steps = ["Choose Work", "Presentation", "Arrange Work", "Review & Publish"];
export function PortfolioWizard() {
  return (
    <FeatureGate feature="portfolio-publishing">
      <PortfolioEditor />
    </FeatureGate>
  );
}
function PortfolioEditor() {
  const { id = "new" } = useParams(),
    person = usePerson()!,
    { services } = useApp(),
    task = useTask(),
    navigate = useNavigate();
  const state = useExpansion(`editor:portfolio:${id}`, () =>
    id === "new"
      ? Promise.resolve(undefined)
      : expansionServices.community.get("portfolios", id, { purpose: "edit" })
  );
  const [form, setForm] = useState<Draft>(),
    [sample, setSample] = useState<PortfolioItem>(),
    [notice, setNotice] = useState(""),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const alive = useRef(true),
    currentId = useRef(id);
  const stepFields = useRef<HTMLFieldSetElement>(null);
  currentId.current = id;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const dirty = useRef(false),
    [changed, setChanged] = useState(false);
  const initializedPortfolio = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (id !== "new" && !state.data) return;
    const identity = `${person.id}:${id}:${state.data?.id || "new"}`;
    if (initializedPortfolio.current === identity) return;
    initializedPortfolio.current = identity;
    const site = state.data?.draft || state.data;
    setForm(
      site
        ? {
            title: site.title,
            summary: site.summary,
            visibility: site.visibility,
            theme: site.theme,
            selectedWorkIds: site.selectedWorkIds,
            contactUrl: site.contactUrl,
            description: site.description,
            editingStep: Math.min(
              site.editingStep ?? 0,
              availableStep(
                portfolioWorkflowIssues(
                  site,
                  person.portfolio.map(work => work.id)
                )
              )
            )
          }
        : {
            title: `${person.name} Portfolio`,
            summary: "",
            visibility: person.visibility === "public" ? "public" : "members",
            theme: "editorial",
            selectedWorkIds: [],
            contactUrl: "",
            description: "",
            editingStep: 0
          }
    );
    dirty.current = false;
    setChanged(false);
  }, [id, state.data, person.id, person.name, person.portfolio, person.visibility]);
  const update = (patch: Partial<Draft>) => {
    setForm(v => v && { ...v, ...patch });
    dirty.current = true;
    setChanged(true);
    setNotice("");
    setFieldErrors({});
    task.clearError();
  };
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty.current && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(e => {
    if (dirty.current) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  const workflow = form
    ? portfolioWorkflowIssues(
        form,
        person.portfolio.map(work => work.id)
      )
    : [{}, {}, {}, {}];
  const maxStep = availableStep(workflow);
  const focusProblem = (fields: Record<string, string>) => {
    setFieldErrors(fields);
    requestAnimationFrame(() => {
      const key = Object.keys(fields)[0];
      const region = stepFields.current?.querySelector<HTMLElement>(
        `[data-workflow-field="${key}"], .field[data-field="${key}"]`
      );
      (region?.querySelector<HTMLElement>("input, textarea, select, button") || region)?.focus();
    });
  };
  const [publishing, setPublishing] = useState(false);
  const save = async (step = Math.min(form?.editingStep || 0, maxStep), publish = false) => {
    const fields = prerequisiteIssues(workflow, publish ? 4 : step);
    if (Object.keys(fields).length) {
      focusProblem(fields);
      return;
    }
    if (publish) setPublishing(true);
    try {
      return await task.run(async () => {
        if (!form) throw new Error("Your portfolio has not loaded. Retry.");
        const saved = await expansionServices.community.save(
          "portfolios",
          { ...form, editingStep: step },
          id === "new" ? undefined : id
        );
        if (!alive.current || currentId.current !== id) return saved;
        dirty.current = false;
        setChanged(false);
        const savedForm = saved.draft || saved;
        setForm({
          ...form,
          ...savedForm,
          editingStep: Math.min(
            savedForm.editingStep || 0,
            availableStep(
              portfolioWorkflowIssues(
                savedForm,
                person.portfolio.map(work => work.id)
              )
            )
          )
        });
        state.update(saved);
        // Keep the saved draft reachable even if publication fails.
        if (id === "new") navigate(`/workspace/portfolio/${saved.id}`, { replace: true });
        if (publish) {
          const published = await expansionServices.community.action(
            "portfolios",
            saved.id,
            "publish"
          );
          if (!alive.current || currentId.current !== id) return published;
          state.update(published);
          setNotice("Portfolio published.");
        } else setNotice("Portfolio saved.");
        return saved;
      }, publish ? "Portfolio Published" : "Portfolio Saved");
    } finally {
      if (publish && alive.current) setPublishing(false);
    }
  };
  const addSample = () =>
    void task.run(async () => {
      if (!sample?.title.trim() || !sample.description.trim())
        throw new Error("Add a title and description for this work sample.");
      await services.profiles.update({
        portfolio: [...person.portfolio, sample]
      });
      update({
        selectedWorkIds: [...(form?.selectedWorkIds || []), sample.id]
      });
      setSample(undefined);
    });
  const step = Math.min(form?.editingStep || 0, maxStep);
  const ordered = (form?.selectedWorkIds || [])
    .map(id => person.portfolio.find(w => w.id === id))
    .filter((w): w is PortfolioItem => !!w);
  const move = (index: number, by: number) => {
    const ids = [...(form?.selectedWorkIds || [])];
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    update({ selectedWorkIds: ids });
  };
  const preview = form && (
    <div className={`portfolio-draft-preview ${form.theme}`}>
      <p className="eyebrow">Draft Preview</p>
      <h2>{form.title}</h2>
      <p>{form.summary}</p>
      <div className="portfolio-draft-preview-work">
        {ordered.map(work => (
          <article key={work.id}>
            {work.mediaId && <WorkSampleMedia item={work} />}
            <h3>{work.title}</h3>
            <p>{work.description}</p>
          </article>
        ))}
      </div>
    </div>
  );
  return (
    <AccountPage
      title={id === "new" ? "Create Your Portfolio" : "Edit Your Portfolio"}
      body="Choose what to include in your public portfolio and publish when you're ready."
      className="portfolio-editor"
      actions={
        <Badge>
          {state.data?.draft ? "Unpublished Changes" : state.data?.state || "New Draft"}
        </Badge>
      }
      footer={
        form ? (
          <div className="portfolio-save-footer">
            <button
              className="button subtle"
              disabled={task.pending || !!sample || step === 0}
              onClick={() => void save(step - 1)}
            >
              Previous
            </button>
            <span className="muted small" role="status">
              {task.pending ? null : changed ? (
                "Unsaved changes"
              ) : (
                "All changes saved"
              )}
            </span>
            <button
              className="button subtle"
              disabled={task.pending || !!sample}
              onClick={() => void save()}
            >
              {"Save Draft"}
            </button>
            {step < 3 ? (
              <button
                className="button"
                disabled={task.pending || !!sample}
                onClick={() => void save(step + 1)}
              >
                Save & Continue
              </button>
            ) : (
              <button
                className="button"
                disabled={task.pending || publishing || !!sample}
                onClick={() => void save(3, true)}
              >
                {publishing ? (
                  <>
                    <LoadingIcon size={16} />
                    Publishing…
                  </>
                ) : (
                  "Publish Portfolio"
                )}
              </button>
            )}
            <Link className="text-link" to="/workspace/publishing">
              {changed ? "Cancel" : "Back to Portfolios"}
            </Link>
          </div>
        ) : undefined
      }
    >
      <DataState
        loading={state.loading && id !== "new"}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {form && (
          <>
            <nav className="portfolio-stepper" aria-label="Portfolio Steps">
              {steps.map((label, i) => (
                <button
                  key={label}
                  className={step === i ? "active" : ""}
                  aria-current={step === i ? "step" : undefined}
                  disabled={task.pending || !!sample || i > maxStep}
                  onClick={() => void save(i)}
                >
                  <span>{i + 1}</span>
                  {label}
                </button>
              ))}
            </nav>
            <fieldset className="portfolio-step" ref={stepFields} disabled={task.pending}>
              <legend className="sr-only">{steps[step]}</legend>
              {step === 0 && (
                <section>
                  <h2>Choose Work</h2>
                  <div
                    className="portfolio-selection"
                    data-workflow-field="selectedWorkIds"
                    tabIndex={-1}
                    aria-describedby={
                      fieldErrors.selectedWorkIds ? "portfolio-work-error" : undefined
                    }
                  >
                    {person.portfolio.map(w => (
                      <label className="check-label" key={w.id}>
                        <input
                          type="checkbox"
                          checked={form.selectedWorkIds.includes(w.id)}
                          onChange={e =>
                            update({
                              selectedWorkIds: e.target.checked
                                ? [...form.selectedWorkIds, w.id]
                                : form.selectedWorkIds.filter(x => x !== w.id)
                            })
                          }
                        />
                        <span>
                          <strong>{w.title}</strong>
                          <span className="small">{w.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {fieldErrors.selectedWorkIds && (
                    <p id="portfolio-work-error" className="field-error" role="alert">
                      {fieldErrors.selectedWorkIds}
                    </p>
                  )}
                  {!person.portfolio.length && (
                    <p>Add your first work sample to start your portfolio.</p>
                  )}
                  {!sample ? (
                    <button
                      className="button subtle small"
                      onClick={() => {
                        setSample({
                          id: `portfolio-${crypto.randomUUID()}`,
                          title: "",
                          description: "",
                          presentation: "sample",
                          kind: "demonstration"
                        });
                        dirty.current = true;
                        setChanged(true);
                      }}
                    >
                      Add Work Sample
                    </button>
                  ) : (
                    <section className="panel">
                      <WorkSampleFields
                        value={sample}
                        onChange={p => setSample(v => v && { ...v, ...p })}
                      />
                      <div className="actions">
                        <button className="button" disabled={task.pending} onClick={addSample}>
                          Save Work Sample
                        </button>
                        <button className="button subtle" onClick={() => setSample(undefined)}>
                          Cancel Work Sample
                        </button>
                      </div>
                    </section>
                  )}
                </section>
              )}
              {step === 1 && (
                <div className="portfolio-arrangement">
                  <section className="form-stack">
                    <Field label="Portfolio Title" name="title" error={fieldErrors.title} required>
                      <input
                        value={form.title}
                        maxLength={180}
                        onChange={e => update({ title: e.target.value })}
                      />
                    </Field>
                    <Field
                      label="Introduction"
                      name="summary"
                      error={fieldErrors.summary}
                      required
                      hint="At least 30 characters to publish."
                    >
                      <textarea
                        value={form.summary}
                        rows={4}
                        maxLength={2000}
                        onChange={e => update({ summary: e.target.value })}
                      />
                    </Field>
                    <Field label="Presentation Style" hint="Updates the live preview beside this form.">
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Presentation style">
                        {(
                          [
                            ["editorial", "Editorial", "Spacious story layout"],
                            ["compact", "Compact", "Dense scannable grid"],
                            ["gallery", "Gallery", "Visual showcase first"]
                          ] as const
                        ).map(([value, label, note]) => (
                          <button
                            key={value}
                            type="button"
                            className={form.theme === value ? "button small" : "button subtle small"}
                            aria-pressed={form.theme === value}
                            onClick={() => update({ theme: value })}
                            title={note}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </Field>
                    <Field label="Audience">
                      <select
                        value={form.visibility}
                        onChange={e =>
                          update({
                            visibility: e.target.value as Draft["visibility"]
                          })
                        }
                      >
                        <option value="members">Foundry Members</option>
                        <option value="public">Everyone</option>
                      </select>
                    </Field>
                    <Field label="Contact Link" name="contactUrl" error={fieldErrors.contactUrl}>
                      <input
                        type="url"
                        value={form.contactUrl}
                        onChange={e => update({ contactUrl: e.target.value })}
                      />
                    </Field>
                    <Field label="Search & Social Description">
                      <textarea
                        value={form.description}
                        rows={2}
                        onChange={e => update({ description: e.target.value })}
                      />
                    </Field>
                  </section>
                  <aside>{preview}</aside>
                </div>
              )}
              {step === 2 && (
                <div className="portfolio-arrangement">
                  <section>
                    <h2>Arrange Work</h2>
                    <p className="muted">Choose the order your work appears in.</p>
                    {ordered.length ? (
                      ordered.map((w, i) => (
                        <article className="portfolio-order-row" key={w.id}>
                          <span className="portfolio-order-number">{i + 1}</span>
                          <div className="portfolio-order-media">
                            {w.mediaId ? (
                              <WorkSampleMedia item={w} />
                            ) : (
                              <span className="portfolio-order-fallback" aria-hidden="true" />
                            )}
                          </div>
                          <div className="grow">
                            <strong>{w.title}</strong>
                            <p className="muted small">{w.description}</p>
                          </div>
                          <div className="actions">
                            <button
                              className="button subtle small"
                              aria-label={`Move ${w.title} Up`}
                              disabled={i === 0}
                              onClick={() => move(i, -1)}
                            >
                              <ArrowUp size={17} />
                            </button>
                            <button
                              className="button subtle small"
                              aria-label={`Move ${w.title} Down`}
                              disabled={i === ordered.length - 1}
                              onClick={() => move(i, 1)}
                            >
                              <ArrowDown size={17} />
                            </button>
                          </div>
                        </article>
                      ))
                    ) : (
                      <p>Select work in Choose Work.</p>
                    )}
                  </section>
                  <aside>{preview}</aside>
                </div>
              )}
              {step === 3 && (
                <>
                  <p className="small">Portfolio URL: /portfolio/{person.id}</p>
                  {preview}
                  {person.visibility === "private" && (
                    <p>
                      Choose your profile audience before publishing.{" "}
                      <Link to="/workspace/settings?tab=privacy">Profile & Privacy</Link>
                    </p>
                  )}
                </>
              )}
            </fieldset>
            <ErrorBox error={task.error} />
            {notice && (
              <p role="status">
                {notice}{" "}
                {notice === "Portfolio published." && (
                  <Link to={portfolioPath(person)}>View Portfolio</Link>
                )}
              </p>
            )}
          </>
        )}
      </DataState>
      {blocker.state === "blocked" && (
        <Modal title="Leave Unsaved Portfolio Changes?" onClose={() => blocker.reset()}>
          <div className="actions">
            <button className="button" onClick={() => blocker.reset()}>
              Keep Editing
            </button>
            <button className="button subtle" onClick={() => blocker.proceed()}>
              Leave Without Saving
            </button>
          </div>
        </Modal>
      )}
      <PublishingOverlay active={publishing} label="Publishing portfolio…" />
    </AccountPage>
  );
}
